import { addSpiritStones } from './userService.js';
import { restoreVitals } from './combatVitalsService.js';

export function getNpcDef(cfg, npcId) {
  return (cfg.npcs ?? []).find((n) => n.id === npcId) ?? null;
}

export function getSteleDef(cfg, steleId) {
  return (cfg.steles ?? []).find((s) => s.id === steleId) ?? null;
}

export function exportDialogInteract(cell, cfg, talkedNpcs, stelesRead) {
  if (cell.type === 'npc') {
    const def = getNpcDef(cfg, cell.npcId);
    if (!def) return null;
    const talked = talkedNpcs.has(cell.npcId);
    return {
      kind: 'npc',
      id: cell.npcId,
      name: def.name,
      title: def.title ?? '',
      portrait: def.portrait ?? null,
      lines: talked ? (def.idleLines ?? def.lines) : def.lines,
      choices: talked ? [] : (def.choices ?? []),
    };
  }
  if (cell.type === 'stele') {
    const def = getSteleDef(cfg, cell.steleId);
    if (!def) return null;
    const read = stelesRead.has(cell.steleId);
    return {
      kind: 'stele',
      id: cell.steleId,
      name: def.title ?? '石碑',
      title: '',
      portrait: null,
      lines: read ? (def.idleLines ?? ['碑文已阅。']) : def.lines,
      choices: [],
    };
  }
  return null;
}

function grantDialogReward(userId, reward) {
  const granted = [];
  if (!reward) return granted;
  if (reward.spiritStone) {
    addSpiritStones(userId, reward.spiritStone);
    granted.push({ kind: 'spirit_stones', amount: reward.spiritStone });
  }
  if (reward.healPct || reward.mpPct) {
    restoreVitals(userId, {
      hpPct: reward.healPct ?? 0,
      mpPct: reward.mpPct ?? reward.healPct ?? 0,
    });
    granted.push({
      kind: 'heal',
      hpPct: reward.healPct ?? 0,
      mpPct: reward.mpPct ?? 0,
    });
  }
  return granted;
}

export function completeDialogTalk(userId, cfg, run, cell, choiceId) {
  const granted = [];
  let hint = null;

  if (cell.type === 'npc') {
    const def = getNpcDef(cfg, cell.npcId);
    if (!def) throw new Error('NPC_NOT_FOUND');
    if (choiceId) {
      const ch = (def.choices ?? []).find((c) => c.id === choiceId);
      if (!ch) throw new Error('INVALID_CHOICE');
      granted.push(...grantDialogReward(userId, ch.reward));
      hint = ch.hint ?? null;
    } else {
      granted.push(...grantDialogReward(userId, def.rewardOnTalk));
    }
    run.talkedNpcs.add(cell.npcId);
  } else if (cell.type === 'stele') {
    const def = getSteleDef(cfg, cell.steleId);
    if (!def) throw new Error('STELE_NOT_FOUND');
    granted.push(...grantDialogReward(userId, def.rewardOnRead));
    hint = def.hint ?? null;
    run.stelesRead.add(cell.steleId);
  } else {
    throw new Error('NOT_DIALOG_CELL');
  }

  return { granted, hint };
}
