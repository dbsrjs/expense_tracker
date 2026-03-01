const express = require('express');
const router = express.Router();
const db = require('../db/database');

// 거래 목록 조회
router.get('/', (req, res) => {
  const { year_month, type, category_id, page = 1, limit = 50 } = req.query;
  if (!year_month) {
    return res.status(400).json({ success: false, error: 'year_month 파라미터가 필요합니다.' });
  }

  let where = "WHERE substr(t.date, 1, 7) = ?";
  const params = [year_month];

  if (type) {
    where += " AND t.type = ?";
    params.push(type);
  }
  if (category_id) {
    where += " AND t.category_id = ?";
    params.push(category_id);
  }

  const countStmt = db.prepare(`SELECT COUNT(*) as total FROM transactions t ${where}`);
  const total = countStmt.get(...params).total;

  const offset = (parseInt(page) - 1) * parseInt(limit);
  const dataStmt = db.prepare(`
    SELECT t.*, c.name as category_name, c.icon as category_icon
    FROM transactions t
    JOIN categories c ON t.category_id = c.id
    ${where}
    ORDER BY t.date DESC, t.created_at DESC
    LIMIT ? OFFSET ?
  `);

  const transactions = dataStmt.all(...params, parseInt(limit), offset);
  res.json({
    success: true,
    data: {
      transactions,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / parseInt(limit))
      }
    }
  });
});

// 거래 단건 조회
router.get('/:id', (req, res) => {
  const stmt = db.prepare(`
    SELECT t.*, c.name as category_name, c.icon as category_icon
    FROM transactions t
    JOIN categories c ON t.category_id = c.id
    WHERE t.id = ?
  `);
  const transaction = stmt.get(req.params.id);
  if (!transaction) return res.status(404).json({ success: false, error: '거래를 찾을 수 없습니다.' });
  res.json({ success: true, data: transaction });
});

// 거래 생성
router.post('/', (req, res) => {
  const { type, amount, category_id, date, memo } = req.body;

  if (!type || !amount || !category_id || !date) {
    return res.status(400).json({ success: false, error: '타입, 금액, 카테고리, 날짜는 필수입니다.' });
  }
  if (!['income', 'expense'].includes(type)) {
    return res.status(400).json({ success: false, error: '타입은 income 또는 expense여야 합니다.' });
  }
  if (parseInt(amount) <= 0) {
    return res.status(400).json({ success: false, error: '금액은 0보다 커야 합니다.' });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ success: false, error: '날짜 형식이 올바르지 않습니다. (YYYY-MM-DD)' });
  }

  const stmt = db.prepare(
    'INSERT INTO transactions (type, amount, category_id, date, memo) VALUES (?, ?, ?, ?, ?)'
  );
  const result = stmt.run(type, parseInt(amount), category_id, date, memo || '');

  const created = db.prepare(`
    SELECT t.*, c.name as category_name, c.icon as category_icon
    FROM transactions t JOIN categories c ON t.category_id = c.id
    WHERE t.id = ?
  `).get(result.lastInsertRowid);

  res.json({ success: true, data: created });
});

// 거래 수정
router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM transactions WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ success: false, error: '거래를 찾을 수 없습니다.' });

  const { type, amount, category_id, date, memo } = req.body;

  if (type && !['income', 'expense'].includes(type)) {
    return res.status(400).json({ success: false, error: '타입은 income 또는 expense여야 합니다.' });
  }
  if (amount && parseInt(amount) <= 0) {
    return res.status(400).json({ success: false, error: '금액은 0보다 커야 합니다.' });
  }
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ success: false, error: '날짜 형식이 올바르지 않습니다. (YYYY-MM-DD)' });
  }

  const stmt = db.prepare(`
    UPDATE transactions SET
      type = ?, amount = ?, category_id = ?, date = ?, memo = ?,
      updated_at = datetime('now', 'localtime')
    WHERE id = ?
  `);
  stmt.run(
    type || existing.type,
    parseInt(amount) || existing.amount,
    category_id || existing.category_id,
    date || existing.date,
    memo !== undefined ? memo : existing.memo,
    req.params.id
  );

  const updated = db.prepare(`
    SELECT t.*, c.name as category_name, c.icon as category_icon
    FROM transactions t JOIN categories c ON t.category_id = c.id
    WHERE t.id = ?
  `).get(req.params.id);

  res.json({ success: true, data: updated });
});

// 거래 삭제
router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM transactions WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ success: false, error: '거래를 찾을 수 없습니다.' });

  db.prepare('DELETE FROM transactions WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
