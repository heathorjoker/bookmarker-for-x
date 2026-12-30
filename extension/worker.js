import { newLibrary, suggestFolder, updateLibrary } from './model.js';

async function dispatch(message) {
  const { library } = await chrome.storage.local.get('library');
  const current = library === undefined ? newLibrary() : library;
  if (!Array.isArray(current?.folders) || !Array.isArray(current.bookmarks)) {
    throw new Error('Could not read the saved library.');
  }

  const reading = message.type === 'get' || message.type === 'suggest';
  const state = reading ? current : updateLibrary(current, message);
  if (library !== state) await chrome.storage.local.set({ library: state });
  if (message.type === 'suggest') {
    return { ok: true, folderId: suggestFolder(state, message.post) };
  }
  return { ok: true, state };
}

// Every tab shares one worker. Serialize read-modify-write operations and wait for
// persistence before acknowledging them. A failed request never blocks the next.
let queue = Promise.resolve();
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id) return false;
  const result = queue.then(() => dispatch(message));
  queue = result.catch(() => {});
  result.then(respond, error => respond({
    ok: false,
    error: /quota/i.test(error.message)
      ? 'Chrome storage is full. Export and remove some bookmarks, then try again.'
      : error.message || 'Bookmarker could not complete this action.',
  }));
  return true;
});
