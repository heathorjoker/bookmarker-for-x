# Bookmarker for X privacy policy

Bookmarker keeps your library in local Chrome extension storage (`chrome.storage.local`). All X accounts used in the same Chrome profile share that library. Anyone with access to the profile can view it.

## What Bookmarker reads and saves

On X and Twitter, Bookmarker reads posts displayed on the page to add save buttons and show which posts you’ve saved. It suggests folders on your device using post text, author information, folder names, keywords and past saves. Viewing a post alone doesn’t add it to your library. Save indicators and folder suggestions can appear on the page.

When you save a post, Bookmarker stores its ID and link, available text, author name and handle, posting time, and links to the author’s avatar and a media preview when available. It also stores the save time, folder assignment and favorite status. Folder names, colors, IDs and appearance preferences stay in the same Chrome profile.

Saved text can be incomplete. Editing or deleting a post on X won’t automatically update or erase your saved copy.

## What leaves your device

Bookmarker has no backend, analytics or automatic library sync. It doesn’t send your library to the developer or an external AI service.

Opening the popup or library can load avatars and previews from X’s image host, `pbs.twimg.com`. That host receives the requested image URL and your IP address. Opening an original post takes you to X. Copying a link puts its URL on your clipboard.

## Backups and deletion

Bookmarks stay in the profile until you remove them or clear the extension’s data. Deleting a folder moves its bookmarks to **Unfiled**. To delete a saved post, choose **Remove bookmark**. Uninstalling Bookmarker removes its local extension storage.

Export downloads an unencrypted JSON file containing your folders and saved posts. Import reads a file you select and merges it into your library locally. Keep backups private and delete them separately, even after uninstalling.

## Contact

For questions, [open a GitHub issue](https://github.com/heathorjoker/bookmarker-for-x/issues). Issues are public. Please leave out personal details, private posts and backup files.
