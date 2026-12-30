// These helpers run either in extension pages or in Chrome's isolated content world.
(() => {
  'use strict';
  const colors = {
    blue: '#498bfa', amber: '#f7ab29', pink: '#ec649b', green: '#34b477',
    purple: '#895ff5', orange: '#fa7945', teal: '#14b3ba', gray: '#8d97ae'
  };

  const paths = {
    code: 'm7.5 7-5 5 5 5m9-10 5 5-5 5m-3-14-3 18',
    bulb: 'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9Zm1 4h4m-5-13q.6-2.5 3-2.5',
    outline: 'M3 6a2 2 0 0 1 2-2h4.5l2.75 3H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Zm.5 4.5H21',
    bookmark: 'M6 4a1.5 1.5 0 0 1 1.5-1.5h9A1.5 1.5 0 0 1 18 4v17l-6-4.5L6 21Z',
    bookmarks: 'M4.5 7A1.5 1.5 0 0 1 6 5.5h8A1.5 1.5 0 0 1 15.5 7v14L10 17.5 4.5 21ZM8.5 2.5H18a1.5 1.5 0 0 1 1.5 1.5v13',
    search: 'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
    star: 'm12 2.5 3 6.1 6.7 1-4.85 4.7L18 21l-6-3.15L6 21l1.15-6.7L2.3 9.6 9 8.6Z',
    plus: 'M5 12h14M12 5v14',
    close: 'm6 6 12 12M6 18 18 6',
    check: 'm4.5 12 5 5L20 6.5',
    spark: 'M10 3q1.2 8 9 9-8 1.2-9 9-1.3-8-9-9 7.7-1 9-9Zm9-1v6m-3-3h6',
    inbox: 'M2 14h5l2 3h6l2-3h5M2 14l3.7-9A1.5 1.5 0 0 1 7 4h10a1.5 1.5 0 0 1 1.3 1l3.7 9v5a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1Z',
    trash: 'M3 6h18M9 6V3h6v3M5.5 6l1 13.5q.1 1.5 1.5 1.5h8q1.4 0 1.5-1.5l1-13.5M10 10v7m4-7v7',
    back: 'M4 12h16M10.5 5.5 4 12l6.5 6.5',
    arrow: 'M4 12h16M13.5 5.5 20 12l-6.5 6.5',
    diagonal: 'M5 19 19 5M5 5h14v14',
    down: 'm6 9 6 6 6-6',
    more: 'M4 12a1 1 0 1 1 2 0 1 1 0 1 1-2 0M11 12a1 1 0 1 1 2 0 1 1 0 1 1-2 0M18 12a1 1 0 1 1 2 0 1 1 0 1 1-2 0',
    sort: 'M4 7l4-4 4 4M8 3v18M12 17l4 4 4-4M16 21V3',
    grid: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
    list: 'M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13',
    edit: 'M4 16 16.5 3.5a2.83 2.83 0 0 1 4 4L8 20l-5 1ZM14 6l4 4',
    folderPlus: 'M21.5 9v9.5a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2h5l3 3h7a2 2 0 0 1 2 2ZM9 13.5h6m-3-3v6',
    link: 'M10.5 13.5a4.5 4.5 0 0 0 6.5 0l3-3A4.6 4.6 0 1 0 13.5 4l-1.7 1.7M13.5 10.5a4.5 4.5 0 0 0-6.5 0l-3 3A4.6 4.6 0 1 0 10.5 20l1.7-1.7',
    download: 'M3 15v4q0 2 2 2h14q2 0 2-2v-4M12 3v13m-5-5 5 5 5-5',
    upload: 'M3 15v4q0 2 2 2h14q2 0 2-2v-4M12 16V3m-5 5 5-5 5 5',
    computer: 'M3 4h18v13H3Zm9 13v3m-4 0h8',
    resize: 'M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6',
    menu: 'M3 6h18M3 12h18M3 18h18',
    x: 'M2.5 3h5.7l13.3 18h-5.7ZM3 21l7.6-8.7M21 3l-7.4 8.4'
  };

  function el(tag, className, ...children) {
    const item = document.createElement(tag);
    if (className) item.className = className;
    item.append(...children);
    return item;
  }

  function button(className, label, ...children) {
    const item = el('button', className, ...children);
    item.type = 'button';
    if (label) {
      item.ariaLabel = label;
      item.title = label;
    }
    return item;
  }

  function icon(name, size = 18, color = '') {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    const path = document.createElementNS(ns, 'path');
    if (name === 'folder') {
      svg.setAttribute('stroke', 'none');
      svg.style.color = colors[color] || colors.gray;
      svg.setAttribute('fill', 'currentColor');
      const back = document.createElementNS(ns, 'path');
      back.setAttribute('d', 'M1.5 7a3 3 0 0 1 3-3h5l3 2.6h7a3 3 0 0 1 3 3V17H1.5Z');
      back.setAttribute('opacity', '.7');
      svg.append(back);
      path.setAttribute('d', 'M1.5 10Q1.5 8.5 3 8.5h18Q22.5 8.5 22.5 10v7.5q0 3-3 3h-15q-3 0-3-3Z');
    } else {
      path.setAttribute('d', paths[name]);
    }
    svg.append(path);
    return svg;
  }

  function folderIcon(folder, size = 19) {
    return folder ? icon('folder', size, folder.color) : icon('inbox', size);
  }

  const folderName = folder => folder?.name ?? 'Unfiled';
  function choice(folder, current) {
    const row = button('choice', '', folderIcon(folder), el('span', 'choice-name', folderName(folder)));
    if (current) {
      row.classList.add('selected');
      row.setAttribute('aria-current', 'true');
      row.append(icon('check', 17));
    }
    row.title = folderName(folder);
    return row;
  }

  // All user and page content goes through text nodes or element properties.
  function folderForm({ name = '', color = 'teal', action, onSubmit, onCancel }) {
    const input = el('input', 'folder-input');
    input.placeholder = input.ariaLabel = 'Folder name';
    input.name = 'name';
    input.value = name;
    input.maxLength = 48;
    input.required = true;
    input.autocomplete = 'off';
    const swatches = el('div', 'swatches');
    const preview = el('span', 'preview', icon('folder', 21, color));
    for (const [value, hex] of Object.entries(colors)) {
      const swatch = el('input');
      swatch.name = 'color';
      swatch.type = 'radio';
      swatch.value = value;
      swatch.checked = color === value;
      swatch.ariaLabel = swatch.title = value[0].toUpperCase() + value.slice(1);
      swatch.style.setProperty('--swatch', hex);
      swatch.onchange = () => preview.replaceChildren(icon('folder', 21, value));
      swatches.append(swatch);
    }
    const error = el('div', 'error');
    error.setAttribute('role', 'alert');
    const submit = button('primary', '', action);
    submit.type = 'submit';
    const cancel = button('secondary', '', 'Cancel');
    cancel.onclick = onCancel;
    const form = el('form', 'folder-form', el('label', 'input-wrap', preview, input),
      swatches, error, el('div', 'actions', cancel, submit));
    input.oninput = () => {
      submit.disabled = !input.value.trim();
      error.textContent = '';
    };
    input.oninput();
    form.onsubmit = async event => {
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = true;
      try {
        await onSubmit({name: input.value.trim(), color: form.elements.color.value});
      } catch (reason) {
        error.textContent = reason.message;
        input.focus();
      } finally {
        submit.disabled = !input.value.trim();
      }
    };
    return form;
  }

  async function request(type, data = {}) {
    let result;
    try {
      result = await chrome.runtime.sendMessage({type, ...data});
    } catch {
      throw new Error('Bookmarker disconnected. Refresh this tab and try again.');
    }
    if (!result?.ok) throw new Error(result?.error || 'Could not reach Bookmarker.');
    return result;
  }

  const components = new CSSStyleSheet();
  components.replaceSync(`
    .choice, .input-wrap, .swatches, .actions, .preview {
      display: flex; align-items: center; gap: 10px;
    }
    .choice {
      width: 100%; border-radius: 9px; padding: 0 10px; height: 40px;
      text-align: left; font-weight: 500; flex: none;
    }
    .choice-name { flex: 1; white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }
    .choice:hover, .choice:focus-visible, .choice.selected { background: var(--tint); }
    .choice.selected > svg:last-child { color: var(--primary); }
    .input-wrap {
      border-radius: 10px; border: 1px solid var(--line); padding: 0 12px;
      box-shadow: 0 1px 3px #10102305;
    }
    .input-wrap:focus-within { border-color: var(--primary); box-shadow: 0 0 0 3px #1ba89921; }
    .folder-input {
      background: transparent; border: 0; outline: none; color: inherit; font: inherit;
      width: 100%; min-width: 0; height: 40px;
    }
    .swatches { justify-content: space-between; padding: 20px 3px 22px; gap: 4px; }
    .swatches input {
      appearance: none; display: block; border-radius: 50%; width: 21px; height: 21px;
      margin: 0; background: var(--swatch); cursor: pointer;
    }
    .swatches input:checked { outline: 2px solid var(--swatch); outline-offset: 2px; }
    .swatches input:focus-visible { box-shadow: 0 0 0 6px #20baae44; }
    .actions { justify-content: flex-end; }
    .primary, .secondary {
      font-size: 13px; font-weight: 600; padding: 10px 14px; border-radius: 9px;
      display: inline-flex; align-items: center; justify-content: center; gap: 7px;
      transition: background-color .15s;
    }
    .primary { background: #00767b; color: white; box-shadow: 0 2px 5px #03494a1c; }
    .primary:hover { background: #045861; }
    .secondary { background: var(--surface); color: inherit; border: 1px solid var(--line); }
    .secondary:hover { background: var(--tint); }
    .primary:disabled { opacity: .5; cursor: default; }
    .error { color: var(--red); font-size: 13px; line-height: 1.5; }
    .error:not(:empty) { margin-bottom: 12px; }
  `);
  globalThis.BookmarkerUI = { el, button, icon, folderIcon, folderName, choice, folderForm, colors, request, components };
})();
