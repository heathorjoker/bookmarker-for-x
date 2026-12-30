const colors = new Set(['blue', 'amber', 'pink', 'green', 'purple', 'orange', 'teal', 'gray']);

export function newLibrary() {
  return {
    folders: [
      { id: 'coding', name: 'Coding', color: 'blue' },
      { id: 'interesting-ideas', name: 'Interesting ideas', color: 'amber' },
    ],
    bookmarks: [],
  };
}

function check(condition, message = 'This file is not a valid Bookmarker backup.') {
  if (!condition) throw new Error(message);
}

function folderDetails({ name, color }) {
  check(typeof name === 'string', 'Enter a folder name.');
  name = name.trim().replace(/\s+/gu, ' ');
  check(name.length && name.length <= 48, 'Use 1 to 48 characters for the folder name.');
  check(nameKey(name) !== 'unfiled', 'Unfiled is reserved for bookmarks without a folder.');
  check(colors.has(color), 'Choose a folder color.');
  return { name, color };
}

function nameKey(name) {
  return name.normalize('NFKC').toLowerCase();
}

function timestamp(value) {
  check(typeof value === 'string' && Number.isFinite(Date.parse(value)), 'Invalid date.');
  return new Date(value).toISOString();
}

function safeImage(value, path) {
  if (!value || !URL.canParse(value)) return '';
  const url = new URL(value);
  return url.origin === 'https://pbs.twimg.com' && !url.username && !url.password &&
    path.test(url.pathname) ? url.href : '';
}

// Whitelist fields even on restore. Saved URLs must refer to the specified X post.
function readPost(post) {
  const invalid = 'Could not identify this X post. Open the post and try again.';
  check(typeof post?.id === 'string' && /^[1-9]\d{0,19}$/.test(post.id), invalid);
  check(typeof post.url === 'string' && URL.canParse(post.url), invalid);
  const url = new URL(post.url);
  const match = url.pathname.match(/^\/(\w{1,15}|i\/web)\/status\/(\d+)(?:\/|$)/i);
  check(url.protocol === 'https:' && !url.username && !url.password && !url.port &&
    /^(?:(?:www|mobile)\.)?(?:twitter|x)\.com$/.test(url.hostname) && match?.[2] === post.id, invalid);
  const owner = /^i(?:\/web)?$/i.test(match[1]) ? 'i' : match[1];
  check([post.author, post.handle, post.text, post.avatar, post.media]
    .every(v => v == null || typeof v === 'string'), invalid);
  const handle = (post.handle ?? '').trim().replace(/^@/, '');
  return {
    id: post.id,
    url: `https://x.com/${owner}/status/${post.id}`,
    author: post.author?.trim() || '',
    handle: /^\w{1,15}$/.test(handle) ? handle : owner === 'i' ? '' : owner,
    text: post.text?.trim() || '',
    avatar: safeImage(post.avatar, /^\/profile_images\//),
    media: safeImage(post.media, /^\/(?:media|ext_tw_video_thumb|amplify_video_thumb|tweet_video_thumb)\//),
    postedAt: post.postedAt ? timestamp(post.postedAt) : '',
  };
}

function save(state, input, folderId) {
  check(folderId === null || state.folders.some(f => f.id === folderId), 'Folder no longer exists.');
  const post = readPost(input);
  const previous = state.bookmarks.find(b => b.id === post.id);
  if (!previous) {
    const bookmark = { ...post, folderId, savedAt: new Date().toISOString(), favorite: false };
    return { ...state, bookmarks: [bookmark, ...state.bookmarks] };
  }

  // Saving a collapsed or media-only copy mustn't erase richer metadata.
  for (const key of ['author', 'handle', 'text', 'avatar', 'media', 'postedAt']) {
    if (!post[key]) post[key] = previous[key] ?? '';
  }
  if (previous.text.length > post.text.length) post.text = previous.text;
  const updated = { ...previous, ...post, folderId };
  return { ...state, bookmarks: state.bookmarks.map(b => b === previous ? updated : b) };
}

function mergeBackup(state, incoming) {
  check(Array.isArray(incoming?.folders) && Array.isArray(incoming.bookmarks));
  const folders = [...state.folders];
  const byName = new Map(folders.map(f => [nameKey(f.name), f.id]));
  const used = new Set(folders.map(f => f.id));
  const destination = new Map([[null, null]]);

  for (const source of incoming.folders) {
    check(typeof source?.id === 'string' && /^[\w-]{1,128}$/.test(source.id) && !destination.has(source.id));
    const folder = folderDetails(source);
    const key = nameKey(folder.name);
    if (!byName.has(key)) {
      const id = used.has(source.id) ? crypto.randomUUID() : source.id;
      folders.push({ id, ...folder });
      used.add(id);
      byName.set(key, id);
    }
    destination.set(source.id, byName.get(key));
  }

  const bookmarks = [...state.bookmarks];
  const existing = new Set(bookmarks.map(b => b.id));
  for (const entry of incoming.bookmarks) {
    check(destination.has(entry?.folderId) && typeof entry.favorite === 'boolean');
    const post = readPost(entry);
    const savedAt = timestamp(entry.savedAt);
    if (existing.has(post.id)) continue;
    existing.add(post.id);
    bookmarks.push({ ...post, savedAt, folderId: destination.get(entry.folderId), favorite: entry.favorite });
  }
  bookmarks.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  return { folders, bookmarks };
}

// Return a new state only after all parts of the operation have validated.
export function updateLibrary(state, message) {
  const { folders, bookmarks } = state;
  const { type, id, folderId, favorite, post } = message;
  switch (type) {
    case 'save':
      return save(state, post, folderId);
    case 'move':
    case 'favorite':
    case 'remove': {
      check(bookmarks.some(b => b.id === id), 'Bookmark no longer exists.');
      if (type === 'remove') return { folders, bookmarks: bookmarks.filter(b => b.id !== id) };
      if (type === 'move') {
        check(folderId === null || folders.some(f => f.id === folderId), 'Folder no longer exists.');
      } else {
        check(typeof favorite === 'boolean', 'Invalid favorite setting.');
      }
      const patch = type === 'move' ? { folderId } : { favorite };
      return { folders, bookmarks: bookmarks.map(b => b.id === id ? { ...b, ...patch } : b) };
    }
    case 'editFolder':
    case 'createFolder': {
      const editing = type === 'editFolder';
      const previous = editing && folders.find(f => f.id === id);
      check(!editing || previous, 'Folder no longer exists.');
      const folder = folderDetails({
        name: message.name ?? previous?.name,
        color: message.color ?? previous?.color ?? 'purple',
      });
      check(!folders.some(f => f !== previous && nameKey(f.name) === nameKey(folder.name)),
        'A folder with this name already exists.');
      if (editing) {
        return { folders: folders.map(f => f === previous ? { id, ...folder } : f), bookmarks };
      }
      const created = { id: crypto.randomUUID(), ...folder };
      const next = { folders: [...folders, created], bookmarks };
      return post ? save(next, post, created.id) : next;
    }
    case 'deleteFolder':
      check(folders.some(f => f.id === id), 'Folder no longer exists.');
      return {
        folders: folders.filter(f => f.id !== id),
        bookmarks: bookmarks.map(b => b.folderId === id ? { ...b, folderId: null } : b),
      };
    case 'import':
      return mergeBackup(state, message.state);
    default:
      throw new Error('Unknown Bookmarker action.');
  }
}

const stopWords = new Set(
  'the and for from with that this those when what where which your you are who was have has had about just how why our can will out new more not but all one here into using https http com www'.split(' ')
);

function words(text) {
  const tokens = nameKey(text).match(/[\p{L}\p{N}]+(?:\+\+|#)?/gu) || [];
  return new Set(tokens
    .filter(t => t.length > 1 && !stopWords.has(t) && !/^\d+$/.test(t))
    .map(t => t.replace(/^(.{3,}[^s])s$/, '$1')));
}

const related = new Map([
  ['coding', words(
    'code coder programming developer software python typescript javascript rust java swift git github sql ' +
    'html css react api apis js jsx nodejs vue angular kotlin svelte golang php ruby django rails npm ' +
    'frontend backend debugging compiler algorithm linux webdev c++ c#'
  )],
  ['interesting ideas', words(
    'idea brainstorm inspiration insight thought concept invention experiment creativity innovation perspective imagine'
  )],
]);

// Rank by folder name, starter vocabulary and the closest prior example in each
// folder. Using the best match keeps large folders from winning by sheer size.
export function suggestFolder({ folders, bookmarks }, post) {
  const terms = words(post?.text || '');
  const handle = post?.handle?.replace(/^@/, '').toLowerCase();
  const scores = new Map();
  for (const { id, name } of folders) {
    const labels = [...words(name)];
    const hits = labels.filter(term => terms.has(term)).length;
    const topic = related.get(nameKey(name));
    let score = hits ? 2 : 0;
    if (topic && [...topic].some(t => terms.has(t))) score += 3;
    if (hits && hits === labels.length) score = 8;
    scores.set(id, score);
  }

  const examples = new Map();
  for (const b of bookmarks) {
    if (!b.folderId || b.id === post?.id) continue;
    const sameAuthor = handle && handle === b.handle.toLowerCase();
    let overlap = 0;
    for (const token of words(b.text)) {
      if (terms.has(token) && ++overlap === 4) break;
    }
    const score = (sameAuthor ? 2 : 0) + overlap;
    if (score > (examples.get(b.folderId) || 0)) examples.set(b.folderId, score);
  }
  let best = null;
  let highest = 1;
  for (const [id, base] of scores) {
    const score = base + (examples.get(id) || 0);
    if (score > highest) {
      best = id;
      highest = score;
    } else if (score === highest) {
      best = null;
    }
  }
  return best;
}
