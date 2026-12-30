import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const extension = fileURLToPath(new URL('../extension', import.meta.url));
const fixture = fileURLToPath(new URL('fixtures/feed.html', import.meta.url));
const modern = fileURLToPath(new URL('fixtures/modern.html', import.meta.url));
const home = 'https://x.com/home';

// An empty user data path creates a disposable profile. Use the full Chromium
// binary so the real Manifest V3 worker and isolated content scripts run.
const context = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  headless: true,
  args: [
    `--disable-extensions-except=${extension}`,
    `--load-extension=${extension}`,
    '--host-resolver-rules=MAP * ~NOTFOUND',
  ],
});

try {
  context.setDefaultTimeout(7000);
  await context.route(/^https?:\/\//, route => route.request().url() === home
    ? route.fulfill({ path: fixture, contentType: 'text/html' })
    : route.abort());

  const errors = [];
  context.on('weberror', error => errors.push(error.error().message));
  const feed = await context.newPage();
  await feed.goto(home);
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  const button = (id, saved = false) => feed.locator(
    `#${id} button[data-bookmarker-save]${saved ? '[data-saved="true"]' : ''}`,
  );
  // The picker is in a closed shadow root. Find its controls by accessible
  // name, then use real keyboard and mouse input without modifying the app.
  const cdp = await context.newCDPSession(feed);
  async function control(name, role = 'button') {
    const deadline = Date.now() + 7000;
    while (Date.now() < deadline) {
      const { nodes } = await cdp.send('Accessibility.getFullAXTree');
      const node = nodes.find(n => n.role?.value === role && n.name?.value === name);
      if (node) return node.backendDOMNodeId;
      await delay(30);
    }
    throw new Error(`Picker ${role} "${name}" was not found`);
  }
  async function clickPicker(name) {
    const backendNodeId = await control(name);
    const { model } = await cdp.send('DOM.getBoxModel', { backendNodeId });
    const [left, top, , , right, bottom] = model.border;
    await feed.mouse.click((left + right) / 2, (top + bottom) / 2);
  }

  async function checkHeader(id) {
    const save = button(id);
    await save.waitFor();
    const box = await save.boundingBox();
    const header = feed.locator(`#${id} [data-testid="User-Name"]`).first();
    const handle = await header.locator('a').filter({ hasText: /^@/ }).boundingBox();
    // Allow a short timestamp after the handle. The detail view stacks the
    // display name and handle, so either line may carry the button.
    const labels = [handle];
    if (id === 'detail') labels.push(await header.locator('a').first().boundingBox());
    assert.ok(labels.some(label => {
      const gap = box.x - (label.x + label.width);
      const offset = box.y + box.height / 2 - (label.y + label.height / 2);
      return gap >= -2 && gap <= 52 && Math.abs(offset) <= 12;
    }), `Save button should be beside the author on #${id}`);
  }

  for (const id of ['coding', 'ideas', 'detail']) await checkHeader(id);
  assert.equal(await button('coding').getAttribute('data-saved'), 'false');
  await button('coding').locator('svg[data-bm-mark=pearl]').waitFor();
  assert.equal(await feed.locator('button[data-bookmarker-save]').count(), 3);
  assert.equal(await feed.locator('.quote button[data-bookmarker-save]').count(), 0);
  assert.equal(await feed.locator('[role="group"] button[data-bookmarker-save]').count(), 0);
  assert.deepEqual(await feed.locator('[role="group"]').evaluateAll(rows =>
    rows.map(row => row.querySelectorAll('button').length)), [6, 6, 5]);
  assert.equal(await feed.locator('[role="group"] :is([data-testid="bookmark"], [data-testid="removeBookmark"])').count(), 3);

  await button('coding').click();
  await control('Coding Suggested');
  await feed.keyboard.press('Escape');
  await feed.locator('#coding button[data-bookmarker-save][aria-expanded="false"]').waitFor();
  assert.equal(await button('coding', true).count(), 0);

  await button('coding').click();
  await clickPicker('Coding Suggested');
  await button('coding', true).waitFor();
  assert.equal(feed.url(), home);

  const popup = await context.newPage();
  await popup.setViewportSize({ width: 382, height: 600 });
  await popup.goto(new URL('popup.html', worker.url()).href);
  const recent = popup.locator('.recent[data-id="11001"]');
  await recent.waitFor();
  assert.match(await recent.textContent(), /mira_dev/);
  const styles = ['pearl', 'eclipse', 'bloom', 'orbit', 'ribbon', 'ink'];
  const options = popup.locator('.mark-options button');
  assert.deepEqual(await options.evaluateAll(items => items.map(item => item.value)), styles);
  assert.equal(await popup.locator('.mark-options [aria-pressed=true]').getAttribute('value'), 'pearl');
  async function checkPopupFit() {
    const fits = await options.evaluateAll(async items => {
      await document.fonts.ready;
      const root = document.documentElement;
      return root.scrollWidth <= 382 && root.scrollHeight <= 600 && items.length === 6 &&
        items.every(item => {
          const {left, top, right, bottom, width, height} = item.getBoundingClientRect();
          return left >= 0 && top >= 0 && right <= 382 && bottom <= 600 &&
            width > 0 && height > 0 && item.contains(document.elementFromPoint(left + width/2, top + height/2));
        });
    });
    assert.ok(fits, 'All six styles should fit the 382 × 600 popup without scrolling');
  }
  await checkPopupFit();
  const library = await context.newPage();
  const link = await popup.locator('a[href*="library.html"]').first().getAttribute('href');
  await library.goto(new URL(link, popup.url()).href);
  const post = id => library.locator(`.post[data-id="${id}"]`);
  const nav = name => library.locator('nav button').filter({ hasText: name });
  await post('11001').filter({ hasText: 'Coding' }).waitFor();
  console.log('Passed suggestion, dismissal, save, popup and library');

  // Keep the library open. Its contents should update without a refresh.
  await button('ideas').click();
  await clickPicker('New folder');
  await control('Folder name', 'textbox');
  await feed.keyboard.type('Weekend reads');
  await clickPicker('Create & save');
  await post('11002').filter({ hasText: 'Weekend reads' }).waitFor();
  await feed.evaluate(() => {
    document.querySelector('main').append(document.querySelector('#more').content.cloneNode(true));
  });
  await checkHeader('extra');
  await button('extra').click();
  assert.equal(await feed.locator('button[data-bookmarker-save]').count(), 4);
  await clickPicker('Unfiled');
  await post('11004').waitFor();
  await button('extra', true).click();
  await clickPicker('Remove bookmark');
  await post('11004').waitFor({ state: 'hidden' });

  // Simulate a narrow timeline and an author changing to a long display name.
  const desktop = feed.viewportSize();
  await feed.setViewportSize({ width: 390, height: 844 });
  await feed.locator('#coding [data-testid="User-Name"] a').first().evaluate(name => {
    name.textContent = 'Mira Shah · Developer tools and TypeScript tips';
  });
  await button('coding', true).click({ trial: true });
  const compact = await button('coding').boundingBox();
  const column = await feed.locator('#coding .body').boundingBox();
  assert.ok(compact.x + compact.width <= column.x + column.width + 1,
    'Long display names must leave room for the save button');
  await feed.setViewportSize(desktop);
  console.log('Passed header placement, untouched native controls and compact layout');

  await feed.reload();
  await button('coding', true).waitFor();
  await button('ideas', true).waitFor();
  const { bookmarks, folders } = await library.evaluate(async () =>
    (await chrome.storage.local.get('library')).library);
  assert.equal(bookmarks.length, 2);
  const idea = bookmarks.find(item => item.id === '11002');
  assert.equal(idea.handle, 'jo_makes');
  assert.equal(folders.find(item => item.id === idea.folderId).name, 'Weekend reads');
  console.log('Passed new folder, quote handling, infinite scroll, removal and reload');

  await post('11001').getByRole('button', { name: 'Add to favorites' }).click();
  await nav('Favorites').click();
  await post('11002').waitFor({ state: 'hidden' });
  await post('11001').getByRole('button', { name: 'Move to folder' }).click();
  await library.locator('.choice').filter({ hasText: 'Weekend reads' }).click();
  await post('11001').filter({ hasText: 'Weekend reads' }).waitFor();
  await nav('Weekend reads').click();
  await post('11002').waitFor();
  const search = library.locator('input[type="search"]');
  await search.fill('mira_dev');
  await post('11002').waitFor({ state: 'hidden' });
  await post('11001').waitFor();
  await search.clear();
  await post('11002').waitFor();
  await library.reload();
  await nav('Favorites').click();
  await post('11001').filter({ hasText: 'Weekend reads' }).waitFor();
  console.log('Passed favorites, moving, filtering and search');

  await nav('Weekend reads').click();
  await library.locator('#edit').click();
  await library.getByRole('button', { name: 'Edit folder' }).click();
  await library.getByPlaceholder('Folder name').fill('Read on Saturday');
  await library.getByRole('button', { name: 'Save changes' }).click();
  await post('11002').filter({hasText: 'Read on Saturday'}).waitFor();
  await library.locator('#backup').click();
  const exported = library.waitForEvent('download');
  await library.getByText('Export backup').click();
  const backupFile = await (await exported).path();
  await library.locator('dialog .icon-button').click();

  await post('11001').getByRole('button', { name: 'Bookmark options' }).click();
  await library.getByText('Remove bookmark', {exact: true}).click();
  await post('11001').waitFor({state: 'hidden'});
  await library.locator('#backup').click();
  await library.locator('input[type="file"]').setInputFiles(backupFile);
  await library.locator('dialog').waitFor({state: 'hidden'});
  await post('11001').getByRole('button', { name: 'Remove from favorites' }).waitFor();
  assert.equal(await library.locator('.post').count(), 2);
  await library.locator('#edit').click();
  await library.getByRole('button', { name: 'Delete folder' }).click();
  await library.locator('dialog .danger').click();
  await nav('Unfiled').click();
  await post('11001').filter({hasText: 'Unfiled'}).waitFor();
  await post('11002').filter({hasText: 'Unfiled'}).waitFor();
  console.log('Passed rename, backup export and import, and keeping posts after folder deletion');

  // Today's X layout uses semantic article elements, with no test IDs or time tags.
  await feed.route('https://x.com/modern', route => route.fulfill({ path: modern, contentType: 'text/html' }));
  await feed.goto('https://x.com/modern');
  await button('timeline').waitFor();
  await button('single').waitFor();
  assert.equal(await feed.locator('button[data-bookmarker-save]').count(), 2);
  assert.equal(await button('timeline').evaluate(btn => btn.previousElementSibling.textContent), '@mira_dev');
  assert.equal(await button('single').evaluate(btn => btn.previousElementSibling.textContent), '@jo_makes');
  // X renders quotes as nested articles or link-like wrappers. Neither should
  // acquire the large shadow that forms the outer timeline card.
  const quotes = feed.locator('#timeline div[role="link"], #single article');
  async function checkQuoteBorders() {
    assert.equal(await quotes.count(), 2);
    for (const quote of await quotes.all()) {
      await feed.mouse.move(2, 2);
      for (const hover of [false, true]) {
        if (hover) await quote.hover();
        const paint = await quote.evaluate(async el => {
          await Promise.all(el.getAnimations().map(animation => animation.finished));
          const style = getComputedStyle(el);
          return { border: style.borderTopWidth, color: style.borderTopColor, shadow: style.boxShadow };
        });
        assert.equal(paint.shadow, 'none', 'Quote has an outer card shadow');
        assert.equal(paint.border, '1px');
        assert.notEqual(paint.color, 'rgba(0, 0, 0, 0)', 'The native quote border was hidden');
      }
      await quote.locator('a[href*="/status/"]').click({trial: true});
    }
    assert.deepEqual(await feed.locator('#timeline [role=link] > article').evaluate(el => {
      const s = getComputedStyle(el);
      return [s.boxShadow, s.borderWidth, s.backgroundColor];
    }), ['none', '0px', 'rgba(0, 0, 0, 0)']);
    assert.notEqual(await feed.locator('#single').evaluate(el => getComputedStyle(el).boxShadow), 'none');
  }
  const backdrop = feed.locator('body > [data-bm-backdrop]');
  const motion = popup.getByRole('checkbox', {name: 'Animate scenes', exact: true});
  async function checkScene(name, animated) {
    await feed.bringToFront();
    await feed.locator(`html[data-bm-appearance=${name}]`).waitFor();
    // Decode the URL actually painted by the stylesheet. A fallback gradient
    // alone could otherwise pass the comparison of scrolled and unscrolled pixels.
    const wallpaper = await backdrop.evaluate(async el => {
      const url = getComputedStyle(el).backgroundImage.match(/url\("([^"]+\.webp)"\)/)?.[1];
      if (!url) return '';
      const image = new Image();
      image.src = url;
      await image.decode();
      return image.src;
    });
    assert.match(wallpaper, /^chrome-extension:\/\//);
    assert.equal(new URL(wallpaper).pathname, `/assets/${name}.webp`);
    await feed.waitForFunction(enabled => {
      const scene = document.querySelector('body > [data-bm-backdrop]');
      return scene?.getAnimations({subtree: true}).some(a => a.playState === 'running') === enabled;
    }, animated);
    const trains = backdrop.locator('.bm-train');
    if (name !== 'coast') {
      assert.equal(await trains.count(), 0);
    } else if (!animated) {
      assert.ok(await trains.evaluateAll(items => items.every(train =>
        train.getAnimations({subtree: true}).every(animation => animation.playState !== 'running'))));
    }
  }
  await feed.emulateMedia({reducedMotion: 'no-preference'});
  assert.ok(await motion.isChecked());
  assert.equal(await popup.getByRole('button', {name: 'Seaside', exact: true}).getAttribute('aria-pressed'), 'true');
  await checkScene('coast', true);
  // Sample one full trip in the compositor without sleeping through the loop.
  // Animate the train itself, not just highlights or leaves in the scenery.
  const trip = await backdrop.locator('.bm-train').first().evaluate(train => {
    const motion = train.getAnimations().find(animation => animation.playState === 'running');
    if (!motion) return null;
    const {duration, delay} = motion.effect.getTiming();
    const start = motion.currentTime;
    motion.pause();
    const samples = Array.from({length: 32}, (_, i) => {
      motion.currentTime = delay + duration * i / 32;
      const {left, right, top, bottom} = train.getBoundingClientRect();
      return {left, visible: right > 0 && left < innerWidth && top < innerHeight && bottom > 0};
    });
    motion.currentTime = start;
    motion.play();
    return samples;
  });
  assert.ok(trip?.some(point => point.visible), 'The train should enter the viewport');
  const positions = trip.map(point => point.left);
  assert.ok(Math.max(...positions) - Math.min(...positions) > desktop.width / 2,
    'The train should travel across the coast');
  await feed.evaluate(() => {
    document.body.insertAdjacentHTML('afterbegin', '<header><nav><a href="/home"><span>Home</span></a></nav></header>');
  });
  const homeLabel = feed.locator('nav a[href="/home"] span');
  const font = el => getComputedStyle(el).fontFamily;
  assert.match(await homeLabel.evaluate(font), /Bangers/);
  assert.ok(await feed.evaluate(async () => (await document.fonts.load('400 20px Bangers', 'Home')).length > 0));
  assert.doesNotMatch(await feed.locator('#timeline [lang]').first().evaluate(font), /Bangers/);
  await feed.emulateMedia({reducedMotion: 'reduce'});
  await checkScene('coast', false);
  await feed.emulateMedia({reducedMotion: 'no-preference'});
  await checkScene('coast', true);
  await motion.uncheck();
  await checkScene('coast', false);
  assert.equal(await popup.evaluate(async () => (await chrome.storage.local.get('sceneMotion')).sceneMotion), false);

  // X keeps the page background one viewport tall while its feed extends far
  // below it. Compare still gutter pixels so an obscured layer fails too.
  await feed.addStyleTag({content: 'html, body {height:100%; background-color:black} main {padding-top:10000px}'});
  const gutter = (x = 16) => feed.screenshot({clip: {x, y: 100, width: 140, height: 400}});
  // Chromium can round a few WebP colour channels differently when a
  // composited layer moves. Require identical positions, allowing ±1/255.
  const sameScene = async (a, b) => a.equals(b) || feed.evaluate(async images => {
    const pixels = await Promise.all(images.map(async png => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + png;
      await image.decode();
      const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d');
      ctx.drawImage(image, 0, 0);
      return ctx.getImageData(0, 0, image.width, image.height).data;
    }));
    return pixels[0].every((value, i) => Math.abs(value - pixels[1][i]) <= 1);
  }, [a, b].map(buf => buf.toString('base64')));
  const coast = await gutter();
  await button('timeline').scrollIntoViewIfNeeded();
  assert.ok(await feed.evaluate(() => scrollY > 9000));
  assert.ok(await sameScene(coast, await gutter()), 'Seaside disappeared while scrolling down the feed');
  await checkQuoteBorders();
  await button('timeline').click({trial: true});
  await popup.getByText('Lanterns', {exact: true}).click();
  await checkScene('lantern', false);
  const lantern = await gutter();
  assert.ok(!await sameScene(lantern, coast), 'Theme switch did not repaint the scrolled feed');
  await checkQuoteBorders();
  await feed.evaluate(() => scrollTo(0, 0));
  assert.ok(await sameScene(lantern, await gutter()), 'Lanterns changed while scrolling back up');
  await motion.check();
  await checkScene('lantern', true);
  await popup.getByText('Original', {exact: true}).click();
  await feed.locator('html:not([data-bm-appearance])').waitFor();
  assert.equal(await backdrop.count(), 0);
  assert.doesNotMatch(await homeLabel.evaluate(font), /Bangers/);
  const original = await gutter();
  assert.ok(!original.equals(lantern) && !original.equals(coast));
  assert.ok(original.equals(await gutter(desktop.width - 156)), 'Original should restore plain margins');
  assert.deepEqual(await quotes.evaluateAll(list => list.map(el => getComputedStyle(el).borderTop)),
    ['1px solid rgb(221, 221, 221)', '1px solid rgb(221, 221, 221)']);
  console.log('Passed quote borders, hover, clickable links and native border restoration');
  console.log('Passed local scene art, train travel, navigation font, motion switch and reduced motion');
  console.log('Passed fixed background across deep scrolls and live theme changes');
  await button('timeline').click();
  await clickPicker('Coding Suggested');
  await button('timeline', true).waitFor();
  await button('single').click();
  await clickPicker('Interesting ideas Suggested');
  await button('single', true).waitFor();
  await nav('All bookmarks').click();
  await post('21001').filter({hasText: 'TypeScript tips from Jo.'}).waitFor();
  await post('21002').filter({hasText: 'A new idea for 2027.'}).waitFor();
  assert.equal(await post('21001').locator('.open').getAttribute('href'), 'https://x.com/mira_dev/status/21001');
  assert.equal(await post('21002').locator('.open').getAttribute('href'), 'https://x.com/jo_makes/status/21002');
  assert.doesNotMatch(await post('21002').textContent(), /Nested quote/);
  console.log('Passed current X layout, themes, handle placement, nested quotes, and original links');

  // Mark choices are independent of the wallpaper. Changing the artwork
  // must preserve the previously mounted button and its saved state.
  await checkPopupFit();
  for (const style of [...styles.slice(1), 'pearl', 'eclipse']) {
    await popup.locator('.mark-options button[value=' + style + ']').click();
    await popup.locator('.mark-options button[value=' + style + '][aria-pressed=true]').waitFor();
    await popup.locator('.mark-preview svg[data-bm-mark=' + style + ']').waitFor();
    for (const id of ['timeline', 'single']) {
      await button(id, true).locator('svg[data-bm-mark=' + style + ']').waitFor();
    }
    assert.equal(await feed.locator('button[data-bookmarker-save]').count(), 2);
  }
  await popup.reload();
  await popup.locator('.mark-options button[value=eclipse][aria-pressed=true]').waitFor();
  await feed.locator('#timeline a[href="/mira_dev/status/21001"]').evaluate(link => {
    link.href = '/mira_dev/status/21088';
  });
  await feed.locator('#timeline button[data-saved=false]').waitFor();
  await button('timeline').hover();
  await control('Shift-click →', 'StaticText');
  await control('Coding', 'StaticText');
  await button('timeline').click({modifiers: ['Shift']});
  await button('timeline', true).waitFor();
  await post('21088').filter({hasText: 'Coding'}).waitFor();
  assert.equal(await button('timeline').getAttribute('aria-expanded'), 'false');
  console.log('Passed live Save style switching, hover preview, recycled posts and Shift-click smart save');
  assert.deepEqual(errors, []);
} finally {
  await context.close();
}
