// Render the actual extension on a sample timeline. No network or profile data.
// Pass --video to also record both animated scenes with ffmpeg.
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { once } from 'node:events';
import { spawn } from 'node:child_process';

const extension = resolve('extension');
const ctx = await chromium.launchPersistentContext('', {
  channel: 'chromium', headless: true, colorScheme:'dark',
  viewport: {width:1360, height:766},
  args:['--load-extension='+extension, '--disable-extensions-except='+extension, '--host-resolver-rules=MAP * ~NOTFOUND']
});
const video = process.argv.includes('--video');
const fps = 30;
let recorder;
try {
  const home = 'https://x.com/home';
  await ctx.route(/^https?:/, r => r.request().url() === home ?
    r.fulfill({path: resolve('tests/fixtures/feed.html')}) : r.abort());
  const page = await ctx.newPage();
  await page.goto(home);
  const worker = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker');
  const popup = await ctx.newPage();
  await popup.goto(new URL('popup.html',worker.url()).href);
  await popup.getByRole('button', {name:'Pearl', exact:true}).click();
  await page.addStyleTag({content:`
    main {padding:0 18px; height:100vh; overflow:hidden}
    header {display:flex; margin:0 -18px 22px; border-bottom:1px solid transparent}
    header button {height:56px; flex:1;justify-content:center; position:relative}
    header [aria-selected=true] {color:white}
    header span:empty {position:absolute;bottom:0; width:100%; height:3px}
    article {padding:6px 6px 0;border:0;margin:0 0 29px}
    .quote {margin:12px 0 7px;padding:13px}
    .repost {margin-bottom: 10px}
    [data-testid=tweetText] {line-height:1.45; margin:4px 0 8px}
    .username {color:var(--secondary)}
    .username, .username > span {display:flex;gap:4px;align-items:center}
    .username > span:first-child {color:var(--ink);font-weight:bold}
  `});
  await page.evaluate(() => {
    document.querySelector('nav').outerHTML = '<header><button role="tab" aria-selected="true"><span>For you</span><span></span></button><button role="tab"><span>Following</span></button></header>';
    const detail = document.querySelector('#detail');
    const createPost = (info, before) => {
      const clone = document.querySelector('#coding').cloneNode(true);
      clone.id = info.handle;
      const avatar = clone.querySelector('[data-testid="Tweet-User-Avatar"]');
      avatar.textContent = info.initials;
      avatar.style.cssText = info.color;
      clone.querySelectorAll('a').forEach(link => {
        link.href = link.href.replace('mira_dev',info.handle).replace('11001',info.id);
      });
      clone.querySelector('a span').textContent = info.name;
      clone.querySelector('[data-testid=User-Name] > div:nth-child(2) a span').textContent = '@'+info.handle;
      clone.querySelector('time').textContent = info.time;
      clone.querySelector('[data-testid=tweetText]').textContent = info.text;
      clone.querySelector('[data-bookmarker-save]')?.remove();
      const buttons = clone.querySelectorAll('button');
      for (let i=0; i<4; i++) buttons[i].lastChild.textContent = info.counts[i];
      before.before(clone);
    };
    createPost({name:'Kai Rao', initials:'KR', handle:'kai_lens', id:11003, time:'6h',
      color:'background:#bde5d3;color:#1d554c', counts:['3','12','98','1.6K'],
      text:'The last train follows the coastline for six stops. Sit on the left if you want to see the fishing boats come in.'}, detail);
    createPost({name:'Ivy Liu', initials:'IL', handle:'ivy_liu', id:11004, time:'8h',
      color:'background:#ffe599;color:#815114', counts:['31','8','164','5K'],
      text:'A little weekend project. Make a map of every place in your neighborhood where you can sit for an hour for free.'}, detail);
    detail.remove();
    for (const header of document.querySelectorAll('article > .post > .body > [data-testid=User-Name]')) {
      const row = document.createElement('div');
      row.className = 'username';
      for (const link of header.querySelectorAll('a')) {
        const span = document.createElement('span');
        if (link.querySelector('time')) span.append(' · ');
        span.append(link);
        row.append(span);
      }
      header.replaceWith(row);
    }
    for (const body of document.querySelectorAll('[data-testid=tweetText]')) {
      body.dir = 'auto'; body.lang = 'en';
    }
  });
  await page.locator('#ivy_liu button[data-mark=pearl]').waitFor({timeout:5000});
  if (video) {
    recorder = spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',String(fps),'-i','-',
      '-an','-c:v','libx264','-pix_fmt','yuv420p','-preset','fast','-crf','15','-movflags','+faststart','docs/scenes.mp4'],
      {stdio:['pipe','ignore','inherit']});
  }
  for (const scene of ['coast','lantern']) {
    await popup.locator('button[value='+scene+']').click();
    await page.bringToFront();
    await page.locator('html[data-bm-appearance='+scene+']').waitFor();
    await page.evaluate(async () => {
      const el = document.querySelector('[data-bm-backdrop]');
      const art = new Image();
      art.src = getComputedStyle(el).backgroundImage.match(/url\("([^"]+)"\)/)[1];
      await art.decode();
      await document.fonts.ready;
      for (const animation of el.getAnimations({subtree:true})) animation.pause();
    });
    // Let the local train clear the screen before the return train enters.
    const seconds = scene === 'coast' ? 18 : 4;
    for (let i=0; i<(video ? seconds*fps : 1); i++) {
      await page.evaluate(ms => {
        for (const animation of document.querySelector('[data-bm-backdrop]').getAnimations({subtree:true})) {
          animation.currentTime = ms;
        }
      }, i*1000/fps);
      if (!i) await page.screenshot({path:'docs/'+scene+'.png'});
      if (recorder) {
        const frame = await page.screenshot({type:'jpeg', quality:97});
        if (!recorder.stdin.write(frame)) await once(recorder.stdin,'drain');
      }
    }
    console.log('Rendered',scene);
  }
} finally {
  if (recorder) {
    recorder.stdin.end();
    const [status] = await once(recorder,'close');
    if (status !== 0) process.exitCode = 1;
  }
  await ctx.close();
}
