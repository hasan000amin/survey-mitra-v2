const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const SECRET = process.env.JWT_SECRET || 'survey_mitra_secret';
const router = express.Router();

const ADMIN_USER = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASSWORD || 'admin123';
let hashedPass;

function initHash() {
  hashedPass = bcrypt.hashSync(ADMIN_PASS, 10);
}

router.post('/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username & password wajib diisi' });
  }
  if (username !== ADMIN_USER || !bcrypt.compareSync(password, hashedPass || bcrypt.hashSync(ADMIN_PASS, 10))) {
    return res.status(401).json({ error: 'Username atau password salah' });
  }
  const token = jwt.sign({ username, role: 'admin' }, SECRET, { expiresIn: '24h' });
  res.json({ success: true, token, role: 'admin' });
});

module.exports = { router, initHash };
