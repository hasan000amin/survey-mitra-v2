const express = require('express');
const db = require('../config/db');
const { verifyToken } = require('../middleware/auth');
const router = express.Router();

const QUESTIONS = [
  'Bidang kerja sama Universitas Pamulang memfasilitasi dengan baik dalam usaha untuk menjalin kerja sama',
  'Komunikasi yang terjalin dengan Universitas Pamulang',
  'Kerja sama dengan Universitas Pamulang berjalan sesuai harapan',
  'Manfaat yang diterima dari kerja sama yang terjalin',
  'Implementasi kerja sama sesuai Perjanjian Kerja sama',
  'SDM Universitas Pamulang sesuai keahlian yang diharapkan',
  'Efektivitas pelaksanaan kerjasama',
  'Efisiensi pelaksanaan kerjasama',
  'Hasil kerjasama',
  'Keberlanjutan kerja sama'
];

// Public: get questions
router.get('/questions', (req, res) => {
  res.json(QUESTIONS.map((q, i) => ({ id: i + 1, text: q })));
});

// Public: submit survey
router.post('/', (req, res) => {
  const data = req.body;
  if (!data.nama_instansi || !data.nama_responden) {
    return res.status(400).json({ error: 'Nama instansi & responden wajib diisi' });
  }
  const activeSemester = db.getActiveSemester();
  data.semester = activeSemester;
  const id = db.insert(data);
  res.json({ success: true, id });
});

// Admin: list all surveys
router.get('/', verifyToken, (req, res) => {
  const { semester } = req.query;
  const rows = db.getAll(semester || undefined);
  res.json(rows);
});

// Admin: get single survey
router.get('/:id', verifyToken, (req, res) => {
  const row = db.getById(parseInt(req.params.id));
  if (!row) return res.status(404).json({ error: 'Data tidak ditemukan' });
  res.json(row);
});

// Admin: edit survey
router.put('/:id', verifyToken, (req, res) => {
  const ok = db.updateById(parseInt(req.params.id), req.body);
  if (!ok) return res.status(400).json({ error: 'Gagal update' });
  res.json({ success: true });
});

// Admin: delete survey
router.delete('/:id', verifyToken, (req, res) => {
  const ok = db.deleteById(parseInt(req.params.id));
  if (!ok) return res.status(404).json({ error: 'Data tidak ditemukan' });
  res.json({ success: true });
});

module.exports = router;
