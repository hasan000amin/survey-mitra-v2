require('dotenv').config();
const express = require('express');
const path = require('path');
const cors = require('cors');
const db = require('./config/db');
const { router: authRouter, initHash } = require('./routes/auth');

db.init();
initHash();

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api', authRouter);
app.use('/api/surveys', require('./routes/survey'));
app.use('/api', require('./routes/export'));

// SPA fallback
app.get('/login', (req, res) => res.sendFile(path.join(__dirname, 'public', 'login.html')));
app.get(['/app', '/app/*'], (req, res) => res.sendFile(path.join(__dirname, 'public', 'app.html')));

const PORT = process.env.PORT || 3002;
app.listen(PORT, () => {
  const total = db.count();
  console.log('='.repeat(45));
  console.log('  SURVEY MITRA v2 🚀');
  console.log('  PORT: ' + PORT);
  console.log('  http://localhost:' + PORT);
  console.log('  DB: SQLite (' + total + ' records)');
  console.log('='.repeat(45));
});
