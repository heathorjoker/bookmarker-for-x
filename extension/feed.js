// X recycles posts as the timeline scrolls. Track the article element and the
// post it currently represents, not just the IDs that have appeared so far.
(() => {
  'use strict';

  const picker = globalThis.Bookmarker;
  const articleSelector = '[data-testid="tweet"], article, [role="article"]';
  const headerSelector = '[data-testid="User-Name"]';
  const buttonSelector = 'button[data-bookmarker-save]';
  const mounted = new Map();

  // Scoped to our button. Avoid depending on X's generated class names, which
  // change regularly. A constructed sheet also works under a strict page CSP.
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    button[data-bookmarker-save] {
      all: unset;
      box-sizing: border-box;
      display: inline-grid;
      flex: none;
      place-items: center;
      align-self: center;
      width: 31px;
      height: 21px;
      margin-inline: 3px 0;
      vertical-align: middle;
      cursor: pointer;
      touch-action: manipulation;
      border-radius: 7px;
      user-select: none;
    }
    button[data-bookmarker-save][data-mark=ink] { width: 51px; }
    button[data-bookmarker-save] > svg[data-bm-mark] {
      display: block;
      height: 22px;
      width: auto;
      max-width: 100%;
      pointer-events: none;
      transform-origin: center;
      filter: drop-shadow(0 1px 1px #04252255);
    }
    button[data-bookmarker-save]:is(:hover,:focus-visible,[aria-expanded=true]) svg {
      filter: drop-shadow(0 1px 5px color-mix(in srgb, var(--bm-accent, #33cbb1) 48%, transparent));
    }
    button[data-bookmarker-save]:focus-visible { outline: 2px solid var(--bm-accent, #149e91); outline-offset: -1px; }
    @media (prefers-reduced-motion: no-preference) {
      button[data-bookmarker-save] svg[data-bm-mark] {
        transition: transform .24s cubic-bezier(.2,1.8,.35,1), filter .18s;
      }
      button[data-bookmarker-save]:is(:hover,:focus-visible,[aria-expanded=true]) svg {
        transform: rotate(-9deg) scale(1.12);
      }
      button[data-bookmarker-save]:is(:hover,:focus-visible,[aria-expanded=true]) svg[data-bm-mark=ink] {
        transform: rotate(-3deg) scale(1.06);
      }
      button[data-bookmarker-save]:is(:hover,:focus-visible,[aria-expanded=true]) svg[data-bm-mark=orbit] {
        transform: rotate(18deg) scale(1.12);
      }
      button[data-bookmarker-save][data-mark=pearl] { --bm-turn: -12deg; }
      button[data-bookmarker-save][data-mark=eclipse] { --bm-turn: 20deg; }
      button[data-bookmarker-save][data-mark=bloom] { --bm-turn: 45deg; }
      button[data-bookmarker-save] [data-bm-glyph] {
        transform-origin: center;
        transition: rotate .24s cubic-bezier(.2,1.8,.35,1);
      }
      button[data-bookmarker-save]:is(:hover,:focus-visible,[aria-expanded=true]) svg:has([data-bm-glyph]) {
        transform: rotate(var(--bm-turn)) scale(1.12);
      }
      button[data-bookmarker-save]:is(:hover,:focus-visible,[aria-expanded=true]) [data-bm-glyph] {
        rotate: calc(-1 * var(--bm-turn));
      }
      button[data-bookmarker-save]:active svg[data-bm-mark] { transform: scale(.87); }
      button[data-bookmarker-save][data-celebrate] svg { animation: bm-placed .45s both; }
      @keyframes bm-placed {
        0% { transform: scale(.72) rotate(-18deg); }
        42% { transform: scale(1.19) rotate(7deg); }
        75% { transform: scale(.95) rotate(-2deg); }
        100% { transform: scale(1); }
      }
    }
    span:has(> button[data-bookmarker-save]) { min-width: 0; flex-shrink: 1; }
    /* Detail pages stack name and handle. Keep the button on the handle line. */
    [data-testid="User-Name"] > div:has(> button[data-bookmarker-save][data-stacked]) {
      display: flex;
      flex-direction: row;
      align-items: center;
      min-width: 0;
    }
    [data-testid="User-Name"]:has(> button[data-bookmarker-save]) {
      min-width: 0;
      flex-wrap: nowrap;
    }
    [data-testid="User-Name"]:has(> button[data-bookmarker-save]) > div {
      min-width: 0;
      text-overflow: ellipsis;
      white-space: nowrap;
      overflow: hidden;
    }
  `);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

  function makeButton() {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.bookmarkerSave = '';
    button.setAttribute('aria-haspopup', 'dialog');
    // Keep the surrounding article's own click and keyboard shortcuts inert.
    for (const type of ['click', 'auxclick', 'pointerdown', 'mousedown', 'keydown', 'keyup']) {
      button.addEventListener(type, event => event.stopPropagation());
    }
    return button;
  }

  // A quoted post can have its own header, timestamp, text and avatar, either
  // in a nested article or inside a link-like card. Only read the outer post.
  function own(article, selector) {
    return [...article.querySelectorAll(selector)].filter(node => {
      if (node.closest(articleSelector) !== article) return false;
      const quote = node.closest('div[role="link"], [data-testid="quoteTweet"], blockquote');
      return !quote || !article.contains(quote) || quote === article;
    });
  }

  function plainText(node) {
    if (!node) return '';
    if (node.nodeType === Node.TEXT_NODE) return node.nodeValue;
    if (node.nodeName === 'IMG') return node.alt;
    if (node.nodeName === 'BR') return '\n';
    if (node.nodeName === 'svg' || node.hidden) return '';
    return Array.from(node.childNodes, plainText).join('');
  }

  function statusLink(link) {
    if (!link) return null;
    let url;
    try {
      url = new URL(link.getAttribute('href'), 'https://x.com');
    } catch {
      return null;
    }
    if (!/^(?:(?:www|mobile)\.)?(?:x|twitter)\.com$/i.test(url.hostname)) return null;
    const match = /^\/(\w{1,15}|i\/web)\/status\/([1-9]\d{0,19})(?:\/(?:analytics|(?:photo|video)\/\d+))?\/?$/.exec(url.pathname);
    if (!match) return null;
    const [, name, id] = match;
    return {
      id,
      handle: name === 'i' || name === 'i/web' ? '' : name,
      direct: /\/status\/\d+\/?$/.test(url.pathname)
    };
  }

  function mediaPreview(article, id) {
    const images = own(article, 'img[src*="pbs.twimg.com"], img[srcset], video[poster]');
    for (const image of images) {
      if (image.closest('[data-testid="Tweet-User-Avatar"], [data-testid="User-Name"], [data-testid="card.wrapper"]')) continue;
      const target = statusLink(image.closest('a[href*="/status/"]'));
      if (target && target.id !== id) continue;
      // Never request media from the feed. Keep the existing preview URL,
      // including the server-selected format and size, or a video poster.
      const sources = image.tagName === 'VIDEO' ? [image.poster] : [image.src, image.currentSrc];
      for (const source of sources) {
        if (!source || !URL.canParse(source)) continue;
        const url = new URL(source);
        if (url.origin === 'https://pbs.twimg.com' && !url.username && !url.password &&
            /^\/(?:media|ext_tw_video_thumb|amplify_video_thumb|tweet_video_thumb)\/.+/.test(url.pathname)) {
          return url.href;
        }
      }
    }
    return '';
  }

  const bodySelector = '[data-testid="tweetText"], div[lang][dir="auto"]';

  function readPost(article, slot) {
    const [header] = own(article, headerSelector);
    const [time] = own(article, 'time');
    // On detail pages the timestamp is below the post. Never treat an
    // arbitrary status link *in* the post text as the post's own permalink.
    const links = own(article, 'a[href*="/status/"]')
      .filter(link => !link.closest(bodySelector + ', [data-testid="card.wrapper"]'))
      .map(statusLink)
      .filter(item => item && (!slot.handle || !item.handle || item.handle.toLowerCase() === slot.handle.toLowerCase()));
    const timed = statusLink(time?.closest('a[href]'));
    const target = links.find(item => item.id === timed?.id) || links.find(item => item.direct) || links[0];
    if (!target) return null;

    const { id } = target;
    const profileLinks = header ? [...header.querySelectorAll('a[href]')] : [];
    const labels = profileLinks.map(link => plainText(link).trim());
    const handle = slot.handle || target.handle || labels.find(label => /^@\w{1,15}$/.test(label))?.slice(1) || '';
    const author = slot.author || labels.find(label => label && label !== '@' + handle) ||
      plainText(header?.firstElementChild).trim() || handle;
    const [avatar] = own(article, 'img[src^="https://pbs.twimg.com/profile_images/"]');
    const text = own(article, bodySelector).find(el => !el.closest('a[href], [data-testid="card.wrapper"]'));
    const timestamp = timed?.id === id ? Date.parse(time.dateTime) : NaN;
    return {
      id,
      url: 'https://x.com/' + (handle || 'i') + '/status/' + id,
      author,
      handle,
      avatar: avatar?.src || '',
      media: mediaPreview(article, id),
      text: plainText(text).trim(),
      postedAt: Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : ''
    };
  }

  // Current X no longer supplies test IDs or <time>. Match an actual profile
  // URL to the displayed @handle so mentions and reply context don't qualify.
  function profileSlot(article) {
    const ad = own(article, 'span, div[dir="auto"], [aria-label="Ad"], [aria-label="Promoted"]')
      .some(el => !el.childElementCount && /^(?:Ad|Promoted)$/.test(el.ariaLabel || el.textContent.trim()) &&
        !el.closest(bodySelector + ', a[href]'));
    if (ad) return null;
    const links = own(article, 'a[href]').filter(link => !link.closest(bodySelector + ', [data-testid="card.wrapper"]'));
    for (const link of links) {
      const handle = /^@(\w{1,15})$/.exec(link.textContent.trim())?.[1];
      if (!handle || !link.parentElement.matches('span, div') || link.closest('button')) continue;
      const profile = new RegExp('^/' + handle + '/?$', 'i');
      if (!profile.test(link.pathname)) continue;
      const identity = link.parentElement.parentElement;
      const name = links.find(other => other !== link && identity.contains(other) &&
        profile.test(other.pathname) && plainText(other).trim());
      if (!name) continue;
      return { row: link.parentElement, after: link, handle, author: plainText(name).trim() };
    }
    return null;
  }

  function usernameSlot(article) {
    // New timeline items wrap <article role="none"> in a div[role=article].
    // Only mount the inner element, and never mount nested quoted articles.
    if (article.parentElement?.closest('article, blockquote, [data-testid="quoteTweet"]') ||
        article.closest('[data-testid="placementTracking"], [data-testid="promotedTweet"]') ||
        (!article.matches('article') && article.querySelector('article'))) return null;
    const [header] = own(article, headerSelector);
    if (!header) return profileSlot(article);
    if (header.closest('a,button')) return null;
    // The standard timeline has one inline group for the display name,
    // handle, and time. Append to it so no link or timestamp is split.
    if (!header.querySelector('time')) {
      const handle = [...header.querySelectorAll('a')].find(a => a.textContent.trim().startsWith('@'));
      let line = handle;
      while (line && line.parentElement !== header) line = line.parentElement;
      if (line?.tagName === 'DIV' && line !== header.firstElementChild) return { row: line };
    }
    return { row: header };
  }

  function detach(article) {
    const entry = mounted.get(article);
    if (!entry) return;
    mounted.delete(article);
    picker.unmount(entry.button);
    entry.button.remove();
  }

  function update(article) {
    if (!article.isConnected || !article.matches(articleSelector)) return detach(article);
    const slot = usernameSlot(article);
    const post = slot && readPost(article, slot);
    if (!post) return detach(article);
    const { row, after } = slot;

    const previous = mounted.get(article);
    if (previous?.post.id === post.id && previous.button.parentNode === row) {
      // Text expansion and lazy media loading should update the metadata
      // handed to the picker without closing an in-progress folder choice.
      Object.assign(previous.post, post);
      if (after && after.nextElementSibling !== previous.button) after.after(previous.button);
      return;
    }
    detach(article);

    // Copied DOM nodes do not carry their event listeners.
    row.querySelectorAll(':scope > ' + buttonSelector).forEach(stale => stale.remove());
    const button = makeButton();
    if (after) after.after(button);
    else {
      if (!row.matches(headerSelector)) button.dataset.stacked = '';
      row.append(button);
    }
    mounted.set(article, { button, post });
    picker.mount(button, post);
  }

  // Process only the articles touched during a frame. Also sweep detached
  // nodes so the picker never holds a reference to a recycled timeline card.
  const dirty = new Set();
  let frame;
  function discover(node) {
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (node.matches(articleSelector)) dirty.add(node);
    node.querySelectorAll(articleSelector).forEach(article => dirty.add(article));
  }

  const observer = new MutationObserver(records => {
    for (const record of records) {
      const node = record.target;
      const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
      const article = element?.closest(articleSelector);
      if (article) dirty.add(article);
      if (mounted.has(node)) dirty.add(node);
      record.addedNodes.forEach(discover);
    }
    if (!frame) {
      frame = requestAnimationFrame(() => {
        frame = null;
        for (const article of mounted.keys()) if (!article.isConnected) detach(article);
        dirty.forEach(update);
        dirty.clear();
      });
    }
  });
  observer.observe(document, {
    subtree: true,
    childList: true,
    characterData: true,
    attributeFilter: ['href', 'src', 'srcset', 'poster', 'alt', 'datetime', 'data-testid', 'role', 'lang', 'dir']
  });
  document.querySelectorAll(articleSelector).forEach(update);
})();
