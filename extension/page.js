export const { el, button, icon, folderIcon, folderName, folderForm, choice, request } = BookmarkerUI;
document.adoptedStyleSheets = [BookmarkerUI.components];
export const $ = selector => document.querySelector(selector);

for (const spot of document.querySelectorAll('[data-icon]')) {
  spot.prepend(icon(spot.dataset.icon, spot.dataset.size || 18));
}
if (navigator.platform.includes('Mac') && $('kbd')) $('kbd').textContent = '⌘ K';

export function link(href, className, ...children) {
  const anchor = el('a', className, ...children);
  anchor.href = href;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  return anchor;
}

export function remoteImage(src, className, label = '') {
  const img = el('img', className);
  img.alt = label;
  img.loading = 'lazy';
  img.referrerPolicy = 'no-referrer';
  img.onerror = () => img.remove();
  img.src = src;
  return img;
}

export function avatar(post) {
  const name = post.author || post.handle || 'X';
  const initials = name.split(/\s+/).slice(0, 2).map(word => [...word][0]).join('').toUpperCase();
  const bubble = el('span', 'avatar', initials);
  bubble.dataset.hue = name.charCodeAt(0) % 5;
  if (post.avatar) bubble.append(remoteImage(post.avatar, 'portrait'));
  return bubble;
}

export function postName(post) {
  return post.author || post.handle || 'Post on X';
}

export function matches(post, query, folder) {
  if (!query) return true;
  const text = [post.author, '@' + post.handle, post.text, post.url, folderName(folder)].join(' ').toLowerCase();
  return query.toLowerCase().split(/\s+/).every(word => text.includes(word));
}

export function getLibrary(render, onError) {
  let fresh = false;
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.library?.newValue) {
      fresh = true;
      render(changes.library.newValue);
    }
  });
  request('get').then(({state}) => {
    if (!fresh) render(state);
  }).catch(onError);
}

export function searchShortcut(input) {
  document.addEventListener('keydown', event => {
    if ($('dialog[open]')) return;
    if ((event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) ||
        (event.key === '/' && !event.target.matches('input'))) {
      event.preventDefault();
      input.select();
      input.focus();
    }
  });
}
