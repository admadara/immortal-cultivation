export function runMigrations(db) {

  const userCols = db.prepare('PRAGMA table_info(users)').all();
  if (!userCols.some((c) => c.name === 'password_hash')) {
    db.exec('ALTER TABLE users ADD COLUMN password_hash TEXT');
  }

  const itemCols = db.prepare('PRAGMA table_info(items)').all();
  if (!itemCols.some((c) => c.name === 'meta_json')) {
    db.exec('ALTER TABLE items ADD COLUMN meta_json TEXT');
  }

  const userCols2 = db.prepare('PRAGMA table_info(users)').all();
  if (!userCols2.some((c) => c.name === 'realm_id')) {
    db.exec(`ALTER TABLE users ADD COLUMN realm_id INTEGER NOT NULL DEFAULT 0`);
    db.exec(`ALTER TABLE users ADD COLUMN realm_layer INTEGER NOT NULL DEFAULT 1`);
    db.exec(`ALTER TABLE users ADD COLUMN exp INTEGER NOT NULL DEFAULT 0`);
    db.exec(`ALTER TABLE users ADD COLUMN roots_json TEXT`);
    db.exec(`ALTER TABLE users ADD COLUMN buffs_json TEXT`);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS auth_tokens (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id),
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_auth_tokens_user ON auth_tokens(user_id);
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS market_stall_slots (
      user_id INTEGER NOT NULL,
      refresh_key TEXT NOT NULL,
      slots_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, refresh_key)
    );

    CREATE TABLE IF NOT EXISTS exchange_listings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_id INTEGER NOT NULL REFERENCES users(id),
      price INTEGER NOT NULL,
      item_snapshot_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_exchange_listings_seller ON exchange_listings(seller_id);

    CREATE TABLE IF NOT EXISTS secret_realm_expeditions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      realm_id TEXT NOT NULL,
      realm_name TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'active',
      nodes_json TEXT NOT NULL,
      pending_json TEXT NOT NULL,
      summary_json TEXT,
      created_at TEXT NOT NULL,
      completed_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_sre_user ON secret_realm_expeditions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sre_user_state ON secret_realm_expeditions(user_id, state);
  `);

  const userCols3 = db.prepare('PRAGMA table_info(users)').all();
  if (!userCols3.some((c) => c.name === 'stats_json')) {
    db.exec(`ALTER TABLE users ADD COLUMN stats_json TEXT`);
    db.exec(`ALTER TABLE users ADD COLUMN active_pet_id INTEGER`);
    db.exec(`ALTER TABLE users ADD COLUMN sect_json TEXT`);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS user_spells (
      user_id INTEGER NOT NULL REFERENCES users(id),
      spell_id TEXT NOT NULL,
      level INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY (user_id, spell_id)
    );

    CREATE TABLE IF NOT EXISTS pets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      species_id TEXT NOT NULL,
      name TEXT NOT NULL,
      level INTEGER NOT NULL DEFAULT 1,
      exp INTEGER NOT NULL DEFAULT 0,
      stats_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_pets_user ON pets(user_id);

    CREATE TABLE IF NOT EXISTS combat_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      leader_user_id INTEGER NOT NULL REFERENCES users(id),
      source TEXT NOT NULL,
      source_ref_json TEXT,
      state TEXT NOT NULL DEFAULT 'planning',
      round INTEGER NOT NULL DEFAULT 1,
      party_json TEXT NOT NULL,
      enemies_json TEXT NOT NULL,
      actions_json TEXT NOT NULL DEFAULT '{}',
      log_json TEXT NOT NULL DEFAULT '[]',
      result_json TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_combat_leader ON combat_sessions(leader_user_id);

    CREATE TABLE IF NOT EXISTS user_sect_tasks (
      user_id INTEGER NOT NULL REFERENCES users(id),
      task_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'available',
      progress_json TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, task_id)
    );
  `);

  const userCols4 = db.prepare('PRAGMA table_info(users)').all();
  if (!userCols4.some((c) => c.name === 'equipped_json')) {
    db.exec(`ALTER TABLE users ADD COLUMN equipped_json TEXT`);
  }
  const userCols5 = db.prepare('PRAGMA table_info(users)').all();
  if (!userCols5.some((c) => c.name === 'spirit_field_json')) {
    db.exec(`ALTER TABLE users ADD COLUMN spirit_field_json TEXT`);
  }
  const userCols6 = db.prepare('PRAGMA table_info(users)').all();
  if (!userCols6.some((c) => c.name === 'combat_vitals_json')) {
    db.exec(`ALTER TABLE users ADD COLUMN combat_vitals_json TEXT`);
  }

  db.prepare('UPDATE users SET spirit_stones = 0 WHERE spirit_stones < 0').run();

  const userCols7 = db.prepare('PRAGMA table_info(users)').all();
  if (!userCols7.some((c) => c.name === 'portrait')) {
    db.exec(`ALTER TABLE users ADD COLUMN portrait TEXT NOT NULL DEFAULT '青'`);
    db.prepare(`UPDATE users SET portrait = '青' WHERE portrait IS NULL OR portrait = '' OR portrait = '侠'`).run();
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel TEXT NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id),
      username TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_chat_messages_channel ON chat_messages(channel, id);
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS demon_tower_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      tower_id TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'active',
      current_floor INTEGER NOT NULL DEFAULT 1,
      progress_json TEXT NOT NULL,
      started_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_dtr_user_state ON demon_tower_runs(user_id, state);
  `);
}
