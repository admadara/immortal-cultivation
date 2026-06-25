CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  spirit_stones INTEGER NOT NULL DEFAULT 1000,
  stamina INTEGER NOT NULL DEFAULT 160,
  stamina_updated_at TEXT NOT NULL,
  realm_id INTEGER NOT NULL DEFAULT 0,
  realm_layer INTEGER NOT NULL DEFAULT 1,
  exp INTEGER NOT NULL DEFAULT 0,
  roots_json TEXT,
  buffs_json TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS auth_tokens (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  template_id TEXT NOT NULL,
  type TEXT NOT NULL,
  name TEXT NOT NULL,
  rarity TEXT NOT NULL,
  attrs_json TEXT NOT NULL,
  fuel_remaining INTEGER,
  attributeless INTEGER DEFAULT 0,
  cool_per_tick INTEGER DEFAULT 0,
  mutated INTEGER DEFAULT 0,
  meta_json TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_items_user ON items(user_id);

CREATE TABLE IF NOT EXISTS alchemy_sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  status TEXT NOT NULL,
  tick INTEGER NOT NULL DEFAULT 0,
  liquid_json TEXT NOT NULL,
  cauldron_json TEXT NOT NULL,
  pending_herb_json TEXT,
  cauldron_snapshot_json TEXT NOT NULL,
  pill_fire_snapshot_json TEXT NOT NULL,
  cauldron_item_id INTEGER NOT NULL,
  pill_fire_item_id INTEGER NOT NULL,
  temperature REAL NOT NULL,
  herbs_used_json TEXT NOT NULL,
  session_herb_cost INTEGER NOT NULL DEFAULT 0,
  result_pill_id TEXT,
  explode_reason TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_alchemy_user_status ON alchemy_sessions(user_id, status);
