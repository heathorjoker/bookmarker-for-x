import { $, el, button, icon, folderForm, folderIcon, link, avatar, postName, matches, getLibrary, searchShortcut, request } from './page.js';

const main = $('main');
const search = $('input[type="search"]');
let tab = 'recent';
let state;
let editing = false;

function recent(post, folder) {
  const byline = el('div', 'byline', el('strong', 'truncate', postName(post)));
  if (post.handle) byline.append(el('span', 'truncate', '@' + post.handle));
  const glyph = folderIcon(folder, 16);
  byline.append(glyph);
  const row = link(post.url, 'recent', avatar(post), el('div', '',
    byline, el('p', 'excerpt', post.text || 'View post on X')));
  row.dataset.id = post.id;
  row.title = folder?.name ?? 'Unfiled';
  return row;
}

function createFolder() {
  editing = true;
  const form = folderForm({
    color: $('.themes [value=lantern][aria-pressed=true]') ? 'amber' : 'teal',
    action: 'Create folder',
    onCancel: render,
    onSubmit: async data => {
      const {state: next} = await request('createFolder', data);
      state = next;
      search.value = '';
      render();
    }
  });
  form.prepend(el('h2', '', 'New folder'));
  main.replaceChildren(form);
  form.querySelector('input').focus();
}

function render() {
  if (!state) return;
  editing = false;
  const query = search.value.trim();
  for (const btn of document.querySelectorAll('nav button')) btn.ariaPressed = String(btn.id === tab);
  main.replaceChildren();
  main.scrollTop = 0;
  $('#library').href = 'library.html' + (query ? '?q=' + encodeURIComponent(query) : '');
  const folders = new Map(state.folders.map(f => [f.id, f]));
  if (tab === 'folders') {
    for (const folder of [...state.folders, null]) {
      const name = folder?.name ?? 'Unfiled';
      const count = state.bookmarks.filter(b => b.folderId === (folder?.id ?? null)).length;
      const target = folder ? 'folder-' + folder.id : 'unfiled';
      main.append(link('library.html#' + target, 'folder', folderIcon(folder, 20),
        el('span', 'truncate', name), el('span', '', String(count))));
    }
    const add = button('folder add', '', icon('plus', 20), 'New folder');
    add.onclick = createFolder;
    main.append(add);
  } else {
    for (const post of state.bookmarks) {
      const folder = folders.get(post.folderId);
      if (matches(post, query, folder)) main.append(recent(post, folder));
      if (main.childElementCount === 15) break;
    }
    if (!main.childElementCount) {
      const intro = el('div', 'empty');
      if (query) {
        intro.append(icon('search', 24), el('h2', '', 'No bookmarks found'), el('p', '', 'Try another author, word, or folder.'));
      } else {
        const art = el('img');
        art.src = 'assets/start.svg';
        art.alt = '';
        intro.append(art, el('h2', '', 'Save your first post'),
          el('p', '', 'Click ', BookmarkerMarks.draw(), ' beside the username on X and choose a folder to save it here.'),
          link('https://x.com/home', 'primary', 'Open X', icon('diagonal', 15)));
      }
      main.append(intro);
    }
  }
}

for (const btn of document.querySelectorAll('nav button')) {
  btn.onclick = () => { tab = btn.id; search.value = ''; render(); };
}
search.oninput = () => { tab = 'recent'; render(); };
searchShortcut(search);
getLibrary(next => { state = next; if (!editing) render(); }, err => main.replaceChildren(el('p', 'error', err.message)));

const themes = [...document.querySelectorAll('.themes button')];
const themeError = $('#theme-error');
const motion = $('#scene-motion');
const marks = $('.mark-options');
const savedPreview = $('.mark-preview span');
function previewSaved(style) {
  savedPreview.replaceChildren(BookmarkerMarks.draw(style, true));
}
for (const style of BookmarkerMarks.styles) {
  const label = style[0].toUpperCase() + style.slice(1);
  const option = button('', label, BookmarkerMarks.draw(style), label);
  option.value = style;
  option.onpointerenter = option.onfocus = () => previewSaved(style);
  option.onpointerleave = option.onblur = () => previewSaved();
  option.onclick = async () => {
    try {
      await chrome.storage.local.set({markStyle: style});
      themeError.hidden = true;
    } catch {
      themeError.textContent = 'Couldn’t save this style. Try again.';
      themeError.hidden = false;
    }
  };
  marks.append(option);
}
BookmarkerMarks.onChange(style => {
  for (const option of marks.children) option.ariaPressed = String(option.value === style);
  previewSaved(style);
  $('.empty [data-bm-mark]')?.replaceWith(BookmarkerMarks.draw(style));
});
function showTheme(value) {
  // Existing Aurora selections use the default Seaside scene.
  const name = value === 'sunset' ? 'lantern' : value;
  const selected = themes.find(btn => btn.value === name) ?? themes[0];
  for (const btn of themes) btn.ariaPressed = String(btn === selected);
  motion.disabled = selected.value === 'original';
  themeError.hidden = true;
}

let themeChanged = false;
let motionChanged = false;
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.appearance) {
    themeChanged = true;
    showTheme(changes.appearance.newValue);
  }
  if (changes.sceneMotion) {
    motionChanged = true;
    motion.checked = changes.sceneMotion.newValue !== false;
  }
});
chrome.storage.local.get(['appearance', 'sceneMotion']).then(({appearance, sceneMotion}) => {
  if (!themeChanged) showTheme(appearance);
  if (!motionChanged) motion.checked = sceneMotion !== false;
}).catch(() => {
  themeError.textContent = 'Couldn’t load the theme. Choose one to try again.';
  themeError.hidden = false;
});
motion.onchange = async () => {
  const enabled = motion.checked;
  themeError.hidden = true;
  try {
    await chrome.storage.local.set({sceneMotion: enabled});
  } catch {
    motion.checked = !enabled;
    themeError.textContent = 'Couldn’t save the animation setting. Try again.';
    themeError.hidden = false;
  }
};
for (const btn of themes) {
  btn.onclick = async () => {
    themeError.hidden = true;
    try {
      await chrome.storage.local.set({appearance: btn.value});
    } catch {
      themeError.textContent = 'Couldn’t save the theme. Try again.';
      themeError.hidden = false;
    }
  };
}
