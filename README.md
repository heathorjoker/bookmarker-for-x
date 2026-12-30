![Bookmarker for X with the Seaside train and the suggested Coding folder](docs/bookmarker.png)

# Bookmarker for X

Save X posts to folders right beside the author’s name. Bookmarker suggests a folder on your device and lets you search saved text, authors and links later. Your library stays in your Chrome profile, separate from X’s own bookmarks.

**Free · Desktop Chrome · Manual installation**

## Install in desktop Chrome

**[Download Bookmarker.zip · v1.2.0](https://github.com/heathorjoker/bookmarker-for-x/raw/3ff3b3cd9c2b51b7d6b567c649e6ba5dbcedc7fe/Bookmarker.zip)** · [Source](https://github.com/heathorjoker/bookmarker-for-x/tree/v1.2.0/extension) · [SHA-256](https://github.com/heathorjoker/bookmarker-for-x/blob/3ff3b3cd9c2b51b7d6b567c649e6ba5dbcedc7fe/Bookmarker.zip.sha256) · [Privacy](PRIVACY.md)

This is an unpacked extension distributed outside the Chrome Web Store. Only load code you trust. Bookmarker can read and change pages on X and Twitter to add the save button and optional themes. Updates are manual.

1. **Extract Bookmarker.zip** to a folder you’ll keep. Look for `manifest.json` inside.
2. **Open Chrome’s extensions page.** Paste `chrome://extensions` into the address bar and turn on **Developer mode**.
3. **Choose Load unpacked** and select the folder containing `manifest.json`.
4. **Refresh X.** Click the bookmark beside a username and choose **Coding**, **Interesting ideas** or **New folder**. A check mark confirms the save.

On your phone? Send this page to your computer and open it in desktop Chrome. [See Google’s illustrated setup guide](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked).

![Seaside on a sample timeline](docs/coast.png)

[See Lanterns](docs/lantern.png) · [Preview the save button styles](docs/button-styles.png)

## Use the extension

1. Pin **Bookmarker for X** in the Chrome Extensions menu. Refresh any X tabs that were already open when you installed it. Click the toolbar icon to choose **Seaside** for a sunny coastal train or **Lanterns** for a rainy night street. **Original** restores X’s default appearance and keeps the save button.
2. Choose a **Save button** style in the popup. Pearl, Eclipse, Bloom, Orbit, Ribbon and Ink work with every theme. Pearl is the default for new installs. Hover over a style or focus it with the keyboard to see how it looks after saving. On X, hover over a post’s button to preview a folder suggestion based on the post, folder names, similar saves, and authors. Click to choose a folder or **Shift-click** to save directly to the previewed folder. If there’s no clear match, the shortcut saves to Unfiled. In the picker, use the arrow keys and Enter or press Escape to dismiss.
3. Click the toolbar icon to search recent saves or jump to a folder. Choose **Open library** to see all your posts, star favorites, edit folders, or move a post by clicking its folder label. Search looks at text, handles, authors, links, and folder names. Press Cmd+K on Mac or Ctrl+K on Windows to focus it.
4. Use **Backup & restore** to export a JSON file before removing the extension or switching computers. Import merges folders by name and skips post IDs already saved. Deleting a folder moves its posts to Unfiled.

Seaside alternates a green local and a blue return train, with four seconds of clear track between them. Both scenes use locally stored artwork and lettering. Turn off **Animate scenes** in the toolbar popup to keep the background still. Bookmarker also respects the system’s reduced motion preference. Existing Aurora selections open Seaside, and existing Sunset selections open Lanterns.

![Saving a sample coding post on the test timeline](docs/picker.png)

![Library with sample posts](docs/library.png)

## Update or move your library

Export a JSON backup before updating. Replace the extension files in the same folder, click reload on the Bookmarker card at `chrome://extensions`, then refresh X. Uninstalling clears the local library. When switching computers or Chrome profiles, install Bookmarker and import your backup separately.

## Data and limitations

The only requested Chrome API permission is storage. The content script runs on HTTPS pages at x.com and twitter.com and their www and mobile hosts. The extension reads visible posts to place buttons. A save stores the post URL, visible text, author details, dates, and available avatar and media preview URLs in this Chrome profile. Recommendations run locally. There is no analytics service, external AI provider, or account sync. The library is shared by X accounts in the same Chrome profile.

Chrome may fetch profile images and media previews from X's image server when showing your library. Backups include text and URLs, so keep them private. The extension does not download entire videos, expand truncated posts, or archive threads. Expand a long post before saving for a longer excerpt. Opening an original link requires the post to still be available to you on X.

If X changes its markup, detection may need updates in `extension/feed.js`. Bookmarker skips sponsored content, nested quote cards, and posts that lack a usable permalink or author header. Open a quoted post separately to save it directly.

## Development

Run `npm ci`, then `npx playwright install chromium`. Run `npm test` for model and worker tests and `npm run test:browser` for the extension flow in a temporary Chromium profile with a local timeline fixture and external HTTP requests blocked. No X credentials are needed. Run `node scripts/icons.js` to regenerate the icon sizes and `npm run package` to create Bookmarker.zip with the manifest at its root.

To recreate the sample screenshots, run `node scripts/scenes-preview.js`. Add `--video` with FFmpeg installed to record both scenes. See the [artwork prompts](docs/artwork.md) for details. The bundled [Inter](extension/assets/inter-license.txt) and [Bangers](extension/assets/bangers-license.txt) fonts use the SIL Open Font License.
