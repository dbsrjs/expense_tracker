const express = require('express');
const router = express.Router();
const db = require('../db/database');

// 카테고리 목록 조회
router.get('/', (req, res) => {
  const { type } = req.query;
  let stmt;
  if (type) {
    stmt = db.prepare('SELECT * FROM categories WHERE type = ? ORDER BY sort_order');
    return res.json({ success: true, data: stmt.all(type) });
  }
  stmt = db.prepare('SELECT * FROM categories ORDER BY type, sort_order');
  res.json({ success: true, data: stmt.all() });
});

// 카테고리 추가
router.post('/', (req, res) => {
  const { name, type, icon } = req.body;
  if (!name || !type) {
    return res.status(400).json({ success: false, error: '카테고리명과 타입은 필수입니다.' });
  }
  if (!['income', 'expense'].includes(type)) {
    return res.status(400).json({ success: false, error: '타입은 income 또는 expense여야 합니다.' });
  }
  try {
    const stmt = db.prepare(
      'INSERT INTO categories (name, type, icon, sort_order, is_default) VALUES (?, ?, ?, (SELECT COALESCE(MAX(sort_order),0)+1 FROM categories WHERE type = ?), 0)'
    );
    const result = stmt.run(name, type, icon || '📌', type);
    res.json({ success: true, data: { id: result.lastInsertRowid, name, type, icon: icon || '📌' } });
  } catch (e) {
    if (e.message.includes('UNIQUE')) {
      return res.status(400).json({ success: false, error: '이미 존재하는 카테고리명입니다.' });
    }
    res.status(500).json({ success: false, error: '카테고리 추가에 실패했습니다.' });
  }
});

// 카테고리 삭제
router.delete('/:id', (req, res) => {
  const cat = db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id);
  if (!cat) return res.status(404).json({ success: false, error: '카테고리를 찾을 수 없습니다.' });
  if (cat.is_default) return res.status(400).json({ success: false, error: '기본 카테고리는 삭제할 수 없습니다.' });

  const used = db.prepare('SELECT COUNT(*) as cnt FROM transactions WHERE category_id = ?').get(req.params.id);
  if (used.cnt > 0) return res.status(400).json({ success: false, error: '사용 중인 카테고리는 삭제할 수 없습니다.' });

  db.prepare('DELETE FROM categories WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
