import express from 'express';
import cors from 'cors';
import { networkInterfaces } from 'node:os';
import './db/index.js';
import { authRouter } from './routes/auth.js';
import { usersRouter } from './routes/users.js';
import { shopRouter } from './routes/shop.js';
import { inventoryRouter } from './routes/inventory.js';
import { pillsRouter } from './routes/pills.js';
import { alchemyRouter } from './routes/alchemy.js';
import { secretRealmRouter } from './routes/secretRealm.js';
import { marketRouter } from './routes/market.js';
import { combatRouter } from './routes/combat.js';
import { sectRouter } from './routes/sect.js';
import { petsRouter } from './routes/pets.js';
import { equipmentRouter } from './routes/equipment.js';
import { characterRouter } from './routes/character.js';
import { chatRouter } from './routes/chat.js';
import { demonTowerRouter } from './routes/demonTower.js';
import { spiritFieldRouter } from './routes/spiritField.js';
import { getSession } from './alchemy/session.js';
import { runAlchemyTick } from './alchemy/tick.js';
import { applyExplosionReturns } from './alchemy/explosion.js';
import { persistSession } from './alchemy/session.js';
import { endSession } from './alchemy/session.js';
import { getConfig } from './config.js';
import { createItemWithAttrs } from './services/itemService.js';
import { updateFuel } from './services/itemService.js';

const app = express();
const PORT = process.env.PORT ?? 3000;

app.use(cors());
app.use(express.json());

if (process.env.NODE_ENV !== 'production') {
  app.use('/api', (req, res, next) => {
    const real = req.headers['x-real-request-url'];
    const proxy = req.headers['x-api-proxy-target'];
    const backend = req.headers['x-api-real-url'];
    if (real || backend) {
      console.log(
        `[api] ${req.method} ${req.originalUrl}`,
        { browser: real, proxyTarget: proxy, backend }
      );
    }
    next();
  });
}

app.get('/health', (_req, res) => {
  res.json({ ok: true, configLoaded: !!getConfig().alchemy });
});

app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/shop', shopRouter);
app.use('/api/inventory', inventoryRouter);
app.use('/api/pills', pillsRouter);
app.use('/api/alchemy', alchemyRouter);
app.use('/api/secret-realm', secretRealmRouter);
app.use('/api/market', marketRouter);
app.use('/api/combat', combatRouter);
app.use('/api/sect', sectRouter);
app.use('/api/pets', petsRouter);
app.use('/api/equipment', equipmentRouter);
app.use('/api/spirit-field', spiritFieldRouter);
app.use('/api/character', characterRouter);
app.use('/api/chat', chatRouter);
app.use('/api/demon-tower', demonTowerRouter);

const activeTimers = new Map();

function ensureTickLoop(sessionId, userId) {
  if (activeTimers.has(sessionId)) return;
  const intervalMs = (getConfig().alchemy.tickIntervalSec ?? 1) * 1000;
  const timer = setInterval(() => {
    const session = getSession(sessionId);
    if (!session || session.status !== 'active') {
      clearInterval(timer);
      activeTimers.delete(sessionId);
      return;
    }
    runAlchemyTick(session);
    if (session.pillFire.fuelRemaining != null) {
      updateFuel(session.pillFireItemId, Math.max(0, session.pillFire.fuelRemaining));
    }
    if (session.status === 'exploded') {
      const returns = applyExplosionReturns(session);
      for (const h of returns.returned) {
        createItemWithAttrs(userId, h.templateId, h.attrs);
      }
      persistSession(session);
      endSession(session);
      clearInterval(timer);
      activeTimers.delete(sessionId);
      return;
    }
    persistSession(session);
  }, intervalMs);
  activeTimers.set(sessionId, timer);
}

app.post('/api/alchemy/:sessionId/auto-tick', (req, res) => {
  const session = getSession(req.params.sessionId);
  if (!session) return res.status(404).json({ error: 'NOT_FOUND' });
  ensureTickLoop(session.id, session.userId);
  res.json({ autoTick: true, intervalSec: getConfig().alchemy.tickIntervalSec });
});

const HOST = process.env.HOST ?? '0.0.0.0';

function logListenUrls(port) {
  console.log(`xiuxianliandan server http://localhost:${port}`);
  if (HOST !== '0.0.0.0') return;
  const ips = new Set();
  for (const list of Object.values(networkInterfaces())) {
    for (const ni of list ?? []) {
      if (ni.family === 'IPv4' && !ni.internal) ips.add(ni.address);
    }
  }
  for (const ip of ips) console.log(`  局域网 http://${ip}:${port}`);
}

const server = app.listen(PORT, HOST, () => {
  logListenUrls(PORT);
});
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(
      `[server] 端口 ${PORT} 已被占用。请先结束旧进程，例如 PowerShell：`,
      `Get-NetTCPConnection -LocalPort ${PORT} -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess | ForEach-Object { Stop-Process -Id $_ -Force }`
    );
    process.exit(1);
  }
  throw err;
});
