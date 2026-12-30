// A local, reversible theme. Only style the visible surfaces of X.
// Never change virtual list heights, reposition posts, or hide native controls.
(() => {
  'use strict';
  const html = document.documentElement;
  const sky = new CSSStyleSheet();
  const backdrop = document.createElement('div');
  backdrop.dataset.bmBackdrop = '';
  backdrop.inert = true;
  backdrop.setAttribute('aria-hidden', 'true');
  const palettes = {
    coast: {
      a: '#11c9bb', b: '#fadb66', accent: '#74ede0', deep: '#006566',
      base: '#05232c', paper: '#eaf6f3', panel: '#0b2831', day: '#fcfffe',
      sticker: '#71f1da', corner: '#2ac4b3', ink: '#093333'
    },
    lantern: {
      a: '#f79c28', b: '#ffc353', accent: '#ffca73', deep: '#8b4505',
      base: '#121713', paper: '#f9efe0', panel: '#23241e', day: '#fffcf6',
      sticker: '#ffda71', corner: '#ffa933', ink: '#352006'
    }
  };
  const sceneName = value => value === 'original' ? value :
    ['sunset', 'lantern'].includes(value) ? 'lantern' : 'coast';
  let appearance = 'coast';

  function build(p, dark) {
    const main = dark ? p.panel : p.day;
    const canvas = dark ? p.base : p.paper;
    const text = dark ? '#f5f9f8' : '#17272d';
    const accent = dark ? p.accent : p.deep;
    const url = chrome.runtime.getURL('assets/' + appearance + '.webp');
    const font = chrome.runtime.getURL('assets/bangers.woff2');
    sky.replaceSync(`
      @font-face {
        font-family: Bangers; font-style: normal; font-weight: 400;
        src: url("${font}") format("woff2"); font-display: swap;
      }
      ${BookmarkerScenes.css}
      @keyframes bm-letter-pop {
        0%,100% { transform: none; }
        45% { transform: rotate(-3deg) scale(1.055); }
        76% { transform: rotate(1deg) scale(.99); }
      }
      html[data-bm-appearance] {
        --bm-accent: ${accent};
        --bm-edge: ${accent}78;
        --bm-line: ${accent}35;
        --bm-card: ${main}f5;
        --bm-quote-line: ${dark ? p.accent + '5c' : p.deep + '44'};
        --bm-quote-fill: ${dark ? '#020d1157' : p.a + '0e'};
      }
      @scope (html[data-bm-appearance]) {
        /* X's body can stop after one viewport. Keep the fixed scene above
           the body fill but behind all page content, even on deep scroll. */
        body { isolation: isolate !important; }
        body > [data-bm-backdrop] {
          position: fixed !important;
          inset: 0 !important;
          z-index: -1 !important;
          pointer-events: none !important;
          user-select: none !important;
          contain: strict;
          overflow: hidden;
          background: ${canvas} url("${url}") center / cover no-repeat !important;
        }
        main {
          border-color: var(--bm-line) !important;
          background-color: ${canvas}d1 !important;
        }
        main header, aside header {
          background-color: ${canvas}f5 !important;
          border-color: var(--bm-line) !important;
        }
        main header > div:first-child, main header:has([role=tablist])::before,
        aside div:has(> div > [role=search])::before, aside div:has(> [role=search]) {
          background-color: transparent !important;
        }
        /* Keep the scenery visible in the gaps. Separate surfaces protect
           the readability of content and search results on either side. */
        div:has(> div > nav > a[href="/home"]):not(:has(main)),
        header[role=banner]:has(nav a[href="/home"]) {
          background: linear-gradient(170deg, ${canvas}f5, ${main}db) !important;
          box-shadow: inset 1px 0 ${accent}29;
        }
        aside :is(section, [role="region"], [role="complementary"], [role="search"], footer, nav:has(a[href*="privacy"])) {
          background-color: var(--bm-card) !important;
          border-color: var(--bm-line) !important;
          box-shadow: 0 4px 15px #081b1914;
        }
        aside :is(footer, nav:has(a[href*="privacy"])) {
          border-radius: 12px; box-shadow: 0 0 0 6px var(--bm-card);
        }
        aside [role="search"] { border-radius: 30px !important; }
        aside [role="search"] > div { border-color: var(--bm-line) !important; }
        aside [role="search"] svg { color: var(--bm-accent) !important; }
        aside [role="region"]:is(section *, [role="complementary"] *) {
          background: transparent !important; box-shadow: none;
        }

        /* Letter only the navigation, tabs and section titles. Exclude all
           tweet text, author names, notifications and account handles. */
        nav:has(a[href="/home"]) > :is(a, button) > span:not(:has(svg)),
        nav:has(a[href="/home"]) > :is(a, button) > span > span:not(:has(svg)) span,
        a[href="/compose/post"]:not(article a) span:not(:has(svg)),
        main header [role="tab"] span,
        aside h2, aside h2 span {
          font-family: Bangers, system-ui, sans-serif !important;
          font-weight: 400 !important;
          letter-spacing: .045em !important;
          font-size: 20px !important;
          line-height: 1.08 !important;
        }
        aside h2, aside h2 span {
          color: var(--bm-accent) !important;
          font-size: 22px !important;
        }
        nav:has(a[href="/home"]) > :is(a,button) {
          color: ${text} !important;
          border-radius: 12px !important;
        }
        nav:has(a[href="/home"]) > :is([aria-current="page"], a:hover, button:hover) {
          background: linear-gradient(110deg, ${p.a}36, ${p.b}0d) !important;
          box-shadow: inset 0 0 0 1px var(--bm-line);
        }
        nav:has(a[href="/home"]) :is(a,button) svg,
        nav:has(a[href="/home"]) [aria-current="page"] > span > span:not(:has(svg)) span,
        main header [role="tab"][aria-selected=true] span { color: var(--bm-accent) !important; }
        main header [role="tab"][aria-selected=true] > span:last-child:empty {
          background: var(--bm-accent) !important;
        }
        a[href="/compose/post"]:not(article a) {
          background: linear-gradient(115deg, ${p.sticker}, ${p.corner}) !important;
          box-shadow: inset 0 0 0 2px ${p.ink}, 0 3px 0 ${p.ink} !important;
          border-radius: 15px !important;
        }
        a[href="/compose/post"]:not(article a),
        a[href="/compose/post"]:not(article a) :is(span, svg) { color: ${p.ink} !important; }
        a[href="/compose/post"]:not(article a) span:not(:has(svg)) { font-size: 23px !important; }
        @media (prefers-reduced-motion: no-preference) {
          body:has(> [data-bm-backdrop]:not([data-still])) nav:has(a[href="/home"]) >
            :is(a,button):is(:hover,:focus-visible) > span:first-child,
          body:has(> [data-bm-backdrop]:not([data-still])) a[href="/compose/post"]:hover span:last-child {
            animation: bm-letter-pop .32s ease-out;
          }
        }
        /* Only the outer post gets a raised card. X also uses an article
           inside a bordered link for quotes, including on post detail pages. */
        main :is([role="article"]:has(> article), div:has(> article:not([data-testid])), [data-testid="cellInnerDiv"] > div:has(article)):not(article *) {
          border-color: transparent !important;
          background: transparent !important;
        }
        main article:not(article article) {
          background: linear-gradient(122deg, ${p.a}0d, transparent 53%, ${p.b}07), var(--bm-card) !important;
          box-shadow: 0 0 0 9px var(--bm-card), 0 0 0 10px var(--bm-line);
          border-radius: 10px;
          transition: box-shadow .2s;
        }
        main article:not(article article):hover {
          box-shadow: 0 0 0 9px var(--bm-card), 0 0 0 10px var(--bm-edge);
        }
        main article:not(article article):has(button[data-bookmarker-save][data-saved="true"]) {
          box-shadow: 0 0 0 9px var(--bm-card), 0 0 0 10px var(--bm-edge), -4px 0 0 8px ${p.a};
        }
        /* Keep X's padding, native click target and media clipping. Paint
           the frame once on the link, or on a standalone quoted article. */
        main article :is(
          [role="link"]:has(> article, [data-testid="User-Name"]),
          [role="link"]:has(a[href*="/status/"]):has(div[lang][dir="auto"]),
          [data-testid="quoteTweet"]:not([role="link"] *),
          article:not([role="link"] *, [data-testid="quoteTweet"] *)
        ) {
          border-color: var(--bm-quote-line) !important;
          border-radius: 15px !important;
          background-color: var(--bm-quote-fill) !important;
          box-shadow: none !important;
          overflow: hidden;
        }
        main article :is([role="link"], [data-testid="quoteTweet"]) article {
          background: transparent !important;
          border-color: transparent !important;
          box-shadow: none !important;
        }
        main article article a[href*="/photo/"] > img { border-radius: inherit; }
        main article :is([data-testid="tweetText"], div[lang][dir="auto"]) { color: ${text} !important; }
        main article a[href^="/hashtag/"] { color: var(--bm-accent) !important; }
        main article [role=group] button:not([aria-pressed=true]):hover { color: var(--bm-accent) !important; }
        main article [role=group] > div:first-child button:not([aria-pressed=true]) { color: ${dark ? '#92bdff' : '#3163ae'} !important; }
        main article [role=group] > div:nth-child(2) button:not([aria-pressed=true]) { color: ${dark ? '#70d5b9' : '#187765'} !important; }
        main article [role=group] > div:nth-child(3) button:not([aria-pressed=true]) { color: ${dark ? '#fa9bb9' : '#c33762'} !important; }
        @media (prefers-reduced-motion: reduce) {
          main article, nav a { transition: none !important; }
        }
      }
    `);
  }

  let last;
  function refresh() {
    if (!document.body) return;
    if (appearance !== 'original' && backdrop.parentElement !== document.body) {
      document.body.append(backdrop);
    }
    const rgb = [document.body, html]
      .map(node => getComputedStyle(node).backgroundColor.match(/[\d.]+/g)?.map(Number))
      .find(color => color && color[3] !== 0);
    const dark = rgb && rgb[3] !== 0 ? rgb[0] < 120 : matchMedia('(prefers-color-scheme: dark)').matches;
    const key = appearance + dark;
    if (key === last) return;
    last = key;
    if (appearance === 'original') {
      delete html.dataset.bmAppearance;
      backdrop.remove();
      sky.replaceSync('');
    } else {
      if (html.dataset.bmAppearance !== appearance) BookmarkerScenes.populate(backdrop, appearance);
      build(palettes[appearance], dark);
      html.dataset.bmAppearance = appearance;
    }
  }

  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sky];
  const observer = new MutationObserver(records => {
    if (records.some(record => record.type === 'attributes' || record.target === html) ||
        (appearance !== 'original' && !backdrop.isConnected)) refresh();
  });
  for (const element of [html, document.body]) observer.observe(element, {
    attributes: true, attributeFilter: ['class', 'style'], childList: true
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', refresh);

  // Handle a popup change racing the first local read on a new tab.
  const settings = {};
  function applySettings() {
    appearance = sceneName(settings.appearance);
    backdrop.toggleAttribute('data-still', settings.sceneMotion === false);
    refresh();
  }
  const keys = ['appearance', 'sceneMotion'];
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !keys.some(key => changes[key])) return;
    for (const key of keys) if (changes[key]) settings[key] = changes[key].newValue;
    applySettings();
  });
  chrome.storage.local.get(keys).then(result => {
    for (const key of keys) if (!(key in settings)) settings[key] = result[key];
    applySettings();
  });
})();
