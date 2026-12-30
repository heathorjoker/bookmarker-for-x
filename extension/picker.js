(() => {
  'use strict';
  const { el, button, icon, choice, folderName, folderForm, request, components } = BookmarkerUI;
  const mounts = new Map();
  let folders = [];
  let saved = new Map();
  let active;
  let root;
  let toastTimer;
  let preview;
  let markStyle;
  let recommendation;

  BookmarkerMarks.onChange(style => {
    markStyle = style;
    mounts.forEach((post, anchor) => updateButton(anchor, post));
  });

  function updateButton(anchor, post) {
    const item = saved.get(post.id);
    if (anchor.dataset.saved === String(!!item) && anchor.dataset.mark === markStyle) return;
    if (item && anchor.dataset.saved === 'false' && anchor === document.activeElement) {
      anchor.dataset.celebrate = '';
      setTimeout(() => delete anchor.dataset.celebrate, 500);
    }
    anchor.dataset.mark = markStyle;
    anchor.dataset.saved = String(!!item);
    anchor.replaceChildren(BookmarkerMarks.draw(markStyle, !!item));
    anchor.ariaLabel = item
      ? 'Saved to Bookmarker · Change folder'
      : 'Save to Bookmarker';
    anchor.ariaDescription = item ? 'Click to move or remove' : 'Shift-click to save to the suggested folder or Unfiled';
  }

  function sync(state) {
    recommendation = null;
    folders = state.folders;
    saved = new Map(state.bookmarks.map(item => [item.id, item]));
    mounts.forEach((post, anchor) => updateButton(anchor, post));
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.library?.newValue) sync(changes.library.newValue);
  });
  const ready = request('get').then(({state}) => sync(state)).catch(() => {});

  function overlay() {
    if (root?.host.isConnected) return root;
    const host = el('div');
    host.dataset.bookmarkerUi = '';
    host.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647';
    // Keep folder names out of the page's DOM and isolate the picker from X styles.
    root = host.attachShadow({mode: 'closed'});
    const styles = new CSSStyleSheet();
    styles.replaceSync(`
      :host {
        all: initial;
        --paper: #fcfffc; --ink: #102e34; --night: #0d282f;
        --print: #00645f; --bright: #83efcf; --marker: #ffda61;
      }
      /* The host lives directly under <html>. Keep open menus in sync when
         a different scene is selected, without reopening a folder form. */
      :host-context(html[data-bm-appearance="lantern"]) {
        --paper: #fffcf4; --ink: #252a21; --night: #17231f;
        --print: #854400; --bright: #ffbf59; --marker: #ffc344;
      }
      * { box-sizing: border-box; }
      svg { flex-shrink: 0; }
      .picker, .toast, .peek {
        font: 14px/1.35 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        position: fixed; inset: auto; margin: 0; letter-spacing: normal; direction: ltr;
        -webkit-font-smoothing: antialiased; border: 0;
      }
      .picker {
        --surface: var(--paper); --primary: var(--print); --on-primary: white;
        --muted: #546263; --red: #b43120; color: var(--ink); color-scheme: light;
        --line: color-mix(in srgb, currentColor 16%, transparent);
        --tint: color-mix(in srgb, var(--primary) 10%, var(--surface));
        --ring: color-mix(in srgb, var(--primary) 23%, transparent);
        background: radial-gradient(ellipse 80% 80px at 0 0, var(--tint), transparent), var(--surface);
        width: min(312px, 100vw - 20px);
        max-height: calc(100vh - 20px); overflow: auto; overscroll-behavior: contain;
        padding: 9px; border-radius: 19px; border: 1px solid var(--line);
        box-shadow: 0 3px 0 var(--ink), 0 18px 56px #031c2340;
      }
      .picker.dark {
        --surface: var(--night); --primary: var(--bright); --on-primary: var(--night);
        --muted: #afc3bf; --red: #ff9983; color: var(--paper); color-scheme: dark;
        box-shadow: 0 3px 0 #04100f, 0 18px 56px #020d1070;
      }
      button { appearance: none; cursor: pointer; color: inherit; border: 0;
        font: inherit; padding: 0; background: none; }
      button:focus-visible { outline: 2px solid var(--primary); outline-offset: -2px; }
      header, .action, .close, .suggested, .toast:popover-open { display: flex; align-items: center; }
      header { padding: 5px 4px 13px 8px; gap: 9px; font-size: 16px; font-weight: 670; letter-spacing: -.35px; }
      :host-context(html[data-bm-appearance]) .title {
        font: 400 21px/1.1 "Bangers", system-ui, sans-serif; letter-spacing: .7px;
      }
      :host-context(html[data-bm-appearance]) .title::after {
        content: ""; display: block; height: 4px; background: var(--marker);
        clip-path: polygon(1% 58%, 100% 0, 96% 60%, 0 100%);
      }
      .emblem { display: grid; place-items: center; transform: rotate(-8deg); }
      .options .choice { height: 45px; font-size: 14px; line-height: 20px; gap: 11px; }
      .options .tile {
        display: grid; place-items: center; width: 27px; height: 27px; flex: none;
        border-radius: 9px; color: color-mix(in srgb, var(--folder) 79%, black);
        background: color-mix(in srgb, var(--folder) 14%, transparent);
      }
      .dark .options .tile { color: color-mix(in srgb, var(--folder) 75%, white); }
      .options .choice:has(.suggested) { background: linear-gradient(108deg, var(--tint), transparent); }
      .options .choice:is(:hover, :focus-visible, .selected) { background: var(--tint); }
      .picker .primary { background: var(--primary); color: var(--on-primary); box-shadow: 0 2px 0 var(--ink); }
      .picker .primary:hover:enabled { background: color-mix(in srgb, var(--primary) 90%, currentColor); }
      .picker .primary:focus-visible { outline-color: var(--on-primary); outline-offset: -4px; }
      .picker .input-wrap:focus-within { box-shadow: 0 0 0 3px var(--ring); }
      .picker .swatches input:focus-visible { box-shadow: 0 0 0 6px var(--ring); }
      .close { margin-left: auto; color: var(--muted); padding: 6px; border-radius: 8px; }
      .action { width: 100%; font-weight: 550; height: 39px; padding: 0 10px; gap: 10px;
        border-radius: 9px; text-align: left; color: var(--primary); }
      .action:hover, .close:hover { background: var(--tint); }
      .remove { color: var(--red); }
      .remove:hover { background: #eb532212; }
      .options { overflow-y: auto; max-height: min(42vh, 300px); overscroll-behavior: contain; }
      .suggested { background: var(--marker); font-size: 11px; line-height: 20px;
        border-radius: 4px; gap: 4px; padding: 0 6px; color: var(--ink); font-weight: 650;
        transform: rotate(-2deg); }
      .filter { width: calc(100% - 12px); height: 36px; font: inherit; color: inherit;
        margin: 0 6px 6px; padding: 0 10px; background: transparent; border-radius: 8px;
        border: 1px solid var(--line); outline-color: var(--primary); }
      .hint { color: var(--muted); padding: 12px 10px; }
      .divider { border-top: 1px dashed var(--line); margin: 5px 9px; }
      .folder-form { padding: 5px 9px 9px; }
      .picker > .error:not(:empty) { margin: 6px 10px; }
      .peek {
        color-scheme: dark; pointer-events: none; border: 1px solid #ffffff1c; border-radius: 12px;
        box-shadow: 0 6px 24px #03151244, inset 3px 0 0 var(--bright);
        background: var(--night); color: var(--paper); padding: 10px 13px; font-size: 13px;
        max-width: min(288px, 100vw - 20px); width: max-content; font-weight: 600;
      }
      .peek > div { display: flex; align-items: center; gap: 6px; }
      .peek .shortcut { color: #bfd1ca; font-weight: 450; margin-top: 5px; font-size: 12px; }
      .peek strong, .peek svg { color: var(--bright); font-weight: 590; }
      .peek span, .peek strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .peek:popover-open { display: block; }
      .toast {
        bottom: 32px; left: 50%; transform: translateX(-50%); max-width: calc(100vw - 32px);
        width: max-content; padding: 13px 17px; gap: 10px; font-weight: 550; color: #fff;
        background: var(--night); box-shadow: 0 8px 28px #03151233; border-radius: 13px;
      }
      .toast span { overflow-wrap: anywhere; }
      .toast svg { color: var(--bright); }
      .toast button { color: var(--marker); padding: 1px 4px; font-weight: 650; }
      .toast button:focus-visible { outline-color: var(--marker); outline-offset: 2px; }
      @media (prefers-reduced-motion: no-preference) {
        .picker:popover-open, .toast:popover-open { animation: appear .12s ease-out; }
        @keyframes appear { from { opacity: 0; translate: 0 3px; } }
      }
    `);
    root.adoptedStyleSheets = [styles, components];
    document.documentElement.append(host);
    return root;
  }

  function toast(message, undo) {
    const layer = overlay();
    layer.querySelector('.toast')?.remove();
    clearTimeout(toastTimer);
    const note = el('div', 'toast', icon(undo ? 'trash' : 'check'), el('span', '', message));
    note.setAttribute('role', 'status');
    note.popover = 'manual';
    if (undo) {
      const restore = button('', '', 'Undo');
      restore.onclick = async () => {
        note.remove();
        try {
          await undo();
          toast('Bookmark restored');
        } catch (e) {
          toast(e.message);
        }
      };
      note.append(restore);
    }
    layer.append(note);
    note.showPopover();
    toastTimer = setTimeout(() => note.remove(), undo ? 6500 : 2400);
  }

  function close(returnFocus = true) {
    if (!active) return;
    const { anchor, panel, cleanup } = active;
    active = null;
    cleanup.abort();
    panel.remove();
    anchor.ariaExpanded = 'false';
    if (returnFocus) anchor.focus({preventScroll: true});
  }

  function open(anchor, post) {
    if (active?.anchor === anchor) return close();
    close(false);
    const layer = overlay();
    const panel = el('div', 'picker');
    const bg = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g)?.map(Number);
    const dark = bg && bg[3] !== 0 ? bg[0] < 110 : matchMedia('(prefers-color-scheme: dark)').matches;
    panel.classList.toggle('dark', dark);
    panel.setAttribute('role', 'dialog');
    panel.ariaLabel = 'Bookmarker';
    panel.tabIndex = -1;
    panel.popover = 'manual';
    const cleanup = new AbortController();
    const { signal } = cleanup;
    active = { anchor, panel, cleanup };
    anchor.ariaExpanded = 'true';

    function place() {
      if (signal.aborted) return;
      const box = anchor.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) return close(false);
      const { offsetWidth: w, offsetHeight: h } = panel;
      const below = innerHeight - box.bottom;
      const y = below >= h + 18 || below > box.top ? box.bottom + 7 : box.top - h - 7;
      panel.style.left = Math.max(10, Math.min(innerWidth - w - 10, box.left - 10)) + 'px';
      panel.style.top = Math.max(10, Math.min(innerHeight - h - 10, y)) + 'px';
    }

    const dismiss = button('close', 'Close', icon('close', 17));
    dismiss.onclick = () => close();
    const title = el('span', 'title');
    const header = el('header', '', el('span','emblem',BookmarkerMarks.draw('ribbon')), title, dismiss);
    const error = el('div', 'error');
    error.setAttribute('role', 'alert');
    let suggested = null;
    let busy = false;
    async function act(fn) {
      if (busy) return;
      busy = true;
      try {
        await fn();
      } catch (e) {
        error.textContent = e.message;
      } finally {
        busy = false;
      }
    }

    async function save(folder, create) {
      const existing = saved.has(post.id);
      const { state } = create ? await request('createFolder', { ...create, post })
        : await request('save', {post, folderId: folder?.id ?? null});
      sync(state);
      if (!signal.aborted) close();
      toast((existing ? 'Moved to ' : 'Saved to ') + (create?.name || folderName(folder)));
    }

    function createFolder(prefill) {
      title.textContent = 'New folder';
      const form = folderForm({
        name: prefill.trim(),
        color: document.documentElement.dataset.bmAppearance === 'lantern' ? 'amber' : 'teal',
        action: 'Create & save',
        onSubmit: data => save(null, data),
        onCancel: showChoices
      });
      panel.replaceChildren(header, form);
      form.querySelector('input').focus({preventScroll: true});
      place();
    }

    function showChoices() {
      if (signal.aborted) return;
      const item = saved.get(post.id);
      title.textContent = item ? 'Change folder' : 'Save to folder';
      const options = el('div', 'options');
      const filter = el('input', 'filter');
      filter.type = 'search';
      filter.placeholder = filter.ariaLabel = 'Find a folder';
      filter.maxLength = 48;
      const draw = () => {
        options.replaceChildren();
        const query = filter.value.toLowerCase().trim();
        const ranked = [...folders, null].filter(folder => folderName(folder).toLowerCase().includes(query));
        if (suggested) ranked.sort((a, b) => Number(b?.id === suggested) - Number(a?.id === suggested));
        for (const folder of ranked) {
          const id = folder?.id ?? null;
          const current = item?.folderId === id;
          const row = choice(folder, current);
          const glyph = !folder ? 'inbox' : folder.name.toLowerCase() === 'coding' ? 'code'
            : folder.name.toLowerCase() === 'interesting ideas' ? 'bulb' : 'outline';
          const tile = el('span', 'tile', icon(glyph, 17));
          tile.style.setProperty('--folder', BookmarkerUI.colors[folder?.color ?? 'gray']);
          row.firstElementChild.replaceWith(tile);
          if (id && id === suggested) {
            row.append(el('span', 'suggested', icon('spark', 13), 'Suggested'));
            row.title = 'Suggested from this post and your saved bookmarks';
          }
          row.onclick = () => current ? close() : act(() => save(folder));
          options.append(row);
        }
        if (!ranked.length) options.append(el('div', 'hint', 'No matching folders'));
        place();
      };
      filter.oninput = draw;
      const add = button('action', '', icon('plus', 19), 'New folder');
      add.onclick = () => createFolder(filter.value);
      panel.replaceChildren(header);
      if (folders.length > 6) panel.append(filter);
      panel.append(options, el('div', 'divider'), add);
      if (item) {
        const remove = button('action remove', '', icon('trash', 18), 'Remove bookmark');
        remove.onclick = () => act(async () => {
          const folder = folders.find(f => f.id === item.folderId);
          const {state} = await request('remove', {id: post.id});
          sync(state);
          if (!signal.aborted) close();
          toast('Bookmark removed', () => request('import', {
            state: {folders: folder ? [folder] : [], bookmarks: [item]}
          }));
        });
        panel.append(remove);
      }
      panel.append(error);
      draw();
      (filter.isConnected ? filter : options.firstElementChild)?.focus({preventScroll: true});
    }

    panel.onkeydown = event => {
      event.stopPropagation();
      if (event.key === 'Escape') {
        event.preventDefault();
        if (panel.querySelector('form')) showChoices();
        else close();
      } else if (event.key === 'Tab') {
        const focusable = [...panel.querySelectorAll('button:enabled, input:not([type=radio]), input:checked')];
        const edge = event.shiftKey ? 0 : focusable.length - 1;
        if (layer.activeElement === focusable[edge]) {
          event.preventDefault();
          focusable.at(event.shiftKey ? -1 : 0)?.focus();
        }
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const rows = [...panel.querySelectorAll('.choice, .action')];
        if (!rows.length) return;
        const index = rows.indexOf(layer.activeElement);
        event.preventDefault();
        rows[(index + (event.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length].focus();
      } else if (event.key === 'Enter' && event.target.matches('.filter')) {
        event.preventDefault();
        panel.querySelector('.choice, .action')?.click();
      }
    };
    panel.onkeyup = panel.onclick = event => event.stopPropagation();
    document.addEventListener('pointerdown', event => {
      const path = event.composedPath();
      if (!path.includes(layer.host) && !path.includes(anchor)) close(false);
    }, {capture: true, signal});
    window.addEventListener('scroll', place, { capture: true, signal, passive: true });
    window.addEventListener('resize', place, {signal});
    const resize = new ResizeObserver(place);
    resize.observe(panel);
    signal.addEventListener('abort', () => resize.disconnect());

    layer.append(panel);
    title.textContent = 'Save to folder';
    panel.append(header, error);
    panel.showPopover();
    panel.focus({preventScroll: true});
    place();
    act(async () => {
      await ready;
      if (!saved.has(post.id)) suggested = await suggest(post);
      showChoices();
    });
  }

  // Hover and click share one prediction. Never send text for posts the user
  // simply scrolls past. Invalidate on a new save or expanded post text.
  function suggest(post) {
    const key = post.id + ':' + post.text;
    if (recommendation?.key !== key) {
      const result = request('suggest', {post}).then(r => r.folderId);
      recommendation = {key, result};
      result.catch(() => { if (recommendation?.key === key) recommendation = null; });
    }
    return recommendation.result;
  }

  function clearPreview() {
    if (!preview) return;
    preview.cancel.abort();
    clearTimeout(preview.timer);
    preview.node.remove();
    preview = null;
  }

  function peek(anchor, post) {
    if (active || preview?.anchor === anchor) return;
    clearPreview();
    const node = el('div', 'peek');
    node.popover = 'manual';
    node.setAttribute('role', 'tooltip');
    const cancel = new AbortController();
    const {signal} = cancel;
    const timer = setTimeout(async () => {
      await ready;
      if (signal.aborted) return;
      const item = saved.get(post.id);
      let folderId;
      try {
        folderId = item ? item.folderId : await suggest(post);
      } catch {
        return clearPreview();
      }
      if (signal.aborted || !anchor.isConnected) return;
      const folder = folders.find(f => f.id === folderId);
      const name = folderName(folder);
      if (item) {
        node.append(el('div', '', icon('check', 15), el('span', '', 'Saved to ' + name)),
          el('div', 'shortcut', 'Click to move or remove'));
      } else {
        node.append(el('div', '', 'Save to folder'),
          el('div', 'shortcut', 'Shift-click →', el('strong', '', name)));
      }
      overlay().append(node);
      node.showPopover();
      const rect = anchor.getBoundingClientRect();
      const x = rect.left + (rect.width - node.offsetWidth) / 2;
      const above = rect.top - node.offsetHeight - 7;
      node.style.left = Math.max(8, Math.min(innerWidth - node.offsetWidth - 8, x)) + 'px';
      node.style.top = (above > 10 ? above : rect.bottom + 7) + 'px';
    }, 360);
    preview = {anchor, node, cancel, timer};
    window.addEventListener('scroll', clearPreview, {capture:true, passive:true, signal});
    window.addEventListener('blur', clearPreview, {signal});
    window.addEventListener('resize', clearPreview, {signal});
  }

  async function quickSave(anchor, post) {
    await ready;
    if (saved.has(post.id)) return open(anchor, post);
    if (anchor.hasAttribute('aria-busy')) return;
    anchor.setAttribute('aria-busy','true');
    try {
      const folderId = await suggest(post);
      if (!mounts.has(anchor) || saved.has(post.id)) return;
      const {state} = await request('save', {post, folderId});
      sync(state);
      toast('Saved to ' + folderName(folders.find(f => f.id === folderId)));
    } catch (e) {
      toast(e.message);
    } finally {
      anchor.removeAttribute('aria-busy');
    }
  }

  globalThis.Bookmarker = {
    mount(anchor, post) {
      mounts.set(anchor, post);
      updateButton(anchor, post);
      anchor.ariaExpanded = 'false';
      anchor.addEventListener('pointerenter', e => {
        if (e.isTrusted && e.pointerType === 'mouse') peek(anchor, post);
      });
      anchor.addEventListener('pointerleave', () => {
        if (preview?.anchor === anchor) clearPreview();
      });
      anchor.addEventListener('keydown', e => {
        if (e.key === 'Escape') clearPreview();
      });
      anchor.addEventListener('click', event => {
        event.preventDefault();
        if (!event.isTrusted) return;
        clearPreview();
        if (event.shiftKey && !active) quickSave(anchor, post);
        else open(anchor, post);
      });
    },
    unmount(anchor) {
      mounts.delete(anchor);
      if (anchor === preview?.anchor) clearPreview();
      if (anchor === active?.anchor) close(false);
    }
  };
})();
