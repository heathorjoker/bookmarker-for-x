import test from 'node:test';
import assert from 'node:assert/strict';
import { newLibrary, suggestFolder, updateLibrary } from '../extension/model.js';

function post(id = '1922339804658679123', text = 'A guide to writing better CSS') {
  return {
    id, text, url: `https://mobile.twitter.com/sam/status/${id}/photo/1?s=46#view`,
    author: 'Sam', handle: '@sam', avatar: 'https://pbs.twimg.com/profile_images/42/sam.jpg',
    postedAt: '2025-05-12T14:00:00.000Z',
  };
}

const save = (source, folderId = 'coding') => ({ type: 'save', post: source, folderId });

test('preserves large IDs, canonicalizes status URLs, and only stores trusted avatar URLs', () => {
  const input = post();
  const { bookmarks: [saved] } = updateLibrary(newLibrary(), save(input));
  assert.deepEqual(saved, {
    ...input, handle: 'sam', url: `https://x.com/sam/status/${input.id}`, media: '',
    savedAt: new Date(saved.savedAt).toISOString(), favorite: false, folderId: 'coding',
  });
  for (const path of ['i', 'i/web']) {
    const item = { id: '321', url: `https://x.com/${path}/status/321`, avatar: 'https://example.com/tracker' };
    const [result] = updateLibrary(newLibrary(), save(item, null)).bookmarks;
    assert.equal(result.url, 'https://x.com/i/status/321');
    assert.equal(result.handle, '');
    assert.equal(result.avatar, '');
  }
});

test('only trusted X media survives saving, re-saving and backup import', () => {
  for (const path of ['media', 'ext_tw_video_thumb', 'amplify_video_thumb', 'tweet_video_thumb']) {
    const media = `https://pbs.twimg.com/${path}/abc?format=jpg&name=small`;
    const state = updateLibrary(newLibrary(), save({ ...post(), media }));
    assert.equal(state.bookmarks[0].media, media);
    assert.equal(updateLibrary(state, save(post())).bookmarks[0].media, media);
    assert.equal(updateLibrary(newLibrary(), { type: 'import', state }).bookmarks[0].media, media);
  }
  for (const media of [
    'https://example.com/media/abc.jpg', 'https://pbs.twimg.com/profile_images/abc.jpg',
    'http://pbs.twimg.com/media/abc.jpg', 'https://user:password@pbs.twimg.com/media/abc.jpg',
    'https://pbs.twimg.com/media/../foo.jpg', 'data:image/png;base64,abc',
  ]) {
    const state = updateLibrary(newLibrary(), save({ ...post(), media }));
    assert.equal(state.bookmarks[0].media, '');
    state.bookmarks[0].media = media;
    assert.equal(updateLibrary(newLibrary(), { type: 'import', state }).bookmarks[0].media, '');
  }
});

test('rejects missing folders, malformed links, mismatched post IDs and arbitrary destinations', () => {
  for (const url of [
    'javascript:alert(1)', 'https://x.com/sam/status/52', 'https://x.com.evil.test/sam/status/51',
    'https://x.com@evil.test/sam/status/51', 'https://example.com/sam/status/51', 'http://x.com/sam/status/51',
  ]) {
    assert.throws(() => updateLibrary(newLibrary(), save({ id: '51', url })), /identify/);
  }
  assert.throws(() => updateLibrary(newLibrary(), save(post(), 'missing')), /Folder/);
});

test('re-saving the same post moves it, retaining date, favorite, and full text', () => {
  const input = post();
  let state = updateLibrary(newLibrary(), save(input));
  const original = state.bookmarks[0];
  state = updateLibrary(state, { type: 'favorite', id: input.id, favorite: true });
  state = updateLibrary(state, save({ ...input, text: 'A guide…' }, 'interesting-ideas'));
  assert.deepEqual(state.bookmarks, [{ ...original, folderId: 'interesting-ideas', favorite: true }]);
  state = updateLibrary(state, { type: 'move', id: input.id, folderId: null });
  assert.equal(state.bookmarks[0].folderId, null);
  assert.deepEqual(updateLibrary(state, { type: 'remove', id: input.id }).bookmarks, []);
});

test('creates folders and saves atomically, renames in place, and unfiles on deletion', () => {
  const initial = newLibrary();
  assert.throws(() => updateLibrary(initial, { type: 'createFolder', name: 'More', post: {} }));
  assert.deepEqual(initial, newLibrary());
  const created = updateLibrary(initial, { type: 'createFolder', name: '  More   reading ', color: 'teal', post: post() });
  const { id } = created.folders.at(-1);
  assert.equal(created.bookmarks[0].folderId, id);
  assert.equal(created.folders.at(-1).name, 'More reading');
  const renamed = updateLibrary(created, { type: 'editFolder', id, name: 'Later', color: 'green' });
  assert.deepEqual(renamed.folders.at(-1), { id, name: 'Later', color: 'green' });
  assert.equal(renamed.bookmarks[0].folderId, id);
  const deleted = updateLibrary(renamed, { type: 'deleteFolder', id });
  assert.deepEqual(deleted.folders, initial.folders);
  assert.deepEqual(deleted.bookmarks, [{ ...created.bookmarks[0], folderId: null }]);
});

test('folder names are nonempty, length-limited and unique regardless of case and spacing', () => {
  const state = newLibrary();
  for (const name of [' ', 'a'.repeat(49), '  cODing', 'Interesting   Ideas']) {
    assert.throws(() => updateLibrary(state, { type: 'createFolder', name }));
  }
  assert.throws(() => updateLibrary(state, { type: 'createFolder', name: 'test', color: 'lime' }));
  assert.throws(() => updateLibrary(state, { type: 'editFolder', id: 'coding', name: 'Interesting ideas' }));
  assert.throws(() => updateLibrary(state, { type: 'createFolder', name: ' UNFILED ' }), /reserved/);
  assert.throws(() => updateLibrary(state, { type: 'editFolder', id: 'coding', name: 'Unfiled' }), /reserved/);
});

test('backup merge maps folder name matches, handles ID collisions and preserves existing saves', () => {
  const local = updateLibrary(newLibrary(), save(post('1')));
  let remote = updateLibrary(newLibrary(), { type: 'editFolder', id: 'coding', name: 'Garden' });
  remote = updateLibrary(remote, { type: 'createFolder', name: 'CODING', post: post('2') });
  remote = updateLibrary(remote, save(post('3')));
  remote = updateLibrary(remote, save(post('1', 'old text'), null));
  const restored = updateLibrary(local, { type: 'import', state: remote });
  assert.equal(restored.folders.length, 3);
  assert.equal(restored.bookmarks.length, 3);
  const byId = id => restored.bookmarks.find(b => b.id === id);
  assert.deepEqual(byId('1'), local.bookmarks[0]);
  assert.equal(byId('2').folderId, 'coding');
  assert.equal(byId('3').folderId, restored.folders.find(f => f.name === 'Garden').id);
  assert.deepEqual(updateLibrary(restored, { type: 'import', state: remote }), restored);
});

test('a malformed backup cannot partially overwrite the existing library', () => {
  const original = newLibrary();
  for (const invalid of [{ folderId: 'gone' }, { favorite: 'yes' }, { url: 'file:///etc/test' }, { savedAt: 'bad' }]) {
    const state = updateLibrary(newLibrary(), { type: 'createFolder', name: 'Research', post: post() });
    Object.assign(state.bookmarks[0], invalid);
    assert.throws(() => updateLibrary(original, { type: 'import', state }));
    assert.deepEqual(original, newLibrary());
  }
});

test('suggestions use starter topics, folder names, prior saves and authors without guessing on ties', () => {
  const initial = newLibrary();
  assert.equal(suggestFolder(initial, { text: 'Fast #TypeScript builds' }), 'coding');
  assert.equal(suggestFolder(initial, { text: 'An interesting Node.js package' }), 'coding');
  assert.equal(suggestFolder(initial, { text: 'A thought experiment' }), 'interesting-ideas');
  assert.equal(suggestFolder(initial, { text: 'Just another day!' }), null);
  const state = updateLibrary(initial, {
    type: 'createFolder', name: 'Recipes', post: post('30', 'Orange cinnamon buns'),
  });
  const id = state.folders.at(-1).id;
  assert.equal(suggestFolder(state, { text: 'A new recipe!' }), id);
  assert.equal(suggestFolder(state, { text: 'Baking cinnamon buns' }), id);
  assert.equal(suggestFolder(state, { handle: 'Sam' }), id);
  const another = updateLibrary(state, save(post('31', 'Merge requests')));
  assert.equal(suggestFolder(another, { handle: '@SAM' }), null);
});

test('worker serializes concurrent saves, survives failed requests, and reads persisted data on restart', async t => {
  let receive, library, failWrite;
  globalThis.chrome = {
    runtime: { id: 'bookmarker', onMessage: { addListener(fn) { receive = fn; } } },
    storage: { local: {
      async get() { return structuredClone({ library }); },
      async set(state) {
        if (failWrite) throw new Error('Quota exceeded');
        library = structuredClone(state.library);
      },
    } },
  };
  t.after(() => { delete globalThis.chrome; });
  const send = message => new Promise(resolve => receive(message, { id: 'bookmarker' }, resolve));
  await import('../extension/worker.js');
  assert.deepEqual(await send({ type: 'get' }), { ok: true, state: newLibrary() });
  const results = await Promise.all([send(save(post('1'))), send(save({})), send(save(post('2')))]);
  assert.deepEqual(results.map(r => r.ok), [true, false, true]);
  assert.deepEqual(library.bookmarks.map(b => b.id), ['2', '1']);
  failWrite = true;
  assert.match((await send(save(post('3')))).error, /storage is full/);
  failWrite = false;
  assert.equal((await send(save(post('4')))).ok, true);
  await import('../extension/worker.js?newWorker');
  assert.deepEqual((await send({ type: 'get' })).state.bookmarks.map(b => b.id), ['4', '2', '1']);
  assert.deepEqual(await send({ type: 'suggest', post: { text: 'NodeJS' } }), { ok: true, folderId: 'coding' });
});
