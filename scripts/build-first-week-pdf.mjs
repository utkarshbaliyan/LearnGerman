#!/usr/bin/env node
/**
 * Generates public/video-course/pdf/a1-first-week-starter-pack.pdf
 * from app/video-course/data/first-week-starter.json using headless Chromium/Brave.
 *
 * Usage: node scripts/build-first-week-pdf.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_PATH = path.join(ROOT, 'app/video-course/data/first-week-starter.json');
const OUT_PDF = path.join(ROOT, 'public/video-course/pdf/a1-first-week-starter-pack.pdf');
const TMP_HTML = path.join(ROOT, '.tmp-first-week-starter.html');

const BROWSER_CANDIDATES = [
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  'google-chrome',
  'chromium',
  'chromium-browser',
];

function findBrowser() {
  for (const bin of BROWSER_CANDIDATES) {
    if (bin.startsWith('/') && fs.existsSync(bin)) return bin;
  }
  throw new Error('No Chromium/Brave browser binary found to render PDF.');
}

const esc = (s = '') =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const data = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
const totalWords = data.vocabGroups.reduce((sum, g) => sum + g.words.length, 0);

const dmSansUrl = pathToFileURL(path.join(ROOT, 'public/fonts/dm-sans.ttf')).href;
const bricolageUrl = pathToFileURL(path.join(ROOT, 'public/fonts/bricolage-grotesque.ttf')).href;

function formatWord(w) {
  if (!w.art) return `<span class="de-word">${esc(w.de)}</span>`;
  const parts = w.de.split(' ');
  const art = parts[0];
  const rest = parts.slice(1).join(' ');
  return `<span class="art art-${esc(w.art)}">${esc(art)}</span> <span class="de-word">${esc(rest)}</span>`;
}

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${esc(data.title)} — LeseLaut</title>
<style>
  @font-face {
    font-family: 'DM Sans';
    src: url('${dmSansUrl}') format('truetype');
    font-weight: 100 900;
    font-style: normal;
  }
  @font-face {
    font-family: 'Bricolage';
    src: url('${bricolageUrl}') format('truetype');
    font-weight: 400 800;
    font-style: normal;
  }

  @page {
    size: A4;
    margin: 15mm 15mm 16mm 15mm;
    @bottom-left {
      content: "LeseLaut · Your First Week of Learning German (A1 Starter Pack)";
      font-family: 'DM Sans', sans-serif;
      font-size: 8pt;
      color: #596860;
    }
    @bottom-right {
      content: "leselaut.com · Page " counter(page) " of " counter(pages);
      font-family: 'DM Sans', sans-serif;
      font-size: 8pt;
      color: #596860;
    }
  }

  @page :first {
    margin-top: 12mm;
    @bottom-left { content: "Free German A1 Starter Pack · Share freely with fellow learners"; }
  }

  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif;
    color: #202d28;
    background: #ffffff;
    font-size: 9.4pt;
    line-height: 1.45;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  h1, h2, h3, h4 {
    font-family: 'Bricolage', 'DM Sans', sans-serif;
    margin: 0;
    color: #173f32;
  }

  .cover-banner {
    background: #173f32;
    color: #eff4f1;
    border-radius: 16px;
    padding: 22px 24px 20px;
    margin-bottom: 14px;
  }
  .cover-eyebrow {
    display: inline-block;
    font-size: 8pt;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #f0d393;
    margin-bottom: 6px;
  }
  .cover-banner h1 {
    color: #ffffff;
    font-size: 23pt;
    line-height: 1.1;
    margin-bottom: 6px;
  }
  .cover-lead {
    margin: 0 0 12px;
    color: #c4d9ce;
    font-size: 10pt;
    line-height: 1.45;
  }
  .cover-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .cover-pill {
    background: rgba(255, 255, 255, 0.12);
    border: 1px solid rgba(255, 255, 255, 0.22);
    color: #ffffff;
    padding: 4px 10px;
    border-radius: 99px;
    font-size: 8.2pt;
    font-weight: 600;
  }

  .legend-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    background: #fffdf9;
    border: 1px solid #dce4de;
    border-radius: 12px;
    padding: 8px 12px;
    margin-bottom: 14px;
    font-size: 8.4pt;
    color: #596860;
  }
  .legend-pills { display: flex; gap: 8px; align-items: center; }

  .art {
    display: inline-block;
    padding: 0 5px;
    border-radius: 5px;
    font-size: 8pt;
    font-weight: 700;
    line-height: 1.45;
  }
  .art-der { background: #eaf1fe; color: #285bac; }
  .art-die { background: #fcece2; color: #9b492a; }
  .art-das { background: #eaf3ed; color: #206149; }

  .sec-head {
    margin: 14px 0 8px;
    padding-bottom: 4px;
    border-bottom: 2px solid #eaf3ed;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }
  .sec-head h2 { font-size: 14pt; }
  .sec-head span { font-size: 8.2pt; font-weight: 700; color: #206149; text-transform: uppercase; letter-spacing: 0.06em; }

  .days-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 7px;
  }
  .day-card {
    display: grid;
    grid-template-columns: 54px 1fr;
    gap: 10px;
    align-items: start;
    padding: 8px 11px;
    border: 1px solid #dce4de;
    border-radius: 11px;
    background: #fffdf9;
    break-inside: avoid;
  }
  .day-badge {
    background: #eaf3ed;
    color: #206149;
    border-radius: 8px;
    padding: 5px 4px;
    text-align: center;
    font-weight: 800;
    font-size: 8.5pt;
    line-height: 1.2;
  }
  .day-badge small { display: block; font-size: 7pt; font-weight: 600; color: #596860; margin-top: 2px; }
  .day-card h3 { font-size: 10pt; margin-bottom: 2px; }
  .day-card p { margin: 0 0 4px; font-size: 8.5pt; color: #596860; }
  .day-checks { margin: 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 8.1pt; color: #202d28; }
  .day-checks li::before { content: "☐ "; color: #206149; font-weight: 700; }

  .page-break { page-break-before: always; break-before: page; }

  .alpha-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 5px;
    margin-bottom: 12px;
  }
  .alpha-cell {
    border: 1px solid #dce4de;
    border-radius: 8px;
    padding: 5px 7px;
    background: #fffdf9;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 4px;
  }
  .alpha-letter { font-weight: 800; font-size: 10pt; color: #173f32; }
  .alpha-say { font-size: 8pt; font-weight: 700; color: #285bac; }
  .alpha-ex { font-size: 7.5pt; color: #596860; }

  .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .box {
    border: 1px solid #dce4de;
    border-radius: 12px;
    padding: 10px 12px;
    background: #fffdf9;
    break-inside: avoid;
  }
  .box-sage { background: #eaf3ed; border-color: #c8ded0; }
  .box-butter { background: #fbf1d3; border-color: #ebd9a3; }
  .box h3 { font-size: 10.5pt; margin-bottom: 6px; }

  .sound-row {
    display: grid;
    grid-template-columns: 62px 1fr;
    gap: 6px;
    padding: 4px 0;
    border-top: 1px solid #e6ece8;
    font-size: 8.5pt;
  }
  .sound-row:first-of-type { border-top: 0; padding-top: 0; }
  .sound-key { font-weight: 800; color: #173f32; }
  .sound-ex { display: block; color: #206149; font-weight: 600; font-size: 8pt; margin-top: 1px; }

  .num-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 5px;
    margin-bottom: 10px;
  }
  .num-cell {
    border: 1px solid #dce4de;
    border-radius: 8px;
    padding: 5px 7px;
    background: #fffdf9;
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  .num-n { font-weight: 800; color: #206149; font-size: 9.5pt; }
  .num-de { font-weight: 700; color: #202d28; font-size: 9pt; }
  .num-say { font-size: 7.4pt; color: #596860; }

  .rule-callout {
    background: #fbf1d3;
    border: 1px solid #e6cf8b;
    border-radius: 12px;
    padding: 10px 13px;
    margin-top: 8px;
    break-inside: avoid;
  }
  .rule-callout h4 { font-size: 10pt; color: #825b17; margin-bottom: 4px; }
  .rule-callout p { margin: 0 0 6px; font-size: 8.6pt; }
  .reverse-strip {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 6px;
  }
  .reverse-item {
    background: #ffffff;
    border-radius: 8px;
    padding: 5px 7px;
    font-size: 8.2pt;
    border: 1px solid #ecdca6;
  }
  .reverse-item strong { display: block; color: #173f32; font-size: 8.8pt; }
  .reverse-item span { color: #596860; font-size: 7.6pt; }

  .phrase-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 8.5pt;
  }
  .phrase-table th {
    text-align: left;
    padding: 5px 7px;
    background: #eaf3ed;
    color: #173f32;
    font-size: 8pt;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .phrase-table td {
    padding: 4.5px 7px;
    border-bottom: 1px solid #e6ece8;
    vertical-align: top;
  }
  .phrase-de { font-weight: 700; color: #173f32; width: 46%; }
  .phrase-use {
    display: inline-block;
    font-size: 7.4pt;
    font-weight: 700;
    color: #596860;
    background: #f1f5f1;
    padding: 1px 6px;
    border-radius: 99px;
    white-space: nowrap;
  }

  .vocab-group {
    margin-bottom: 10px;
    break-inside: avoid;
  }
  .vocab-head {
    background: #173f32;
    color: #ffffff;
    border-radius: 10px 10px 0 0;
    padding: 6px 11px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .vocab-head h3 { color: #ffffff; font-size: 10.5pt; }
  .vocab-head span { font-size: 7.8pt; color: #f0d393; font-weight: 700; }
  .vocab-tip {
    background: #eaf3ed;
    color: #206149;
    padding: 5px 11px;
    font-size: 8.1pt;
    font-weight: 600;
    border-left: 1px solid #dce4de;
    border-right: 1px solid #dce4de;
  }
  .vocab-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    border: 1px solid #dce4de;
    border-top: 0;
  }
  .vocab-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8px;
    padding: 4px 9px;
    border-bottom: 1px solid #edf2ee;
    font-size: 8.5pt;
  }
  .vocab-row:nth-child(odd) { border-right: 1px solid #edf2ee; }
  .de-word { font-weight: 700; color: #202d28; }
  .en-word { color: #596860; text-align: right; font-size: 8.2pt; }
  .vocab-sentences {
    background: #fffdf9;
    border: 1px solid #dce4de;
    border-top: 0;
    border-radius: 0 0 10px 10px;
    padding: 6px 11px;
  }
  .vocab-sentences strong {
    font-size: 7.6pt;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #206149;
    display: block;
    margin-bottom: 3px;
  }
  .sent-line { font-size: 8.4pt; margin: 2px 0; }
  .sent-de { font-weight: 700; color: #173f32; }
  .sent-en { color: #596860; }

  .next-card {
    background: #173f32;
    color: #eff4f1;
    border-radius: 14px;
    padding: 13px 16px;
    margin-top: 10px;
    break-inside: avoid;
  }
  .next-card h2 { color: #ffffff; font-size: 13pt; margin-bottom: 5px; }
  .next-card p { margin: 0 0 10px; color: #c4d9ce; font-size: 8.8pt; }
  .next-links {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 7px;
  }
  .next-link {
    background: rgba(255, 255, 255, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 9px;
    padding: 7px 10px;
  }
  .next-link strong { display: block; color: #f0d393; font-size: 8.6pt; }
  .next-link span { font-size: 8pt; color: #eff4f1; }
</style>
</head>
<body>

  <!-- PAGE 1: COVER + 7-DAY ROADMAP -->
  <div class="cover-banner">
    <span class="cover-eyebrow">LeseLaut · Free Absolute Beginner Starter Pack · CEFR A1</span>
    <h1>${esc(data.title)}</h1>
    <p class="cover-lead">
      Starting German from absolute zero? Follow this calm 7-day plan, master the alphabet and numbers 0–100,
      and learn ${totalWords} high-frequency A1 words with real sentences — all paired with free audio and video on leselaut.com.
    </p>
    <div class="cover-pills">
      <span class="cover-pill">7-Day Beginner Plan</span>
      <span class="cover-pill">Alphabet + Tricky Sounds</span>
      <span class="cover-pill">Numbers 0–1,000</span>
      <span class="cover-pill">${data.survivalPhrases.length} Survival Phrases</span>
      <span class="cover-pill">${totalWords} Core A1 Words</span>
    </div>
  </div>

  <div class="legend-bar">
    <span><strong>Noun Article Color Key:</strong> Always learn German nouns together with their article.</span>
    <span class="legend-pills">
      <span class="art art-der">der</span> masculine
      <span class="art art-die">die</span> feminine / plural
      <span class="art art-das">das</span> neuter
    </span>
  </div>

  <div class="sec-head">
    <h2>Your First 7 Days in German</h2>
    <span>15–20 minutes a day · No overwhelm</span>
  </div>

  <div class="days-grid">
    ${data.days.map(d => `
      <div class="day-card">
        <div class="day-badge">Day ${d.day}<small>${esc(d.minutes)}</small></div>
        <div>
          <h3>${esc(d.title)}</h3>
          <p>${esc(d.goal)}</p>
          <ul class="day-checks">
            ${d.checklist.map(c => `<li>${esc(c)}</li>`).join('')}
          </ul>
        </div>
      </div>
    `).join('')}
  </div>

  <!-- PAGE 2: ALPHABET & TRICKY SOUNDS -->
  <div class="page-break"></div>
  <div class="sec-head">
    <h2>1. The German Alphabet (Das Alphabet)</h2>
    <span>Hear it aloud in Episode 0 on leselaut.com/video-course</span>
  </div>

  <div class="alpha-grid">
    ${data.alphabet.map(a => `
      <div class="alpha-cell">
        <span><span class="alpha-letter">${esc(a.letter)}</span> <span class="alpha-say">(${esc(a.name)})</span></span>
        <span class="alpha-ex">${esc(a.example)}</span>
      </div>
    `).join('')}
  </div>

  <div class="two-col">
    <div class="box box-sage">
      <h3>4 Special German Letters (Ä, Ö, Ü, ß)</h3>
      ${data.specialLetters.map(s => `
        <div class="sound-row">
          <div class="sound-key">${esc(s.letter)}</div>
          <div>${esc(s.cue)}<span class="sound-ex">${esc(s.example)}</span></div>
        </div>
      `).join('')}
    </div>

    <div class="box">
      <h3>7 Tricky German Sounds</h3>
      ${data.trickySounds.map(t => `
        <div class="sound-row">
          <div class="sound-key">${esc(t.pair)}</div>
          <div>${esc(t.rule)}<span class="sound-ex">${esc(t.example)}</span></div>
        </div>
      `).join('')}
    </div>
  </div>

  <!-- PAGE 3: NUMBERS 0-1000 & SURVIVAL PHRASES -->
  <div class="page-break"></div>
  <div class="sec-head">
    <h2>2. Numbers 0–1,000 (Die Zahlen)</h2>
    <span>Count prices, times &amp; phone numbers</span>
  </div>

  <div class="num-grid">
    ${data.numbers.zeroToTwelve.map(n => `
      <div class="num-cell">
        <span><span class="num-n">${esc(n.n)}</span> <span class="num-de">${esc(n.de)}</span></span>
        <span class="num-say">${esc(n.say)}</span>
      </div>
    `).join('')}
  </div>

  <div class="two-col" style="margin-bottom: 8px;">
    <div class="box">
      <h3>13–19 (Add -zehn)</h3>
      <p style="margin:0; font-size:8.6pt; line-height:1.65;">
        ${data.numbers.teens.map(t => `<strong>${esc(t.n)}</strong> ${esc(t.de)}`).join(' &nbsp;·&nbsp; ')}
      </p>
    </div>
    <div class="box">
      <h3>20–1,000 (Tens &amp; Hundreds)</h3>
      <p style="margin:0; font-size:8.6pt; line-height:1.65;">
        ${data.numbers.tens.map(t => `<strong>${esc(t.n)}</strong> ${esc(t.de)}`).join(' &nbsp;·&nbsp; ')}
      </p>
    </div>
  </div>

  <div class="rule-callout">
    <h4>The German Reverse Rule (21–99)</h4>
    <p>In German, say the <strong>ones digit first</strong>, then <strong>und</strong> (and), then the <strong>tens</strong> — all written as one word! Also watch out for <strong>15 fünfzehn</strong> vs. <strong>50 fünfzig</strong>.</p>
    <div class="reverse-strip">
      ${data.numbers.reverseExamples.map(r => `
        <div class="reverse-item">
          <strong>${esc(r.n)} = ${esc(r.de)}</strong>
          <span>"${esc(r.literal)}"</span>
        </div>
      `).join('')}
    </div>
  </div>

  <!-- PAGE 4: 24 SURVIVAL PHRASES -->
  <div class="page-break"></div>
  <div class="sec-head">
    <h2>3. ${data.survivalPhrases.length} Essential Survival Phrases</h2>
    <span>Use these from Day 1</span>
  </div>

  <table class="phrase-table">
    <thead>
      <tr><th>German</th><th>English</th><th>When to use</th></tr>
    </thead>
    <tbody>
      ${data.survivalPhrases.map(p => `
        <tr>
          <td class="phrase-de">${esc(p.de)}</td>
          <td>${esc(p.en)}</td>
          <td><span class="phrase-use">${esc(p.use)}</span></td>
        </tr>
      `).join('')}
    </tbody>
  </table>

  <!-- VOCABULARY PAGES -->
  <div class="page-break"></div>
  <div class="sec-head">
    <h2>4. Your First ${totalWords} Essential A1 German Words</h2>
    <span>10 everyday themes + real sentences</span>
  </div>

  ${data.vocabGroups.map(g => `
    <div class="vocab-group">
      <div class="vocab-head">
        <h3>${esc(g.title)}</h3>
        <span>${g.words.length} words</span>
      </div>
      <div class="vocab-tip">Tip: ${esc(g.tip)}</div>
      <div class="vocab-grid">
        ${g.words.map(w => `
          <div class="vocab-row">
            <span>${formatWord(w)}</span>
            <span class="en-word">${esc(w.en)}</span>
          </div>
        `).join('')}
      </div>
      <div class="vocab-sentences">
        <strong>Practice Sentences</strong>
        ${g.sentences.map(s => `
          <div class="sent-line"><span class="sent-de">${esc(s.de)}</span> — <span class="sent-en">${esc(s.en)}</span></div>
        `).join('')}
      </div>
    </div>
  `).join('')}

  <div class="next-card">
    <h2>Keep Going Free on leselaut.com</h2>
    <p>PDFs are great for quick reference — now hear every word spoken by native German voices and practice interactively for free (no account required):</p>
    <div class="next-links">
      <div class="next-link">
        <strong>A1 Animated Video Course</strong>
        <span>leselaut.com/video-course — Episode 0 + 24 story lessons</span>
      </div>
      <div class="next-link">
        <strong>A1 German Stories with Audio</strong>
        <span>leselaut.com/stories/a1 — Click-to-translate &amp; quizzes</span>
      </div>
      <div class="next-link">
        <strong>LeseLaut Café Podcasts</strong>
        <span>leselaut.com/podcasts — Real-life A1–B1 conversations</span>
      </div>
      <div class="next-link">
        <strong>FSRS Vocabulary &amp; Grammar</strong>
        <span>leselaut.com/vocabulary/a1 &amp; leselaut.com/grammar</span>
      </div>
    </div>
  </div>

</body>
</html>`;

fs.mkdirSync(path.dirname(OUT_PDF), { recursive: true });
fs.writeFileSync(TMP_HTML, html, 'utf8');

try {
  const browser = findBrowser();
  const fileUrl = pathToFileURL(TMP_HTML).href;
  execFileSync(
    browser,
    [
      '--headless',
      '--disable-gpu',
      '--no-first-run',
      '--disable-extensions',
      '--disable-background-networking',
      '--no-pdf-header-footer',
      `--print-to-pdf=${OUT_PDF}`,
      fileUrl,
    ],
    { stdio: 'pipe', timeout: 30000 },
  );
  const sizeKb = Math.round(fs.statSync(OUT_PDF).size / 1024);
  console.log(`Generated ${path.relative(ROOT, OUT_PDF)} (${sizeKb} KB, ${totalWords} words)`);
} finally {
  if (fs.existsSync(TMP_HTML)) fs.unlinkSync(TMP_HTML);
}
