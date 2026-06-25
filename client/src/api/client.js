import { resolveApiUrl, apiRequestDebugHeaders } from './apiBase.js';

export {
  resolveApiUrl,
  apiOriginLabel,
  apiRequestDebugHeaders,
  getApiProxyTarget,
  resolveBrowserRequestUrl,
  resolveBackendRequestUrl,
  TEST_API_ORIGIN,
} from './apiBase.js';

const USER_KEY = 'xxld_userId';
const TOKEN_KEY = 'xxld_token';

export function getUserId() {
  return Number(localStorage.getItem(USER_KEY) || 0) || null;
}

export function setUserId(id) {
  localStorage.setItem(USER_KEY, String(id));
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setAuth(userId, token) {
  setUserId(userId);
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function clearAuth() {
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(TOKEN_KEY);
}

async function request(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const headers = {
    'Content-Type': 'application/json',
    ...apiRequestDebugHeaders(path),
    ...(options.headers || {}),
  };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  else {
    const uid = getUserId();
    if (uid) headers['X-User-Id'] = String(uid);
  }

  const url = resolveApiUrl(path);
  let res;
  try {
    res = await fetch(url, { ...options, headers });
  } catch (networkErr) {
    console.error('[API] 网络错误', { method, path, url, error: networkErr });
    throw networkErr;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('[API] 请求失败', {
      method,
      path,
      url,
      status: res.status,
      error: data.error ?? res.statusText,
      body: data,
    });
    const err = new Error(data.error || res.statusText);
    err.status = res.status;
    err.path = path;
    err.body = data;
    throw err;
  }
  return data;
}

export const api = {
  register: (username, password) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify({ username, password }) }),

  login: (username, password) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),

  logout: () => request('/auth/logout', { method: 'POST' }),

  me: () => request('/users/me'),

  characterAllocation: () => request('/character/allocation'),

  characterAllocate: (deltas) =>
    request('/character/allocate', {
      method: 'POST',
      body: JSON.stringify({ deltas }),
    }),

  characterRestoreVitals: () =>
    request('/character/restore-vitals', { method: 'POST' }),

  catalog: () => request('/shop/treasure-pavilion/catalog'),

  buy: (templateId, purchaseType) =>
    request('/shop/treasure-pavilion/buy', {
      method: 'POST',
      body: JSON.stringify({ templateId, ...(purchaseType ? { purchaseType } : {}) }),
    }),

  recycleWaste: (itemId) =>
    request('/shop/treasure-pavilion/recycle-waste', {
      method: 'POST',
      body: JSON.stringify({ itemId }),
    }),

  inventory: (type) => request(`/inventory${type ? `?type=${encodeURIComponent(type)}` : ''}`),

  discardItem: (itemId) =>
    request(`/inventory/${itemId}/discard`, { method: 'POST' }),

  alchemyStart: (cauldronItemId, pillFireItemId) =>
    request('/alchemy/start', {
      method: 'POST',
      body: JSON.stringify({ cauldronItemId, pillFireItemId }),
    }),

  alchemySession: () => request('/alchemy/session'),
  alchemyRecipes: () => request('/alchemy/recipes'),
  spellCatalog: () => request('/sect/spells'),

  alchemyAddHerb: (sessionId, itemId) =>
    request(`/alchemy/${sessionId}/add-herb`, {
      method: 'POST',
      body: JSON.stringify({ itemId }),
    }),

  alchemyTick: (sessionId) => request(`/alchemy/${sessionId}/tick`, { method: 'POST' }),

  alchemyAutoTick: (sessionId) =>
    request(`/alchemy/${sessionId}/auto-tick`, { method: 'POST' }),

  alchemyConsolidate: (sessionId) =>
    request(`/alchemy/${sessionId}/consolidate`, { method: 'POST' }),

  pillsCombatDefs: () => request('/pills/combat-defs'),

  previewPill: (itemId) => request(`/pills/preview/${itemId}`),

  consumePill: (itemId) =>
    request('/pills/consume', { method: 'POST', body: JSON.stringify({ itemId }) }),

  secretRealmList: () => request('/secret-realm/realms'),

  secretRealmHistory: (limit = 20) =>
    request(`/secret-realm/history?limit=${limit}`),

  secretRealmStart: (realmId) =>
    request(`/secret-realm/${encodeURIComponent(realmId)}/explore/start`, { method: 'POST' }),

  secretRealmCombatDone: (expeditionId, combatSessionId) =>
    request(`/secret-realm/expedition/${expeditionId}/combat-done`, {
      method: 'POST',
      body: JSON.stringify({ combatSessionId }),
    }),

  secretRealmProgress: (expeditionId, nodeIndex) =>
    request(`/secret-realm/expedition/${expeditionId}/progress`, {
      method: 'POST',
      body: JSON.stringify({ nodeIndex }),
    }),

  secretRealmChoice: (expeditionId, nodeId, choiceId) =>
    request(`/secret-realm/expedition/${expeditionId}/choice`, {
      method: 'POST',
      body: JSON.stringify({ nodeId, choiceId }),
    }),

  secretRealmComplete: (expeditionId) =>
    request(`/secret-realm/expedition/${expeditionId}/complete`, { method: 'POST' }),

  demonTowerOverview: () => request('/demon-tower/overview'),
  demonTowerStart: () => request('/demon-tower/start', { method: 'POST' }),
  demonTowerRun: (runId) => request(`/demon-tower/run/${runId}`),
  demonTowerStep: (runId, x, y) =>
    request(`/demon-tower/run/${runId}/step`, {
      method: 'POST',
      body: JSON.stringify({ x, y }),
    }),
  demonTowerCombatDone: (runId, combatSessionId) =>
    request(`/demon-tower/run/${runId}/combat-done`, {
      method: 'POST',
      body: JSON.stringify({ combatSessionId }),
    }),
  demonTowerAbandon: (runId) =>
    request(`/demon-tower/run/${runId}/abandon`, { method: 'POST' }),
  demonTowerPuzzleSolve: (runId, puzzleId, solution) =>
    request(`/demon-tower/run/${runId}/puzzle-solve`, {
      method: 'POST',
      body: JSON.stringify({ puzzleId, solution }),
    }),
  demonTowerNpcTalk: (runId, choiceId) =>
    request(`/demon-tower/run/${runId}/npc-talk`, {
      method: 'POST',
      body: JSON.stringify({ choiceId }),
    }),

  marketStall: () => request('/market/stall'),

  marketStallBuy: (slotId) =>
    request('/market/stall/buy', { method: 'POST', body: JSON.stringify({ slotId }) }),

  exchangeListings: () => request('/market/exchange/listings'),

  exchangeSell: (itemId, price) =>
    request('/market/exchange/sell', {
      method: 'POST',
      body: JSON.stringify({ itemId, price }),
    }),

  exchangeBuy: (listingId) =>
    request('/market/exchange/buy', {
      method: 'POST',
      body: JSON.stringify({ listingId }),
    }),

  exchangeCancel: (listingId) =>
    request('/market/exchange/cancel', {
      method: 'POST',
      body: JSON.stringify({ listingId }),
    }),

  clearInjuries: () => request('/market/clear-injuries', { method: 'POST' }),

  combatEncounters: () => request('/combat/encounters'),
  combatSession: (sessionId, { hydrate = true } = {}) =>
    request(`/combat/${sessionId}${hydrate ? '?hydrate=1' : '?hydrate=0'}`),
  combatStart: (body) =>
    request('/combat/start', { method: 'POST', body: JSON.stringify(body) }),
  combatRound: (sessionId, actions) =>
    request(`/combat/${sessionId}/round`, {
      method: 'POST',
      body: JSON.stringify({ actions }),
    }),
  combatAction: (sessionId, unitId, action) =>
    request(`/combat/${sessionId}/action`, {
      method: 'POST',
      body: JSON.stringify({ unitId, action }),
    }),
  combatAutoRepeat: (sessionId, unitId, lastAction) =>
    request(`/combat/${sessionId}/auto-repeat`, {
      method: 'POST',
      body: JSON.stringify({ unitId, lastAction }),
    }),
  combatFlee: (sessionId, unitId) =>
    request(`/combat/${sessionId}/flee`, {
      method: 'POST',
      body: JSON.stringify({ unitId }),
    }),
  combatCapture: (sessionId) =>
    request(`/combat/${sessionId}/capture`, { method: 'POST' }),
  combatClose: (sessionId) =>
    request(`/combat/${sessionId}/close`, { method: 'POST' }),

  sectOverview: () => request('/sect/overview'),
  sectJoin: (sectId) =>
    request('/sect/join', { method: 'POST', body: JSON.stringify({ sectId }) }),
  sectDonate: (tierIndex) =>
    request('/sect/donate', { method: 'POST', body: JSON.stringify({ tierIndex }) }),
  sectLearnSpell: (spellId) =>
    request('/sect/learn-spell', { method: 'POST', body: JSON.stringify({ spellId }) }),
  sectUpgradeSpell: (spellId) =>
    request('/sect/upgrade-spell', { method: 'POST', body: JSON.stringify({ spellId }) }),
  sectAcceptTask: (taskId) =>
    request(`/sect/tasks/${encodeURIComponent(taskId)}/accept`, { method: 'POST' }),
  sectSubmitTask: (taskId, itemId) =>
    request(`/sect/tasks/${encodeURIComponent(taskId)}/submit`, {
      method: 'POST',
      body: JSON.stringify({ itemId }),
    }),
  sectTaskCombat: (taskId) =>
    request(`/sect/tasks/${encodeURIComponent(taskId)}/combat`, { method: 'POST' }),

  petsList: () => request('/pets'),
  petsSetActive: (petId) =>
    request('/pets/active', { method: 'POST', body: JSON.stringify({ petId }) }),
  petsHatch: (itemId) =>
    request('/pets/hatch', { method: 'POST', body: JSON.stringify({ itemId }) }),
  petsTrain: (petId) =>
    request(`/pets/${petId}/train`, { method: 'POST' }),
  petsAllocate: (petId, deltas) =>
    request(`/pets/${petId}/allocate`, {
      method: 'POST',
      body: JSON.stringify({ deltas }),
    }),

  equipmentOverview: () => request('/equipment/overview'),
  equipmentEquip: (itemId) =>
    request('/equipment/equip', { method: 'POST', body: JSON.stringify({ itemId }) }),
  equipmentUnequip: (slotId) =>
    request('/equipment/unequip', { method: 'POST', body: JSON.stringify({ slotId }) }),

  chatWorldList: () => request('/chat/world'),
  chatWorldSend: (body) =>
    request('/chat/world', { method: 'POST', body: JSON.stringify({ body }) }),

  spiritFieldOverview: () => request('/spirit-field/overview'),
  spiritFieldPlant: (plotIndex, itemId) =>
    request('/spirit-field/plant', {
      method: 'POST',
      body: JSON.stringify({ plotIndex, itemId }),
    }),
  spiritFieldHarvest: (plotIndex) =>
    request('/spirit-field/harvest', {
      method: 'POST',
      body: JSON.stringify({ plotIndex }),
    }),
};
