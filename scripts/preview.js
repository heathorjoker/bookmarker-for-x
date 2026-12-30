// Capture the installed button designs in a disposable offline Chromium profile.
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';

const extension = resolve('extension');
const profile = await chromium.launchPersistentContext('', {
  channel: 'chromium', headless: true, deviceScaleFactor: 2,
  args: ['--load-extension=' + extension, '--disable-extensions-except=' + extension,
    '--host-resolver-rules=MAP * ~NOTFOUND']
});
try {
  const page = await profile.newPage();
  const sample = await readFile('tests/fixtures/modern.html', 'utf8');
  await profile.route(/^https?:/, route => route.request().url() === 'https://x.com/home'
    ? route.fulfill({contentType: 'text/html', body: sample}) : route.abort());
  await page.goto('https://x.com/home');
  const worker = profile.serviceWorkers()[0] ?? await profile.waitForEvent('serviceworker');
  const popup = await profile.newPage();
  await popup.setViewportSize({width:382, height:600});
  await popup.goto(new URL('popup.html', worker.url()).href);
  await popup.locator('.empty').waitFor();
  await popup.locator('.mark-options [aria-pressed=true]').waitFor();
  await popup.evaluate(() => document.fonts.ready);
  await popup.locator('body').screenshot({path:'docs/styles-popup.png'});

  const styles = await popup.locator('.mark-options button').evaluateAll(buttons =>
    buttons.map(b => ({value:b.value, label:b.ariaLabel})));
  const save = page.locator('#timeline button[data-bookmarker-save]');
  for (const state of ['unsaved', 'saved']) {
    if (state === 'saved') {
      await save.click();
      await page.waitForFunction(() => document.querySelector('[data-bookmarker-ui]') === document.activeElement);
      await page.keyboard.press('Enter');
      await page.locator('#timeline button[data-saved=true]').waitFor();
    }
    for (const style of styles) {
      await popup.locator('.mark-options button[value=' + style.value + ']').click();
      const source = page.locator('#timeline button[data-mark=' + style.value + ']');
      await source.waitFor();
      style[state] = await source.evaluate(btn => btn.outerHTML);
    }
  }

  // Show each captured button against both feed backgrounds at its native size.
  await page.setViewportSize({width: 800, height: 50 + 56 * styles.length});
  await page.addStyleTag({content:`
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, sans-serif; }
    #sheet { display: grid; grid-template-columns: 100px 1fr 1fr; }
    .panel {
      --ink:#f7fffd; --muted:#a2bdbc; --stroke:#ffffff18;
      background:#0b2831; color:var(--ink); padding:0 16px;
    }
    .labels { background:#08212a; padding:0 0 0 19px; }
    .light {
      --ink:#112f34; --muted:#567176; --stroke:#0b52441d;
      color:var(--ink); background:#f6faf9;
    }
    .row {
      display:flex; box-sizing:border-box; border-top:1px solid var(--stroke);
      align-items:center; height:56px; gap:4px; font-size:15px; letter-spacing:-.15px;
    }
    .row.header {
      height:50px; padding-top:5px; border:none; font-size:10px; font-weight:700;
      color:var(--muted); letter-spacing:1.2px; text-transform:uppercase;
    }
    .row .saved { display:grid; width:54px; place-items:center; margin-left:auto; }
    .row button[data-bookmarker-save] { pointer-events:none; margin:0; }
    .caption { font-weight:600; }
    .person { color:var(--muted); }
    .person strong { color:var(--ink); font-weight:680; }
  `});
  await page.evaluate(styles => {
    // The fixture's live save confirmation can otherwise cover the samples.
    document.querySelectorAll('main, [data-bookmarker-ui]').forEach(node => node.remove());
    const el = (tag, cls, ...content) => {
      const e = document.createElement(tag);
      e.className = cls;
      e.append(...content);
      return e;
    };
    const labels = el('div','panel labels',el('div','row header','Style'));
    styles.forEach(style => labels.append(el('div','row caption',style.label)));
    const sheet = el('div','', labels);
    sheet.id = 'sheet';
    const parse = new DOMParser();
    for (const tone of ['dark', 'light']) {
      const example = markup => {
        // The same SVG in the other panel needs its own gradient IDs.
        const unique = markup.replaceAll('bm-paint-', tone + '-bm-paint-');
        const button = parse.parseFromString(unique,'text/html').body.firstElementChild;
        delete button.dataset.celebrate;
        return button;
      };
      const panel = el('div','panel ' + tone,
        el('div','row header', tone + ' feed', el('span','saved','Saved')));
      for (const style of styles) {
        panel.append(el('div','row person', el('strong','','Mira Shah'), '@mira_dev',
          example(style.unsaved), '· 2h', el('div','saved',example(style.saved))));
      }
      sheet.append(panel);
    }
    document.body.append(sheet);
  }, styles);
  await page.locator('#sheet').screenshot({path:'docs/button-styles.png', animations:'disabled'});
} finally { await profile.close(); }
