const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, ImageRun } = require('docx');
const PizZip = require('pizzip');
const { barChartPNG, doughnutChartPNG, lineChartPNG } = require('../chart-renderer');

const C = { navy: '1B2A4A', blue: '2C5F8A', gold: 'C9A84C', green: '059669', red: 'DC2626', orange: 'E67E22', yellow: 'F1C40F', gray: '7F8C8D', white: 'FFFFFF', bg: 'F8F9FA', lg: 'E9ECEF' };

const QUESTIONS = [
  'Bidang kerja sama Universitas Pamulang memfasilitasi dengan baik',
  'Komunikasi yang terjalin dengan Universitas Pamulang',
  'Kerja sama dengan Universitas Pamulang berjalan sesuai harapan',
  'Manfaat yang diterima dari kerja sama yang terjalin',
  'Implementasi kerja sama sesuai Perjanjian Kerja sama',
  'SDM Universitas Pamulang sesuai keahlian yang diharapkan',
  'Efektivitas pelaksanaan kerjasama dengan Universitas Pamulang',
  'Efisiensi pelaksanaan kerjasama dengan Universitas Pamulang',
  'Hasil kerjasama dengan Universitas Pamulang',
  'Keberlanjutan Kerja sama dengan Universitas Pamulang'
];

function parseChart(data) {
  return QUESTIONS.map((q, i) => {
    const n = i + 1;
    const vals = [];
    data.forEach(r => { const v = r[`q${n}`]; if (v && !isNaN(v)) vals.push(+v); });
    const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    const dist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    vals.forEach(v => { const r = Math.round(v); if (r in dist) dist[r]++; });
    return { question: `${n}. ${q}`, avg: +avg.toFixed(2), dist, total: vals.length };
  });
}

function sc(s) { return s >= 4.5 ? C.green : s >= 4.0 ? C.blue : s >= 3.5 ? C.yellow : s >= 3.0 ? C.orange : C.red; }
function starStr(s) { return '★'.repeat(Math.round(s)) + '☆'.repeat(5 - Math.round(s)); }
function barStr(s, len = 10) { const fill = Math.round((s / 5) * len); return '█'.repeat(fill) + '░'.repeat(len - fill); }

function ip(s) {
  if (s >= 4.5) return { l: 'SANGAT BAIK', d: 'Mitra sangat puas dengan seluruh aspek kerja sama.' };
  if (s >= 4.0) return { l: 'BAIK', d: 'Mitra puas dengan kerja sama yang terjalin.' };
  if (s >= 3.0) return { l: 'CUKUP', d: 'Mitra cukup puas, beberapa aspek perlu perbaikan.' };
  return { l: 'KURANG', d: 'Diperlukan evaluasi menyeluruh.' };
}

function hCell(t, w) {
  return new TableCell({
    width: { size: w, type: WidthType.PERCENTAGE },
    shading: { type: 'solid', color: C.white, fill: C.navy },
    children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: t, bold: true, size: 18, color: C.white, font: 'Arial' })] })]
  });
}

function dCell(t, w, opts = {}) {
  return new TableCell({
    width: { size: w, type: WidthType.PERCENTAGE },
    children: [new Paragraph({
      alignment: opts.center ? AlignmentType.CENTER : AlignmentType.LEFT,
      spacing: opts.spacing || {},
      children: Array.isArray(t) ? t : [new TextRun({ text: String(t), size: opts.size || 18, font: opts.font || 'Arial', bold: opts.bold, color: opts.color || '000000' })]
    })]
  });
}

async function generateDocx(rows, semester) {
  const total = rows.length;
  const chart = parseChart(rows);
  const overall = chart.length ? chart.reduce((a, c) => a + c.avg, 0) / chart.length : 0;
  const ipd = ip(overall);
  const sorted = [...chart].sort((a, b) => b.avg - a.avg);
  const sortedAsc = [...chart].sort((a, b) => a.avg - b.avg);

  // Fetch charts from QuickChart.io
  let barBuf = null, doughnutBuf = null, lineBuf = null;
  try {
    [barBuf, doughnutBuf, lineBuf] = await Promise.all([
      barChartPNG(chart, overall, total).catch(() => null),
      doughnutChartPNG(chart).catch(() => null),
      lineChartPNG(chart, overall).catch(() => null),
    ]);
  } catch (e) { /* charts optional */ }

  const children = [];

  // ═══ COVER ═══
  children.push(new Paragraph({ spacing: { before: 2000 } }));
  children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 50 }, children: [new TextRun({ text: 'LAPORAN SURVEI KEPUASAN MITRA', bold: true, size: 36, color: C.navy })] }));
  children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 50 }, children: [new TextRun({ text: 'Program Studi Sistem Komputer', size: 24, color: C.blue })] }));
  children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [new TextRun({ text: 'Universitas Pamulang Kampus Kota Serang', size: 22, color: C.gray })] }));
  children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 100 }, children: [new TextRun({ text: `Periode: ${semester || 'Semua Semester'}`, size: 20, color: C.gray, italics: true })] }));
  children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 100 }, children: [new TextRun({ text: `Total Responden: ${total}  |  Rata-rata: ${overall.toFixed(2)}/5.0  |  ${ipd.l}`, bold: true, size: 21, color: C.gold })] }));
  children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 500 }, children: [new TextRun({ text: `Diterbitkan: ${new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}`, size: 18, color: C.gray })] }));

  // ═══ RINGKASAN ═══
  children.push(new Paragraph({ children: [new TextRun({ text: '', size: 1 })], pageBreakBefore: true }));
  children.push(new Paragraph({ spacing: { before: 100, after: 100 }, children: [new TextRun({ text: 'RINGKASAN EKSEKUTIF', bold: true, size: 28, color: C.navy })] }));
  children.push(new Paragraph({ spacing: { after: 100 }, alignment: AlignmentType.JUSTIFIED, children: [
    new TextRun({ text: `Berdasarkan hasil survey dari ${total} mitra kerja sama Program Studi Sistem Komputer Universitas Pamulang Kampus Serang, diperoleh rata-rata tingkat kepuasan sebesar ${overall.toFixed(2)}/5.0 yang termasuk dalam kategori "${ipd.l}".`, size: 22 })
  ] }));
  children.push(new Paragraph({ spacing: { after: 150 }, alignment: AlignmentType.JUSTIFIED, children: [
    new TextRun({ text: ipd.d, size: 22, italics: true })
  ] }));

  // Metrics
  const metrics = [['Total Responden', String(total)], ['Rata-rata Kepuasan', overall.toFixed(2)], ['Tingkat Kepuasan', ipd.l], ['Jumlah Pertanyaan', '10']];
  for (const [l, v] of metrics) {
    children.push(new Paragraph({ spacing: { after: 25 }, children: [
      new TextRun({ text: `${l}:  `, bold: true, size: 21 }),
      new TextRun({ text: v, bold: true, size: 21, color: C.blue })
    ] }));
  }

  // ═══ CHARTS ═══
  if (barBuf) {
    children.push(new Paragraph({ children: [new TextRun({ text: '', size: 1 })], pageBreakBefore: true }));
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 30 }, children: [new TextRun({ text: 'GRAFIK NILAI PER ASPEK', bold: true, size: 24, color: C.navy })] }));
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 50 }, children: [new TextRun({ text: 'Rata-rata skor untuk masing-masing aspek penilaian', size: 18, italics: true, color: C.gray })] }));
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ data: barBuf, transformation: { width: 620, height: 380 } })] }));
  }

  if (doughnutBuf) {
    children.push(new Paragraph({ children: [new TextRun({ text: '', size: 1 })], pageBreakBefore: true }));
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 30 }, children: [new TextRun({ text: 'DISTRIBUSI KEPUASAN', bold: true, size: 24, color: C.navy })] }));
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 50 }, children: [new TextRun({ text: 'Sebaran jawaban responden berdasarkan tingkat kepuasan', size: 18, italics: true, color: C.gray })] }));
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ data: doughnutBuf, transformation: { width: 480, height: 370 } })] }));
  }

  if (lineBuf) {
    children.push(new Paragraph({ children: [new TextRun({ text: '', size: 1 })], pageBreakBefore: true }));
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 30 }, children: [new TextRun({ text: 'TREN NILAI PER ASPEK', bold: true, size: 24, color: C.navy })] }));
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 50 }, children: [new TextRun({ text: 'Fluktuasi nilai rata-rata antar aspek penilaian', size: 18, italics: true, color: C.gray })] }));
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ data: lineBuf, transformation: { width: 620, height: 380 } })] }));
  }

  // ═══ ANALYSIS TABLE ═══
  children.push(new Paragraph({ children: [new TextRun({ text: '', size: 1 })], pageBreakBefore: true }));
  children.push(new Paragraph({ spacing: { before: 100, after: 50 }, children: [new TextRun({ text: 'ANALISIS PER ASPEK', bold: true, size: 28, color: C.navy })] }));
  children.push(new Paragraph({ spacing: { after: 50 }, children: [new TextRun({ text: 'Penilaian 10 aspek kerja sama dengan skala 1–5', size: 20, italics: true, color: C.gray })] }));

  children.push(new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ tableHeader: true, children: [hCell('No', 6), hCell('Aspek Penilaian', 50), hCell('Skor', 10), hCell('Indikator', 34)] }),
      ...chart.map((q, i) => new TableRow({ children: [
        dCell(String(i + 1), 6, { center: true }),
        dCell(q.question.replace(/^\d+\.\s*/, ''), 50),
        dCell(q.avg.toFixed(2), 10, { center: true, bold: true, color: sc(q.avg), size: 20 }),
        dCell([
          new TextRun({ text: `${barStr(q.avg, 8)}  `, size: 16, font: 'Consolas' }),
          new TextRun({ text: starStr(q.avg), size: 18, font: 'Arial', color: C.gold }),
        ], 34),
      ] }))
    ]
  }));

  // ═══ PERINGKAT ═══
  children.push(new Paragraph({ children: [new TextRun({ text: '', size: 1 })], pageBreakBefore: true }));
  children.push(new Paragraph({ spacing: { before: 100, after: 100 }, children: [new TextRun({ text: 'PERINGKAT ASPEK', bold: true, size: 28, color: C.navy })] }));

  // 3 Terbaik
  children.push(new Paragraph({ spacing: { before: 100, after: 50 }, children: [new TextRun({ text: '3 ASPEK TERBAIK', bold: true, size: 24, color: C.green })] }));
  children.push(new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ tableHeader: true, children: [hCell('No', 5), hCell('Aspek Penilaian', 47), hCell('Skor', 10), hCell('Indikator', 38)] }),
      ...sorted.slice(0, 3).map((q, i) => new TableRow({ children: [
        dCell(String(i + 1), 5, { center: true }),
        dCell(q.question, 47),
        dCell(q.avg.toFixed(2), 10, { center: true, bold: true, color: C.green, size: 20 }),
        dCell([
          new TextRun({ text: `${barStr(q.avg, 8)}  `, size: 16, font: 'Consolas' }),
          new TextRun({ text: starStr(q.avg), size: 18, font: 'Arial', color: C.gold }),
        ], 38),
      ] }))
    ]
  }));

  children.push(new Paragraph({ spacing: { before: 150, after: 50 }, children: [new TextRun({ text: '3 ASPEK PERLU PERBAIKAN', bold: true, size: 24, color: C.red })] }));
  children.push(new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ tableHeader: true, children: [hCell('No', 5), hCell('Aspek Penilaian', 47), hCell('Skor', 10), hCell('Indikator', 38)] }),
      ...sortedAsc.slice(0, 3).map((q, i) => new TableRow({ children: [
        dCell(String(i + 1), 5, { center: true }),
        dCell(q.question, 47),
        dCell(q.avg.toFixed(2), 10, { center: true, bold: true, color: C.red, size: 20 }),
        dCell([
          new TextRun({ text: `${barStr(q.avg, 8)}  `, size: 16, font: 'Consolas' }),
          new TextRun({ text: starStr(q.avg), size: 18, font: 'Arial', color: C.gold }),
        ], 38),
      ] }))
    ]
  }));

  // ═══ DATA RESPONDEN ═══
  children.push(new Paragraph({ children: [new TextRun({ text: '', size: 1 })], pageBreakBefore: true }));
  children.push(new Paragraph({ spacing: { before: 100, after: 50 }, children: [new TextRun({ text: 'DATA RESPONDEN', bold: true, size: 28, color: C.navy })] }));
  children.push(new Paragraph({ spacing: { after: 100 }, children: [new TextRun({ text: `Total Responden: ${total} orang`, bold: true, size: 22 })] }));

  children.push(new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ tableHeader: true, children: [hCell('No', 6), hCell('Nama Instansi', 30), hCell('Responden', 22), hCell('Skor', 10), hCell('Indikator', 32)] }),
      ...rows.map((r, i) => {
        let s = 0, c = 0;
        for (let j = 1; j <= 10; j++) { const v = r[`q${j}`]; if (v && !isNaN(v)) { s += +v; c++; } }
        const avgR = c ? (s / c).toFixed(1) : 'N/A';
        return new TableRow({ children: [
          dCell(String(i + 1), 6, { center: true }),
          dCell(r.nama_instansi || '-', 30),
          dCell(r.nama_responden || '-', 22),
          dCell(avgR, 10, { center: true, bold: true, color: sc(c > 0 ? s / c : 0), size: 20 }),
          dCell(barStr(c > 0 ? s / c : 0, 8), 32, { size: 16, font: 'Consolas' }),
        ] });
      })
    ]
  }));

  // ═══ PENUTUP ═══
  children.push(new Paragraph({ children: [new TextRun({ text: '', size: 1 })], pageBreakBefore: true }));
  children.push(new Paragraph({ spacing: { before: 2500 } }));
  children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [new TextRun({ text: 'PENUTUP', bold: true, size: 28, color: C.navy })] }));
  children.push(new Paragraph({ spacing: { after: 100 }, alignment: AlignmentType.JUSTIFIED, children: [
    new TextRun({ text: 'Laporan ini disusun berdasarkan data survey kepuasan mitra kerja sama Program Studi Sistem Komputer Universitas Pamulang Kampus Kota Serang. Data yang terkumpul telah dianalisis untuk memberikan gambaran mengenai tingkat kepuasan mitra dan rekomendasi perbaikan.', size: 22 })
  ] }));
  children.push(new Paragraph({ spacing: { after: 100 }, alignment: AlignmentType.JUSTIFIED, children: [
    new TextRun({ text: 'Terima kasih atas partisipasi dan kerja sama dari seluruh mitra. Semoga hasil survey ini bermanfaat untuk pengembangan kualitas kerja sama di masa mendatang.', size: 22 })
  ] }));
  children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 200 }, children: [new TextRun({ text: '________________________', size: 22 })] }));
  children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 50 }, children: [new TextRun({ text: 'Ketua Program Studi', bold: true, size: 22 })] }));
  children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Sistem Komputer — Universitas Pamulang', size: 20, color: C.gray })] }));
  children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 200 }, children: [new TextRun({ text: `Dokumen dihasilkan: ${new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}`, size: 18, color: C.gray })] }));
  children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `(c) ${new Date().getFullYear()} Universitas Pamulang — Sistem Survey Kepuasan Mitra`, size: 18, color: C.gray })] }));

  // Build document
  const buf = await Packer.toBuffer(new Document({
    styles: { default: { document: { run: { font: 'Times New Roman', size: 22 } } } },
    sections: [{ properties: {}, children }]
  }));

  // Strip empty XML parts to prevent Word repair dialog
  const zip = new PizZip(buf);
  const remove = [
    'word/comments.xml', 'word/_rels/comments.xml.rels',
    'word/footnotes.xml', 'word/_rels/footnotes.xml.rels',
    'word/endnotes.xml', 'word/_rels/endnotes.xml.rels',
  ];
  for (const f of remove) { if (zip.files[f]) zip.remove(f); }

  // Clean [Content_Types].xml
  let ct = zip.files['[Content_Types].xml'].asText();
  for (const name of ['comments', 'footnotes', 'endnotes']) {
    ct = ct.replace(new RegExp(`<Override[^>]*PartName="/word/${name}\\.xml"[^/]*/>`, 'g'), '');
    ct = ct.replace(new RegExp(`<Default[^>]*Extension="${name === 'footnotes' ? 'xml' : 'xml'}"[^/]* ContentType="[^"]*${name}[^"]*"[^/]*/>`, 'g'), '');
  }
  zip.file('[Content_Types].xml', ct);

  // Clean word/_rels/document.xml.rels
  let rels = zip.files['word/_rels/document.xml.rels'].asText();
  for (const name of ['comments', 'footnotes', 'endnotes']) {
    rels = rels.replace(new RegExp(`<Relationship[^>]*Target="${name}[^"]*"[^/]*/>`, 'g'), '');
  }
  zip.file('word/_rels/document.xml.rels', rels);

  return zip.generate({ type: 'nodebuffer', compression: 'DEFLATE' });
}

module.exports = { generateDocx };
