// Draws the social preview image and app icons into public/. Run after changing the brand: node scripts/generate-social-images.mjs
import { chromium } from '@playwright/test';

const mark = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32">
  <rect width="32" height="32" fill="#14513f"/>
  <path d="M8 23V14h8V9h8v9" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="24" cy="22" r="2.75" fill="#f29a5c"/>
</svg>`;

const card = `<body style="margin:0;width:1200px;height:630px;background:#f4f6f4;font-family:'Segoe UI',system-ui,sans-serif;color:#14231e;display:flex">
  <div style="flex:1;padding:80px;display:flex;flex-direction:column;justify-content:space-between">
    <div style="display:flex;align-items:center;gap:18px;font-size:34px;font-weight:700">${mark(56)}MapShowcase</div>
    <div style="font-size:72px;line-height:1.08;font-weight:700">Maps you can put to work</div>
    <div style="font-size:28px;color:#52625b">Map tools and routing demos, built on open data</div>
  </div>
  <svg width="440" height="630" viewBox="0 0 440 630" style="background:#e2ebe6">
    <path d="M0 120H440M0 260H440M0 400H440M0 540H440M90 0V630M230 0V630M370 0V630" stroke="#fff" stroke-width="12"/>
    <path d="M90 540V400H230V260H370V120" fill="none" stroke="#c2490f" stroke-width="14" stroke-linejoin="round"/>
    <g fill="#c2490f" stroke="#fff" stroke-width="7"><circle cx="90" cy="540" r="22"/><circle cx="230" cy="260" r="22"/><circle cx="370" cy="120" r="22"/></g>
  </svg>
</body>`;

const browser = await chromium.launch();
const page = await browser.newPage();
const shoot = async (html, width, height, file) => {
  await page.setViewportSize({ width, height });
  await page.setContent(html);
  await page.screenshot({ path: `public/${file}` });
};
await shoot(card, 1200, 630, 'social.png');
for (const [size, file] of [
  [180, 'apple-touch-icon.png'],
  [192, 'icon-192.png'],
  [512, 'icon-512.png'],
]) {
  await shoot(`<body style="margin:0">${mark(size)}</body>`, size, size, file);
}
await browser.close();
