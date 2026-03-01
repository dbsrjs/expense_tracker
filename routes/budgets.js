const express = require('express');
const router = express.Router();
const db = require('../db/database');

// 예산 조회 (사용현황 포함)
router.get('/', (req, res) => {
  const { year_month } = req.query;
  if (!year_month) {
    return res.status(400).json({ success: false, error: 'year_month 파라미터가 필요합니다.' });
  }

  // 전체 예산
  const totalBudget = db.prepare(
    'SELECT * FROM budgets WHERE category_id IS NULL AND year_month = ?'
  ).get(year_month);

  const totalSpent = db.prepare(
    "SELECT COALESCE(SUM(amount), 0) as spent FROM transactions WHERE type = 'expense' AND substr(date, 1, 7) = ?"
  ).get(year_month).spent;

  // 카테고리별 예산
  const categoryBudgets = db.prepare(`
    SELECT b.*, c.name as category_name, c.icon as category_icon,
      COALESCE((
        SELECT SUM(t.amount) FROM transactions t
        WHERE t.category_id = b.category_id AND t.type = 'expense' AND substr(t.date, 1, 7) = b.year_month
      ), 0) as spent
    FROM budgets b
    JOIN categories c ON b.category_id = c.id
    WHERE b.year_month = ? AND b.category_id IS NOT NULL
    ORDER BY c.sort_order
  `).all(year_month);

  const totalBudgetData = totalBudget ? {
    id: totalBudget.id,
    amount: totalBudget.amount,
    spent: totalSpent,
    remaining: totalBudget.amount - totalSpent,
    percentage: totalBudget.amount > 0 ? Math.round((totalSpent / totalBudget.amount) * 1000) / 10 : 0
  } : null;

  const categoryBudgetsData = categoryBudgets.map(b => ({
    id: b.id,
    category_id: b.category_id,
    category_name: b.category_name,
    category_icon: b.category_icon,
    amount: b.amount,
    spent: b.spent,
    remaining: b.amount - b.spent,
    percentage: b.amount > 0 ? Math.round((b.spent / b.amount) * 1000) / 10 : 0,
    isOver: b.spent > b.amount
  }));

  res.json({
    success: true,
    data: { totalBudget: totalBudgetData, categoryBudgets: categoryBudgetsData }
  });
});

// 예산 생성/수정 (upsert)
router.post('/', (req, res) => {
  const { category_id, year_month, amount } = req.body;
  if (!year_month || !amount) {
    return res.status(400).json({ success: false, error: 'year_month와 amount는 필수입니다.' });
  }
  if (parseInt(amount) <= 0) {
    return res.status(400).json({ success: false, error: '예산 금액은 0보다 커야 합니다.' });
  }

  const stmt = db.prepare(`
    INSERT INTO budgets (category_id, year_month, amount)
    VALUES (?, ?, ?)
    ON CONFLICT(category_id, year_month)
    DO UPDATE SET amount = ?, updated_at = datetime('now', 'localtime')
  `);
  const catId = category_id === undefined || category_id === null ? null : category_id;
  stmt.run(catId, year_month, parseInt(amount), parseInt(amount));

  res.json({ success: true });
});

// 예산 삭제
router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM budgets WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ success: false, error: '예산을 찾을 수 없습니다.' });

  db.prepare('DELETE FROM budgets WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
