const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// Electron 앱이면 사용자 데이터 폴더, 아니면 프로젝트 내 data 폴더
let dataDir;
try {
  const { app } = require('electron');
  dataDir = path.join(app.getPath('userData'), 'data');
} catch {
  dataDir = path.join(__dirname, '..', 'data');
}

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'gaegyebu.db');
const db = new Database(dbPath);

// 성능 최적화
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// 스키마 생성
db.exec(`
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
    icon TEXT,
    sort_order INTEGER DEFAULT 0,
    is_default INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
    amount INTEGER NOT NULL CHECK(amount > 0),
    category_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    memo TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now', 'localtime')),
    updated_at TEXT DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (category_id) REFERENCES categories(id)
  );

  CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
  CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type);
  CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category_id);

  CREATE TABLE IF NOT EXISTS budgets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER,
    year_month TEXT NOT NULL,
    amount INTEGER NOT NULL CHECK(amount > 0),
    created_at TEXT DEFAULT (datetime('now', 'localtime')),
    updated_at TEXT DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (category_id) REFERENCES categories(id),
    UNIQUE(category_id, year_month)
  );

  CREATE INDEX IF NOT EXISTS idx_budgets_year_month ON budgets(year_month);

  CREATE TABLE IF NOT EXISTS recurring_expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    amount INTEGER NOT NULL CHECK(amount > 0),
    category_id INTEGER NOT NULL,
    billing_day INTEGER NOT NULL DEFAULT 1 CHECK(billing_day >= 1 AND billing_day <= 31),
    memo TEXT DEFAULT '',
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (category_id) REFERENCES categories(id)
  );
`);

// 기본 카테고리 시드
const seedCategories = [
  // 지출
  { name: '식비', type: 'expense', icon: '🍚', sort_order: 1 },
  { name: '교통비', type: 'expense', icon: '🚌', sort_order: 2 },
  { name: '주거비', type: 'expense', icon: '🏠', sort_order: 3 },
  { name: '통신비', type: 'expense', icon: '📱', sort_order: 4 },
  { name: '의료비', type: 'expense', icon: '🏥', sort_order: 5 },
  { name: '교육비', type: 'expense', icon: '📚', sort_order: 6 },
  { name: '문화생활', type: 'expense', icon: '🎬', sort_order: 7 },
  { name: '의류', type: 'expense', icon: '👕', sort_order: 8 },
  { name: '생활용품', type: 'expense', icon: '🧴', sort_order: 9 },
  { name: '경조사', type: 'expense', icon: '💐', sort_order: 10 },
  { name: '보험', type: 'expense', icon: '🛡️', sort_order: 11 },
  { name: '기타지출', type: 'expense', icon: '📦', sort_order: 12 },
  // 수입
  { name: '급여', type: 'income', icon: '💰', sort_order: 1 },
  { name: '부수입', type: 'income', icon: '💵', sort_order: 2 },
  { name: '용돈', type: 'income', icon: '🎁', sort_order: 3 },
  { name: '이자', type: 'income', icon: '🏦', sort_order: 4 },
  { name: '기타수입', type: 'income', icon: '✨', sort_order: 5 },
];

const insertCategory = db.prepare(
  'INSERT OR IGNORE INTO categories (name, type, icon, sort_order, is_default) VALUES (?, ?, ?, ?, 1)'
);

const seedAll = db.transaction(() => {
  for (const cat of seedCategories) {
    insertCategory.run(cat.name, cat.type, cat.icon, cat.sort_order);
  }
});

seedAll();

module.exports = db;
