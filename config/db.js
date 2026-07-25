const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, '..', 'data', 'survey.db');

let db;

function init() {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS surveys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp TEXT DEFAULT (datetime('now','localtime')),
      semester TEXT DEFAULT '',
      nama_instansi TEXT DEFAULT '',
      tingkatan_instansi TEXT DEFAULT '',
      alamat_instansi TEXT DEFAULT '',
      nama_responden TEXT DEFAULT '',
      jabatan_instansi TEXT DEFAULT '',
      deskripsi_kerja_sama TEXT DEFAULT '',
      email TEXT DEFAULT '',
      telp_instansi TEXT DEFAULT '',
      telp_responden TEXT DEFAULT '',
      q1 INTEGER DEFAULT 0, q2 INTEGER DEFAULT 0, q3 INTEGER DEFAULT 0,
      q4 INTEGER DEFAULT 0, q5 INTEGER DEFAULT 0, q6 INTEGER DEFAULT 0,
      q7 INTEGER DEFAULT 0, q8 INTEGER DEFAULT 0, q9 INTEGER DEFAULT 0,
      q10 INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT DEFAULT ''
    );
  `);

  // Default settings
  const hasSettings = db.prepare('SELECT COUNT(*) as c FROM settings').get();
  if (hasSettings.c === 0) {
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run('activeSemester', 'Genap 2025-2026');
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run('semesters', JSON.stringify(['Genap 2025-2026']));
  }

  return db;
}

function getDb() {
  if (!db) init();
  return db;
}

// CRUD
function getAll(semester) {
  if (semester) {
    return getDb().prepare('SELECT * FROM surveys WHERE semester = ? ORDER BY id DESC').all(semester);
  }
  return getDb().prepare('SELECT * FROM surveys ORDER BY id DESC').all();
}

function getById(id) {
  return getDb().prepare('SELECT * FROM surveys WHERE id = ?').get(id);
}

function insert(data) {
  const stmt = getDb().prepare(`
    INSERT INTO surveys (timestamp, semester, nama_instansi, tingkatan_instansi, alamat_instansi,
      nama_responden, jabatan_instansi, deskripsi_kerja_sama, email, telp_instansi, telp_responden,
      q1, q2, q3, q4, q5, q6, q7, q8, q9, q10)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const r = stmt.run(
    data.timestamp || new Date().toISOString().slice(0, 19).replace('T', ' '),
    data.semester || '', data.nama_instansi || '', data.tingkatan_instansi || '',
    data.alamat_instansi || '', data.nama_responden || '', data.jabatan_instansi || '',
    data.deskripsi_kerja_sama || '', data.email || '', data.telp_instansi || '',
    data.telp_responden || '',
    data.q1||0, data.q2||0, data.q3||0, data.q4||0, data.q5||0,
    data.q6||0, data.q7||0, data.q8||0, data.q9||0, data.q10||0
  );
  return r.lastInsertRowid;
}

function updateById(id, data) {
  const fields = [];
  const values = [];
  const map = {
    semester:'semester', nama_instansi:'nama_instansi', tingkatan_instansi:'tingkatan_instansi',
    alamat_instansi:'alamat_instansi', nama_responden:'nama_responden', jabatan_instansi:'jabatan_instansi',
    deskripsi_kerja_sama:'deskripsi_kerja_sama', email:'email', telp_instansi:'telp_instansi',
    telp_responden:'telp_responden',
    q1:'q1', q2:'q2', q3:'q3', q4:'q4', q5:'q5',
    q6:'q6', q7:'q7', q8:'q8', q9:'q9', q10:'q10'
  };
  for (const [key, col] of Object.entries(map)) {
    if (data[key] !== undefined) {
      fields.push(`${col} = ?`);
      values.push(data[key]);
    }
  }
  if (!fields.length) return false;
  values.push(id);
  return getDb().prepare(`UPDATE surveys SET ${fields.join(', ')} WHERE id = ?`).run(...values).changes > 0;
}

function deleteById(id) {
  return getDb().prepare('DELETE FROM surveys WHERE id = ?').run(id).changes > 0;
}

function count(semester) {
  if (semester) return getDb().prepare('SELECT COUNT(*) as c FROM surveys WHERE semester = ?').get(semester).c;
  return getDb().prepare('SELECT COUNT(*) as c FROM surveys').get().c;
}

// Settings
function getSetting(key) {
  const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : null;
}

function setSetting(key, value) {
  getDb().prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, value);
}

function getActiveSemester() {
  return getSetting('activeSemester') || '';
}

function getSemesters() {
  try { return JSON.parse(getSetting('semesters') || '[]'); }
  catch { return []; }
}

function setActiveSemester(sem) {
  setSetting('activeSemester', sem);
}

function setSemesters(list) {
  setSetting('semesters', JSON.stringify(list));
}

// Bulk insert
function bulkInsert(records) {
  const stmt = getDb().prepare(`
    INSERT INTO surveys (timestamp, semester, nama_instansi, tingkatan_instansi, alamat_instansi,
      nama_responden, jabatan_instansi, deskripsi_kerja_sama, email, telp_instansi, telp_responden,
      q1, q2, q3, q4, q5, q6, q7, q8, q9, q10)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const tx = getDb().transaction((items) => {
    let count = 0;
    for (const data of items) {
      stmt.run(
        data.timestamp || '', data.semester || '', data.nama_instansi || '',
        data.tingkatan_instansi || '', data.alamat_instansi || '',
        data.nama_responden || '', data.jabatan_instansi || '',
        data.deskripsi_kerja_sama || '', data.email || '',
        data.telp_instansi || '', data.telp_responden || '',
        data.q1||0, data.q2||0, data.q3||0, data.q4||0, data.q5||0,
        data.q6||0, data.q7||0, data.q8||0, data.q9||0, data.q10||0
      );
      count++;
    }
    return count;
  });
  return tx(records);
}

function deleteAll() {
  return getDb().prepare('DELETE FROM surveys').run().changes;
}

module.exports = {
  init, getDb, getAll, getById, insert, updateById, deleteById, count,
  getSetting, setSetting, getActiveSemester, getSemesters, setActiveSemester, setSemesters,
  bulkInsert, deleteAll
};
