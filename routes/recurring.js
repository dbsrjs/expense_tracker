const express = require('express');
const router = express.Router();
const db = require('../db/database');

// 고정지출 목록 조회
router.get('/', (req, res) => {
  const rows = db.prepare(`
    SELECT r.*, c.name as category_name, c.icon as category_icon
    FROM recurring_expenses r
    JOIN categories c ON r.category_id = c.id
    ORDER BY r.billing_day, r.name
  `).all();
  res.json({ success: true, data: rows });
});

// 고정지출 추가
router.post('/', (req, res) => {
  const { name, amount, category_id, billing_day, memo } = req.body;
  if (!name || !amount || !category_id) {
    return res.status(400).json({ success: false, error: '이름, 금액, 카테고리는 필수입니다.' });
  }
  if (parseInt(amount) <= 0) {
    return res.status(400).json({ success: false, error: '금액은 0보다 커야 합니다.' });
  }
  const day = parseInt(billing_day) || 1;
  if (day < 1 || day > 31) {
    return res.status(400).json({ success: false, error: '결제일은 1~31 사이여야 합니다.' });
  }

  const stmt = db.prepare(
    'INSERT INTO recurring_expenses (name, amount, category_id, billing_day, memo) VALUES (?, ?, ?, ?, ?)'
  );
  const result = stmt.run(name, parseInt(amount), category_id, day, memo || '');

  const created = db.prepare(`
    SELECT r.*, c.name as category_name, c.icon as category_icon
    FROM recurring_expenses r
    JOIN categories c ON r.category_id = c.id
    WHERE r.id = ?
  `).get(result.lastInsertRowid);

  res.json({ success: true, data: created });
});

// 고정지출 수정
router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM recurring_expenses WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ success: false, error: '항목을 찾을 수 없습니다.' });

  const { name, amount, category_id, billing_day, memo, is_active } = req.body;

  const stmt = db.prepare(`
    UPDATE recurring_expenses SET
      name = ?, amount = ?, category_id = ?, billing_day = ?, memo = ?, is_active = ?
    WHERE id = ?
  `);
  stmt.run(
    name || existing.name,
    parseInt(amount) || existing.amount,
    category_id || existing.category_id,
    parseInt(billing_day) || existing.billing_day,
    memo !== undefined ? memo : existing.memo,
    is_active !== undefined ? (is_active ? 1 : 0) : existing.is_active,
    req.params.id
  );

  const updated = db.prepare(`
    SELECT r.*, c.name as category_name, c.icon as category_icon
    FROM recurring_expenses r
    JOIN categories c ON r.category_id = c.id
    WHERE r.id = ?
  `).get(req.params.id);

  res.json({ success: true, data: updated });
});

// 고정지출 삭제
router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM recurring_expenses WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ success: false, error: '항목을 찾을 수 없습니다.' });

  db.prepare('DELETE FROM recurring_expenses WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// 이번 달 고정지출 일괄 적용 (결제일이 지난 항목만)
router.post('/apply', (req, res) => {
  const { year_month } = req.body;
  if (!year_month) {
    return res.status(400).json({ success: false, error: 'year_month가 필요합니다.' });
  }

  const actives = db.prepare('SELECT * FROM recurring_expenses WHERE is_active = 1').all();
  if (actives.length === 0) {
    return res.json({ success: true, data: { applied: 0, skipped: 0, upcoming: 0 } });
  }

  const [year, month] = year_month.split('-').map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  const today = new Date();
  const todayDay = today.getDate();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() + 1 === month;
  const isPastMonth = new Date(year, month - 1, lastDay) < new Date(today.getFullYear(), today.getMonth(), today.getDate());

  // 이미 적용된 고정지출 확인
  const existingMemos = db.prepare(`
    SELECT memo FROM transactions
    WHERE substr(date, 1, 7) = ? AND memo LIKE '[고정지출]%'
  `).all(year_month).map(r => r.memo);

  const insertTx = db.prepare(
    'INSERT INTO transactions (type, amount, category_id, date, memo) VALUES (?, ?, ?, ?, ?)'
  );

  let applied = 0;
  let skipped = 0;
  let upcoming = 0;

  const applyAll = db.transaction(() => {
    for (const item of actives) {
      const tag = `[고정지출] ${item.name}`;
      if (existingMemos.includes(tag)) {
        skipped++;
        continue;
      }
      const day = Math.min(item.billing_day, lastDay);

      // 이번 달이면 결제일이 오늘 이전인 것만 적용
      if (isCurrentMonth && day > todayDay) {
        upcoming++;
        continue;
      }
      // 미래 달이면 적용하지 않음
      if (!isPastMonth && !isCurrentMonth) {
        upcoming++;
        continue;
      }

      const dateStr = `${year_month}-${String(day).padStart(2, '0')}`;
      insertTx.run('expense', item.amount, item.category_id, dateStr, tag);
      applied++;
    }
  });

  applyAll();
  res.json({ success: true, data: { applied, skipped, upcoming } });
});

// 결제 예정 항목 조회 (아직 적용되지 않은 미래 결제일 항목)
router.get('/upcoming', (req, res) => {
  const { year_month } = req.query;
  if (!year_month) {
    return res.status(400).json({ success: false, error: 'year_month 필요' });
  }

  const [year, month] = year_month.split('-').map(Number);
  const today = new Date();
  const todayDay = today.getDate();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() + 1 === month;

  // 이번 달이 아니면 빈 배열 반환
  if (!isCurrentMonth) {
    return res.json({ success: true, data: [] });
  }

  // 이미 적용된 항목 확인
  const existingMemos = db.prepare(`
    SELECT memo FROM transactions
    WHERE substr(date, 1, 7) = ? AND memo LIKE '[고정지출]%'
  `).all(year_month).map(r => r.memo);

  const actives = db.prepare(`
    SELECT r.*, c.name as category_name, c.icon as category_icon
    FROM recurring_expenses r
    JOIN categories c ON r.category_id = c.id
    WHERE r.is_active = 1
    ORDER BY r.billing_day
  `).all();

  const upcoming = actives.filter(item => {
    const tag = `[고정지출] ${item.name}`;
    return item.billing_day > todayDay && !existingMemos.includes(tag);
  });

  res.json({ success: true, data: upcoming });
});

module.exports = router;
