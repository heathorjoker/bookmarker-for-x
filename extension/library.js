import {
  $, el, button, icon, folderIcon, folderName, folderForm, choice, link, request,
  avatar, postName, matches, searchShortcut, getLibrary, remoteImage
} from './page.js';

const search = $('input[type=search]');
const results = $('#results');
const sort = $('select');
const dialog = $('dialog');
const views = { all: 'All bookmarks', favorites: 'Favorites', unfiled: 'Unfiled' };
let state;
let folders = new Map();
let view = location.hash.slice(1) || 'all';
let layout = localStorage.layout === 'list' ? 'list' : 'grid';
let limit = 48;
let timeout;

function toast(message, undo) {
  const box = $('#toast');
  clearTimeout(timeout);
  box.replaceChildren(message);
  if (undo) {
    const restore = button('', '', 'Undo');
    restore.onclick = async () => {
      box.hidePopover();
      try { await undo(); } catch (e) { toast(e.message); }
    };
    box.append(restore);
  }
  box.showPopover();
  timeout = setTimeout(() => box.hidePopover(), undo ? 6500 : 3000);
}

function openDialog(title, ...children) {
  const close = button('icon-button', 'Close', icon('close'));
  close.onclick = () => dialog.close();
  const heading = el('h2', '', title);
  heading.id = 'modal-title';
  dialog.replaceChildren(el('div', 'dialog-header', heading, close), ...children);
  dialog.showModal();
}

function menuItem(name, glyph, action, danger = false) {
  const item = button('menu-item' + (danger ? ' danger' : ''), '', icon(glyph, 17), name);
  item.onclick = action;
  return item;
}

function menu(anchor, items, wide = false) {
  const box = el('div', wide ? 'menu wide' : 'menu', ...items);
  box.popover = 'auto';
  const cleanup = new AbortController();
  const hide = () => box.hidePopover();
  for (const item of items) {
    const action = item.onclick;
    item.onclick = async () => {
      hide();
      try { await action(); } catch (e) { toast(e.message); }
    };
  }
  const place = () => {
    if (!anchor.isConnected) return hide();
    const rect = anchor.getBoundingClientRect();
    const x = Math.max(10, Math.min(rect.right - box.offsetWidth, innerWidth - box.offsetWidth - 10));
    const y = rect.bottom + 6 + box.offsetHeight < innerHeight
      ? rect.bottom + 6 : Math.max(10, rect.top - box.offsetHeight - 6);
    box.style.left = x + 'px';
    box.style.top = y + 'px';
  };
  box.onbeforetoggle = event => {
    if (event.newState === 'closed') {
      cleanup.abort();
      anchor.ariaExpanded = 'false';
      queueMicrotask(() => box.remove());
    }
  };
  box.onkeydown = event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const dir = event.key === 'ArrowDown' ? 1 : -1;
      items[(items.indexOf(document.activeElement) + dir + items.length) % items.length].focus();
    }
  };
  window.addEventListener('resize', place, {signal: cleanup.signal});
  document.addEventListener('scroll', e => {
    if (e.target !== box) place();
  }, {capture: true, signal: cleanup.signal});
  document.body.append(box);
  box.showPopover({source: anchor});
  anchor.ariaExpanded = 'true';
  place();
  items[0].focus({preventScroll: true});
}

function editFolder(folder, post) {
  const action = folder ? 'Save changes' : post ? 'Create & move' : 'Create folder';
  const form = folderForm({
    ...folder, action,
    onCancel: () => dialog.close(),
    onSubmit: async data => {
      await request(folder ? 'editFolder' : 'createFolder', {...data, id: folder?.id, post});
      dialog.close();
      toast(folder ? 'Folder updated' : post ? 'Moved to ' + data.name : 'Folder created');
    }
  });
  openDialog(folder ? 'Edit folder' : 'New folder', form);
  form.querySelector('input').select();
}

function deleteFolder(folder) {
  const cancel = button('secondary', '', 'Cancel');
  cancel.onclick = () => dialog.close();
  const confirm = button('primary danger', '', 'Delete folder');
  const error = el('div', 'error');
  confirm.onclick = async () => {
    try {
      await request('deleteFolder', {id: folder.id});
      dialog.close();
      toast('Folder deleted');
    } catch (e) { error.textContent = e.message; }
  };
  openDialog('Delete folder?', el('p', '', 'Bookmarks in “' + folder.name +
    '” will move to Unfiled. You can still find them in All bookmarks.'),
    error, el('div', 'actions', cancel, confirm));
}

function folderMenu(target, folder) {
  menu(target, [
    menuItem('Edit folder', 'edit', () => editFolder(folder)),
    menuItem('Delete folder', 'trash', () => deleteFolder(folder), true)
  ]);
}

function moveMenu(target, post) {
  const items = [...folders.values(), null].map(folder => {
    const folderId = folder?.id ?? null;
    const row = choice(folder, folderId === post.folderId);
    row.onclick = async () => {
      if (post.folderId === folderId) return;
      await request('move', {id: post.id, folderId});
      toast('Moved to ' + folderName(folder));
    };
    return row;
  });
  items.push(menuItem('New folder', 'plus', () => editFolder(null, post)));
  menu(target, items, true);
}

function postMenu(target, post) {
  menu(target, [
    menuItem('Copy link', 'link', async () => {
      await navigator.clipboard.writeText(post.url);
      toast('Link copied');
    }),
    menuItem('Move to folder', 'folderPlus', () => moveMenu(target, post)),
    menuItem('Remove bookmark', 'trash', async () => {
      const folder = folders.get(post.folderId);
      await request('remove', {id: post.id});
      toast('Bookmark removed', () => request('import', {
        state: {folders: folder ? [folder] : [], bookmarks: [post]}
      }));
    }, true)
  ]);
}

function backup() {
  const download = button('secondary backup-action', '', icon('download'), 'Export backup');
  download.onclick = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], {type: 'application/json'}));
    const anchor = el('a');
    anchor.href = url;
    anchor.download = 'Bookmarker-' + new Date().toISOString().slice(0, 10) + '.json';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };
  const upload = button('secondary backup-action', '', icon('upload'), 'Import backup');
  const file = el('input');
  file.type = 'file';
  file.hidden = true;
  file.accept = '.json,application/json';
  const error = el('div', 'error');
  upload.onclick = () => file.click();
  file.onchange = async () => {
    const input = file.files[0];
    if (!input) return;
    try {
      if (input.size > 20 * 1024 * 1024) throw new Error('Choose a Bookmarker backup smaller than 20 MB.');
      const incoming = JSON.parse(await input.text());
      await request('import', {state: incoming});
      dialog.close();
      toast('Backup imported');
    } catch (e) {
      error.textContent = e instanceof SyntaxError ? 'Choose a valid Bookmarker JSON file.' : e.message;
    } finally { file.value = ''; }
  };
  openDialog('Backup & restore', el('p', '',
    'This library is stored in this Chrome profile. Export a JSON backup before removing Bookmarker or switching devices.'),
    download, upload, file, error, el('p', '', 'Importing adds missing bookmarks and folders. Existing bookmarks stay as they are.'));
}

function viewPath() {
  const q = search.value.trim();
  return 'library.html' + (q ? '?q=' + encodeURIComponent(q) : '') + (view === 'all' ? '' : '#' + view);
}

function navigate(id) {
  document.body.classList.remove('drawer');
  search.value = '';
  view = id;
  limit = 48;
  history.pushState(null, '', viewPath());
  render();
  window.scrollTo(0, 0);
}

function navItem(id, name, glyph, count) {
  const item = button('row', '', glyph, el('span', 'truncate', name), el('span', 'count', String(count)));
  item.title = name;
  if (view === id) item.setAttribute('aria-current', 'page');
  item.onclick = () => navigate(id);
  return item;
}

function sidebar() {
  const totals = new Map();
  let favorites = 0;
  for (const post of state.bookmarks) {
    totals.set(post.folderId, (totals.get(post.folderId) || 0) + 1);
    if (post.favorite) favorites++;
  }
  $('#views').replaceChildren(
    navItem('all', views.all, icon('bookmarks', 19), state.bookmarks.length),
    navItem('favorites', views.favorites, icon('star', 19), favorites),
    navItem('unfiled', views.unfiled, icon('inbox', 19), totals.get(null) || 0)
  );
  $('#folders').replaceChildren(...state.folders.map(folder => {
    const row = navItem('folder-' + folder.id, folder.name, folderIcon(folder, 19), totals.get(folder.id) || 0);
    const options = button('icon-button options', 'Options for ' + folder.name, icon('more', 17));
    options.onclick = () => folderMenu(options, folder);
    return el('div', 'folder-item', row, options);
  }));
}

function formatDate(date) {
  const d = new Date(date);
  const year = d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric';
  return d.toLocaleDateString(undefined, {day: 'numeric', month: 'short', year});
}

const textObserver = new ResizeObserver(entries => {
  for (const {target} of entries) {
    if (target.classList.contains('excerpt')) {
      target.nextElementSibling.hidden = target.scrollHeight <= target.clientHeight + 1;
    }
  }
});

function card(post) {
  const folder = folders.get(post.folderId);
  const item = el('article', 'post');
  item.dataset.id = post.id;
  const meta = [post.handle && '@' + post.handle, post.postedAt && formatDate(post.postedAt)].filter(Boolean);
  const author = link(post.url, '', el('strong', 'truncate', postName(post)), el('small', 'truncate', meta.join(' · ')));
  const star = button('icon-button star', post.favorite ? 'Remove from favorites' : 'Add to favorites', icon('star', 18));
  star.ariaPressed = String(post.favorite);
  star.onclick = async () => {
    try { await request('favorite', {id: post.id, favorite: !post.favorite}); } catch (e) { toast(e.message); }
  };
  const options = button('icon-button', 'Bookmark options', icon('more', 17));
  options.onclick = () => postMenu(options, post);
  item.append(el('div', 'byline', avatar(post), author, el('div', 'post-tools', star, options)));

  const text = el('p', 'excerpt', post.text || link(post.url, 'fallback', 'View post on X', icon('diagonal', 15)));
  text.dir = 'auto';
  const expand = button('expand', '', 'Show more');
  expand.hidden = true;
  expand.onclick = () => {
    expand.textContent = text.classList.toggle('excerpt') ? 'Show more' : 'Show less';
  };
  const content = el('div', 'text', text, expand);
  if (post.text || !post.media) {
    item.append(content);
    textObserver.observe(text);
  }
  if (post.media) {
    const preview = remoteImage(post.media, 'thumbnail', 'Post media');
    preview.onerror = () => {
      preview.parentElement?.remove();
      if (!post.text) item.insertBefore(content, item.lastChild);
    };
    item.append(link(post.url, 'media', preview));
  }

  const move = button('move', 'Move to folder', folderIcon(folder, 16),
    el('span', 'truncate', folderName(folder)), icon('down', 13));
  move.onclick = () => moveMenu(move, post);
  const open = link(post.url, 'open', 'Open on X', icon('diagonal', 14));
  open.title = 'Saved ' + new Date(post.savedAt).toLocaleString();
  item.append(el('div', 'bottom', move, open));
  return item;
}

function empty(query, current) {
  const box = el('div', 'empty');
  if (query) {
    const reset = button('secondary', '', 'Clear search');
    reset.onclick = () => { search.value = ''; search.oninput(); search.focus(); };
    box.append(icon('search', 36), el('h2', '', 'No matching bookmarks'),
      el('p', '', 'Try another author, word, or folder.'), reset);
  } else if (view === 'favorites') {
    box.append(icon('star', 36), el('h2', '', 'No favorites yet'),
      el('p', '', 'Click the star on a bookmark to keep it here.'));
  } else {
    const art = el('img');
    art.src = 'assets/start.svg';
    art.alt = '';
    const title = current ? 'This folder is empty' : view === 'unfiled' ? 'No unfiled bookmarks' : 'Save your first post';
    let caption = ' beside the username on X, then choose a folder. Your bookmarks will appear here.';
    if (current) caption = ' beside the username on X, then choose “' + current.name + '”.';
    if (view === 'unfiled') caption = ' beside the username on X, then choose Unfiled to save it without a folder.';
    box.append(art, el('h2', '', title), el('p', '', 'Click the ', BookmarkerMarks.draw(), ' button', caption),
      link('https://x.com/home', 'primary', 'Open X', icon('diagonal', 16)));
  }
  return box;
}

function render() {
  if (!state) return;
  const current = view.startsWith('folder-') && folders.get(view.slice(7));
  if (!current && !Object.hasOwn(views, view)) {
    view = 'all';
    history.replaceState(null, '', viewPath());
  }
  sidebar();
  const query = search.value.trim();
  const posts = state.bookmarks.filter(post => {
    if (current && post.folderId !== current.id) return false;
    if (view === 'favorites' && !post.favorite) return false;
    if (view === 'unfiled' && post.folderId) return false;
    return matches(post, query, folders.get(post.folderId));
  });
  if (sort.value === 'old') posts.reverse();
  if (sort.value === 'author') posts.sort((a, b) => postName(a).localeCompare(postName(b)));
  const title = current ? current.name : views[view];
  $('h1').textContent = $('h1').title = title;
  document.title = title + ' · Bookmarker';
  $('#edit').hidden = !current;
  $('#edit').onclick = () => folderMenu($('#edit'), current);
  $('#count').textContent = posts.length;
  $('#count').hidden = !posts.length;
  $('.tools').hidden = !posts.length;
  $('#more').hidden = posts.length <= limit;
  results.className = layout;
  $('#grid').ariaPressed = String(layout === 'grid');
  $('#list').ariaPressed = String(layout === 'list');
  textObserver.disconnect();
  results.replaceChildren();
  if (!posts.length) results.append(empty(query, current));
  else results.append(...posts.slice(0, limit).map(card));
}

$('#backup').onclick = backup;
BookmarkerMarks.onChange(style => {
  $('.empty [data-bm-mark]')?.replaceWith(BookmarkerMarks.draw(style));
});
$('#add').onclick = $('#new').onclick = () => editFolder();
$('#toggle').onclick = () => document.body.classList.toggle('drawer');
$('.scrim').onclick = () => document.body.classList.remove('drawer');
$('#more').onclick = () => { limit += 48; render(); };
for (const btn of document.querySelectorAll('.switch button')) {
  btn.onclick = () => { localStorage.layout = layout = btn.id; render(); };
}
sort.onchange = () => { localStorage.sort = sort.value; render(); };
sort.value = localStorage.sort || 'new';
search.value = new URLSearchParams(location.search).get('q') || '';
search.oninput = () => {
  history.replaceState(null, '', viewPath());
  limit = 48;
  render();
};
searchShortcut(search);
window.onpopstate = () => {
  view = location.hash.slice(1) || 'all';
  search.value = new URLSearchParams(location.search).get('q') || '';
  render();
};
getLibrary(next => {
  state = next;
  folders = new Map(state.folders.map(f => [f.id, f]));
  render();
}, err => results.replaceChildren(el('p', 'error', err.message)));
