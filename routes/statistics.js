const express = require('express');
const router = express.Router();
const db = require('../db/database');

// 월별 요약
router.get('/monthly-summary', (req, res) => {
  const { year_month } = req.query;
  if (!year_month) return res.status(400).json({ success: false, error: 'year_month 필요' });

  const rows = db.prepare(`
    SELECT type, COALESCE(SUM(amount), 0) as total, COUNT(*) as count
    FROM transactions
    WHERE substr(date, 1, 7) = ?
    GROUP BY type
  `).all(year_month);

  const income = rows.find(r => r.type === 'income');
  const expense = rows.find(r => r.type === 'expense');

  res.json({
    success: true,
    data: {
      yearMonth: year_month,
      totalIncome: income ? income.total : 0,
      totalExpense: expense ? expense.total : 0,
      balance: (income ? income.total : 0) - (expense ? expense.total : 0),
      transactionCount: (income ? income.count : 0) + (expense ? expense.count : 0)
    }
  });
});

// 카테고리별 비중
router.get('/category-breakdown', (req, res) => {
  const { year_month, type = 'expense' } = req.query;
  if (!year_month) return res.status(400).json({ success: false, error: 'year_month 필요' });

  const rows = db.prepare(`
    SELECT t.category_id, c.name, c.icon, SUM(t.amount) as amount, COUNT(*) as count
    FROM transactions t
    JOIN categories c ON t.category_id = c.id
    WHERE substr(t.date, 1, 7) = ? AND t.type = ?
    GROUP BY t.category_id
    ORDER BY amount DESC
  `).all(year_month, type);

  const total = rows.reduce((sum, r) => sum + r.amount, 0);

  res.json({
    success: true,
    data: {
      type,
      yearMonth: year_month,
      total,
      categories: rows.map(r => ({
        categoryId: r.category_id,
        name: r.name,
        icon: r.icon,
        amount: r.amount,
        percentage: total > 0 ? Math.round((r.amount / total) * 1000) / 10 : 0,
        count: r.count
      }))
    }
  });
});

// 일별 추이
router.get('/daily-trend', (req, res) => {
  const { year_month } = req.query;
  if (!year_month) return res.status(400).json({ success: false, error: 'year_month 필요' });

  const rows = db.prepare(`
    SELECT date, type, SUM(amount) as total
    FROM transactions
    WHERE substr(date, 1, 7) = ?
    GROUP BY date, type
    ORDER BY date
  `).all(year_month);

  // 해당 월의 모든 날짜 생성
  const [year, month] = year_month.split('-').map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  const days = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year_month}-${String(d).padStart(2, '0')}`;
    const dayIncome = rows.find(r => r.date === dateStr && r.type === 'income');
    const dayExpense = rows.find(r => r.date === dateStr && r.type === 'expense');
    days.push({
      date: dateStr,
      day: d,
      income: dayIncome ? dayIncome.total : 0,
      expense: dayExpense ? dayExpense.total : 0
    });
  }

  res.json({ success: true, data: days });
});

// 연간 월별 추이
router.get('/monthly-trend', (req, res) => {
  const { year } = req.query;
  if (!year) return res.status(400).json({ success: false, error: 'year 필요' });

  const rows = db.prepare(`
    SELECT substr(date, 1, 7) as month, type, SUM(amount) as total
    FROM transactions
    WHERE substr(date, 1, 4) = ?
    GROUP BY month, type
    ORDER BY month
  `).all(year);

  const months = [];
  for (let m = 1; m <= 12; m++) {
    const monthStr = `${year}-${String(m).padStart(2, '0')}`;
    const inc = rows.find(r => r.month === monthStr && r.type === 'income');
    const exp = rows.find(r => r.month === monthStr && r.type === 'expense');
    months.push({
      month: monthStr,
      income: inc ? inc.total : 0,
      expense: exp ? exp.total : 0
    });
  }

  res.json({ success: true, data: months });
});

// 예산 알림
router.get('/budget-alerts', (req, res) => {
  const { year_month } = req.query;
  if (!year_month) return res.status(400).json({ success: false, error: 'year_month 필요' });

  const alerts = db.prepare(`
    SELECT * FROM (
      SELECT b.*, c.name as category_name, c.icon as category_icon,
        COALESCE((
          SELECT SUM(t.amount) FROM transactions t
          WHERE t.category_id = b.category_id AND t.type = 'expense' AND substr(t.date, 1, 7) = b.year_month
        ), 0) as spent
      FROM budgets b
      JOIN categories c ON b.category_id = c.id
      WHERE b.year_month = ? AND b.category_id IS NOT NULL
    ) sub
    WHERE spent >= amount * 0.8
    ORDER BY (CAST(spent AS REAL) / amount) DESC
  `).all(year_month);

  // 전체 예산 알림
  const totalBudget = db.prepare(
    'SELECT * FROM budgets WHERE category_id IS NULL AND year_month = ?'
  ).get(year_month);

  let totalAlert = null;
  if (totalBudget) {
    const totalSpent = db.prepare(
      "SELECT COALESCE(SUM(amount), 0) as spent FROM transactions WHERE type = 'expense' AND substr(date, 1, 7) = ?"
    ).get(year_month).spent;
    const pct = totalBudget.amount > 0 ? (totalSpent / totalBudget.amount) * 100 : 0;
    if (pct >= 80) {
      totalAlert = {
        type: 'total',
        amount: totalBudget.amount,
        spent: totalSpent,
        percentage: Math.round(pct * 10) / 10
      };
    }
  }

  res.json({
    success: true,
    data: {
      totalAlert,
      categoryAlerts: alerts.map(a => ({
        category_name: a.category_name,
        category_icon: a.category_icon,
        amount: a.amount,
        spent: a.spent,
        percentage: Math.round((a.spent / a.amount) * 1000) / 10
      }))
    }
  });
});

module.exports = router;
