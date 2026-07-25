/**
 * Chart Renderer — real Chart.js charts via QuickChart.io API.
 * Generates PNG images: bar, doughnut, and line charts.
 * Zero native dependencies (pure HTTP).
 */
const https = require('https');
const http = require('http');

const COLORS = {
  green: '#27AE60', blue: '#2C5F8A', gold: '#C9A84C', red: '#E74C3C',
  orange: '#E67E22', yellow: '#F1C40F', navy: '#1B2A4A', gray: '#7F8C8D'
};

function scoreHex(s) {
  if (s >= 4.5) return COLORS.green;
  if (s >= 4.0) return COLORS.blue;
  if (s >= 3.5) return COLORS.yellow;
  if (s >= 3.0) return COLORS.orange;
  return COLORS.red;
}

/**
 * Fetch a PNG buffer from QuickChart.io
 */
function fetchChart(config) {
  return new Promise((resolve, reject) => {
    const json = JSON.stringify(config);
    const encoded = encodeURIComponent(json);
    const url = `/chart?c=${encoded}&width=700&height=400&backgroundColor=white&format=png`;

    const req = https.get({ hostname: 'quickchart.io', path: url, headers: { 'Accept': 'image/png' } }, res => {
      if (res.statusCode !== 200) {
        let body = '';
        res.on('data', c => body += c);
        res.on('end', () => reject(new Error(`QuickChart ${res.statusCode}: ${body.slice(0, 100)}`)));
        return;
      }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks)));
    });
    req.on('error', reject);
    req.setTimeout(15000, () => { req.destroy(); reject(new Error('QuickChart timeout')); });
    req.end();
  });
}

/**
 * Bar Chart — average score per question
 */
async function barChartPNG(chartData, overallAvg, totalRespondents) {
  const labels = chartData.map((_, i) => `Q${i + 1}`);
  const scores = chartData.map(q => q.avg);
  const bgColors = scores.map(s => scoreHex(s));
  const borderColors = scores.map(s => scoreHex(s));

  const config = {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Rata-rata Nilai',
        data: scores,
        backgroundColor: bgColors,
        borderColor: borderColors,
        borderWidth: 2,
        borderRadius: 4,
        barPercentage: 0.65,
      }]
    },
    options: {
      responsive: true,
      plugins: {
        title: { display: true, text: 'NILAI RATA-RATA PER ASPEK', font: { size: 18 }, color: '#1B2A4A' },
        subtitle: { display: true, text: `Rata-rata Keseluruhan: ${overallAvg.toFixed(2)}/5.0  |  n=${totalRespondents}`, font: { size: 12 }, color: '#7F8C8D' },
        legend: { display: false },
      },
      scales: {
        y: { min: 1, max: 5, ticks: { stepSize: 0.5, callback: v => v.toFixed(1) }, grid: { color: '#ECF0F1' } },
        x: { grid: { display: false } }
      }
    }
  };

  return fetchChart(config);
}

/**
 * Doughnut Chart — overall satisfaction level breakdown
 */
async function doughnutChartPNG(chartData) {
  if (!chartData.length) return null;
  const dist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  chartData.forEach(q => { Object.keys(dist).forEach(k => { dist[k] += q.dist[k] || 0; }); });
  const labels = ['Sangat Tidak Puas (1)', 'Tidak Puas (2)', 'Cukup (3)', 'Puas (4)', 'Sangat Puas (5)'];
  const colors = ['#E74C3C', '#E67E22', '#F1C40F', '#2ECC71', '#27AE60'];
  const data = [dist[1], dist[2], dist[3], dist[4], dist[5]];
  const total = data.reduce((a, b) => a + b, 0);

  const config = {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{ data, backgroundColor: colors, borderColor: '#fff', borderWidth: 2 }]
    },
    options: {
      responsive: true,
      plugins: {
        title: { display: true, text: 'DISTRIBUSI KEPUASAN', font: { size: 18 }, color: '#1B2A4A' },
        subtitle: { display: true, text: `Total Responses: ${total}`, font: { size: 12 }, color: '#7F8C8D' },
        legend: { position: 'right', labels: { font: { size: 11 }, padding: 12 } },
      },
    }
  };

  return fetchChart(config);
}

/**
 * Line/Radar Chart — trend across all questions
 */
async function lineChartPNG(chartData, overallAvg) {
  const labels = chartData.map((_, i) => `Q${i + 1}`);
  const scores = chartData.map(q => q.avg);
  const gradientColors = scores.map(s => scoreHex(s));

  const config = {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Skor per Aspek',
        data: scores,
        borderColor: '#2C5F8A',
        backgroundColor: 'rgba(44, 95, 138, 0.1)',
        borderWidth: 3,
        pointBackgroundColor: gradientColors,
        pointBorderColor: '#fff',
        pointBorderWidth: 2,
        pointRadius: 6,
        pointHoverRadius: 8,
        fill: true,
        tension: 0.3,
      }]
    },
    options: {
      responsive: true,
      plugins: {
        title: { display: true, text: 'TREN NILAI PER ASPEK', font: { size: 18 }, color: '#1B2A4A' },
        subtitle: { display: true, text: `Rata-rata: ${overallAvg.toFixed(2)}/5.0`, font: { size: 12 }, color: '#7F8C8D' },
        legend: { display: false },
      },
      scales: {
        y: { min: 1, max: 5, ticks: { stepSize: 0.5 }, grid: { color: '#ECF0F1' } },
        x: { grid: { display: false } }
      }
    }
  };

  return fetchChart(config);
}

module.exports = { barChartPNG, doughnutChartPNG, lineChartPNG };
