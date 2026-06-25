import { getConfig } from '../config.js';

function stallCfg() {
  return getConfig().marketStall;
}

/** @returns {{ hour: number, minute: number, year: string, month: string, day: string }} */
export function getZonedParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const acc = {};
  for (const p of parts) {
    if (p.type !== 'literal') acc[p.type] = p.value;
  }
  return {
    year: acc.year,
    month: acc.month,
    day: acc.day,
    hour: Number(acc.hour ?? 0),
    minute: Number(acc.minute ?? 0),
  };
}

/** 配置 "24:00" 视为次日 00:00 刷新点 */
function parseCronEntry(raw) {
  const [h, m] = raw.split(':').map((x) => Number(x));
  if (h === 24 && (m === 0 || Number.isNaN(m))) {
    return { raw, label: '00:00', minutes: 0, fromMidnightCron: true };
  }
  const hour = h ?? 0;
  const minute = m ?? 0;
  return {
    raw,
    label: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    minutes: hour * 60 + minute,
    fromMidnightCron: false,
  };
}

function addDaysYmd(year, month, day, delta) {
  const d = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day) + delta));
  return {
    year: String(d.getUTCFullYear()),
    month: String(d.getUTCMonth() + 1).padStart(2, '0'),
    day: String(d.getUTCDate()).padStart(2, '0'),
  };
}

function ymdStr({ year, month, day }) {
  return `${year}-${month}-${day}`;
}

/**
 * 在配置时区下，将「某日 + 时刻」转为 UTC 时间戳（用于倒计时）
 * 使用 noon UTC 锚定避免 DST 问题（上海无 DST，仍稳妥）
 */
function zonedTimeToUtcMs({ year, month, day, hour, minute }, timeZone) {
  let guess = Date.UTC(Number(year), Number(month) - 1, Number(day), hour, minute);
  for (let i = 0; i < 3; i++) {
    const p = getZonedParts(new Date(guess), timeZone);
    const want = Date.UTC(Number(year), Number(month) - 1, Number(day), hour, minute);
    const have = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), p.hour, p.minute);
    guess += want - have;
  }
  return guess;
}

/**
 * 按 refreshCron 计算当前批次与下次刷新（与 config/market-stall.json 一致）
 */
export function getStallSchedule(now = new Date()) {
  const cfg = stallCfg();
  const timeZone = cfg.timezone ?? 'Asia/Shanghai';
  const cronRaw = cfg.refreshCron ?? ['08:00', '16:00', '24:00'];

  const entries = cronRaw.map(parseCronEntry).sort((a, b) => a.minutes - b.minutes);
  const zoned = getZonedParts(now, timeZone);
  const today = ymdStr(zoned);
  const currentMinutes = zoned.hour * 60 + zoned.minute;

  let periodStart = entries[entries.length - 1];
  let periodStartDate = today;

  for (let i = entries.length - 1; i >= 0; i--) {
    if (currentMinutes >= entries[i].minutes) {
      periodStart = entries[i];
      periodStartDate = today;
      break;
    }
  }

  if (currentMinutes < entries[0].minutes) {
    periodStart = entries[entries.length - 1];
    periodStartDate = ymdStr(addDaysYmd(zoned.year, zoned.month, zoned.day, -1));
  }

  const startIdx = entries.findIndex((e) => e.label === periodStart.label && e.minutes === periodStart.minutes);
  const nextIdx = (startIdx + 1) % entries.length;
  const nextEntry = entries[nextIdx];

  let nextDate = periodStartDate;
  if (nextIdx === 0 || nextEntry.minutes <= periodStart.minutes) {
    const [y, m, d] = periodStartDate.split('-');
    nextDate = ymdStr(addDaysYmd(y, m, d, 1));
  }

  const [psY, psM, psD] = periodStartDate.split('-');
  const [nxY, nxM, nxD] = nextDate.split('-');

  const periodStartAt = zonedTimeToUtcMs(
    { year: psY, month: psM, day: psD, hour: Math.floor(periodStart.minutes / 60), minute: periodStart.minutes % 60 },
    timeZone
  );
  const nextRefreshAt = zonedTimeToUtcMs(
    { year: nxY, month: nxM, day: nxD, hour: Math.floor(nextEntry.minutes / 60), minute: nextEntry.minutes % 60 },
    timeZone
  );

  const refreshKey = `${periodStartDate}@${periodStart.label}`;

  const periodEndAt = nextRefreshAt - 1;
  const cronLabels = entries.map((e) => (e.fromMidnightCron ? '24:00' : e.raw));

  return {
    refreshKey,
    timezone: timeZone,
    cronTimes: cronLabels,
    periodStartLabel: periodStart.label,
    periodEndLabel: nextEntry.label,
    periodStartAt: new Date(periodStartAt).toISOString(),
    nextRefreshAt: new Date(nextRefreshAt).toISOString(),
    periodStartDate,
    nextRefreshDate: nextDate,
    /** 人类可读 */
    scheduleText: `本批 ${periodStartDate} ${periodStart.label} 起 · 下次刷新 ${nextDate} ${nextEntry.label}`,
    refreshHint: `每日 ${cronLabels.join(' / ')}（${timeZone}）换新货`,
  };
}

export function getStallRefreshKey(now = new Date()) {
  return getStallSchedule(now).refreshKey;
}
