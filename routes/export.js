const express = require('express');
const XLSX = require('xlsx');
const db = require('../config/db');
const { verifyToken } = require('../middleware/auth');
const { generateDocx } = require('../services/docx-report');
const router = express.Router();

const QUESTIONS = [
  'Bidang kerja sama Universitas Pamulang memfasilitasi dengan baik',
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

// Stats
router.get('/stats', verifyToken, (req, res) => {
  const { semester } = req.query;
  const rows = db.getAll(semester || undefined);
  const total = rows.length;
  if (!total) return res.json({ total: 0, avg: 0, byInstansi: [], questions: [], distribution: [] });

  let sumAll = 0;
  const instansiMap = {};
  for (const r of rows) {
    let sum = 0, cnt = 0;
    for (let i = 1; i <= 10; i++) { const v = r[`q${i}`]; if (v) { sum += v; cnt++; } }
    const avg = cnt ? sum / cnt : 0;
    sumAll += avg;
    if (!instansiMap[r.nama_instansi]) instansiMap[r.nama_instansi] = { total: 0, sum: 0 };
    instansiMap[r.nama_instansi].total++;
    instansiMap[r.nama_instansi].sum += avg;
  }

  // Per-question averages
  const questions = QUESTIONS.map((q, idx) => {
    const n = idx + 1;
    const vals = [];
    rows.forEach(r => { const v = r[`q${n}`]; if (v && !isNaN(v)) vals.push(+v); });
    const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    return { id: n, label: `Q${n}`, question: q, avg: +avg.toFixed(2), count: vals.length };
  });

  // Distribution (1-5)
  const dist = [0, 0, 0, 0, 0];
  rows.forEach(r => {
    for (let i = 1; i <= 10; i++) { const v = r[`q${i}`]; if (v) { const round = Math.round(v); if (round >= 1 && round <= 5) dist[round - 1]++; } }
  });

  // Tingkatan distribution
  const tingkatanMap = {};
  rows.forEach(r => { const t = r.tingkatan_instansi || 'Lainnya'; tingkatanMap[t] = (tingkatanMap[t] || 0) + 1; });

  const byInstansi = Object.entries(instansiMap).map(([name, d]) => ({
    name, count: d.total, avg: +(d.sum / d.total).toFixed(2)
  }));

  res.json({
    total,
    avg: +(sumAll / total).toFixed(2),
    byInstansi,
    questions,
    distribution: dist,
    tingkatan: Object.entries(tingkatanMap).map(([name, count]) => ({ name, count }))
  });
});

// Export to Excel
router.get('/excel', verifyToken, (req, res) => {
  const { semester } = req.query;
  const rows = db.getAll(semester || undefined);
  if (!rows.length) return res.status(404).json({ error: 'Tidak ada data' });

  const wb = XLSX.utils.book_new();
  const data = rows.map((r, i) => ({
    No: i + 1,
    Timestamp: r.timestamp,
    Semester: r.semester,
    'Nama Instansi': r.nama_instansi,
    'Tingkatan': r.tingkatan_instansi,
    'Alamat': r.alamat_instansi,
    'Responden': r.nama_responden,
    'Jabatan': r.jabatan_instansi,
    'Deskripsi': r.deskripsi_kerja_sama,
    'Email': r.email,
    Q1: r.q1, Q2: r.q2, Q3: r.q3, Q4: r.q4, Q5: r.q5,
    Q6: r.q6, Q7: r.q7, Q8: r.q8, Q9: r.q9, Q10: r.q10,
  }));
  const ws = XLSX.utils.json_to_sheet(data);
  XLSX.utils.book_append_sheet(wb, ws, 'Data Survey');

  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Disposition', `attachment; filename="survey_export.xlsx"`);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

// Export to Word
router.get('/word', verifyToken, async (req, res) => {
  const { semester } = req.query;
  const rows = db.getAll(semester || undefined);
  if (!rows.length) return res.status(404).json({ error: 'Tidak ada data' });

  try {
    const buf = await generateDocx(rows, semester || 'Semua Semester');
    res.setHeader('Content-Disposition', `attachment; filename="survey_laporan.docx"`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.send(buf);
  } catch (e) {
    res.status(500).json({ error: 'Gagal generate Word: ' + e.message });
  }
});

// Import from Excel
router.post('/import', verifyToken, (req, res) => {
  const multer = require('multer');
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
  upload.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ error: 'Gagal upload: ' + err.message });
    if (!req.file) return res.status(400).json({ error: 'Tidak ada file' });

    try {
      const wb = XLSX.read(req.file.buffer, { type: 'buffer' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws);

      const records = rows.map(r => ({
        timestamp: r.Timestamp || r.timestamp || '',
        semester: r.Semester || r.semester || db.getActiveSemester(),
        nama_instansi: r['Nama Instansi'] || r.nama_instansi || '',
        tingkatan_instansi: r.Tingkatan || r.tingkatan_instansi || '',
        alamat_instansi: r.Alamat || r.alamat_instansi || '',
        nama_responden: r.Responden || r.nama_responden || '',
        jabatan_instansi: r.Jabatan || r.jabatan_instansi || '',
        deskripsi_kerja_sama: r.Deskripsi || r.deskripsi_kerja_sama || '',
        email: r.Email || r.email || '',
        q1: r.Q1 || r.q1 || 0, q2: r.Q2 || r.q2 || 0,
        q3: r.Q3 || r.q3 || 0, q4: r.Q4 || r.q4 || 0,
        q5: r.Q5 || r.q5 || 0, q6: r.Q6 || r.q6 || 0,
        q7: r.Q7 || r.q7 || 0, q8: r.Q8 || r.q8 || 0,
        q9: r.Q9 || r.q9 || 0, q10: r.Q10 || r.q10 || 0,
      }));

      const imported = db.bulkInsert(records);
      res.json({ success: true, imported });
    } catch (e) {
      res.status(400).json({ error: 'Gagal parse Excel: ' + e.message });
    }
  });
});

// Semester management
router.get('/semesters', verifyToken, (req, res) => {
  res.json({ active: db.getActiveSemester(), semesters: db.getSemesters() });
});

router.post('/semesters/active', verifyToken, (req, res) => {
  const { semester } = req.body;
  if (!semester) return res.status(400).json({ error: 'Semester wajib diisi' });
  db.setActiveSemester(semester);
  res.json({ success: true });
});

router.post('/semesters/add', verifyToken, (req, res) => {
  const { semester } = req.body;
  if (!semester) return res.status(400).json({ error: 'Semester wajib diisi' });
  const list = db.getSemesters();
  if (!list.includes(semester)) {
    list.push(semester);
    db.setSemesters(list);
  }
  res.json({ success: true, semesters: list });
});

router.delete('/semesters/:name', verifyToken, (req, res) => {
  const name = decodeURIComponent(req.params.name);
  let list = db.getSemesters();
  list = list.filter(s => s !== name);
  db.setSemesters(list);
  res.json({ success: true });
});

router.put('/semesters', verifyToken, (req, res) => {
  const { oldName, newName } = req.body;
  if (!oldName || !newName) return res.status(400).json({ error: 'Nama lama & baru wajib diisi' });
  let list = db.getSemesters();
  const idx = list.indexOf(oldName);
  if (idx === -1) return res.status(404).json({ error: 'Semester tidak ditemukan' });
  list[idx] = newName;
  db.setSemesters(list);
  if (db.getActiveSemester() === oldName) db.setActiveSemester(newName);
  // Update survey records semester
  const rows = db.getAll(oldName);
  rows.forEach(r => { db.updateById(r.id, { semester: newName }); });
  res.json({ success: true });
});

module.exports = router;
