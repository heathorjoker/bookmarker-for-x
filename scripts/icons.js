import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';

const svg = await readFile('extension/assets/mark.svg', 'utf8');
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const size of [16, 32, 48, 128]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent('<style>body {margin: 0} svg {display: block}</style>' + svg);
    await page.screenshot({ path: 'extension/assets/icon' + size + '.png', omitBackground: true });
  }
} finally {
  await browser.close();
}
