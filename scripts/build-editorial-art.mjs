import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const SOURCE = 'content/illustrations/editorial';
const PUBLIC = 'public/illustrations';
mkdirSync(SOURCE, { recursive: true });
mkdirSync(PUBLIC, { recursive: true });

const C = {
  paper: '#fffdf9', white: '#ffffff', ink: '#202d28', inkSoft: '#596860', line: '#dce4de',
  sage: '#eaf3ed', sageInk: '#206149', sageMid: '#4b8b6b', sageDeep: '#173f32',
  sky: '#eaf1fe', skyInk: '#285bac', skyMid: '#8fb8e0', skyLight: '#cfe3ee',
  lilac: '#f2ebfb', lilacInk: '#7042a0', lilacMid: '#b79ac9',
  peach: '#fcece2', peachInk: '#9b492a', peachMid: '#e5a585',
  butter: '#fbf1d3', butterInk: '#825b17', butterMid: '#f0cf6b',
  wood: '#d8b28e', woodDark: '#b68c66', woodLight: '#ecd3b8',
  shadow: '#173f32',
};

const os = (w = 0) => w ? `stroke="${C.ink}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"` : '';
const ln = (color, w = 3) => `fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;

/* ---------- Shared landscape ---------- */
function house(x, baseY, w, h, roofH, body = '#f7f4ee', roof = '#e7c6b0', line = '#b9d3c3', window = C.skyLight) {
  const top = baseY - h;
  const bodyRect = `<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="${body}"/>`;
  const timbers = [
    `<line x1="${x + w / 2}" y1="${top}" x2="${x + w / 2}" y2="${baseY}" ${ln(line, 2.5)}/>`,
    `<line x1="${x}" y1="${top + h * 0.46}" x2="${x + w}" y2="${top + h * 0.46}" ${ln(line, 2.5)}/>`,
    `<line x1="${x + 4}" y1="${top + h * 0.46}" x2="${x + w * 0.27}" y2="${top + 6}" ${ln(line, 2)}/>`,
    `<line x1="${x + w - 4}" y1="${top + h * 0.46}" x2="${x + w * 0.73}" y2="${top + 6}" ${ln(line, 2)}/>`,
  ].join('');
  const ww = w * 0.16, wh = h * 0.15;
  const windows = `
    <rect x="${x + w * 0.14}" y="${top + h * 0.18}" width="${ww}" height="${wh}" rx="2" fill="${window}"/>
    <rect x="${x + w * 0.70}" y="${top + h * 0.18}" width="${ww}" height="${wh}" rx="2" fill="${window}"/>
    <rect x="${x + w * 0.43}" y="${top + h * 0.60}" width="${w * 0.14}" height="${h * 0.26}" rx="2" fill="${line}" opacity="0.45"/>`;
  const roofShape = `<path d="M${x - 8} ${top} L${x + w / 2} ${top - roofH} L${x + w + 8} ${top} Z" fill="${roof}"/>`;
  return `<g>${bodyRect}${timbers}${windows}${roofShape}</g>`;
}

function landscape({ sky = C.sage, sun = C.butter, houses = true, spire = false } = {}) {
  const row = houses ? [
    house(34, 372, 122, 126, 60),
    house(172, 372, 148, 158, 76),
    house(338, 372, 108, 116, 56),
    house(462, 372, 152, 146, 70),
    house(632, 372, 132, 132, 62),
  ].join('') : '';
  const tower = spire ? `
    <g>
      <rect x="568" y="176" width="38" height="196" fill="#f7f4ee"/>
      <path d="M558 176 L587 92 L616 176 Z" fill="#e7c6b0"/>
      <rect x="579" y="204" width="16" height="30" rx="8" fill="${C.skyLight}"/>
      <line x1="587" y1="92" x2="587" y2="66" ${ln(C.ink, 3)}/>
      <line x1="575" y1="74" x2="599" y2="74" ${ln(C.ink, 3)}/>
    </g>` : '';
  return `
    <rect width="800" height="600" fill="${sky}"/>
    <circle cx="655" cy="102" r="64" fill="${sun}" opacity="0.9"/>
    <path d="M380 0 L800 0 L520 600 L100 600 Z" fill="${C.white}" opacity="0.38"/>
    ${row}${tower}
    <path d="M0 392 C 120 330 250 342 390 392 C 520 438 650 332 800 368 L800 600 L0 600 Z" fill="#d3e6da"/>
    <path d="M0 462 C 170 408 320 422 470 462 C 600 496 700 432 800 448 L800 600 L0 600 Z" fill="#a8cbb8"/>`;
}

function desk(top = 438) {
  return `<rect x="0" y="${top}" width="800" height="${600 - top}" fill="#f4e0cb"/>
    <line x1="0" y1="${top + 14}" x2="800" y2="${top + 14}" ${ln('#e5c6a8', 4)}/>`;
}

function steam(x, y) {
  return `<path d="M${x} ${y} C ${x - 12} ${y - 22} ${x + 12} ${y - 34} ${x} ${y - 54}" ${ln(C.inkSoft, 3)} opacity="0.6"/>
    <path d="M${x + 18} ${y + 4} C ${x + 6} ${y - 14} ${x + 28} ${y - 26} ${x + 16} ${y - 42}" ${ln(C.inkSoft, 3)} opacity="0.4"/>`;
}

function openBook(cx, cy, scale = 1) {
  return `<g transform="translate(${cx} ${cy}) scale(${scale}) translate(-400 -493)">
    <path d="M392 472 C 340 440 270 440 220 468 L204 552 C 264 532 332 534 400 558 C 468 534 536 532 596 552 L580 468 C 530 440 460 440 408 472 Z" fill="${C.sageInk}"/>
    <path d="M400 462 C 355 432 285 432 238 458 L222 536 C 276 518 340 520 400 546 Z" fill="#fffdf9"/>
    <path d="M400 462 C 445 432 515 432 562 458 L578 536 C 524 518 460 520 400 546 Z" fill="#fffdf9"/>
    <line x1="400" y1="462" x2="400" y2="548" ${ln(C.ink, 3)}/>
    <path d="M258 480 C 304 466 350 468 380 482" ${ln('#d8e2dc', 4)}/>
    <path d="M254 498 C 302 484 350 486 380 500" ${ln('#d8e2dc', 4)}/>
    <path d="M250 516 C 298 502 346 504 380 518" ${ln('#d8e2dc', 4)}/>
    <path d="M420 482 C 450 468 496 466 542 480" ${ln('#d8e2dc', 4)}/>
    <path d="M420 500 C 450 486 498 484 546 498" ${ln('#d8e2dc', 4)}/>
    <path d="M420 518 C 454 504 502 502 550 516" ${ln('#d8e2dc', 4)}/>
    <g>
      <path d="M470 458 C 458 438 442 430 436 420" ${ln(C.sageInk, 3)}/>
      <path d="M462 446 C 446 448 438 440 438 430 C 450 428 460 434 462 446 Z" fill="${C.sageMid}"/>
      <path d="M456 434 C 468 422 480 420 486 426 C 480 436 468 440 456 434 Z" fill="${C.sageMid}"/>
      <path d="M452 454 C 438 458 428 452 426 442 C 438 438 448 444 452 454 Z" fill="${C.sageInk}"/>
    </g>
    <path d="M402 474 C 406 512 410 536 412 566 L400 580 L388 566 C 392 536 394 512 398 474 Z" fill="${C.peachInk}"/>
  </g>`;
}

function teacup(cx, cy, scale = 1) {
  return `<g transform="translate(${cx} ${cy}) scale(${scale})">
    <ellipse cx="0" cy="42" rx="70" ry="16" fill="${C.sage}" opacity="0.75"/>
    <ellipse cx="0" cy="40" rx="60" ry="12" fill="${C.white}"/>
    <path d="M58 2 C 98 0 102 36 60 36" fill="none" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/>
    <path d="M-52 0 Q -48 40 -18 46 L 18 46 Q 48 40 52 0 Z" fill="${C.white}"/>
    <ellipse cx="0" cy="0" rx="52" ry="11" fill="#c9a176"/>
    <path d="M-16 2 C -10 -8 0 -8 4 0 C 8 -8 18 -8 24 2 C 16 8 2 12 -8 8 C -12 6 -14 4 -16 2 Z" fill="${C.white}" opacity="0.8"/>
    ${steam(-10, -22)}
  </g>`;
}

function plant(cx, cy, scale = 1) {
  return `<g transform="translate(${cx} ${cy}) scale(${scale})">
    <path d="M-38 0 L38 0 L28 72 L-28 72 Z" fill="${C.peachMid}"/>
    <rect x="-44" y="-12" width="88" height="18" rx="7" fill="#d18f6f"/>
    <path d="M0 -12 C -2 -48 -8 -66 -14 -82" ${ln(C.sageInk, 4)}/>
    <path d="M0 -12 C 8 -44 14 -62 24 -76" ${ln(C.sageInk, 4)}/>
    <path d="M-4 -26 C -36 -38 -58 -26 -58 -8 C -40 4 -12 -4 -4 -26 Z" fill="${C.sageMid}"/>
    <path d="M6 -34 C 38 -48 62 -38 64 -20 C 46 -6 18 -12 6 -34 Z" fill="${C.sageInk}"/>
    <path d="M-6 -44 C -30 -62 -28 -86 -12 -92 C 2 -78 6 -60 -6 -44 Z" fill="${C.sageMid}"/>
    <path d="M14 -54 C 36 -68 54 -62 58 -46 C 44 -32 24 -38 14 -54 Z" fill="${C.sageMid}"/>
  </g>`;
}

function tram(x, y, scale = 1) {
  return `<g transform="translate(${x} ${y})${scale === 1 ? '' : ` scale(${scale})`}">
    <path d="M92 0 L70 -34 L86 -34 L112 0" fill="none" stroke="${C.ink}" stroke-width="4" stroke-linejoin="round"/>
    <line x1="56" y1="-34" x2="104" y2="-34" ${ln(C.ink, 4)}/>
    <rect x="0" y="0" width="270" height="116" rx="24" fill="${C.butterMid}"/>
    <rect x="0" y="78" width="270" height="16" fill="${C.peachInk}"/>
    <rect x="20" y="18" width="60" height="42" rx="9" fill="${C.skyLight}"/>
    <rect x="95" y="18" width="60" height="42" rx="9" fill="${C.skyLight}"/>
    <rect x="170" y="18" width="60" height="42" rx="9" fill="${C.skyLight}"/>
    <circle cx="56" cy="116" r="15" fill="${C.ink}"/><circle cx="56" cy="116" r="6" fill="${C.white}"/>
    <circle cx="214" cy="116" r="15" fill="${C.ink}"/><circle cx="214" cy="116" r="6" fill="${C.white}"/>
  </g>`;
}

/* ---------- Four level scenes ---------- */
function levelA1() {
  return `${landscape()}
    ${desk()}
    ${plant(135, 470, 0.95)}
    ${openBook(405, 480, 0.96)}
    ${teacup(675, 474, 0.9)}`;
}

function levelA2() {
  return `${landscape({ sky: C.sky })}
    ${tram(52, 258)}
    ${desk()}
    <g transform="translate(88 400)">
      <path d="M140 46 C 138 -4 92 -8 86 46" fill="none" stroke="${C.ink}" stroke-width="6" stroke-linecap="round"/>
      <path d="M30 -18 C 12 -52 2 -68 -8 -78 C 14 -78 30 -60 36 -34 Z" fill="${C.sageMid}"/>
      <path d="M52 -18 C 46 -56 48 -76 56 -90 C 68 -72 70 -48 62 -18 Z" fill="${C.sageInk}"/>
      <path d="M76 -18 C 92 -52 102 -68 114 -76 C 116 -54 106 -34 92 -18 Z" fill="${C.sageMid}"/>
      <path d="M40 -14 C 46 10 66 10 70 -14 Z" fill="${C.peachInk}"/>
      <path d="M0 18 L136 18 L126 142 L10 142 Z" fill="#f0d3b5"/>
      <path d="M18 44 L118 44" ${ln(C.inkSoft, 3)} opacity="0.4"/>
    </g>
    ${teacup(332, 464, 0.86)}
    <g transform="translate(486 462)">
      <path d="M0 34 C 6 -10 62 -28 104 4 C 126 20 116 48 88 54 C 60 60 26 54 0 34 Z" fill="#e4b56a"/>
      <path d="M28 20 C 40 10 54 8 66 16" ${ln('#c08f44', 3.5)}/>
      <path d="M52 10 C 64 0 82 0 94 12" ${ln('#c08f44', 3.5)}/>
      <path d="M12 28 C 30 40 62 44 96 30" ${ln('#c08f44', 3.5)}/>
    </g>
    <g transform="translate(618 400)">
      <path d="M8 92 C 6 8 116 8 114 92" fill="none" stroke="${C.ink}" stroke-width="10" stroke-linecap="round"/>
      <rect x="-16" y="72" width="46" height="66" rx="20" fill="${C.skyInk}"/>
      <rect x="84" y="72" width="46" height="66" rx="20" fill="${C.skyInk}"/>
      <rect x="-4" y="84" width="22" height="42" rx="11" fill="${C.ink}" opacity="0.22"/>
      <rect x="96" y="84" width="22" height="42" rx="11" fill="${C.ink}" opacity="0.22"/>
    </g>`;
}

function books(x, y, w, h, colors) {
  const widths = [22, 16, 28, 14, 24, 18, 30, 16, 22, 26, 14, 20];
  let cx = x, out = '', i = 0, total = 0;
  while (total < w - 6 && i < widths.length) {
    const bw = Math.min(widths[i], w - total - 2);
    const bh = h - ((i * 13) % 26) - 6;
    out += `<rect x="${cx}" y="${y + h - bh}" width="${bw}" height="${bh}" rx="2" fill="${colors[i % colors.length]}"/>`;
    if (bw > 18) out += `<line x1="${cx + bw * 0.35}" y1="${y + h - bh + 10}" x2="${cx + bw * 0.35}" y2="${y + h - bh + bh * 0.55}" ${ln(C.white, 2)} opacity="0.55"/>`;
    cx += bw + 3; total += bw + 3; i++;
  }
  return out;
}

function levelB1() {
  const palette = [C.peachInk, C.skyInk, C.butterMid, C.sageMid, C.lilacMid, C.sageInk, C.white, C.peachMid];
  return `${landscape({ sky: C.lilac })}
    <ellipse cx="410" cy="556" rx="390" ry="46" fill="#f0cfb8"/>
    <ellipse cx="410" cy="556" rx="320" ry="28" fill="#fbf1e9" opacity="0.7"/>
    <circle cx="724" cy="236" r="88" fill="${C.butterMid}" opacity="0.3"/>
    <line x1="724" y1="212" x2="724" y2="548" ${ln(C.ink, 7)}/>
    <ellipse cx="724" cy="554" rx="54" ry="13" fill="${C.woodDark}"/>
    <path d="M692 136 L756 136 L780 218 L668 218 Z" fill="#f6e2a8"/>
    <rect x="62" y="128" width="306" height="350" rx="6" fill="${C.wood}"/>
    <rect x="80" y="146" width="270" height="314" fill="${C.woodDark}"/>
    <rect x="80" y="222" width="270" height="12" fill="${C.wood}"/>
    <rect x="80" y="304" width="270" height="12" fill="${C.wood}"/>
    <rect x="80" y="386" width="270" height="12" fill="${C.wood}"/>
    ${books(90, 158, 250, 64, palette)}
    ${books(90, 240, 250, 64, [...palette].reverse())}
    ${books(90, 322, 250, 64, palette)}
    ${books(90, 404, 250, 52, [...palette].slice(2))}
    <path d="M273 122 C 273 88 305 78 322 98 C 336 114 330 132 316 122 C 308 112 312 100 300 100 C 292 112 297 128 273 132 Z" fill="${C.sageMid}"/>
    <path d="M318 130 C 348 160 342 194 330 216" ${ln(C.sageInk, 4)}/>
    <path d="M322 148 C 340 148 350 160 348 172 C 334 172 324 162 322 148 Z" fill="${C.sageMid}"/>
    <path d="M336 182 C 356 184 366 198 360 210 C 346 206 338 196 336 182 Z" fill="${C.sageInk}"/>
    <line x1="478" y1="512" x2="470" y2="558" ${ln(C.ink, 6)}/>
    <line x1="654" y1="512" x2="662" y2="558" ${ln(C.ink, 6)}/>
    <rect x="452" y="282" width="212" height="180" rx="52" fill="#c98d68"/>
    <rect x="486" y="352" width="144" height="108" rx="26" fill="#f0c9a8"/>
    <rect x="428" y="372" width="66" height="158" rx="30" fill="#ad7350"/>
    <rect x="622" y="372" width="66" height="158" rx="30" fill="#ad7350"/>
    <rect x="448" y="442" width="222" height="88" rx="26" fill="#c98d68"/>
    <g transform="translate(402 536)">
      <path d="M-42 8 C -82 12 -88 34 -48 36" fill="none" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/>
      <ellipse cx="0" cy="8" rx="52" ry="26" fill="#d99a6c"/>
      <circle cx="-40" cy="0" r="23" fill="#d99a6c"/>
      <path d="M-56 -12 L-58 -32 L-40 -20 Z" fill="#d99a6c"/>
      <path d="M-38 -18 L-30 -34 L-22 -14 Z" fill="#d99a6c"/>
      <path d="M-48 2 C -44 0 -40 0 -36 2" ${ln(C.ink, 3)}/>
      <path d="M-28 2 C -24 0 -20 0 -16 2" ${ln(C.ink, 3)}/>
      <path d="M-50 12 C -46 18 -40 18 -36 12" ${ln(C.ink, 3)}/>
    </g>`;
}

function stackBooks(x, y, scale = 1) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <rect x="0" y="54" width="128" height="24" rx="4" fill="${C.skyInk}"/>
    <rect x="8" y="30" width="118" height="24" rx="4" fill="${C.peachInk}"/>
    <rect x="2" y="6" width="124" height="24" rx="4" fill="${C.sageMid}"/>
    <line x1="20" y1="18" x2="96" y2="18" ${ln(C.white, 3)} opacity="0.6"/>
    <line x1="24" y1="42" x2="100" y2="42" ${ln(C.white, 3)} opacity="0.6"/>
  </g>`;
}

function levelB2() {
  return `${landscape({ sky: C.peach, spire: true })}
    ${desk()}
    <g transform="translate(160 372)">
      <ellipse cx="0" cy="174" rx="58" ry="13" fill="${C.woodDark}"/>
      <rect x="-7" y="86" width="14" height="88" rx="6" fill="${C.woodDark}"/>
      <circle cx="0" cy="0" r="68" fill="#8fb8cc"/>
      <path d="M-38 -32 C -24 -52 2 -50 12 -34 C 22 -20 12 -4 0 -2 C -12 2 -22 16 -32 12 C -46 6 -48 -18 -38 -32 Z" fill="#88b291"/>
      <path d="M14 16 C 28 10 46 18 50 32 C 40 46 20 46 12 34 C 6 26 8 20 14 16 Z" fill="#88b291"/>
      <path d="M-52 -76 C -76 -38 -76 34 -50 72" fill="none" stroke="${C.ink}" stroke-width="5" stroke-linecap="round"/>
      <line x1="0" y1="-68" x2="0" y2="68" ${ln(C.ink, 2.5)} opacity="0.35"/>
      <ellipse cx="0" cy="0" rx="68" ry="26" fill="none" stroke="${C.ink}" stroke-width="2.5" opacity="0.35"/>
    </g>
    ${stackBooks(596, 430, 0.9)}
    ${openBook(408, 478, 1.02)}
    <g transform="translate(612 396)">
      <circle cx="22" cy="18" r="20" fill="${C.white}" fill-opacity="0.35" stroke="${C.ink}" stroke-width="5"/>
      <circle cx="74" cy="18" r="20" fill="${C.white}" fill-opacity="0.35" stroke="${C.ink}" stroke-width="5"/>
      <path d="M42 16 C 46 12 50 12 54 16" ${ln(C.ink, 4)}/>
      <path d="M2 12 L-22 6" ${ln(C.ink, 4)}/>
      <path d="M94 12 L118 6" ${ln(C.ink, 4)}/>
    </g>`;
}

/* ---------- Reading room ---------- */
function readingRoom() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800" width="1200" height="800">
  <rect width="1200" height="800" fill="#fffdf9"/>
  <rect y="620" width="1200" height="180" fill="#f0d3b8"/>
  <path d="M0 620 H1200" ${ln('#e0bfa0', 5)}/>
  <!-- arched window -->
  <path d="M120 600 L120 250 C 120 110 260 70 370 70 C 480 70 620 110 620 250 L620 600 Z" fill="${C.sky}"/>
  <circle cx="500" cy="190" r="58" fill="${C.butterMid}" opacity="0.85"/>
  <path d="M120 600 L120 390 C 200 340 300 350 390 390 C 480 430 550 360 620 380 L620 600 Z" fill="#d3e6da"/>
  <path d="M120 600 L120 470 C 220 420 330 430 430 470 C 520 505 570 450 620 460 L620 600 Z" fill="#a8cbb8"/>
  ${house(160, 460, 90, 100, 48)}
  ${house(280, 460, 110, 120, 56)}
  ${house(430, 460, 95, 105, 50)}
  <path d="M120 600 L120 250 C 120 110 260 70 370 70 C 480 70 620 110 620 250 L620 600" fill="none" stroke="${C.woodDark}" stroke-width="18" stroke-linecap="round"/>
  <line x1="370" y1="70" x2="370" y2="600" ${ln(C.woodDark, 12)}/>
  <line x1="120" y1="360" x2="620" y2="360" ${ln(C.woodDark, 12)}/>
  <!-- bookshelf right -->
  <rect x="760" y="150" width="360" height="470" rx="8" fill="${C.wood}"/>
  <rect x="782" y="172" width="316" height="426" fill="${C.woodDark}"/>
  <rect x="782" y="278" width="316" height="14" fill="${C.wood}"/>
  <rect x="782" y="386" width="316" height="14" fill="${C.wood}"/>
  <rect x="782" y="494" width="316" height="14" fill="${C.wood}"/>
  ${books(795, 190, 290, 82, [C.peachInk, C.skyInk, C.butterMid, C.sageMid, C.lilacMid, C.sageInk, C.white, C.peachMid])}
  ${books(795, 300, 290, 80, [C.sageInk, C.peachMid, C.skyInk, C.butterMid, C.sageMid, C.lilacMid, C.white, C.peachInk])}
  ${books(795, 408, 290, 80, [C.lilacMid, C.sageMid, C.peachInk, C.skyInk, C.butterMid, C.sageInk, C.white, C.peachMid])}
  ${books(795, 516, 290, 76, [C.skyInk, C.butterMid, C.sageMid, C.peachInk, C.lilacMid, C.sageInk, C.white, C.peachMid])}
  <!-- plant right -->
  ${plant(1130, 520, 1.15)}
  <!-- armchair -->
  <ellipse cx="440" cy="710" rx="260" ry="48" fill="#f0cfb8"/>
  <rect x="300" y="400" width="280" height="220" rx="64" fill="#c98d68"/>
  <rect x="340" y="490" width="200" height="140" rx="30" fill="#f0c9a8"/>
  <rect x="262" y="520" width="76" height="180" rx="34" fill="#ad7350"/>
  <rect x="542" y="520" width="76" height="180" rx="34" fill="#ad7350"/>
  <rect x="296" y="600" width="288" height="110" rx="30" fill="#c98d68"/>
  <line x1="340" y1="700" x2="330" y2="760" ${ln(C.ink, 8)}/>
  <line x1="540" y1="700" x2="550" y2="760" ${ln(C.ink, 8)}/>
  <!-- coffee table with book and cup -->
  <ellipse cx="760" cy="716" rx="190" ry="36" fill="#f0cfb8"/>
  <rect x="660" y="560" width="220" height="20" rx="10" fill="${C.wood}"/>
  <line x1="700" y1="580" x2="690" y2="720" ${ln(C.woodDark, 12)}/>
  <line x1="840" y1="580" x2="850" y2="720" ${ln(C.woodDark, 12)}/>
  ${openBook(755, 545, 0.56)}
  ${teacup(880, 545, 0.55)}
  <!-- floor lamp left -->
  <circle cx="90" cy="300" r="92" fill="${C.butterMid}" opacity="0.28"/>
  <path d="M52 170 L128 170 L152 270 L28 270 Z" fill="#f6e2a8"/>
  <line x1="90" y1="270" x2="90" y2="700" ${ln(C.ink, 9)}/>
  <ellipse cx="90" cy="706" rx="58" ry="14" fill="${C.woodDark}"/>
  <!-- rug -->
  <ellipse cx="600" cy="740" rx="470" ry="42" fill="#f0cfb8" opacity="0.65"/>
</svg>`;
}

/* ---------- Podcast cover ---------- */
function podcastCover() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
  <rect width="1280" height="720" fill="${C.sage}"/>
  <circle cx="1080" cy="130" r="86" fill="${C.butterMid}" opacity="0.9"/>
  <path d="M640 0 L1280 0 L900 720 L260 720 Z" fill="${C.white}" opacity="0.35"/>
  ${house(60, 500, 150, 160, 76)}
  ${house(240, 500, 180, 190, 90)}
  ${house(460, 500, 140, 150, 72)}
  ${house(640, 500, 190, 180, 86)}
  ${house(870, 500, 160, 165, 80)}
  ${house(1070, 500, 170, 170, 82)}
  <path d="M0 520 C 180 450 380 470 560 520 C 740 570 920 470 1280 500 L1280 720 L0 720 Z" fill="#d3e6da"/>
  <path d="M0 590 C 220 530 430 550 640 590 C 850 630 1040 550 1280 570 L1280 720 L0 720 Z" fill="#a8cbb8"/>
  <!-- desk -->
  <rect y="590" width="1280" height="130" fill="#f4e0cb"/>
  <line x1="0" y1="604" x2="1280" y2="604" ${ln('#e5c6a8', 5)}/>
  <!-- microphone -->
  <g transform="translate(500 190)">
    <rect x="-10" y="230" width="20" height="170" rx="10" fill="${C.ink}"/>
    <ellipse cx="0" cy="400" rx="100" ry="20" fill="${C.ink}"/>
    <rect x="-52" y="30" width="104" height="190" rx="52" fill="${C.skyInk}"/>
    <rect x="-36" y="48" width="72" height="120" rx="36" fill="${C.skyLight}"/>
    <path d="M-82 130 C -82 210 -40 250 0 250 C 40 250 82 210 82 130" fill="none" stroke="${C.ink}" stroke-width="12" stroke-linecap="round"/>
    <line x1="-82" y1="130" x2="-82" y2="170" ${ln(C.ink, 12)}/>
    <line x1="82" y1="130" x2="82" y2="170" ${ln(C.ink, 12)}/>
    <line x1="-52" y1="70" x2="52" y2="70" ${ln(C.skyInk, 5)} opacity="0.5"/>
    <line x1="-52" y1="95" x2="52" y2="95" ${ln(C.skyInk, 5)} opacity="0.5"/>
    <line x1="-52" y1="120" x2="52" y2="120" ${ln(C.skyInk, 5)} opacity="0.5"/>
  </g>
  <!-- headphones -->
  <g transform="translate(760 430)">
    <path d="M10 80 C 8 -10 150 -10 148 80" fill="none" stroke="${C.ink}" stroke-width="16" stroke-linecap="round"/>
    <rect x="-14" y="58" width="60" height="90" rx="26" fill="${C.lilacInk}"/>
    <rect x="112" y="58" width="60" height="90" rx="26" fill="${C.lilacInk}"/>
    <rect x="2" y="72" width="28" height="58" rx="14" fill="${C.ink}" opacity="0.2"/>
    <rect x="128" y="72" width="28" height="58" rx="14" fill="${C.ink}" opacity="0.2"/>
  </g>
  <!-- transcript sheet -->
  <g transform="translate(940 500) rotate(-4)">
    <rect x="0" y="0" width="230" height="160" rx="8" fill="${C.white}"/>
    <rect x="24" y="26" width="130" height="12" rx="6" fill="${C.sageInk}"/>
    <rect x="24" y="52" width="180" height="8" rx="4" fill="${C.line}"/>
    <rect x="24" y="72" width="160" height="8" rx="4" fill="${C.line}"/>
    <rect x="24" y="92" width="176" height="8" rx="4" fill="${C.line}"/>
    <rect x="24" y="112" width="120" height="8" rx="4" fill="${C.line}"/>
  </g>
  <!-- coffee -->
  ${teacup(300, 545, 0.8)}
  <!-- sound waves -->
  <path d="M620 330 C 650 300 650 400 620 370" ${ln(C.sageInk, 6)} opacity="0.55"/>
  <path d="M660 300 C 705 255 705 445 660 400" ${ln(C.sageInk, 6)} opacity="0.4"/>
  <path d="M700 270 C 760 210 760 490 700 430" ${ln(C.sageInk, 6)} opacity="0.28"/>
</svg>`;
}

/* ---------- Topic atlas ---------- */
const cell = 362;
function iconCell(x, y, content) {
  return `<g transform="translate(${x} ${y})">${content}</g>`;
}
function shadow(cx = 181, cy = 310, rx = 96, ry = 18) {
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${C.shadow}" opacity="0.07"/>`;
}
const icons = {
  home: `${shadow()}
    <rect x="104" y="150" width="154" height="132" rx="4" fill="#f7f4ee"/>
    <path d="M86 158 L181 78 L276 158 Z" fill="${C.sageInk}"/>
    <rect x="152" y="206" width="38" height="76" rx="3" fill="${C.peachInk}"/>
    <rect x="120" y="180" width="26" height="28" rx="3" fill="${C.skyLight}"/>
    <rect x="214" y="180" width="26" height="28" rx="3" fill="${C.skyLight}"/>
    <circle cx="270" cy="190" r="28" fill="${C.sageMid}"/>
    <rect x="266" y="206" width="8" height="76" fill="${C.woodDark}"/>`,
  work: `${shadow()}
    <rect x="70" y="272" width="222" height="16" rx="8" fill="${C.wood}"/>
    <rect x="104" y="196" width="154" height="82" rx="8" fill="${C.skyInk}"/>
    <rect x="118" y="210" width="126" height="54" rx="4" fill="${C.skyLight}"/>
    <rect x="92" y="268" width="178" height="12" rx="6" fill="${C.woodDark}"/>
    <rect x="248" y="228" width="40" height="44" rx="8" fill="${C.sageMid}"/>
    <path d="M288 238 C 310 236 312 264 288 264" fill="none" stroke="${C.sageInk}" stroke-width="8" stroke-linecap="round"/>`,
  travel: `${shadow()}
    <rect x="66" y="150" width="230" height="122" rx="28" fill="${C.butterMid}"/>
    <rect x="84" y="172" width="54" height="46" rx="8" fill="${C.skyLight}"/>
    <rect x="154" y="172" width="54" height="46" rx="8" fill="${C.skyLight}"/>
    <rect x="224" y="172" width="54" height="46" rx="8" fill="${C.skyLight}"/>
    <rect x="66" y="238" width="230" height="16" fill="${C.peachInk}"/>
    <circle cx="116" cy="280" r="20" fill="${C.ink}"/><circle cx="116" cy="280" r="8" fill="${C.white}"/>
    <circle cx="246" cy="280" r="20" fill="${C.ink}"/><circle cx="246" cy="280" r="8" fill="${C.white}"/>
    <path d="M152 150 L130 112 L148 112 L176 150" fill="none" stroke="${C.ink}" stroke-width="7" stroke-linejoin="round"/>
    <line x1="116" y1="112" x2="168" y2="112" ${ln(C.ink, 7)}/>`,
  cafe: `${shadow()}
    <ellipse cx="170" cy="300" rx="96" ry="18" fill="${C.sage}"/>
    <path d="M96 206 Q 100 286 146 292 L194 292 Q 240 286 244 206 Z" fill="${C.white}"/>
    <ellipse cx="170" cy="206" rx="74" ry="16" fill="#c9a176"/>
    <path d="M244 218 C 300 214 304 270 246 268" fill="none" stroke="${C.ink}" stroke-width="10" stroke-linecap="round"/>
    <path d="M120 202 C 128 188 142 188 148 200 C 154 188 170 188 178 202 C 166 212 140 216 120 202 Z" fill="${C.white}" opacity="0.8"/>
    <path d="M210 292 C 220 244 280 230 316 264 C 336 284 324 312 292 318 C 260 324 230 314 210 292 Z" fill="#e4b56a"/>
    <path d="M240 272 C 252 260 270 258 284 268" ${ln('#c08f44', 5)}/>
    <path d="M270 258 C 284 246 302 248 312 260" ${ln('#c08f44', 5)}/>`,
  shopping: `${shadow()}
    <path d="M102 208 C 100 150 190 146 194 208" fill="none" stroke="${C.ink}" stroke-width="10" stroke-linecap="round"/>
    <path d="M118 190 C 100 154 88 138 78 128 C 104 128 120 148 126 174 Z" fill="${C.sageMid}"/>
    <path d="M146 190 C 140 148 144 126 152 110 C 166 130 168 158 158 190 Z" fill="${C.sageInk}"/>
    <path d="M176 190 C 194 152 206 136 220 128 C 222 152 210 174 194 190 Z" fill="${C.sageMid}"/>
    <path d="M132 198 C 140 226 162 226 168 198 Z" fill="${C.peachInk}"/>
    <path d="M84 214 L278 214 L266 320 L96 320 Z" fill="#f0d3b5"/>
    <line x1="108" y1="244" x2="252" y2="244" ${ln(C.inkSoft, 4)} opacity="0.35"/>`,
  learn: `${shadow()}
    <path d="M60 238 C 104 218 146 220 181 240 C 216 220 258 218 302 238 L302 306 C 258 290 216 292 181 312 C 146 292 104 290 60 306 Z" fill="${C.sageInk}"/>
    <path d="M68 230 C 108 212 146 214 181 234 L181 304 C 146 286 108 284 68 300 Z" fill="${C.white}"/>
    <path d="M294 230 C 254 212 216 214 181 234 L181 304 C 216 286 254 284 294 300 Z" fill="${C.white}"/>
    <line x1="181" y1="234" x2="181" y2="304" ${ln(C.ink, 4)}/>
    <path d="M96 252 C 120 244 144 246 160 256" ${ln(C.line, 5)}/>
    <path d="M96 274 C 120 266 144 268 160 278" ${ln(C.line, 5)}/>
    <path d="M202 256 C 222 246 250 244 270 252" ${ln(C.line, 5)}/>
    <path d="M202 278 C 222 268 250 266 270 274" ${ln(C.line, 5)}/>
    <g transform="translate(220 120) rotate(38)">
      <rect x="0" y="0" width="22" height="150" rx="4" fill="${C.butterMid}"/>
      <path d="M0 150 L11 180 L22 150 Z" fill="${C.peachInk}"/>
      <rect x="0" y="0" width="22" height="22" fill="${C.peachMid}"/>
    </g>`,
  friends: `${shadow()}
    <path d="M58 120 H210 C 226 120 236 130 236 146 V232 C 236 248 226 258 210 258 H132 L96 292 L100 258 H58 C 42 258 32 248 32 232 V146 C 32 130 42 120 58 120 Z" fill="${C.sageMid}"/>
    <circle cx="92" cy="188" r="10" fill="${C.white}"/>
    <circle cx="134" cy="188" r="10" fill="${C.white}"/>
    <circle cx="176" cy="188" r="10" fill="${C.white}"/>
    <path d="M158 184 H304 C 320 184 330 194 330 210 V278 C 330 294 320 304 304 304 H238 L268 334 L226 304 H158 C 142 304 132 294 132 278 V210 C 132 194 142 184 158 184 Z" fill="${C.peachMid}"/>
    <circle cx="196" cy="244" r="9" fill="${C.white}"/>
    <circle cx="232" cy="244" r="9" fill="${C.white}"/>
    <circle cx="268" cy="244" r="9" fill="${C.white}"/>`,
  nature: `${shadow()}
    <circle cx="270" cy="118" r="44" fill="${C.butterMid}"/>
    <g stroke="${C.butterMid}" stroke-width="8" stroke-linecap="round">
      <line x1="270" y1="52" x2="270" y2="30"/><line x1="270" y1="184" x2="270" y2="206"/>
      <line x1="204" y1="118" x2="182" y2="118"/><line x1="336" y1="118" x2="358" y2="118"/>
      <line x1="224" y1="72" x2="208" y2="56"/><line x1="316" y1="72" x2="332" y2="56"/>
    </g>
    <path d="M128 206 L234 206 L220 320 L142 320 Z" fill="${C.peachMid}"/>
    <rect x="118" y="190" width="126" height="24" rx="8" fill="#d18f6f"/>
    <path d="M181 190 C 178 138 166 112 150 94" ${ln(C.sageInk, 8)}/>
    <path d="M181 190 C 194 138 208 116 230 104" ${ln(C.sageInk, 8)}/>
    <path d="M168 148 C 120 132 92 150 92 178 C 122 194 158 180 168 148 Z" fill="${C.sageMid}"/>
    <path d="M198 156 C 244 136 276 154 278 182 C 248 198 210 186 198 156 Z" fill="${C.sageInk}"/>
    <path d="M176 118 C 140 90 146 52 168 42 C 188 62 194 92 176 118 Z" fill="${C.sageMid}"/>`,
  sport: `${shadow()}
    <circle cx="104" cy="262" r="54" fill="none" stroke="${C.ink}" stroke-width="12"/>
    <circle cx="104" cy="262" r="10" fill="${C.ink}"/>
    <circle cx="258" cy="262" r="54" fill="none" stroke="${C.ink}" stroke-width="12"/>
    <circle cx="258" cy="262" r="10" fill="${C.ink}"/>
    <path d="M104 262 L160 190 L226 190 L258 262" fill="none" stroke="${C.skyInk}" stroke-width="12" stroke-linejoin="round"/>
    <path d="M160 190 L190 262" fill="none" stroke="${C.skyInk}" stroke-width="10"/>
    <path d="M130 170 L170 170" ${ln(C.ink, 10)}/>
    <path d="M226 190 L246 166" ${ln(C.ink, 10)}/>
    <path d="M246 166 L268 170" ${ln(C.ink, 10)}/>
    <path d="M226 190 L238 166" ${ln(C.ink, 10)}/>
    <circle cx="170" cy="170" r="12" fill="${C.peachInk}"/>`,
  celebrate: `${shadow()}
    <path d="M60 80 L110 60 L160 80" fill="none" stroke="${C.sageInk}" stroke-width="6"/>
    <path d="M60 80 L72 120 L48 120 Z" fill="${C.peachMid}"/>
    <path d="M110 60 L122 100 L98 100 Z" fill="${C.skyInk}"/>
    <path d="M160 80 L172 120 L148 120 Z" fill="${C.butterMid}"/>
    <rect x="106" y="150" width="150" height="140" rx="10" fill="${C.butterMid}"/>
    <rect x="166" y="150" width="30" height="140" fill="${C.peachInk}"/>
    <rect x="106" y="194" width="150" height="30" fill="${C.peachInk}"/>
    <path d="M126 150 C 126 106 160 94 181 120 C 202 94 236 106 236 150 Z" fill="${C.peachInk}"/>
    <circle cx="140" cy="260" r="8" fill="${C.skyInk}"/>
    <circle cx="222" cy="260" r="8" fill="${C.sageInk}"/>
    <circle cx="222" cy="176" r="8" fill="${C.skyInk}"/>`,
  culture: `${shadow()}
    <path d="M90 220 C 90 150 160 112 230 130 C 300 148 318 218 286 270 C 266 302 238 286 230 268 C 220 246 200 248 194 268 C 186 296 150 306 122 284 C 100 268 90 248 90 220 Z" fill="#f0c4ab"/>
    <circle cx="150" cy="186" r="16" fill="${C.skyInk}"/>
    <circle cx="204" cy="166" r="16" fill="${C.sageInk}"/>
    <circle cx="254" cy="188" r="16" fill="${C.butterMid}"/>
    <circle cx="152" cy="242" r="16" fill="${C.lilacInk}"/>
    <circle cx="212" cy="228" r="16" fill="${C.peachInk}"/>
    <g transform="translate(254 214) rotate(28)">
      <rect x="0" y="0" width="18" height="150" rx="4" fill="${C.woodDark}"/>
      <rect x="0" y="150" width="18" height="30" rx="6" fill="${C.ink}"/>
      <path d="M0 0 C -24 -24 2 -52 18 0 Z" fill="${C.skyInk}"/>
    </g>`,
  technology: `${shadow()}
    <rect x="94" y="94" width="108" height="200" rx="18" fill="${C.ink}"/>
    <rect x="108" y="112" width="80" height="160" rx="8" fill="${C.skyLight}"/>
    <circle cx="148" cy="284" r="8" fill="${C.white}" opacity="0.7"/>
    <path d="M220 120 C 220 52 330 52 330 120" fill="none" stroke="${C.ink}" stroke-width="14" stroke-linecap="round"/>
    <rect x="202" y="100" width="42" height="70" rx="18" fill="${C.lilacInk}"/>
    <rect x="308" y="100" width="42" height="70" rx="18" fill="${C.lilacInk}"/>
    <rect x="212" y="112" width="22" height="46" rx="11" fill="${C.ink}" opacity="0.2"/>
    <rect x="318" y="112" width="22" height="46" rx="11" fill="${C.ink}" opacity="0.2"/>`,
};

const atlasOrder = ['home', 'work', 'travel', 'cafe', 'shopping', 'learn', 'friends', 'nature', 'sport', 'celebrate', 'culture', 'technology'];
const atlas = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1448 1086" width="1448" height="1086">
${atlasOrder.map((key, i) => iconCell((i % 4) * cell, Math.floor(i / 4) * cell, icons[key])).join('\n')}
</svg>`;

/* ---------- Write sources + web images ---------- */
const files = {
  'stories-level-a1': levelA1(),
  'stories-level-a2': levelA2(),
  'stories-level-b1': levelB1(),
  'stories-level-b2': levelB2(),
};
for (const [name, content] of Object.entries(files)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600" role="img" aria-label="Flat editorial illustration for German stories">${content}</svg>`;
  writeFileSync(`${SOURCE}/${name}.svg`, svg);
  await sharp(Buffer.from(svg)).resize(1200, 900).webp({ quality: 88 }).toFile(`${PUBLIC}/${name}.webp`);
}

writeFileSync(`${SOURCE}/reading-room.svg`, readingRoom());
await sharp(Buffer.from(readingRoom())).resize(1200, 800).webp({ quality: 88 }).toFile(`${PUBLIC}/reading-room.webp`);

writeFileSync(`${SOURCE}/podcast-cover.svg`, podcastCover());
await sharp(Buffer.from(podcastCover())).resize(1280, 720).webp({ quality: 88 }).toFile(`${PUBLIC}/podcast-cover.webp`);

writeFileSync(`${SOURCE}/topic-atlas.svg`, atlas);
await sharp(Buffer.from(atlas)).webp({ quality: 90 }).toFile(`${PUBLIC}/topic-atlas.webp`);
// The Vocabulary heading shows one drawing, so it does not need the whole atlas.
await sharp(Buffer.from(atlas)).extract({ left: 0, top: cell, width: cell, height: cell }).webp({ quality: 90 }).toFile(`${PUBLIC}/topic-shopping.webp`);

/* ---------- Home and learning-hub illustrations (flat editorial) ---------- */
function homeHouses() {
  return [
    house(22, 332, 86, 96, 46, '#f7f4ee', '#e7c6b0', '#b9d3c3', C.skyLight),
    house(138, 332, 112, 126, 58, '#f7f4ee', '#e7c6b0', '#b9d3c3', C.skyLight),
    house(392, 332, 104, 116, 54, '#f7f4ee', '#e7c6b0', '#b9d3c3', C.skyLight),
    house(520, 332, 80, 90, 42, '#f7f4ee', '#e7c6b0', '#b9d3c3', C.skyLight),
  ].join('');
}

function homeFrame(sky, sun = C.butterMid, houses = true) {
  return `<rect width="600" height="800" fill="${sky}"/>
    <circle cx="468" cy="140" r="56" fill="${sun}" opacity="0.88"/>
    <path d="M330 0 H600 V800 H90 Z" fill="${C.white}" opacity="0.36"/>
    ${houses ? homeHouses() : ''}
    <path d="M0 520 C 120 450 260 470 390 520 C 490 558 550 500 600 510 V800 H0 Z" fill="#d3e6da"/>
    <path d="M0 610 C 150 550 310 570 450 610 C 520 630 570 590 600 600 V800 H0 Z" fill="#a8cbb8"/>`;
}

function homeDesk(top = 650) {
  return `<rect x="0" y="${top}" width="600" height="${800 - top}" fill="#f4e0cb"/>
    <line x1="0" y1="${top + 12}" x2="600" y2="${top + 12}" ${ln('#e5c6a8', 4)}/>`;
}

function headphones(x, y, scale, color) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M8 92 C 6 8 116 8 114 92" fill="none" stroke="${C.ink}" stroke-width="10" stroke-linecap="round"/>
    <rect x="-16" y="72" width="46" height="66" rx="20" fill="${color}"/>
    <rect x="84" y="72" width="46" height="66" rx="20" fill="${color}"/>
    <rect x="-4" y="84" width="22" height="42" rx="11" fill="${C.ink}" opacity="0.2"/>
    <rect x="96" y="84" width="22" height="42" rx="11" fill="${C.ink}" opacity="0.2"/>
  </g>`;
}

function glasses(x, y, scale = 1) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <circle cx="22" cy="18" r="20" fill="${C.white}" fill-opacity="0.35" stroke="${C.ink}" stroke-width="5"/>
    <circle cx="74" cy="18" r="20" fill="${C.white}" fill-opacity="0.35" stroke="${C.ink}" stroke-width="5"/>
    <path d="M42 16 C 46 12 50 12 54 16" ${ln(C.ink, 4)}/>
    <path d="M2 12 L-20 6" ${ln(C.ink, 4)}/>
    <path d="M94 12 L116 6" ${ln(C.ink, 4)}/>
  </g>`;
}

function homeStories() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" width="600" height="800">
  ${homeFrame(C.sage)}
  <circle cx="110" cy="290" r="98" fill="${C.butterMid}" opacity="0.2"/>
  <path d="M64 246 H156 L182 356 H38 Z" fill="${C.butterMid}"/>
  <line x1="110" y1="356" x2="110" y2="640" ${ln(C.ink, 8)}/>
  <ellipse cx="110" cy="644" rx="60" ry="13" fill="${C.woodDark}"/>
  ${homeDesk(650)}
  ${openBook(322, 590, 0.9)}
  ${teacup(510, 628, 0.52)}
  <path d="M446 476 C 470 458 486 456 500 464" ${ln(C.sageInk, 4)} opacity="0.5"/>
  <path d="M436 500 C 454 490 466 488 478 492" ${ln(C.sageInk, 4)} opacity="0.35"/>
</svg>`;
}

function homeBooks() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" width="600" height="800">
  ${homeFrame(C.peach)}
  ${homeDesk(660)}
  <ellipse cx="270" cy="656" rx="196" ry="20" fill="${C.ink}" opacity="0.06"/>
  <g transform="translate(118 286) rotate(-4 90 165)">
    <rect x="0" y="0" width="186" height="336" rx="10" fill="${C.sageInk}"/>
    <rect x="0" y="0" width="28" height="336" rx="8" fill="#184a39"/>
    <rect x="46" y="34" width="112" height="268" rx="6" fill="none" stroke="${C.white}" stroke-opacity="0.32" stroke-width="3"/>
    <rect x="66" y="78" width="72" height="12" rx="6" fill="${C.white}" opacity="0.78"/>
    <rect x="66" y="102" width="52" height="9" rx="4.5" fill="${C.white}" opacity="0.5"/>
    <circle cx="102" cy="188" r="28" fill="${C.butterMid}" opacity="0.9"/>
    <path d="M88 190 C 98 176 112 176 122 190" ${ln(C.white, 4)} opacity="0.75"/>
    <path d="M128 336 L146 336 L146 378 L137 366 L128 378 Z" fill="${C.peachInk}"/>
  </g>
  ${headphones(338, 486, 0.86, C.lilacInk)}
  ${teacup(520, 638, 0.5)}
</svg>`;
}

function homeVideoCourse() {
  const stripes = [0, 1, 2, 3, 4].map(i => `<path d="M${176 + i * 56} 352 h24 l-20 46 h-24 Z" fill="${C.white}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" width="600" height="800">
  ${homeFrame(C.butter)}
  ${homeDesk(660)}
  <ellipse cx="300" cy="656" rx="188" ry="20" fill="${C.ink}" opacity="0.07"/>
  <rect x="146" y="606" width="312" height="28" rx="5" fill="${C.sageMid}"/>
  <rect x="164" y="634" width="276" height="26" rx="5" fill="${C.peachInk}"/>
  <rect x="160" y="398" width="284" height="212" rx="16" fill="${C.ink}"/>
  <circle cx="302" cy="504" r="50" fill="${C.butterMid}"/>
  <path d="M286 478 L338 504 L286 530 Z" fill="${C.ink}"/>
  <g transform="rotate(-13 160 400)">
    <rect x="160" y="352" width="284" height="48" rx="10" fill="${C.ink}"/>
    ${stripes}
  </g>
  ${glasses(452, 596, 0.72)}
  ${teacup(112, 640, 0.46)}
</svg>`;
}

function homeVocabulary() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" width="600" height="800">
  ${homeFrame(C.sky)}
  ${homeDesk(650)}
  <ellipse cx="300" cy="620" rx="196" ry="22" fill="${C.ink}" opacity="0.06"/>
  <g transform="translate(0 80) rotate(-14 262 470)">
    <rect x="152" y="328" width="180" height="236" rx="16" fill="#fffdf9" stroke="${C.line}" stroke-width="3"/>
    <rect x="170" y="346" width="144" height="10" rx="5" fill="${C.sageMid}"/>
    <rect x="170" y="378" width="112" height="12" rx="6" fill="${C.ink}" opacity="0.55"/>
    <rect x="170" y="408" width="86" height="9" rx="4.5" fill="${C.line}"/>
    <rect x="170" y="430" width="122" height="9" rx="4.5" fill="${C.line}"/>
    <rect x="170" y="452" width="98" height="9" rx="4.5" fill="${C.line}"/>
  </g>
  <g transform="translate(0 80) rotate(13 352 470)">
    <rect x="264" y="320" width="180" height="236" rx="16" fill="${C.butterMid}"/>
    <rect x="282" y="338" width="144" height="10" rx="5" fill="${C.peachInk}" opacity="0.8"/>
    <rect x="282" y="370" width="118" height="12" rx="6" fill="${C.ink}" opacity="0.55"/>
    <rect x="282" y="400" width="96" height="9" rx="4.5" fill="${C.ink}" opacity="0.22"/>
    <rect x="282" y="422" width="128" height="9" rx="4.5" fill="${C.ink}" opacity="0.22"/>
    <rect x="282" y="444" width="84" height="9" rx="4.5" fill="${C.ink}" opacity="0.22"/>
  </g>
  <g transform="translate(0 80) rotate(-2 310 480)">
    <rect x="216" y="300" width="188" height="244" rx="18" fill="${C.white}" stroke="${C.line}" stroke-width="3"/>
    <rect x="236" y="320" width="148" height="12" rx="6" fill="${C.skyInk}"/>
    <rect x="236" y="354" width="122" height="14" rx="7" fill="${C.ink}" opacity="0.6"/>
    <rect x="236" y="388" width="92" height="10" rx="5" fill="${C.line}"/>
    <rect x="236" y="410" width="132" height="10" rx="5" fill="${C.line}"/>
    <rect x="236" y="432" width="104" height="10" rx="5" fill="${C.line}"/>
    <circle cx="370" cy="468" r="14" fill="${C.peach}"/>
  </g>
  <circle cx="468" cy="588" r="46" fill="${C.white}" fill-opacity="0.4" stroke="${C.ink}" stroke-width="9"/>
  <line x1="502" y1="622" x2="540" y2="660" ${ln(C.ink, 12)}/>
  <g transform="translate(96 566) rotate(32)">
    <rect x="0" y="0" width="16" height="150" rx="4" fill="${C.butterMid}"/>
    <path d="M0 0 L8 -22 L16 0 Z" fill="${C.peachInk}"/>
    <rect x="0" y="0" width="16" height="18" fill="${C.sageMid}"/>
  </g>
</svg>`;
}

function homeGrammar() {
  const blockPalette = [C.sageMid, C.butterMid, C.skyInk, C.peachInk, C.lilacInk];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" width="600" height="800">
  ${homeFrame(C.lilac)}
  ${homeDesk(650)}
  <ellipse cx="290" cy="624" rx="210" ry="22" fill="${C.ink}" opacity="0.06"/>
  <rect x="118" y="566" width="152" height="84" rx="10" fill="${blockPalette[0]}"/>
  <rect x="132" y="484" width="124" height="82" rx="10" fill="${blockPalette[1]}"/>
  <rect x="146" y="406" width="96" height="78" rx="10" fill="${blockPalette[2]}"/>
  <rect x="292" y="506" width="136" height="144" rx="12" fill="${blockPalette[3]}"/>
  <path d="M328 650 V562 A32 32 0 0 1 392 562 V650 H366 V568 A6 6 0 0 0 354 568 V650 Z" fill="${C.woodLight}"/>
  <circle cx="430" cy="452" r="42" fill="${blockPalette[4]}" opacity="0.9"/>
  <rect x="382" y="472" width="62" height="26" rx="8" fill="${blockPalette[1]}"/>
  <g transform="translate(368 562) rotate(5 95 65)">
    <rect x="0" y="0" width="198" height="132" rx="12" fill="${C.white}" stroke="${C.line}" stroke-width="3"/>
    <rect x="22" y="24" width="116" height="9" rx="4.5" fill="${C.lilacInk}"/>
    <rect x="22" y="48" width="152" height="8" rx="4" fill="${C.line}"/>
    <rect x="22" y="68" width="128" height="8" rx="4" fill="${C.line}"/>
    <rect x="22" y="88" width="140" height="8" rx="4" fill="${C.line}"/>
  </g>
  <g transform="translate(112 574) rotate(-36)">
    <rect x="0" y="0" width="16" height="158" rx="4" fill="${C.skyInk}"/>
    <path d="M0 0 L8 -22 L16 0 Z" fill="${C.peachInk}"/>
    <rect x="0" y="0" width="16" height="18" fill="${C.butterMid}"/>
    <path d="M0 158 h16 v10 h-16 Z" fill="${C.ink}" opacity="0.7"/>
  </g>
</svg>`;
}

function homeActiveLearning() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640" width="640" height="640">
  <rect width="640" height="640" fill="${C.sage}"/>
  <circle cx="512" cy="112" r="56" fill="${C.butterMid}" opacity="0.9"/>
  <path d="M360 0 H640 V640 H150 Z" fill="${C.white}" opacity="0.36"/>
  <path d="M0 420 C 140 360 280 376 420 420 C 520 452 590 404 640 412 V640 H0 Z" fill="#d3e6da"/>
  <path d="M0 486 C 160 436 330 452 470 486 C 550 506 600 470 640 478 V640 H0 Z" fill="#a8cbb8"/>
  <rect x="0" y="512" width="640" height="128" fill="#f4e0cb"/>
  <line x1="0" y1="524" x2="640" y2="524" ${ln('#e5c6a8', 4)}/>
  <ellipse cx="330" cy="594" rx="200" ry="18" fill="${C.ink}" opacity="0.06"/>
  <g transform="translate(186 266) rotate(-3 130 140)">
    <rect x="0" y="24" width="260" height="292" rx="16" fill="${C.white}" stroke="${C.line}" stroke-width="3"/>
    <rect x="0" y="24" width="260" height="58" rx="16" fill="${C.sageInk}"/>
    <rect x="0" y="62" width="260" height="20" fill="${C.sageInk}"/>
    <g fill="${C.butterMid}">
      <circle cx="28" cy="24" r="9"/><circle cx="68" cy="24" r="9"/><circle cx="108" cy="24" r="9"/><circle cx="148" cy="24" r="9"/><circle cx="188" cy="24" r="9"/><circle cx="228" cy="24" r="9"/>
    </g>
    <rect x="30" y="112" width="200" height="12" rx="6" fill="${C.ink}" opacity="0.55"/>
    <rect x="30" y="144" width="152" height="9" rx="4.5" fill="${C.line}"/>
    <rect x="30" y="166" width="184" height="9" rx="4.5" fill="${C.line}"/>
    <rect x="30" y="206" width="204" height="38" rx="9" fill="${C.sky}" stroke="${C.skyInk}" stroke-width="2.5"/>
    <path d="M46 225 L58 237 L82 210" ${ln(C.sageInk, 6)}/>
    <rect x="96" y="220" width="112" height="9" rx="4.5" fill="${C.skyInk}" opacity="0.45"/>
    <rect x="30" y="262" width="168" height="9" rx="4.5" fill="${C.line}"/>
  </g>
  <g transform="translate(474 250) rotate(8 54 46)">
    <rect x="0" y="0" width="112" height="94" rx="10" fill="${C.butterMid}"/>
    <rect x="18" y="22" width="76" height="9" rx="4.5" fill="${C.ink}" opacity="0.55"/>
    <rect x="18" y="44" width="58" height="8" rx="4" fill="${C.ink}" opacity="0.32"/>
    <rect x="18" y="62" width="68" height="8" rx="4" fill="${C.ink}" opacity="0.32"/>
  </g>
  ${plant(76, 467, 0.62)}
  ${teacup(474, 492, 0.5)}
  <g transform="translate(388 446) rotate(42)">
    <rect x="0" y="0" width="16" height="150" rx="4" fill="${C.peachInk}"/>
    <path d="M0 0 L8 -22 L16 0 Z" fill="${C.sageMid}"/>
    <rect x="0" y="0" width="16" height="18" fill="${C.butterMid}"/>
    <path d="M0 150 h16 v10 h-16 Z" fill="${C.ink}" opacity="0.7"/>
  </g>
</svg>`;
}

const homeArt = {
  'home-stories': homeStories(),
  'home-books': homeBooks(),
  'home-video-course': homeVideoCourse(),
  'home-vocabulary-v2': homeVocabulary(),
  'home-grammar-v2': homeGrammar(),
  'home-active-learning': homeActiveLearning(),
};
for (const [name, svg] of Object.entries(homeArt)) {
  writeFileSync(`${SOURCE}/${name}.svg`, svg);
  const size = name === 'home-active-learning' ? [640, 640] : [480, 640];
  await sharp(Buffer.from(svg)).resize(size[0], size[1]).webp({ quality: 88 }).toFile(`${PUBLIC}/${name}.webp`);
}

/* ---------- Home resource cards (muted flat editorial, 1200x750 / 16:10) ---------- */
const H = {
  paper: '#f8f6f0', white: '#fbfaf5', ink: '#2b3933', inkSoft: '#67766e', line: '#d6ded8',
  sage: '#e7eee8', sageDeep: '#d3e0d6', sageMid: '#8da997', sageInk: '#3e6050',
  mint: '#e4eeeb', mintDeep: '#d0e0da', mintLow: '#bdd0c8',
  sky: '#e6edf3', skyDeep: '#d4dfe7', skyMid: '#9cb5c9', skyInk: '#45627a',
  lilac: '#ede9f2', lilacDeep: '#ddd5e4', lilacMid: '#b3a3c0', lilacInk: '#655276',
  peach: '#f2e8e0', peachDeep: '#e7d5c7', peachMid: '#d4a68b', peachInk: '#875539',
  butter: '#f2ebdb', butterDeep: '#e5dac2', butterMid: '#d9c182', butterInk: '#765b24',
  wood: '#d9c3aa', woodDark: '#b69779', woodLight: '#e7d4bd',
};

function hHouse(x, baseY, w, h, roofH, roof) {
  const top = baseY - h;
  return `<g>
    <rect x="${x}" y="${top}" width="${w}" height="${h}" fill="#f3eee6"/>
    <rect x="${x + w * 0.14}" y="${top + h * 0.22}" width="${w * 0.18}" height="${h * 0.17}" rx="2" fill="${H.sky}"/>
    <rect x="${x + w * 0.68}" y="${top + h * 0.22}" width="${w * 0.18}" height="${h * 0.17}" rx="2" fill="${H.sky}"/>
    <path d="M${x - 6} ${top} L${x + w / 2} ${top - roofH} L${x + w + 6} ${top} Z" fill="${roof}"/>
  </g>`;
}

function hLandscape(bg, hill1, hill2, { houses = true, sun = true } = {}) {
  const rows = houses ? [
    hHouse(64, 492, 104, 108, 50, '#d8bfae'),
    hHouse(188, 492, 82, 86, 40, '#cdb6a6'),
    hHouse(918, 492, 96, 98, 46, '#d8bfae'),
    hHouse(1038, 492, 84, 84, 40, '#cdb6a6'),
  ].join('') : '';
  return `<rect width="1200" height="750" fill="${bg}"/>
    ${sun ? `<circle cx="1012" cy="122" r="68" fill="${H.butterMid}" opacity=".5"/>` : ''}
    <path d="M780 0 H1200 V750 H540 Z" fill="${H.paper}" opacity=".24"/>
    ${rows}
    <path d="M0 498 C 180 442 380 456 540 500 C 700 544 900 450 1200 486 V750 H0 Z" fill="${hill1}"/>
    <path d="M0 566 C 220 520 440 546 650 568 C 860 590 1020 540 1200 552 V750 H0 Z" fill="${hill2}"/>
    <rect x="0" y="610" width="1200" height="140" fill="${H.wood}"/>
    <line x1="0" y1="623" x2="1200" y2="623" stroke="${H.woodLight}" stroke-width="4"/>`;
}

function hOpenBook(cx, cy, scale = 1) {
  return `<g transform="translate(${cx} ${cy}) scale(${scale}) translate(-400 -493)">
    <path d="M392 472 C 340 440 270 440 220 468 L204 552 C 264 532 332 534 400 558 C 468 534 536 532 596 552 L580 468 C 530 440 460 440 408 472 Z" fill="${H.sageInk}"/>
    <path d="M400 462 C 355 432 285 432 238 458 L222 536 C 276 518 340 520 400 546 Z" fill="${H.paper}"/>
    <path d="M400 462 C 445 432 515 432 562 458 L578 536 C 524 518 460 520 400 546 Z" fill="${H.paper}"/>
    <line x1="400" y1="462" x2="400" y2="548" ${ln(H.ink, 3)}/>
    <path d="M258 480 C 304 466 350 468 380 482" ${ln('#c9d3cc', 4)}/>
    <path d="M254 498 C 302 484 350 486 380 500" ${ln('#c9d3cc', 4)}/>
    <path d="M250 516 C 298 502 346 504 380 518" ${ln('#c9d3cc', 4)}/>
    <path d="M420 482 C 450 468 496 466 542 480" ${ln('#c9d3cc', 4)}/>
    <path d="M420 500 C 450 486 498 484 546 498" ${ln('#c9d3cc', 4)}/>
    <path d="M420 518 C 454 504 502 502 550 516" ${ln('#c9d3cc', 4)}/>
    <g>
      <path d="M470 458 C 458 438 442 430 436 420" ${ln(H.sageInk, 3)}/>
      <path d="M462 446 C 446 448 438 440 438 430 C 450 428 460 434 462 446 Z" fill="${H.sageMid}"/>
      <path d="M456 434 C 468 422 480 420 486 426 C 480 436 468 440 456 434 Z" fill="${H.sageMid}"/>
      <path d="M452 454 C 438 458 428 452 426 442 C 438 438 448 444 452 454 Z" fill="${H.sageInk}"/>
    </g>
    <path d="M402 474 C 406 512 410 536 412 566 L400 580 L388 566 C 392 536 394 512 398 474 Z" fill="${H.peachMid}"/>
  </g>`;
}

function hTeacup(cx, cy, scale = 1) {
  return `<g transform="translate(${cx} ${cy}) scale(${scale})">
    <ellipse cx="0" cy="42" rx="70" ry="16" fill="${H.sageDeep}" opacity=".8"/>
    <ellipse cx="0" cy="40" rx="60" ry="12" fill="${H.paper}"/>
    <path d="M58 2 C 98 0 102 36 60 36" fill="none" stroke="${H.ink}" stroke-width="7" stroke-linecap="round"/>
    <path d="M-52 0 Q -48 40 -18 46 L 18 46 Q 48 40 52 0 Z" fill="${H.paper}"/>
    <ellipse cx="0" cy="0" rx="52" ry="11" fill="#b99775"/>
    <g opacity=".55">
      <path d="M-10 -22 C -22 -44 2 -56 -10 -76" fill="none" stroke="${H.inkSoft}" stroke-width="4" stroke-linecap="round"/>
      <path d="M14 -22 C 4 -40 24 -52 14 -68" fill="none" stroke="${H.inkSoft}" stroke-width="4" stroke-linecap="round"/>
    </g>
  </g>`;
}

function hPlant(cx, cy, scale = 1) {
  return `<g transform="translate(${cx} ${cy}) scale(${scale})">
    <ellipse cx="0" cy="72" rx="60" ry="12" fill="${H.ink}" opacity=".07"/>
    <path d="M-38 0 L38 0 L28 72 L-28 72 Z" fill="${H.peachMid}"/>
    <rect x="-44" y="-12" width="88" height="18" rx="7" fill="${H.peachInk}" opacity=".85"/>
    <path d="M0 -12 C -2 -48 -8 -66 -14 -82" ${ln(H.sageInk, 4)}/>
    <path d="M0 -12 C 8 -44 14 -62 24 -76" ${ln(H.sageInk, 4)}/>
    <path d="M-4 -26 C -36 -38 -58 -26 -58 -8 C -40 4 -12 -4 -4 -26 Z" fill="${H.sageMid}"/>
    <path d="M6 -34 C 38 -48 62 -38 64 -20 C 46 -6 18 -12 6 -34 Z" fill="${H.sageInk}"/>
    <path d="M-6 -44 C -30 -62 -28 -86 -12 -92 C 2 -78 6 -60 -6 -44 Z" fill="${H.sageMid}"/>
    <path d="M14 -54 C 36 -68 54 -62 58 -46 C 44 -32 24 -38 14 -54 Z" fill="${H.sageMid}"/>
  </g>`;
}

function hPencil(x, y, len, rot, body) {
  return `<g transform="translate(${x} ${y}) rotate(${rot})">
    <rect x="-9" y="0" width="18" height="${len}" rx="5" fill="${body}"/>
    <path d="M-9 ${len} L0 ${len + 28} L9 ${len} Z" fill="${H.peachMid}"/>
    <path d="M-3.5 ${len + 17} L0 ${len + 28} L3.5 ${len + 17} Z" fill="${H.ink}" opacity=".7"/>
    <rect x="-9" y="0" width="18" height="24" rx="5" fill="${H.ink}" opacity=".28"/>
  </g>`;
}

function hHeadphones(x, y, scale, color) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M8 92 C 6 8 116 8 114 92" fill="none" stroke="${H.ink}" stroke-width="10" stroke-linecap="round"/>
    <rect x="-16" y="72" width="46" height="66" rx="20" fill="${color}"/>
    <rect x="84" y="72" width="46" height="66" rx="20" fill="${color}"/>
    <rect x="-4" y="84" width="22" height="42" rx="11" fill="${H.ink}" opacity=".2"/>
    <rect x="96" y="84" width="22" height="42" rx="11" fill="${H.ink}" opacity=".2"/>
  </g>`;
}

function hGlasses(x, y, scale = 1) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <circle cx="22" cy="18" r="20" fill="${H.paper}" fill-opacity=".45" stroke="${H.ink}" stroke-width="5"/>
    <circle cx="74" cy="18" r="20" fill="${H.paper}" fill-opacity=".45" stroke="${H.ink}" stroke-width="5"/>
    <path d="M42 16 C 46 12 50 12 54 16" ${ln(H.ink, 4)}/>
    <path d="M2 12 L-20 6" ${ln(H.ink, 4)}/>
    <path d="M94 12 L116 6" ${ln(H.ink, 4)}/>
  </g>`;
}

function homeResourceStories() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 750" width="1200" height="750">
  ${hLandscape(H.sage, H.sageDeep, H.mintLow)}
  <ellipse cx="600" cy="672" rx="330" ry="24" fill="${H.ink}" opacity=".06"/>
  ${hPlant(178, 584, 1.45)}
  ${hOpenBook(600, 532, 1.86)}
  ${hTeacup(982, 646, 1.15)}
</svg>`;
}

function homeResourceBooks() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 750" width="1200" height="750">
  ${hLandscape(H.peach, H.peachDeep, '#d2c1b1')}
  <g transform="translate(108 608)">
    <rect x="0" y="-66" width="206" height="34" rx="8" fill="${H.skyMid}"/>
    <rect x="18" y="-32" width="188" height="32" rx="8" fill="${H.peachMid}"/>
    <rect x="4" y="0" width="206" height="34" rx="8" fill="${H.sageMid}"/>
    <rect x="24" y="-58" width="156" height="6" rx="3" fill="${H.paper}" opacity=".45"/>
    <rect x="42" y="-22" width="140" height="6" rx="3" fill="${H.paper}" opacity=".4"/>
    <rect x="16" y="10" width="176" height="6" rx="3" fill="${H.paper}" opacity=".4"/>
  </g>
  <ellipse cx="560" cy="650" rx="190" ry="20" fill="${H.ink}" opacity=".06"/>
  <g transform="translate(420 214) rotate(-5 155 200)">
    <rect x="0" y="0" width="300" height="400" rx="14" fill="${H.sageInk}"/>
    <rect x="0" y="0" width="42" height="400" rx="12" fill="#355445"/>
    <rect x="62" y="38" width="204" height="320" rx="8" fill="none" stroke="${H.paper}" stroke-opacity=".32" stroke-width="4"/>
    <rect x="102" y="98" width="126" height="16" rx="8" fill="${H.paper}" opacity=".7"/>
    <rect x="122" y="128" width="86" height="10" rx="5" fill="${H.paper}" opacity=".42"/>
    <circle cx="164" cy="232" r="42" fill="${H.butterMid}" opacity=".82"/>
    <path d="M143 237 C 151 224 162 220 174 228" fill="none" stroke="${H.paper}" stroke-width="5" stroke-linecap="round" opacity=".75"/>
    <path d="M228 400 L252 400 L252 462 L240 446 L228 462 Z" fill="${H.peachMid}"/>
  </g>
  ${hHeadphones(842, 451, 1.15, H.lilacInk)}
  ${hTeacup(1046, 650, 0.82)}
</svg>`;
}

function homeResourceVideoCourse() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 750" width="1200" height="750">
  ${hLandscape(H.butter, H.butterDeep, '#cdbf9f')}
  <g transform="translate(120 344) rotate(-8)">
    <ellipse cx="140" cy="252" rx="150" ry="16" fill="${H.ink}" opacity=".06"/>
    <rect x="20" y="72" width="236" height="176" rx="14" fill="${H.ink}"/>
    <rect x="40" y="102" width="196" height="126" rx="8" fill="${H.sky}"/>
    <rect x="58" y="124" width="112" height="11" rx="5.5" fill="${H.skyInk}" opacity=".55"/>
    <rect x="58" y="150" width="146" height="11" rx="5.5" fill="${H.skyInk}" opacity=".32"/>
    <rect x="58" y="176" width="94" height="11" rx="5.5" fill="${H.skyInk}" opacity=".32"/>
    <g transform="rotate(-16 20 72)">
      <rect x="10" y="34" width="254" height="38" rx="8" fill="${H.ink}"/>
      <path d="M32 34 L60 34 L42 72 L14 72 Z" fill="${H.paper}"/>
      <path d="M92 34 L120 34 L102 72 L74 72 Z" fill="${H.paper}"/>
      <path d="M152 34 L180 34 L162 72 L134 72 Z" fill="${H.paper}"/>
      <path d="M212 34 L240 34 L222 72 L194 72 Z" fill="${H.paper}"/>
    </g>
  </g>
  <g>
    <rect x="474" y="238" width="420" height="266" rx="20" fill="${H.ink}"/>
    <rect x="498" y="262" width="372" height="218" rx="10" fill="#23322c"/>
    <circle cx="684" cy="371" r="50" fill="${H.butterMid}"/>
    <path d="M667 344 L716 371 L667 398 Z" fill="${H.ink}"/>
    <rect x="652" y="504" width="64" height="84" fill="${H.ink}"/>
    <rect x="570" y="588" width="228" height="22" rx="11" fill="${H.ink}"/>
  </g>
  ${hGlasses(892, 566, 1.35)}
  ${hTeacup(1078, 656, 0.68)}
</svg>`;
}

function homeResourcePodcasts() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 750" width="1200" height="750">
  ${hLandscape(H.sky, H.skyDeep, '#bfcdd8')}
  <g fill="none" stroke="${H.skyInk}" stroke-width="6" stroke-linecap="round" opacity=".22">
    <path d="M474 218 C 440 250 440 296 474 328"/>
    <path d="M430 190 C 378 242 378 304 430 356"/>
    <path d="M726 218 C 760 250 760 296 726 328"/>
    <path d="M770 190 C 822 242 822 304 770 356"/>
  </g>
  <ellipse cx="600" cy="608" rx="108" ry="17" fill="${H.ink}" opacity=".09"/>
  <rect x="564" y="540" width="72" height="66" rx="16" fill="${H.ink}"/>
  <line x1="600" y1="380" x2="600" y2="552" stroke="${H.ink}" stroke-width="16" stroke-linecap="round"/>
  <path d="M508 310 C 508 378 546 416 600 416 C 654 416 692 378 692 310" fill="none" stroke="${H.ink}" stroke-width="16" stroke-linecap="round"/>
  <rect x="544" y="166" width="112" height="190" rx="56" fill="${H.ink}"/>
  <rect x="566" y="192" width="68" height="112" rx="34" fill="none" stroke="${H.skyMid}" stroke-width="5" opacity=".4"/>
  <line x1="566" y1="228" x2="634" y2="228" stroke="${H.skyMid}" stroke-width="4" opacity=".35"/>
  <line x1="566" y1="254" x2="634" y2="254" stroke="${H.skyMid}" stroke-width="4" opacity=".35"/>
  <circle cx="600" cy="318" r="17" fill="${H.butterMid}" opacity=".82"/>
  <g transform="translate(162 512) rotate(-6)">
    <rect x="0" y="0" width="256" height="152" rx="12" fill="${H.paper}" stroke="${H.line}" stroke-width="4"/>
    <rect x="26" y="26" width="126" height="12" rx="6" fill="${H.skyInk}" opacity=".72"/>
    <rect x="26" y="56" width="198" height="9" rx="4.5" fill="${H.line}"/>
    <rect x="26" y="80" width="172" height="9" rx="4.5" fill="${H.line}"/>
    <rect x="26" y="104" width="142" height="9" rx="4.5" fill="${H.line}"/>
    <circle cx="212" cy="112" r="15" fill="${H.sageDeep}"/>
    <path d="M205 112 L210 117 L220 106" fill="none" stroke="${H.sageInk}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  ${hHeadphones(828, 452, 1.14, H.butterMid)}
  ${hTeacup(1052, 652, 0.8)}
</svg>`;
}

function homeResourceVocabulary() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 750" width="1200" height="750">
  ${hLandscape(H.mint, H.mintDeep, '#bdd0c8')}
  <g transform="translate(0 0)">
    <g transform="rotate(-14 474 406)">
      <rect x="356" y="240" width="232" height="322" rx="18" fill="${H.peachMid}"/>
      <rect x="384" y="274" width="152" height="12" rx="6" fill="${H.peachInk}" opacity=".32"/>
      <rect x="384" y="306" width="118" height="10" rx="5" fill="${H.paper}" opacity=".4"/>
      <rect x="384" y="332" width="172" height="10" rx="5" fill="${H.paper}" opacity=".3"/>
    </g>
    <g transform="rotate(12 720 406)">
      <rect x="606" y="248" width="232" height="322" rx="18" fill="${H.butterMid}"/>
      <rect x="634" y="282" width="152" height="12" rx="6" fill="${H.butterInk}" opacity=".35"/>
      <rect x="634" y="314" width="118" height="10" rx="5" fill="${H.paper}" opacity=".45"/>
      <rect x="634" y="340" width="172" height="10" rx="5" fill="${H.paper}" opacity=".35"/>
    </g>
    <g transform="rotate(-2 596 444)">
      <rect x="472" y="272" width="248" height="344" rx="20" fill="${H.paper}" stroke="${H.line}" stroke-width="4"/>
      <rect x="502" y="304" width="186" height="14" rx="7" fill="${H.skyInk}" opacity=".75"/>
      <rect x="502" y="344" width="150" height="16" rx="8" fill="${H.ink}" opacity=".48"/>
      <rect x="502" y="386" width="112" height="11" rx="5.5" fill="${H.line}"/>
      <rect x="502" y="414" width="168" height="11" rx="5.5" fill="${H.line}"/>
      <rect x="502" y="442" width="132" height="11" rx="5.5" fill="${H.line}"/>
      <rect x="502" y="470" width="152" height="11" rx="5.5" fill="${H.line}"/>
      <circle cx="676" cy="550" r="18" fill="${H.peachDeep}"/>
    </g>
  </g>
  ${hPencil(864, 320, 286, 34, H.sageMid)}
  <g transform="translate(148 602) rotate(4)">
    <rect x="0" y="0" width="186" height="70" rx="10" fill="${H.paper}" stroke="${H.line}" stroke-width="4"/>
    <rect x="20" y="20" width="94" height="10" rx="5" fill="${H.skyMid}" opacity=".7"/>
    <rect x="20" y="42" width="142" height="8" rx="4" fill="${H.line}"/>
  </g>
</svg>`;
}

function homeResourceGrammar() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 750" width="1200" height="750">
  ${hLandscape(H.lilac, H.lilacDeep, '#c9bdd3')}
  <g>
    <rect x="236" y="548" width="214" height="78" rx="12" fill="${H.sageMid}"/>
    <rect x="264" y="468" width="180" height="86" rx="12" fill="${H.butterMid}"/>
    <rect x="290" y="400" width="134" height="72" rx="10" fill="${H.skyMid}"/>
    <path d="M486 632 V546 A48 48 0 0 1 582 546 V632 H550 V556 A16 16 0 0 0 518 556 V632 Z" fill="${H.peachMid}"/>
    <circle cx="706" cy="432" r="46" fill="${H.lilacMid}" opacity=".88"/>
    <rect x="664" y="458" width="76" height="28" rx="8" fill="${H.butterMid}"/>
  </g>
  <g transform="translate(650 518) rotate(5 160 86)">
    <ellipse cx="168" cy="188" rx="176" ry="16" fill="${H.ink}" opacity=".06"/>
    <rect x="0" y="0" width="328" height="172" rx="14" fill="${H.paper}" stroke="${H.line}" stroke-width="4"/>
    <rect x="28" y="26" width="142" height="10" rx="5" fill="${H.lilacInk}" opacity=".62"/>
    <rect x="28" y="52" width="254" height="8" rx="4" fill="${H.line}"/>
    <rect x="28" y="74" width="222" height="8" rx="4" fill="${H.line}"/>
    <rect x="28" y="96" width="242" height="8" rx="4" fill="${H.line}"/>
    <rect x="28" y="118" width="184" height="8" rx="4" fill="${H.line}"/>
    <circle cx="290" cy="32" r="9" fill="${H.peachMid}"/>
  </g>
  ${hPencil(190, 388, 232, -31, H.skyMid)}
</svg>`;
}

const homeResourceArt = {
  'home-resource-stories': homeResourceStories(),
  'home-resource-books': homeResourceBooks(),
  'home-resource-video-course': homeResourceVideoCourse(),
  'home-resource-podcasts': homeResourcePodcasts(),
  'home-resource-vocabulary': homeResourceVocabulary(),
  'home-resource-grammar': homeResourceGrammar(),
};
for (const [name, svg] of Object.entries(homeResourceArt)) {
  writeFileSync(`${SOURCE}/${name}.svg`, svg);
  await sharp(Buffer.from(svg)).resize(1200, 750).webp({ quality: 86 }).toFile(`${PUBLIC}/${name}.webp`);
}

/* ---------- Video-course episode thumbnails (1280x720) ---------- */
function thumbFrame({ bg, sun = C.butterMid, deskTop = 580, road = false, baseY = 400 }) {
  const houses = [
    house(10, baseY, 150, 150, 70),
    house(180, baseY, 180, 186, 84),
    house(380, baseY, 140, 144, 68),
    house(540, baseY, 190, 178, 82),
    house(750, baseY, 150, 148, 70),
    house(920, baseY, 190, 190, 88),
    house(1120, baseY, 150, 150, 72),
  ].join('');
  const ground = road
    ? `<rect x="0" y="${deskTop}" width="1280" height="${720 - deskTop}" fill="#cdd9d4"/>
       <line x1="0" y1="${deskTop + 12}" x2="1280" y2="${deskTop + 12}" ${ln('#b4c6bf', 5)}/>
       ${[90, 320, 550, 780, 1010].map(x => `<rect x="${x}" y="${deskTop + 74}" width="140" height="10" rx="5" fill="${C.white}" opacity="0.75"/>`).join('')}`
    : `<rect x="0" y="${deskTop}" width="1280" height="${720 - deskTop}" fill="#f4e0cb"/>
       <line x1="0" y1="${deskTop + 16}" x2="1280" y2="${deskTop + 16}" ${ln('#e5c6a8', 6)}/>`;
  return `<rect width="1280" height="720" fill="${bg}"/>
    <circle cx="1100" cy="120" r="88" fill="${sun}" opacity="0.86"/>
    <path d="M760 0 H1280 V720 H500 Z" fill="${C.white}" opacity="0.26"/>
    ${houses}
    <path d="M0 424 C 210 382 390 398 560 426 C 760 458 960 388 1280 420 L1280 720 L0 720 Z" fill="#d3e6da"/>
    <path d="M0 496 C 230 448 440 464 640 498 C 850 534 1050 466 1280 486 L1280 720 L0 720 Z" fill="#a8cbb8"/>
    ${ground}`;
}

function tree(x, y, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <rect x="-12" y="-170" width="24" height="170" rx="6" fill="${C.woodDark}"/>
    <circle cx="-62" cy="-168" r="72" fill="#8fb8a0"/>
    <circle cx="56" cy="-162" r="80" fill="${C.sageMid}"/>
    <circle cx="0" cy="-230" r="86" fill="#88b291"/>
    <circle cx="-28" cy="-146" r="58" fill="#a8cbb8"/>
  </g>`;
}

function letterTile(cx, cy, rot, fill, letter, color = C.ink, size = 70) {
  return `<g transform="rotate(${rot} ${cx} ${cy})">
    <rect x="${cx - 48}" y="${cy - 54}" width="96" height="108" rx="18" fill="${fill}" stroke="${C.white}" stroke-width="6"/>
    <rect x="${cx - 48}" y="${cy - 54}" width="96" height="22" rx="11" fill="${C.white}" opacity="0.34"/>
    <text x="${cx}" y="${cy + 24}" text-anchor="middle" font-family="Helvetica Neue, Arial, sans-serif" font-weight="800" font-size="${size}" fill="${color}">${letter}</text>
  </g>`;
}

function speechBubble(cx, cy, w, h, fill, tail = 'left', dots = C.ink) {
  const tx = tail === 'left' ? cx - w * 0.22 : cx + w * 0.22;
  const tailPath = tail === 'left'
    ? `<path d="M${tx - 22} ${cy + h - 6} L${tx - 50} ${cy + h + 36} L${tx + 18} ${cy + h - 4} Z" fill="${fill}"/>`
    : `<path d="M${tx + 22} ${cy + h - 6} L${tx + 50} ${cy + h + 36} L${tx - 18} ${cy + h - 4} Z" fill="${fill}"/>`;
  return `<g>
    <rect x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill}"/>
    ${tailPath}
    <circle cx="${cx - 26}" cy="${cy}" r="7" fill="${dots}" opacity="0.7"/>
    <circle cx="${cx}" cy="${cy}" r="7" fill="${dots}" opacity="0.7"/>
    <circle cx="${cx + 26}" cy="${cy}" r="7" fill="${dots}" opacity="0.7"/>
  </g>`;
}

function globe(x, y, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <ellipse cx="0" cy="196" rx="112" ry="18" fill="${C.ink}" opacity="0.08"/>
    <path d="M-42 150 C -42 178 -20 190 0 190 C 20 190 42 178 42 150" fill="none" stroke="${C.woodDark}" stroke-width="14" stroke-linecap="round"/>
    <circle cx="0" cy="0" r="130" fill="#9cc6da"/>
    <path d="M-92 -62 C -70 -92 -34 -104 -4 -92 C 14 -84 12 -60 -8 -52 C -30 -42 -34 -22 -54 -14 C -74 -6 -96 -34 -92 -62 Z" fill="#88b291"/>
    <path d="M40 -74 C 70 -84 96 -62 94 -34 C 92 -8 72 8 52 18 C 38 26 20 16 24 -2 C 28 -20 44 -28 40 -46 C 38 -58 34 -66 40 -74 Z" fill="${C.sageMid}"/>
    <path d="M-56 36 C -30 28 -6 40 8 62 C 16 78 4 96 -14 94 C -38 92 -52 74 -58 58 C -62 48 -62 40 -56 36 Z" fill="${C.sageMid}"/>
    <path d="M50 66 C 72 58 94 72 90 92 C 86 108 66 112 52 100 C 42 90 42 72 50 66 Z" fill="${C.sageInk}"/>
    <ellipse cx="-36" cy="-30" rx="66" ry="22" fill="none" stroke="${C.white}" stroke-width="6" opacity="0.35" transform="rotate(-18)"/>
    <path d="M-104 -40 C -60 20 -60 80 -18 118" fill="none" stroke="${C.white}" stroke-width="6" opacity="0.3"/>
  </g>`;
}

function suitcase(x, y, s = 1, body = C.butterMid) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <ellipse cx="0" cy="112" rx="132" ry="16" fill="${C.ink}" opacity="0.08"/>
    <path d="M-46 -58 C -46 -92 46 -92 46 -58" fill="none" stroke="${C.ink}" stroke-width="14" stroke-linecap="round"/>
    <rect x="-130" y="-64" width="260" height="170" rx="26" fill="${body}"/>
    <rect x="-130" y="-64" width="260" height="170" rx="26" fill="none" stroke="${C.ink}" stroke-opacity="0.18" stroke-width="4"/>
    <rect x="-76" y="-64" width="26" height="170" fill="${C.peachInk}" opacity="0.6"/>
    <rect x="50" y="-64" width="26" height="170" fill="${C.peachInk}" opacity="0.6"/>
    <rect x="-104" y="-18" width="48" height="42" rx="8" fill="${C.white}" stroke="${C.line}" stroke-width="3"/>
    <path d="M-92 -2 L-68 16 M-68 -2 L-92 16" ${ln(C.skyInk, 5)}/>
    <circle cx="-18" cy="28" r="20" fill="${C.sage}" stroke="${C.sageInk}" stroke-width="5"/>
    <path d="M-26 28 L-20 34 L-10 22" ${ln(C.sageInk, 4)}/>
  </g>`;
}

function bicycle(x, y, s = 1) {
  const spokes = [-220, 220].map(hx => [0, 45, 90, 135].map(deg => {
    const a = (deg * Math.PI) / 180, dx = Math.cos(a) * 78, dy = Math.sin(a) * 78;
    return `<line x1="${hx - dx}" y1="${70 - dy}" x2="${hx + dx}" y2="${70 + dy}" ${ln(C.line, 4)} opacity="0.8"/>`;
  }).join('')).join('');
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <ellipse cx="0" cy="178" rx="310" ry="20" fill="${C.ink}" opacity="0.07"/>
    ${spokes}
    <circle cx="-220" cy="70" r="94" fill="none" stroke="${C.ink}" stroke-width="14"/>
    <circle cx="220" cy="70" r="94" fill="none" stroke="${C.ink}" stroke-width="14"/>
    <path d="M-220 70 L-10 80 L-80 -82 Z M-10 80 L160 -86 L-80 -82 M160 -86 L220 70 M-10 80 L40 116" fill="none" stroke="${C.sageInk}" stroke-width="14" stroke-linejoin="round" stroke-linecap="round"/>
    <rect x="-128" y="-112" width="84" height="24" rx="12" fill="${C.ink}" transform="rotate(-6 -86 -100)"/>
    <path d="M160 -86 L188 -132 C 206 -138 224 -132 234 -118" fill="none" stroke="${C.ink}" stroke-width="14" stroke-linecap="round"/>
    <circle cx="-10" cy="80" r="24" fill="${C.butterMid}" stroke="${C.ink}" stroke-width="8"/>
    <circle cx="-220" cy="70" r="14" fill="${C.ink}"/><circle cx="220" cy="70" r="14" fill="${C.ink}"/>
    <circle cx="-220" cy="70" r="5" fill="${C.white}"/><circle cx="220" cy="70" r="5" fill="${C.white}"/>
    <g transform="translate(150 -150) rotate(8)">
      <rect x="0" y="0" width="138" height="88" rx="16" fill="${C.butterMid}" stroke="${C.woodDark}" stroke-width="6"/>
      <path d="M12 26 H126 M12 46 H126 M12 66 H126" ${ln(C.woodDark, 4)} opacity="0.55"/>
      <ellipse cx="34" cy="-4" rx="16" ry="34" fill="#e4b56a" transform="rotate(-18 34 -4)"/>
      <ellipse cx="74" cy="-8" rx="14" ry="30" fill="#d99a6c" transform="rotate(12 74 -8)"/>
      <circle cx="108" cy="-8" r="18" fill="${C.sageMid}"/>
      <circle cx="94" cy="-20" r="12" fill="#88b291"/>
      <circle cx="120" cy="-22" r="12" fill="${C.sageInk}"/>
    </g>
  </g>`;
}

function pretzel(x, y, rot = 0, s = 1) {
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
    <ellipse cx="0" cy="76" rx="88" ry="14" fill="${C.ink}" opacity="0.08"/>
    <path d="M-8 20 C -16 -26 -74 -50 -94 -10 C -112 30 -66 68 -8 34 C 50 68 102 30 88 -10 C 70 -46 0 -28 -8 20" fill="none" stroke="#b06a3b" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M-52 48 C -22 18 22 18 52 48" fill="none" stroke="#b06a3b" stroke-width="20" stroke-linecap="round"/>
    <g fill="${C.white}" opacity="0.85">
      <circle cx="-58" cy="-14" r="4"/><circle cx="-28" cy="-38" r="4"/><circle cx="18" cy="-36" r="4"/>
      <circle cx="60" cy="-14" r="4"/><circle cx="-12" cy="52" r="4"/><circle cx="20" cy="46" r="4"/>
    </g>
  </g>`;
}

function croissant(x, y, rot = 0, s = 1) {
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
    <path d="M-118 -6 C -108 -64 -40 -88 18 -68 C 66 -52 98 -22 112 22 C 86 10 64 22 44 42 C 24 28 2 32 -16 52 C -38 36 -68 40 -92 48 C -106 34 -116 16 -118 -6 Z" fill="#e4b56a"/>
    <path d="M-76 -38 C -56 -54 -26 -60 2 -54" fill="none" stroke="#c08f44" stroke-width="6" stroke-linecap="round"/>
    <path d="M-44 -8 C -22 -24 6 -24 32 -12" fill="none" stroke="#c08f44" stroke-width="6" stroke-linecap="round"/>
    <path d="M-4 26 C 20 10 48 10 72 24" fill="none" stroke="#c08f44" stroke-width="6" stroke-linecap="round"/>
  </g>`;
}

const thumbScenes = {
  e00() {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
    ${thumbFrame({ bg: C.sage })}
    ${plant(112, 548, 1.45)}
    ${letterTile(306, 186, -9, C.white, 'A', C.sageInk, 74)}
    ${letterTile(430, 126, 5, C.butterMid, 'Ä', C.ink, 66)}
    ${letterTile(560, 168, -4, C.lilac, 'Ö', C.lilacInk, 68)}
    ${letterTile(684, 122, 8, C.peach, 'ß', C.peachInk, 70)}
    <g transform="rotate(-3 540 310)">
      <rect x="392" y="266" width="264" height="76" rx="38" fill="${C.sageInk}"/>
      <text x="524" y="320" text-anchor="middle" font-family="Helvetica Neue, Arial, sans-serif" font-weight="800" font-size="46" fill="${C.white}">0–100</text>
    </g>
    ${openBook(400, 528, 1.66)}
    ${openBook(940, 556, 1.0)}
    ${teacup(1116, 548, 1.0)}
    <g transform="translate(1080 290) rotate(12)">
      <circle cx="0" cy="0" r="46" fill="${C.butterMid}"/>
      <path d="M-16 -6 C -6 -20 6 -20 16 -6 M-16 12 C -6 -2 6 -2 16 12" ${ln(C.butterInk, 5)}/>
    </g>
  </svg>`;
  },
  e01() {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
    ${thumbFrame({ bg: C.butter, sun: C.peachMid })}
    ${speechBubble(356, 196, 210, 112, C.sage, 'left', C.sageInk)}
    ${speechBubble(868, 164, 210, 112, C.sky, 'right', C.skyInk)}
    <path d="M258 260 C 270 286 292 300 318 306" ${ln(C.sageInk, 5)} opacity="0.45"/>
    <path d="M966 228 C 952 254 930 268 904 276" ${ln(C.skyInk, 5)} opacity="0.45"/>
    <ellipse cx="612" cy="606" rx="386" ry="42" fill="${C.wood}" opacity="0.55"/>
    <ellipse cx="612" cy="604" rx="322" ry="28" fill="${C.white}" opacity="0.75"/>
    ${teacup(468, 470, 2.05)}
    ${teacup(776, 470, 2.05)}
    <ellipse cx="640" cy="612" rx="126" ry="30" fill="${C.white}"/>
    <ellipse cx="640" cy="606" rx="96" ry="20" fill="${C.peach}"/>
    ${croissant(640, 566, 8, 0.62)}
    <path d="M1066 350 C 1088 380 1088 430 1064 462" ${ln(C.peachInk, 6)} opacity="0.4"/>
    <path d="M1108 326 C 1140 372 1140 438 1108 486" ${ln(C.peachInk, 6)} opacity="0.25"/>
    ${plant(110, 552, 1.35)}
  </svg>`;
  },
  e02() {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
    ${thumbFrame({ bg: C.sky })}
    <path d="M520 148 C 650 46 820 70 936 190" fill="none" stroke="${C.skyMid}" stroke-width="7" stroke-dasharray="4 22" stroke-linecap="round"/>
    <g transform="translate(1002 228) rotate(18)">
      <path d="M-52 4 L52 -26 L12 46 L-6 12 Z" fill="${C.white}" stroke="${C.ink}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M-6 12 L52 -26" ${ln(C.ink, 4)}/>
    </g>
    ${globe(420, 396, 1.28)}
    ${suitcase(880, 468, 1.42)}
    <g transform="translate(236 224)">
      <rect x="0" y="0" width="168" height="100" rx="22" fill="${C.lilac}" stroke="${C.lilacInk}" stroke-width="4"/>
      <path d="M34 0 C 34 28 52 42 84 42 C 116 42 134 28 134 0" fill="${C.sage}" stroke="${C.sageInk}" stroke-width="4"/>
      <text x="50" y="72" text-anchor="middle" font-family="Helvetica Neue, Arial, sans-serif" font-weight="800" font-size="30" fill="${C.lilacInk}">DE</text>
      <text x="114" y="72" text-anchor="middle" font-family="Helvetica Neue, Arial, sans-serif" font-weight="800" font-size="30" fill="${C.sageInk}">EN</text>
    </g>
    <path d="M1070 384 L1082 412 L1112 416 L1090 436 L1096 466 L1070 450 L1044 466 L1050 436 L1028 416 L1058 412 Z" fill="${C.butterMid}" opacity="0.85"/>
  </svg>`;
  },
  e03() {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
    ${thumbFrame({ bg: C.lilac })}
    <g transform="translate(236 200)">
      <ellipse cx="4" cy="86" rx="98" ry="26" fill="${C.ink}" opacity="0.08"/>
      <path d="M-92 0 C -122 6 -122 56 -92 62 C -60 68 -22 56 0 44 C 26 64 78 74 108 50 C 126 34 116 8 94 2 C 74 -4 48 10 24 26 C 2 12 -56 -8 -92 0 Z" fill="${C.woodLight}" stroke="${C.wood}" stroke-width="7"/>
      <circle cx="-58" cy="34" r="19" fill="${C.sageInk}"/><circle cx="-14" cy="18" r="15" fill="${C.peachMid}"/>
      <circle cx="26" cy="26" r="17" fill="${C.lilacMid}"/><circle cx="68" cy="40" r="13" fill="${C.butterMid}"/>
      <circle cx="98" cy="20" r="15" fill="${C.sageMid}"/>
      <ellipse cx="20" cy="4" rx="8" ry="15" fill="${C.woodDark}" transform="rotate(24 20 4)"/>
    </g>
    ${bicycle(648, 442, 0.94)}
    <g transform="translate(1004 236) rotate(8)">
      <rect x="0" y="0" width="150" height="104" rx="14" fill="${C.white}" stroke="${C.line}" stroke-width="4"/>
      <path d="M0 38 H150" ${ln(C.butterMid, 6)}/>
      <circle cx="30" cy="24" r="8" fill="${C.sageMid}"/><circle cx="60" cy="24" r="8" fill="${C.butterMid}"/><circle cx="90" cy="24" r="8" fill="${C.lilacMid}"/>
      <rect x="24" y="58" width="70" height="8" rx="4" fill="${C.line}"/>
      <rect x="24" y="76" width="102" height="8" rx="4" fill="${C.line}"/>
    </g>
    <g fill="none" stroke="${C.lilacInk}" stroke-width="9" stroke-linecap="round" opacity="0.7">
      <path d="M430 142 L430 214 M430 214 C 396 202 388 176 404 164 C 420 160 430 182 430 202 M430 188 C 448 168 468 164 478 172 C 474 190 452 200 430 196"/>
      <path d="M1122 458 L1122 516 M1122 516 C 1094 506 1088 486 1100 474 C 1114 470 1122 490 1122 508 M1122 494 C 1138 476 1154 474 1164 482 C 1158 498 1140 504 1122 500"/>
    </g>
    ${teacup(1040, 552, 0.95)}
  </svg>`;
  },
  e04() {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
    ${thumbFrame({ bg: C.peach, sun: C.butterMid })}
    <g transform="translate(196 432)">
      <ellipse cx="0" cy="156" rx="136" ry="16" fill="${C.ink}" opacity="0.08"/>
      <path d="M-56 -16 C -56 -58 56 -58 56 -16" fill="none" stroke="${C.ink}" stroke-width="14" stroke-linecap="round"/>
      <rect x="-132" y="-24" width="264" height="164" rx="26" fill="${C.wood}"/>
      <path d="M-132 14 H132" ${ln(C.woodDark, 5)} opacity="0.6"/>
      <rect x="-48" y="18" width="96" height="40" rx="9" fill="${C.butterMid}" stroke="${C.woodDark}" stroke-width="4"/>
      <circle cx="-116" cy="14" r="10" fill="${C.ink}"/><circle cx="116" cy="14" r="10" fill="${C.ink}"/>
    </g>
    <g transform="translate(680 470)">
      <ellipse cx="0" cy="150" rx="258" ry="22" fill="${C.ink}" opacity="0.08"/>
      <rect x="-250" y="14" width="500" height="38" rx="16" fill="#596860"/>
      <rect x="-220" y="-250" width="440" height="278" rx="26" fill="${C.ink}"/>
      <rect x="-196" y="-226" width="392" height="230" rx="14" fill="${C.sky}"/>
      <g>
        <rect x="-176" y="-206" width="172" height="94" rx="12" fill="${C.sage}"/>
        <circle cx="-90" cy="-166" r="22" fill="${C.white}"/><path d="M-118 -120 C -118 -146 -62 -146 -62 -120 Z" fill="${C.white}"/>
        <rect x="-8" y="-206" width="172" height="94" rx="12" fill="${C.butter}"/>
        <circle cx="78" cy="-166" r="22" fill="${C.white}"/><path d="M50 -120 C 50 -146 106 -146 106 -120 Z" fill="${C.white}"/>
        <rect x="-176" y="-100" width="172" height="86" rx="12" fill="${C.lilac}"/>
        <circle cx="-90" cy="-64" r="20" fill="${C.white}"/><path d="M-116 -20 C -116 -44 -64 -44 -64 -20 Z" fill="${C.white}"/>
        <rect x="-8" y="-100" width="172" height="86" rx="12" fill="${C.peach}"/>
        <circle cx="78" cy="-64" r="20" fill="${C.white}"/><path d="M52 -20 C 52 -44 104 -44 104 -20 Z" fill="${C.white}"/>
      </g>
      <circle cx="0" cy="-248" r="5" fill="${C.sage}"/>
    </g>
    <g transform="translate(1024 258)">
      <path d="M0 54 C -30 20 -30 4 -18 -6 C -8 -14 8 -14 18 -6 C 30 4 30 20 0 54 Z" fill="none" stroke="${C.sageInk}" stroke-width="7"/>
      <rect x="-46" y="52" width="92" height="24" rx="10" fill="${C.woodDark}"/>
      <rect x="-64" y="72" width="128" height="172" rx="16" fill="${C.white}" stroke="${C.line}" stroke-width="4"/>
      <rect x="-64" y="72" width="128" height="40" rx="16" fill="${C.sageInk}"/>
      <circle cx="0" cy="144" r="24" fill="${C.sage}"/>
      <circle cx="0" cy="140" r="9" fill="${C.sageMid}"/><path d="M-14 160 C -14 148 14 148 14 160 Z" fill="${C.sageMid}"/>
      <rect x="-38" y="182" width="76" height="8" rx="4" fill="${C.line}"/>
      <rect x="-30" y="200" width="60" height="7" rx="3.5" fill="${C.line}"/>
      <path d="M-40 228 H-22 M-12 228 H6 M16 228 H40" ${ln(C.inkSoft, 5)} opacity="0.5"/>
    </g>
    ${plant(1140, 548, 1.25)}
    ${teacup(330, 552, 0.9)}
  </svg>`;
  },
  e05() {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
    ${thumbFrame({ bg: C.lilac, road: true })}
    ${tree(1096, 558, 1.18)}
    ${tram(322, 420, 1.5)}
    <g transform="translate(1130 250)">
      <rect x="-6" y="34" width="12" height="296" rx="6" fill="${C.ink}"/>
      <circle cx="0" cy="0" r="56" fill="${C.sky}" stroke="${C.ink}" stroke-width="10"/>
      <rect x="-34" y="-18" width="68" height="40" rx="10" fill="${C.white}" stroke="${C.ink}" stroke-width="7"/>
      <path d="M-22 8 H22" ${ln(C.ink, 6)}/>
      <circle cx="-20" cy="28" r="6" fill="${C.ink}"/><circle cx="20" cy="28" r="6" fill="${C.ink}"/>
    </g>
    <g transform="translate(706 176) rotate(-8)">
      <rect x="0" y="0" width="210" height="64" rx="14" fill="${C.white}" stroke="${C.line}" stroke-width="4"/>
      <rect x="18" y="20" width="128" height="10" rx="5" fill="${C.sageInk}"/>
      <rect x="18" y="40" width="86" height="8" rx="4" fill="${C.line}"/>
    </g>
    <path d="M868 214 C 900 190 930 190 962 208" fill="none" stroke="${C.peachInk}" stroke-width="6" stroke-dasharray="4 14" stroke-linecap="round"/>
    <circle cx="974" cy="220" r="20" fill="${C.peachInk}"/>
    <circle cx="974" cy="220" r="7" fill="${C.white}"/>
  </svg>`;
  },
  e06() {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
    ${thumbFrame({ bg: C.sky, road: true })}
    <g stroke="${C.woodDark}" stroke-width="12" stroke-linecap="round">
      ${Array.from({ length: 16 }, (_, i) => `<line x1="${60 + i * 82}" y1="632" x2="${54 + i * 82}" y2="704"/>`).join('')}
    </g>
    <line x1="0" y1="642" x2="1280" y2="642" ${ln('#8f9c97', 9)}/>
    <line x1="0" y1="682" x2="1280" y2="682" ${ln('#8f9c97', 9)}/>
    <g transform="translate(190 280)">
      <rect x="0" y="0" width="372" height="312" rx="34" fill="${C.white}" stroke="${C.line}" stroke-width="5"/>
      <rect x="0" y="214" width="372" height="44" fill="${C.sageMid}"/>
      <rect x="24" y="34" width="116" height="126" rx="16" fill="${C.skyLight}" stroke="${C.ink}" stroke-width="5"/>
      <rect x="162" y="34" width="186" height="126" rx="16" fill="${C.skyLight}" stroke="${C.ink}" stroke-width="5"/>
      <rect x="196" y="46" width="118" height="150" rx="10" fill="${C.sky}" stroke="${C.ink}" stroke-width="5"/>
      <rect x="222" y="62" width="66" height="58" rx="8" fill="${C.skyLight}"/>
      <rect x="0" y="292" width="372" height="22" rx="10" fill="${C.ink}"/>
      <circle cx="82" cy="322" r="34" fill="${C.ink}"/><circle cx="82" cy="322" r="14" fill="${C.white}"/>
      <circle cx="292" cy="322" r="34" fill="${C.ink}"/><circle cx="292" cy="322" r="14" fill="${C.white}"/>
    </g>
    <g transform="translate(574 258)">
      <rect x="0" y="0" width="376" height="334" rx="42" fill="${C.sage}" stroke="${C.line}" stroke-width="5"/>
      <rect x="0" y="230" width="376" height="46" fill="${C.sageInk}"/>
      <path d="M46 44 C 40 10 92 -6 130 6 C 122 34 86 52 46 44 Z" fill="${C.skyLight}" stroke="${C.ink}" stroke-width="5"/>
      <rect x="158" y="18" width="150" height="132" rx="16" fill="${C.skyLight}" stroke="${C.ink}" stroke-width="5"/>
      <rect x="286" y="34" width="74" height="204" rx="12" fill="${C.white}" stroke="${C.ink}" stroke-width="5"/>
      <rect x="302" y="54" width="42" height="62" rx="8" fill="${C.skyLight}"/>
      <rect x="52" y="42" width="84" height="206" rx="12" fill="${C.white}" stroke="${C.ink}" stroke-width="5"/>
      <rect x="66" y="62" width="56" height="70" rx="8" fill="${C.skyLight}"/>
      <circle cx="342" cy="232" r="22" fill="${C.butterMid}" stroke="${C.ink}" stroke-width="5"/>
      <circle cx="342" cy="232" r="8" fill="${C.white}"/>
      <rect x="0" y="314" width="376" height="22" rx="10" fill="${C.ink}"/>
      <circle cx="86" cy="344" r="36" fill="${C.ink}"/><circle cx="86" cy="344" r="15" fill="${C.white}"/>
      <circle cx="292" cy="344" r="36" fill="${C.ink}"/><circle cx="292" cy="344" r="15" fill="${C.white}"/>
    </g>
    <g transform="translate(1078 286)">
      <rect x="-6" y="46" width="12" height="324" rx="6" fill="${C.ink}"/>
      <circle cx="0" cy="0" r="58" fill="${C.white}" stroke="${C.ink}" stroke-width="10"/>
      <path d="M0 -32 V0 L22 16" ${ln(C.ink, 8)}/>
      <circle cx="0" cy="0" r="7" fill="${C.peachInk}"/>
      <rect x="-66" y="374" width="132" height="16" rx="8" fill="${C.ink}"/>
    </g>
    <g transform="translate(112 314)">
      <rect x="-6" y="0" width="12" height="280" rx="6" fill="${C.ink}"/>
      <path d="M-104 18 H82 L110 42 L82 66 H-104 Z" fill="${C.sageMid}"/>
      <path d="M104 88 H-82 L-110 112 L-82 136 H104 Z" fill="${C.butterMid}"/>
      <path d="M-74 40 H40 M-74 110 H44" ${ln(C.white, 6)} opacity="0.8"/>
    </g>
  </svg>`;
  },
  e07() {
    const grid = Array.from({ length: 8 }, (_, i) => `<path d="M${400 + i * 62} 430 L${430 + i * 55} 648" ${ln(C.woodDark, 5)} opacity="0.35"/>`).join('')
      + Array.from({ length: 5 }, (_, i) => `<path d="M372 ${466 + i * 42} H912" ${ln(C.woodDark, 5)} opacity="0.35"/>`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
    ${thumbFrame({ bg: C.sage })}
    <g transform="translate(204 264)">
      <rect x="0" y="0" width="164" height="250" rx="12" fill="${C.white}" stroke="${C.line}" stroke-width="4"/>
      <rect x="0" y="0" width="164" height="34" rx="12" fill="${C.sageMid}"/>
      <circle cx="44" cy="96" r="24" fill="${C.lilac}"/>
      <rect x="92" y="80" width="48" height="32" rx="6" fill="${C.butterMid}"/>
      <circle cx="44" cy="180" r="24" fill="${C.peach}"/>
      <rect x="92" y="164" width="48" height="32" rx="6" fill="${C.sky}"/>
    </g>
    <g transform="translate(930 250)">
      <rect x="0" y="0" width="152" height="264" rx="12" fill="${C.white}" stroke="${C.line}" stroke-width="4"/>
      <rect x="0" y="0" width="152" height="34" rx="12" fill="${C.peachInk}"/>
      <rect x="22" y="58" width="44" height="70" rx="10" fill="${C.butter}"/>
      <rect x="22" y="58" width="44" height="20" rx="8" fill="${C.peachInk}"/>
      <rect x="86" y="72" width="44" height="56" rx="10" fill="${C.sage}"/>
      <rect x="22" y="162" width="108" height="12" rx="6" fill="${C.line}"/>
      <rect x="22" y="190" width="76" height="12" rx="6" fill="${C.line}"/>
    </g>
    <ellipse cx="640" cy="640" rx="290" ry="26" fill="${C.ink}" opacity="0.08"/>
    <path d="M418 418 C 402 268 878 268 862 418" fill="none" stroke="${C.ink}" stroke-width="16" stroke-linecap="round"/>
    <g>
      <ellipse cx="466" cy="336" rx="36" ry="104" fill="#e4b56a" transform="rotate(-18 466 336)"/>
      <path d="M452 280 L490 300 M442 316 L480 336 M434 352 L472 372" ${ln(C.woodDark, 5)} opacity="0.6"/>
      <rect x="528" y="276" width="104" height="162" rx="14" fill="${C.white}" stroke="${C.line}" stroke-width="4"/>
      <rect x="528" y="276" width="104" height="44" rx="14" fill="${C.sky}"/>
      <rect x="550" y="356" width="60" height="12" rx="6" fill="${C.skyMid}"/>
      <path d="M580 276 V238 L604 250 V276" fill="${C.skyMid}" stroke="${C.ink}" stroke-width="4"/>
      <circle cx="672" cy="358" r="52" fill="${C.peachInk}"/>
      <path d="M654 314 C 656 294 674 290 682 306 C 692 292 706 302 700 320 Z" fill="${C.sageInk}"/>
      <ellipse cx="660" cy="338" rx="12" ry="18" fill="${C.white}" opacity="0.35" transform="rotate(-20 660 338)"/>
      <path d="M722 414 C 728 366 766 340 806 352 C 788 390 760 414 722 414 Z" fill="${C.sageMid}"/>
      <path d="M746 390 C 756 368 780 356 802 356" ${ln(C.sageInk, 5)}/>
      <path d="M802 444 L846 316 L870 322 L832 452 Z" fill="${C.peachMid}"/>
      <path d="M832 326 L848 300 L858 332 Z" fill="${C.sageInk}"/>
      <rect x="742" y="352" width="66" height="94" rx="14" fill="${C.lilac}" stroke="${C.lilacInk}" stroke-width="4"/>
      <path d="M760 352 V336 C 760 312 790 312 790 336 V352" fill="none" stroke="${C.ink}" stroke-width="8" stroke-linecap="round"/>
      <circle cx="775" cy="402" r="18" fill="${C.butterMid}"/>
    </g>
    <path d="M372 414 H910 L860 620 Q 856 648 828 648 H454 Q 426 648 422 620 Z" fill="${C.butterMid}" stroke="${C.ink}" stroke-width="5" stroke-linejoin="round"/>
    <g>${grid}</g>
    <rect x="344" y="388" width="594" height="46" rx="23" fill="${C.butterMid}" stroke="${C.ink}" stroke-width="5"/>
    <g transform="translate(1062 220)">
      <path d="M0 -60 L16 -20 L58 -24 L32 8 L48 48 L6 28 L-34 52 L-22 10 L-54 -18 L-12 -18 Z" fill="${C.peach}" stroke="${C.peachInk}" stroke-width="5" stroke-linejoin="round"/>
      <circle cx="0" cy="-2" r="16" fill="${C.white}"/>
    </g>
  </svg>`;
  },
  e08() {
    const scallops = Array.from({ length: 10 }, (_, i) => {
      const fill = i % 2 === 0 ? C.sageMid : C.white;
      const x = 140 + i * 100;
      return `<rect x="${x}" y="46" width="100" height="74" fill="${fill}"/>
        <circle cx="${x + 50}" cy="120" r="50" fill="${fill}"/>`;
    }).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
    ${thumbFrame({ bg: C.peach, sun: C.butterMid })}
    <g>
      ${scallops}
      <rect x="130" y="34" width="1020" height="28" rx="14" fill="${C.sageInk}"/>
    </g>
    <g transform="translate(332 462)">
      <ellipse cx="0" cy="94" rx="188" ry="26" fill="${C.ink}" opacity="0.08"/>
      <ellipse cx="0" cy="0" rx="174" ry="106" fill="#d99a6c"/>
      <path d="M-128 -18 C -80 -82 80 -82 128 -18 C 104 28 -104 28 -128 -18 Z" fill="#e6b184" opacity="0.8"/>
      <path d="M-88 -44 C -52 -66 4 -72 48 -62" fill="none" stroke="${C.woodLight}" stroke-width="8" stroke-linecap="round"/>
      <path d="M-72 -22 L-34 -52 M-18 -22 L20 -52 M36 -22 L70 -48" ${ln(C.white, 6)} opacity="0.7"/>
    </g>
    ${pretzel(612, 326, -8, 1.22)}
    ${pretzel(748, 424, 10, 0.92)}
    <g transform="translate(1030 520)">
      <ellipse cx="0" cy="96" rx="176" ry="28" fill="${C.ink}" opacity="0.08"/>
      <ellipse cx="0" cy="80" rx="176" ry="36" fill="${C.white}"/>
      <ellipse cx="0" cy="74" rx="132" ry="24" fill="${C.butter}"/>
      ${croissant(0, 28, 6, 0.92)}
    </g>
    ${teacup(112, 548, 1.0)}
    <g transform="translate(850 250) rotate(8)">
      <rect x="0" y="0" width="120" height="86" rx="14" fill="${C.white}" stroke="${C.line}" stroke-width="4"/>
      <path d="M22 44 H98 M22 60 H76" ${ln(C.woodDark, 5)} opacity="0.5"/>
    </g>
  </svg>`;
  },
  'a1-p01'() {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
    ${thumbFrame({ bg: C.sky })}
    ${suitcase(1030, 470, 1.18, C.peach)}
    <g transform="translate(568 392)">
      <ellipse cx="0" cy="180" rx="140" ry="20" fill="${C.ink}" opacity="0.08"/>
      <rect x="-104" y="-206" width="208" height="384" rx="34" fill="${C.ink}"/>
      <rect x="-86" y="-166" width="172" height="304" rx="18" fill="${C.white}"/>
      <rect x="-86" y="-166" width="172" height="70" rx="18" fill="${C.sage}"/>
      <circle cx="0" cy="-88" r="26" fill="${C.skyLight}"/>
      <path d="M-16 -102 C -6 -112 12 -110 18 -98" ${ln(C.sageInk, 5)}/>
      <g transform="translate(0 38)">
        <path d="M-76 -2 C -76 -34 -28 -48 0 -48 C 28 -48 76 -34 76 -2 L76 2 H-76 Z" fill="${C.butterMid}"/>
        <rect x="-76" y="2" width="152" height="26" fill="${C.butter}"/>
        <circle cx="0" cy="-22" r="16" fill="${C.white}" stroke="${C.ink}" stroke-width="4"/>
        <path d="M-10 -22 H10 M0 -32 V-12" ${ln(C.ink, 4)}/>
        <rect x="-58" y="42" width="116" height="58" rx="10" fill="${C.sage}" stroke="${C.sageInk}" stroke-width="4"/>
        <rect x="-38" y="58" width="76" height="9" rx="4.5" fill="${C.sageInk}"/>
        <rect x="-38" y="78" width="48" height="8" rx="4" fill="${C.sageMid}"/>
        <rect x="-58" y="-148" width="116" height="74" rx="10" fill="${C.butter}" stroke="${C.line}" stroke-width="3"/>
        <rect x="-38" y="-128" width="76" height="10" rx="5" fill="${C.butterInk}"/>
        <rect x="-38" y="-108" width="50" height="8" rx="4" fill="${C.wood}"/>
      </g>
      <circle cx="0" cy="146" r="14" fill="none" stroke="${C.inkSoft}" stroke-width="4" opacity="0.5"/>
    </g>
    <g transform="translate(252 306) rotate(-12)">
      <rect x="0" y="0" width="180" height="96" rx="14" fill="${C.sageMid}"/>
      <rect x="14" y="14" width="152" height="68" rx="8" fill="none" stroke="${C.white}" stroke-width="4" opacity="0.6"/>
      <circle cx="90" cy="48" r="26" fill="${C.white}" opacity="0.85"/>
      <text x="90" y="59" text-anchor="middle" font-family="Helvetica Neue, Arial, sans-serif" font-weight="800" font-size="34" fill="${C.sageInk}">€</text>
    </g>
    <path d="M772 228 C 840 164 902 142 966 162" fill="none" stroke="${C.skyInk}" stroke-width="7" stroke-dasharray="4 20" stroke-linecap="round"/>
    <path d="M994 182 L1060 184 L1012 228 Z" fill="${C.white}" stroke="${C.ink}" stroke-width="5" stroke-linejoin="round"/>
  </svg>`;
  },
  'a2-p01'() {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
    ${thumbFrame({ bg: C.sage })}
    ${plant(112, 548, 1.35)}
    <g transform="translate(462 432)">
      <ellipse cx="0" cy="184" rx="196" ry="22" fill="${C.ink}" opacity="0.08"/>
      <rect x="-186" y="-190" width="372" height="360" rx="20" fill="${C.white}" stroke="${C.line}" stroke-width="5"/>
      <rect x="-150" y="-146" width="150" height="16" rx="8" fill="${C.sageInk}"/>
      <rect x="-150" y="-106" width="290" height="10" rx="5" fill="${C.line}"/>
      <rect x="-150" y="-80" width="240" height="10" rx="5" fill="${C.line}"/>
      <rect x="-150" y="-54" width="266" height="10" rx="5" fill="${C.line}"/>
      <rect x="-150" y="-6" width="150" height="14" rx="7" fill="${C.peachInk}" opacity="0.8"/>
      <rect x="-150" y="24" width="280" height="10" rx="5" fill="${C.line}"/>
      <rect x="-150" y="50" width="220" height="10" rx="5" fill="${C.line}"/>
      <rect x="-150" y="94" width="200" height="12" rx="6" fill="${C.line}"/>
      <rect x="-150" y="120" width="132" height="12" rx="6" fill="${C.line}"/>
      <g transform="translate(106 74) rotate(14)">
        <rect x="0" y="0" width="86" height="112" rx="14" fill="${C.butterMid}"/>
        <circle cx="43" cy="16" r="10" fill="${C.sage}" stroke="${C.ink}" stroke-width="4"/>
        <path d="M43 26 V58 M43 58 C 30 58 22 66 18 78 M43 58 C 56 58 64 66 68 78 M43 82 V96" ${ln(C.ink, 7)}/>
      </g>
    </g>
    <g transform="translate(806 402)">
      <path d="M-124 58 L0 -92 L124 58 Z" fill="${C.butterMid}"/>
      <rect x="-88" y="58" width="176" height="136" fill="${C.sage}"/>
      <rect x="-20" y="108" width="40" height="86" rx="6" fill="${C.woodDark}"/>
      <rect x="-62" y="86" width="34" height="42" rx="6" fill="${C.skyLight}"/>
      <rect x="28" y="86" width="34" height="42" rx="6" fill="${C.skyLight}"/>
      <path d="M-130 58 H130" ${ln(C.ink, 6)}/>
    </g>
    <g transform="translate(962 314)">
      <circle cx="0" cy="0" r="92" fill="${C.white}" fill-opacity="0.3" stroke="${C.ink}" stroke-width="14"/>
      <path d="M-52 52 V-36 C -52 -68 52 -68 52 -36 V52 Z" fill="${C.peach}" opacity="0.7"/>
      <path d="M-28 -30 C -18 -42 18 -42 28 -30" ${ln(C.ink, 6)}/>
      <circle cx="-52" cy="-8" r="9" fill="${C.peachInk}"/>
      <line x1="72" y1="72" x2="126" y2="128" ${ln(C.ink, 18)}/>
    </g>
    <g transform="translate(1032 472)">
      <circle cx="0" cy="0" r="56" fill="${C.peachInk}"/>
      <circle cx="0" cy="0" r="38" fill="${C.butterMid}"/>
      <circle cx="0" cy="0" r="16" fill="${C.peachInk}"/>
    </g>
    <g transform="translate(218 238) rotate(-8)">
      <rect x="0" y="0" width="190" height="66" rx="14" fill="${C.white}" stroke="${C.line}" stroke-width="4"/>
      <circle cx="30" cy="33" r="12" fill="${C.sageMid}"/>
      <rect x="54" y="24" width="110" height="8" rx="4" fill="${C.line}"/>
      <rect x="54" y="40" width="78" height="8" rx="4" fill="${C.line}"/>
    </g>
  </svg>`;
  },
  'b1-p01'() {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
    ${thumbFrame({ bg: C.butter, sun: C.peachMid })}
    <g transform="translate(472 410) rotate(-4)">
      <ellipse cx="0" cy="190" rx="184" ry="20" fill="${C.ink}" opacity="0.08"/>
      <rect x="-180" y="-198" width="360" height="376" rx="18" fill="${C.white}" stroke="${C.line}" stroke-width="5"/>
      <rect x="-180" y="-198" width="360" height="54" rx="18" fill="${C.sageInk}"/>
      <rect x="-144" y="-114" width="124" height="12" rx="6" fill="${C.line}"/>
      <rect x="-144" y="-86" width="156" height="12" rx="6" fill="${C.line}"/>
      <rect x="-144" y="-58" width="144" height="12" rx="6" fill="${C.line}"/>
      <line x1="40" y1="-130" x2="40" y2="128" ${ln(C.line, 4)}/>
      <rect x="70" y="-114" width="86" height="12" rx="6" fill="${C.sageMid}"/>
      <rect x="70" y="-86" width="108" height="12" rx="6" fill="${C.line}"/>
      <rect x="70" y="-58" width="96" height="12" rx="6" fill="${C.line}"/>
      <rect x="-144" y="82" width="312" height="14" rx="7" fill="${C.ink}" opacity="0.55"/>
      <rect x="-144" y="122" width="146" height="14" rx="7" fill="${C.peachInk}" opacity="0.78"/>
      <rect x="66" y="122" width="120" height="14" rx="7" fill="${C.sageInk}" opacity="0.78"/>
    </g>
    <g transform="translate(836 416)">
      <ellipse cx="0" cy="152" rx="126" ry="18" fill="${C.ink}" opacity="0.08"/>
      <rect x="-108" y="-128" width="216" height="270" rx="24" fill="${C.sky}" stroke="${C.line}" stroke-width="5"/>
      <rect x="-72" y="-96" width="144" height="56" rx="10" fill="${C.white}" stroke="${C.line}" stroke-width="3"/>
      <rect x="38" y="-78" width="32" height="12" rx="4" fill="${C.ink}" opacity="0.6"/>
      <g fill="${C.white}" stroke="${C.line}" stroke-width="3">
        <rect x="-80" y="-16" width="44" height="38" rx="8"/><rect x="-26" y="-16" width="44" height="38" rx="8"/><rect x="28" y="-16" width="44" height="38" rx="8"/>
        <rect x="-80" y="36" width="44" height="38" rx="8"/><rect x="-26" y="36" width="44" height="38" rx="8"/><rect x="28" y="36" width="44" height="38" rx="8"/>
        <rect x="-80" y="88" width="152" height="38" rx="8"/>
      </g>
      <circle cx="-54" cy="118" r="14" fill="${C.peachInk}"/>
    </g>
    <g transform="translate(1014 320)">
      <circle cx="0" cy="0" r="86" fill="${C.peach}" stroke="${C.peachInk}" stroke-width="8"/>
      <text x="0" y="24" text-anchor="middle" font-family="Helvetica Neue, Arial, sans-serif" font-weight="800" font-size="64" fill="${C.peachInk}">%</text>
    </g>
    <g transform="translate(200 466)">
      <ellipse cx="0" cy="90" rx="112" ry="20" fill="${C.ink}" opacity="0.07"/>
      <g fill="${C.butterMid}" stroke="${C.woodDark}" stroke-width="4">
        <ellipse cx="0" cy="64" rx="54" ry="14"/><rect x="-54" y="42" width="108" height="22" rx="8"/>
        <ellipse cx="0" cy="34" rx="54" ry="14"/><rect x="-54" y="12" width="108" height="22" rx="8"/>
        <ellipse cx="0" cy="4" rx="54" ry="14"/><rect x="-54" y="-18" width="108" height="22" rx="8"/>
        <ellipse cx="0" cy="-26" rx="54" ry="14"/>
      </g>
    </g>
    <g transform="translate(1078 460)">
      <ellipse cx="0" cy="78" rx="74" ry="16" fill="${C.ink}" opacity="0.07"/>
      <rect x="-48" y="-8" width="96" height="82" rx="12" fill="${C.skyInk}"/>
      <path d="M-32 16 H32 M-32 36 H12" ${ln(C.white, 6)} opacity="0.7"/>
    </g>
  </svg>`;
  },
};

for (const [name, make] of Object.entries(thumbScenes)) {
  const svg = make();
  writeFileSync(`${SOURCE}/video-course-${name}.svg`, svg);
  await sharp(Buffer.from(svg)).resize(1280, 720).webp({ quality: 88 }).toFile(`public/video-course/thumbs/${name}.webp`);
}

/* ---------- Video-course character avatars (156x309) ---------- */
function avatarSvg({
  bg, skin, hair, hairBack = '', hairFront = '', top, bottom = '#33465c', shoes = '#3b2d26',
  topDetail = '', faceDetail = '', skinShade = '#c98f67', sleeves = null, skirt = false,
}) {
  const sleeve = sleeves ?? top;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 156 309" width="156" height="309">
    <rect width="156" height="309" fill="${bg}"/>
    <circle cx="78" cy="84" r="92" fill="${C.white}" opacity="0.3"/>
    <path d="M156 0 L156 309 L70 309 Z" fill="${C.white}" opacity="0.14"/>
    <ellipse cx="78" cy="297" rx="48" ry="9" fill="${C.ink}" opacity="0.1"/>
    ${hairBack}
    <rect x="47" y="236" width="23" height="52" rx="9" fill="${bottom}"/>
    <rect x="86" y="236" width="23" height="52" rx="9" fill="${bottom}"/>
    <rect x="42" y="284" width="31" height="15" rx="7.5" fill="${shoes}"/>
    <rect x="83" y="284" width="31" height="15" rx="7.5" fill="${shoes}"/>
    <rect x="24" y="144" width="22" height="78" rx="11" fill="${sleeve}"/>
    <rect x="110" y="144" width="22" height="78" rx="11" fill="${sleeve}"/>
    <circle cx="35" cy="226" r="10" fill="${skin}"/>
    <circle cx="121" cy="226" r="10" fill="${skin}"/>
    <rect x="38" y="134" width="80" height="106" rx="26" fill="${top}"/>
    ${skirt ? `<path d="M42 214 H114 L128 254 H28 Z" fill="#33465c"/>` : ''}
    ${topDetail}
    <rect x="68" y="110" width="20" height="24" rx="7" fill="${skinShade}"/>
    <circle cx="45" cy="84" r="7" fill="${skin}"/>
    <circle cx="111" cy="84" r="7" fill="${skin}"/>
    <rect x="46" y="46" width="64" height="74" rx="30" fill="${skin}"/>
    ${hairFront}
    <circle cx="63" cy="85" r="3.6" fill="${C.ink}"/>
    <circle cx="93" cy="85" r="3.6" fill="${C.ink}"/>
    <circle cx="54" cy="97" r="6" fill="${C.peachMid}" opacity="0.5"/>
    <circle cx="102" cy="97" r="6" fill="${C.peachMid}" opacity="0.5"/>
    <path d="M68 101 C 73 107 83 107 88 101" ${ln(C.ink, 3)}/>
    ${faceDetail}
  </svg>`;
}

const avatars = {
  amara: avatarSvg({
    bg: C.sage, skin: '#8a573b', skinShade: '#744730', hair: '#2a211e',
    hairBack: `<g fill="#2a211e">
        <circle cx="34" cy="60" r="24"/><circle cx="122" cy="60" r="24"/>
        <circle cx="48" cy="38" r="26"/><circle cx="78" cy="30" r="28"/><circle cx="108" cy="38" r="26"/>
      </g>`,
    hairFront: `<path d="M44 74 C 52 48 104 48 112 74 C 96 62 60 62 44 74 Z" fill="#2a211e"/>
      <path d="M43 68 C 58 42 98 42 113 68" fill="none" stroke="${C.butterMid}" stroke-width="9" stroke-linecap="round"/>
      <circle cx="43" cy="102" r="9" fill="none" stroke="${C.butterMid}" stroke-width="4"/>
      <circle cx="113" cy="102" r="9" fill="none" stroke="${C.butterMid}" stroke-width="4"/>`,
    top: '#8b63b8', sleeves: '#8b63b8', bottom: '#3a3f4d', shoes: C.peachInk,
    topDetail: `<g clip-path="url(#amara-top)"><rect x="38" y="146" width="80" height="9" fill="#a98bd0"/><rect x="38" y="170" width="80" height="9" fill="#a98bd0"/><rect x="38" y="194" width="80" height="9" fill="#a98bd0"/><rect x="38" y="218" width="80" height="9" fill="#a98bd0"/></g>
      <clipPath id="amara-top"><rect x="38" y="134" width="80" height="106" rx="26"/></clipPath>
      <path d="M62 134 C 66 150 90 150 94 134" fill="${C.white}" opacity="0.85"/>`,
  }),
  arjun: avatarSvg({
    bg: C.sky, skin: '#c88a5e', skinShade: '#b0764d', hair: '#241f1c',
    hairBack: `<circle cx="78" cy="36" r="15" fill="#241f1c"/>`,
    hairFront: `<path d="M45 78 C 44 42 112 42 111 78 C 100 58 58 58 45 78 Z" fill="#241f1c"/>`,
    top: '#c96b35', sleeves: '#c96b35', bottom: '#4a5568', shoes: C.white,
    topDetail: `<path d="M56 134 C 62 158 94 158 100 134 C 92 148 64 148 56 134 Z" fill="#b25a2b"/>
      <rect x="58" y="186" width="40" height="36" rx="12" fill="#b25a2b"/>
      <path d="M68 146 C 66 158 66 168 68 176 M88 146 C 90 158 90 168 88 176" ${ln(C.white, 3)}/>`,
  }),
  mateo: avatarSvg({
    bg: C.butter, skin: '#d9a074', skinShade: '#c48b61', hair: '#5b3a27',
    hairBack: `<g fill="#5b3a27"><circle cx="48" cy="52" r="19"/><circle cx="66" cy="38" r="20"/><circle cx="90" cy="38" r="20"/><circle cx="108" cy="52" r="19"/></g>`,
    hairFront: `<path d="M46 68 C 54 52 72 50 78 60 C 84 50 102 52 110 68 C 100 58 88 60 78 68 C 68 60 56 58 46 68 Z" fill="#5b3a27"/>`,
    top: C.butterMid, sleeves: C.butterMid, bottom: '#3f6aa1', shoes: C.white,
    topDetail: `<path d="M64 134 L78 156 L92 134 Z" fill="${C.white}"/>
      <circle cx="62" cy="172" r="4.5" fill="${C.sageInk}"/><circle cx="94" cy="172" r="4.5" fill="${C.sageInk}"/>
      <circle cx="78" cy="190" r="4.5" fill="${C.sageInk}"/>
      <path d="M40 148 H116" ${ln(C.white, 3)} opacity="0.5"/>`,
  }),
  oezdemir: avatarSvg({
    bg: C.peach, skin: '#e2b48f', skinShade: '#cfa07c', hair: '#9aa3a0',
    hairFront: `<path d="M45 78 C 44 48 78 30 104 46 C 110 50 112 58 110 66 C 100 54 86 54 78 64 C 68 54 54 62 45 78 Z" fill="#9aa3a0"/>
      <path d="M47 74 C 44 88 46 100 50 106 M109 74 C 112 88 110 100 106 106" ${ln('#9aa3a0', 7)}/>
      <path d="M62 99 C 68 92 74 94 78 99 C 82 94 88 92 94 99 C 88 106 68 106 62 99 Z" fill="#7d8784"/>`,
    top: C.white, sleeves: '#f1ece1', bottom: '#6b4b3a', shoes: '#3b2d26',
    topDetail: `<path d="M66 134 L78 158 L90 134" ${ln(C.line, 3)}/>
      <circle cx="78" cy="166" r="2.4" fill="${C.inkSoft}" opacity="0.6"/>
      <circle cx="78" cy="184" r="2.4" fill="${C.inkSoft}" opacity="0.6"/>
      <circle cx="78" cy="202" r="2.4" fill="${C.inkSoft}" opacity="0.6"/>
      <rect x="94" y="164" width="16" height="20" rx="4" fill="none" stroke="${C.line}" stroke-width="2.5"/>`,
  }),
  schulz: avatarSvg({
    bg: C.lilac, skin: '#f1cfb6', skinShade: '#dcb59b', hair: '#a8afac',
    hairBack: `<rect x="38" y="44" width="80" height="96" rx="36" fill="#a8afac"/>`,
    hairFront: `<path d="M45 78 C 48 42 108 42 111 78 C 104 60 84 56 78 62 C 66 54 52 62 45 78 Z" fill="#a8afac"/>`,
    top: '#50739b', sleeves: '#50739b', bottom: '#3a3f4d', shoes: '#3b2d26',
    topDetail: `<path d="M62 134 L78 160 L94 134 Z" fill="${C.white}"/>
      <path d="M78 160 V240" ${ln('#3d5b7d', 3)}/>
      <rect x="66" y="170" width="24" height="34" rx="4" fill="${C.white}" stroke="${C.line}" stroke-width="2"/>
      <rect x="70" y="176" width="16" height="4" rx="2" fill="${C.skyMid}"/>
      <rect x="70" y="184" width="12" height="3" rx="1.5" fill="${C.line}"/>
      <rect x="70" y="190" width="14" height="3" rx="1.5" fill="${C.line}"/>
      <circle cx="78" cy="216" r="2.4" fill="${C.white}" opacity="0.7"/>`,
  }),
  weber: avatarSvg({
    bg: C.sage, skin: '#f5d3ba', skinShade: '#e0b89d', hair: '#c96432',
    hairBack: `<circle cx="78" cy="32" r="18" fill="#c96432"/>`,
    hairFront: `<path d="M44 82 C 42 46 114 46 112 82 C 102 60 54 60 44 82 Z" fill="#c96432"/>
      <path d="M48 88 C 42 102 44 114 50 122 M108 88 C 114 102 112 114 106 122" ${ln('#c96432', 8)}/>
      <g fill="none" stroke="${C.ink}" stroke-width="3">
        <circle cx="63" cy="85" r="13"/><circle cx="93" cy="85" r="13"/>
        <path d="M76 84 C 77 82 79 82 80 84"/>
        <path d="M50 82 L44 80 M106 82 L112 80"/>
      </g>`,
    top: C.sageMid, sleeves: C.sageMid, bottom: '#33465c', shoes: '#6b4b3a', skirt: true,
    topDetail: `<path d="M62 134 L78 160 L94 134 Z" fill="${C.white}"/>
      <circle cx="78" cy="168" r="2.6" fill="${C.white}"/>
      <circle cx="78" cy="184" r="2.6" fill="${C.white}"/>
      <circle cx="78" cy="200" r="2.6" fill="${C.white}"/>`,
  }),
  yuki: avatarSvg({
    bg: C.sky, skin: '#f0c9a6', skinShade: '#dcb18c', hair: '#1f1c1c',
    hairBack: `<rect x="38" y="44" width="80" height="84" rx="34" fill="#1f1c1c"/>`,
    hairFront: `<path d="M44 74 C 48 40 108 40 112 74 C 98 66 58 66 44 74 Z" fill="#1f1c1c"/>
      <rect x="100" y="54" width="18" height="6" rx="3" fill="${C.butterMid}" transform="rotate(24 109 57)"/>`,
    top: '#3f8f8a', sleeves: '#3f8f8a', bottom: '#3a3f4d', shoes: '#6b4b3a',
    topDetail: `<path d="M64 134 L78 154 L92 134 Z" fill="${C.white}"/>
      <circle cx="78" cy="160" r="4" fill="${C.peachInk}"/>
      <path d="M40 158 H116" ${ln(C.sageInk, 2)} opacity="0.25"/>`,
  }),
};

for (const [name, svg] of Object.entries(avatars)) {
  writeFileSync(`${SOURCE}/avatar-${name}.svg`, svg);
  await sharp(Buffer.from(svg)).resize(156, 309).webp({ quality: 90 }).toFile(`public/video-course/img/${name}.webp`);
}

console.log('Generated Style B editorial art in public/illustrations, public/video-course and content/illustrations/editorial');
