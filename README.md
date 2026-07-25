# Survey Kepuasan Mitra v2

Sistem survei kepuasan mitra Universitas Pamulang — survei online, dashboard admin dengan analitik, export Excel & Word.

## Tech Stack

- **Backend**: Express.js + better-sqlite3
- **Frontend**: Tailwind CSS (dark theme) + Chart.js + Tabulator
- **Export**: docx v9 + PizZip + xlsx
- **Auth**: JWT

## Fitur

- **Survei Online** — form 10 pertanyaan penilaian 1-5, floating toast notifikasi
- **Dashboard Admin** — Tabulator DataTable dengan sort/filter/pagination
- **Analitik** — grafik bar, doughnut, radar (Chart.js) + detail per aspek dengan progress bar & bintang
- **Semester** — CRUD semester, set active, rename
- **Export** — Excel (.xlsx) + Word (.docx) dengan cover, grafik, tabel analisis, peringkat, data responden
- **Import** — bulk import dari file Excel
- **Responsive** — mobile-first design

## Setup

```bash
npm install
node app.js
```

- **Port**: 3001
- **URL**: http://localhost:3001
- **Admin**: http://localhost:3001/login
- **Default admin**: `admin` / `admin123`

## Struktur

```
survey-mitra-v2/
├── app.js                 # Express entry point
├── config/db.js           # SQLite CRUD
├── middleware/auth.js      # JWT middleware
├── routes/
│   ├── auth.js            # Login
│   ├── survey.js          # CRUD survei
│   └── export.js          # Excel/Word/stats/semester API
├── services/
│   └── docx-report.js     # Word report generator
├── chart-renderer.js      # QuickChart.io chart images
└── public/
    ├── index.html          # Form survei
    ├── login.html          # Admin login
    └── app.html            # Dashboard admin
```

## License

MIT
