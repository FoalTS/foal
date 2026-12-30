#!/usr/bin/env node

/**
 * Generate the two release images used by version blog posts:
 *   - docs/blog/assets/version-X.Y-is-here/banner.png          (1828×630)
 *   - docs/static/blog/twitter-banners/version-X.Y-release-notes.png (1288×644)
 *
 * Usage:
 *   node docs/scripts/generate-release-images.mjs 5.4
 *   npm run generate-release-images -- 5.4
 *
 * Requires Google Chrome or Chromium. Override the binary with CHROME_PATH.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const BLOG_SIZE = { width: 1828, height: 630 };
const SOCIAL_SIZE = { width: 1288, height: 644 };
const SCALE = 2;

const scriptDir = dirname(fileURLToPath(import.meta.url));
const docsDir = resolve(scriptDir, '..');
const logoPath = join(docsDir, 'static/img/logo.png');

function usage(message) {
  if (message) {
    console.error(message);
  }
  console.error('Usage: node docs/scripts/generate-release-images.mjs <version>');
  console.error('Example: node docs/scripts/generate-release-images.mjs 5.4');
  process.exit(1);
}

function parseVersion(value) {
  if (!value || !/^\d+\.\d+(?:\.\d+)?$/.test(value)) {
    usage(`Invalid version: ${value ?? '(missing)'}`);
  }
  return value;
}

function findChrome() {
  if (process.env.CHROME_PATH) {
    if (!existsSync(process.env.CHROME_PATH)) {
      throw new Error(`CHROME_PATH does not exist: ${process.env.CHROME_PATH}`);
    }
    return process.env.CHROME_PATH;
  }

  const candidates = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/snap/bin/chromium',
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error('Chrome or Chromium was not found. Install it or set CHROME_PATH.');
}

function sharedCss() {
  return `
    html, body { margin: 0; padding: 0; overflow: hidden; }
    body {
      font-family: "SF Pro Display", "Helvetica Neue", Helvetica, Arial, sans-serif;
      background: #070b14;
      color: #f4f7fb;
      position: relative;
    }
    .bg { position: absolute; inset: 0; }
    .grid {
      position: absolute; inset: 0;
      background-image:
        linear-gradient(rgba(255,255,255,0.028) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255,255,255,0.028) 1px, transparent 1px);
      background-size: 46px 46px;
    }
    .logo-wrap {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .logo-wrap .halo {
      position: absolute;
      inset: 0;
      opacity: 0.22;
    }
    .logo-wrap img {
      position: relative;
      z-index: 1;
      filter: drop-shadow(0 18px 46px rgba(43,111,224,0.5));
    }
    .kicker {
      font-size: 15px;
      letter-spacing: 0.26em;
      text-transform: uppercase;
      color: #8fb4f0;
      font-weight: 600;
    }
    .bar {
      position: absolute; left: 0; right: 0; bottom: 0; height: 4px;
      background: linear-gradient(90deg, transparent 8%, #2b6fe0 35%, #5b9af0 65%, transparent 92%);
    }
  `;
}

function pentagonSvg() {
  return `
    <svg class="halo" viewBox="0 0 100 100" fill="none" aria-hidden="true">
      <polygon points="50,5 95,38 78,93 22,93 5,38" stroke="#8fb4f0" stroke-width="1.2"/>
    </svg>
  `;
}

function blogHtml(version, logoUrl) {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    html, body { width: ${BLOG_SIZE.width}px; height: ${BLOG_SIZE.height}px; }
    ${sharedCss()}
    .bg {
      background:
        radial-gradient(ellipse 55% 80% at 50% 48%, rgba(43,111,224,0.30), transparent 62%),
        radial-gradient(ellipse 40% 60% at 12% 80%, rgba(43,111,224,0.10), transparent 60%),
        linear-gradient(180deg, #0c1424 0%, #070b14 100%);
    }
    .grid {
      mask-image: radial-gradient(ellipse 75% 80% at 50% 50%, black 10%, transparent 78%);
    }
    .content {
      position: relative; z-index: 2;
      height: 100%;
      display: flex; align-items: center; justify-content: center; gap: 52px;
    }
    .logo-wrap { width: 248px; height: 248px; }
    .logo-wrap img { width: 164px; height: 164px; }
    .rule {
      width: 1px; height: 156px;
      background: linear-gradient(180deg, transparent, rgba(143,180,240,0.55), transparent);
    }
    h1 {
      margin: 10px 0 0;
      font-size: 76px; font-weight: 700; letter-spacing: -0.045em; line-height: 0.95;
    }
    .sub { margin-top: 16px; font-size: 28px; color: #c5d0e0; font-weight: 500; }
  </style>
</head>
<body>
  <div class="bg"></div>
  <div class="grid"></div>
  <div class="content">
    <div class="logo-wrap">
      ${pentagonSvg()}
      <img src="${logoUrl}" alt="Foal">
    </div>
    <div class="rule"></div>
    <div>
      <div class="kicker">FoalTS</div>
      <h1>Version ${version}</h1>
      <div class="sub">Release notes</div>
    </div>
  </div>
  <div class="bar"></div>
</body>
</html>`;
}

function socialHtml(version, logoUrl) {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    html, body { width: ${SOCIAL_SIZE.width}px; height: ${SOCIAL_SIZE.height}px; }
    ${sharedCss()}
    .bg {
      background:
        radial-gradient(ellipse 58% 68% at 50% 38%, rgba(43,111,224,0.34), transparent 62%),
        radial-gradient(ellipse 36% 46% at 82% 92%, rgba(43,111,224,0.12), transparent 60%),
        linear-gradient(180deg, #0c1424 0%, #070b14 100%);
    }
    .grid {
      mask-image: radial-gradient(ellipse 72% 74% at 50% 42%, black 12%, transparent 78%);
    }
    .content {
      position: relative; z-index: 2;
      height: 100%;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      text-align: center;
    }
    .logo-wrap { width: 268px; height: 268px; }
    .logo-wrap img { width: 172px; height: 172px; }
    .kicker { margin-top: 8px; }
    h1 {
      margin: 10px 0 0;
      font-size: 60px; font-weight: 700; letter-spacing: -0.04em; line-height: 1;
    }
    .sub { margin-top: 14px; font-size: 24px; color: #c5d0e0; font-weight: 500; }
  </style>
</head>
<body>
  <div class="bg"></div>
  <div class="grid"></div>
  <div class="content">
    <div class="logo-wrap">
      ${pentagonSvg()}
      <img src="${logoUrl}" alt="Foal">
    </div>
    <div class="kicker">FoalTS</div>
    <h1>Version ${version} is here</h1>
    <div class="sub">Release notes</div>
  </div>
  <div class="bar"></div>
</body>
</html>`;
}

function screenshot(chrome, htmlPath, pngPath, size) {
  execFileSync(chrome, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    `--force-device-scale-factor=${SCALE}`,
    `--window-size=${size.width},${size.height}`,
    `--screenshot=${pngPath}`,
    pathToFileURL(htmlPath).href,
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
}

function resizePng(src, dest, size) {
  if (process.platform === 'darwin') {
    execFileSync('sips', ['-z', String(size.height), String(size.width), src, '--out', dest], {
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    return;
  }

  try {
    execFileSync('python3', ['-c', `
from PIL import Image
im = Image.open(${JSON.stringify(src)}).convert("RGB")
im = im.resize((${size.width}, ${size.height}), Image.Resampling.LANCZOS)
im.save(${JSON.stringify(dest)}, "PNG", optimize=True)
`], { stdio: ['ignore', 'ignore', 'pipe'] });
    return;
  } catch {
    throw new Error('Could not resize the screenshot. On macOS, sips is required. Elsewhere, install Python Pillow.');
  }
}

function renderImage(chrome, workDir, name, html, size, outputPath) {
  const htmlPath = join(workDir, `${name}.html`);
  const rawPath = join(workDir, `${name}@${SCALE}x.png`);
  writeFileSync(htmlPath, html);
  screenshot(chrome, htmlPath, rawPath, size);
  mkdirSync(dirname(outputPath), { recursive: true });
  resizePng(rawPath, outputPath, size);
}

function main() {
  const version = parseVersion(process.argv[2]);
  if (!existsSync(logoPath)) {
    throw new Error(`Logo not found: ${logoPath}`);
  }

  const chrome = findChrome();
  const logoUrl = pathToFileURL(logoPath).href;
  const workDir = mkdtempSync(join(tmpdir(), 'foal-release-images-'));

  const blogOutput = join(docsDir, `blog/assets/version-${version}-is-here/banner.png`);
  const socialOutput = join(docsDir, `static/blog/twitter-banners/version-${version}-release-notes.png`);

  try {
    renderImage(chrome, workDir, 'blog', blogHtml(version, logoUrl), BLOG_SIZE, blogOutput);
    renderImage(chrome, workDir, 'social', socialHtml(version, logoUrl), SOCIAL_SIZE, socialOutput);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }

  console.log(`Wrote ${blogOutput}`);
  console.log(`Wrote ${socialOutput}`);
}

main();
