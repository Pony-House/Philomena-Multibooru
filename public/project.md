# Philomena Multi-Booru

Philomena Multi-Booru brings several Philomena-compatible image boards, such as Derpibooru, into one gallery. You can search across boards, compare results, watch videos, read comments, explore profiles and keep a collection of local favorites.

## Getting started

1. Open **Settings → Accounts** and enter the URL of a board you trust.
2. Leave the API key blank for anonymous access, or enter a key issued by that board to use features available to your account. Select **Save Account**.
3. Repeat for other boards. Choose which active boards to include in the gallery, then enter a tag such as `landscape` in the search bar.

In **Settings → App & Storage → Language**, the default **Automatic (browser)** follows your browser’s preferred languages in order. The interface supports American and British English, Brazilian and European Portuguese, German, Polish, Turkish, Indonesian, Russian, Spanish, Hebrew, Ukrainian, Italian, French, Arabic, Simplified and Traditional Chinese, Japanese and Korean. The selector shows each language’s native name and a flag emoji. Browser preferences with the GB region (`en-GB`) select British English. Other English preferences, including `en` and `en-US`, select American English. For Portuguese, `pt-PT` selects European Portuguese and `pt` or `pt-BR` selects Brazilian Portuguese. Chinese preferences with an explicit script use that script (`zh-Hans` for Simplified or `zh-Hant` for Traditional). Without a script, the browser infers it from the region. For example, `zh-TW`, `zh-HK` and `zh-MO` use Traditional Chinese, while `zh` and `zh-CN` use Simplified Chinese. American English is the fallback when no preference matches. Arabic and Hebrew use right-to-left text. Choosing a language manually saves the override in localStorage across tabs and visits. Select Automatic to clear it. Board content stays in its original language.

The interface loads American English and the selected catalog. Missing translations use the English text. If the selected catalog fails to load at startup, the app opens in American English without changing your saved preference. If English cannot load, the app shows a retry screen in the requested language. The language selection also covers dialogs, video controls and app-generated board errors. Switching to another language may require a connection the first time. A failed switch keeps the current interface and does not save the new selection. If the browser blocks saving the language preference, the change applies only to the current tab.

The document language, text direction, Open Graph locale and app manifest follow the active interface. The manifest keeps the same app identity and provides a localized description. Browsers and preview tools that read only the initial HTML see US English. Changing the language does not guarantee an immediate update to an already installed app.

Each board determines which content and account features its API makes available. If a search returns fewer results than expected, check the selected boards, filters and account permissions.

## Search and results

| Search mode     | Where results come from                                                         | How matching works                                                                                                                                                           |
| --------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Board search    | The browser requests results from selected boards through their Philomena APIs. | Each board evaluates the query using its supported syntax, filters and permissions.                                                                                          |
| Local favorites | The app searches records saved in this browser.                                 | A comma-separated list such as `landscape, sunset` matches records containing both tags, ignoring case. An empty local query lists all favorites within the selected boards. |

The app combines board results and caches records in the browser for pagination. If a board request fails, the gallery identifies the affected board and can still show results from other boards. A failed request leaves a gap in the results even when the gallery contains images.

Local favorites are separate from favorites on a board account. A local search can find a saved record even when its original image or video is no longer available. Loading the media can still require a network connection.

## Gallery and notifications

- **Gallery cards** show the source board, uploader and full tag list on hover. In Settings, disable this panel or set the delay from 0 to 5 seconds. The default is 1 second.
- **Images and videos** open in the viewer when in-app viewing is enabled. Video cards default to animated GIF previews. Select static PNG thumbnails in App & Storage to switch open galleries immediately. Boards must serve the selected format. Local favorite changes and newly fetched votes and favorites update matching cards and viewers by board and image ID through the service worker. Playback settings include autoplay, mute and loop. After moving between results, press Escape or click Back to return to the current card.
- **Profiles and discovery** let you explore uploaders, comments and recommended images. Settings include options for in-app profile viewing, recommendations and theme colors.
- **Notifications** periodically check for new results from the default search, a watched list or a custom query. Select at least one active board, allow browser notifications and choose **Start Scanning**. Watched lists depend on the board account.
  - The first check records the latest result on each board without sending alerts. Later checks run at intervals of at least 30 minutes, including when the first search found no matches.
  - Keep the Notifications page open. Stopping a scan or leaving the page cancels pending checks. Starting again establishes a new baseline.
  - When the browser can coordinate tabs, up to three tabs can scan different queries at once. This includes internal PWA tabs. A second tab cannot scan the same query.
  - With the app homepage action selected, a notification click asks the service worker to focus an open installed window and create a Home tab, or open a new browser tab. If opening fails, it tries existing app windows, preferring Home. Browser focus policies apply. The native board action still opens the board externally.

## Links and routes

In standalone PWA windows, the top bar lets you create, switch, close and split tabs. Each pane scrolls independently while the toolbar stays in place. Below 576 CSS pixels of window width, split panes stack vertically. Each tab runs a separate app document and keeps page state and image memory while hidden. Enable **Reload PWA tabs when switching** in App & Storage to release hidden pages and reopen their routes on selection. Closing a tab ends its scan. Each tab has its own Back and Forward history, including search parameters. Click or focus a pane in split view to select it for navigation and reload. Unavailable directions are disabled. The task manager and download history open in centered dialogs with scrollable lists. Reloading the entire window keeps only the current route. The task manager reports cached image bytes per tab, excluding decoded pixels, JavaScript and other browser memory. The bell toggles a configured scan or opens Notifications for setup.

The address bar displays a board URL for images, profiles and single-board remote searches, and an app URL for combined or internal views. Both the tag field and the address bar accept active board URLs for Home, images, profiles and searches. Searches use the app's selected boards. Only supported search parameters are copied. For example, try `https://derpibooru.org/images/123` with that board enabled. The address bar displays a local 403 for unsupported destinations. Image and profile menus open internal links in new PWA tabs. Regular browser windows use native tabs.

| Application path                     | Purpose                                                    |
| ------------------------------------ | ---------------------------------------------------------- |
| `/`                                  | Home and initial setup                                     |
| `/search?q=landscape`                | Search selected boards for a tag                           |
| `/search?mode=local_fav&q=landscape` | Search local favorites for the same tag                    |
| `/:host/images/:id`                  | Open an image from a specific board                        |
| `/:host/profiles/:id`                | Open a profile on a specific board                         |
| `/settings`                          | Manage accounts, filters, storage, appearance and playback |
| `/notifications`                     | Configure and run notification checks                      |

A search link can specify the query (`q`), sort field (`sf`), direction (`sd`), page (`page`) and mode (`api` or `local_fav`). For example, `/search?q=landscape&sf=score&sd=desc&page=2` requests the second page sorted by descending score. The link omits active accounts, board selection, filters and browser data, so results may differ between users.

Replace `:host` with the configured board's hostname, without the URL scheme, and `:id` with the identifier on that board. Two boards can assign the same numeric ID to different images. Keep both parts when sharing a link.

## Storage and privacy

- **In the browser**, the app uses IndexedDB through JsStore and localStorage for account details, configured API keys, local favorites, cached records and preferences. Clearing site data can remove these records. Use **Settings → App & Storage** to export local favorites before clearing data and to import a saved collection.
- **Across the network**, the browser sends requests directly to the selected boards. Request URLs can contain search terms and API keys. Images, videos and avatars can load from external hosts. Redact credentials and sensitive queries before sharing logs, screenshots or exports.
- **Offline interface** depends on the production service worker and available browser storage. After installation and caching, you can reopen the interface and switch between previously loaded languages offline. Updates refresh cached language files. Clearing or evicting site data may require another online visit. The interface cache stores app files and manifests, without search URLs, credentials or board responses. Live board searches and uncached media still require a connection.
- **Image memory** is separate from cached search records. In **Settings → App & Storage → Keep images in memory**, turn reuse off to load URLs directly through browser image elements. With reuse enabled, you can set limits of 50 to 500 images and 4 to 64 MiB. The default limits are 150 images and 32 MiB. Preferences persist across reloads. In per-tab memory mode, the app discards the least recently used inactive images first and releases distant gallery thumbnails as you scroll.
- **Service Worker mode** is the default and uses shared Cache Storage across tabs and sessions with the same count and MiB settings. It evicts the oldest files first. Only image files from HTTP(S) URLs without query strings or embedded credentials are eligible. Visible files still use per-tab memory. If the worker is unavailable, the app can still load images. Switching back to memory or disabling reuse requests deletion of the shared media cache.
- **Memory limits** cover cached file bytes. Images in use can exceed either limit. Decoded pixels, animations, video, browser caches and other tabs also use memory. With reuse enabled, the app runs up to four image fetches at once. If a host blocks fetch, a download fails or a file exceeds 16 MiB, the browser can request it directly outside the app cache.
- **Boards blocked by CORS** appear in **Settings → App & Storage**. When a cross-origin media fetch fails before a response arrives, the app reports the media host and switches that board to direct image loading. The app saves one entry per board origin in localStorage, shared across tabs and reloads. Entries exclude credentials and media URLs. Other boards keep using memory, even if they share a CDN. Only failures on every active board turn **Keep images in memory** off automatically. Choose **Retry** for one board or **Retry all** to allow the next media request. This restores image memory if CORS turned it off and preserves a manual choice to keep it off. Adding or activating an unblocked board also restores automatically disabled memory. Changing the memory switch alone leaves the list intact. Factory reset clears the list. Browsers can report network failures as CORS errors.
- **Persistent storage** can be requested in **Settings → Accounts**, **Settings → OPFS** or when saving an API key. Declining still saves the account. The browser decides whether to grant persistence. The app separately controls automatic cache cleanup and the maximum number of cached items. Skipping automatic cleanup requires persistent storage.

### Offline library (OPFS)

Use **Save offline** in the viewer for individual originals. In **Settings → OPFS**, search saved files by tag, board, numeric ID or uploader. Separate terms with commas to require all of them. The search matches text without regard to case, independently of active boards and filters. Sort by save date or size, select a board and ID to preview a copy, or remove one file or all matches across pages. This local search works without an account or network connection. Regular board queries still need a connection.

Manual saving is the default. Automatic saving downloads originals when opened in the viewer and requires browser permission for persistent storage. Choose a positive limit in decimal MB (default 100 MB) or disable the app limit. Save changes to apply the setting. The browser quota still applies. The limit counts media bytes across all boards, including manual copies. The oldest saves go first, even when lowering the limit. A single file larger than the limit is skipped.

The library needs a secure context, OPFS and Web Locks. Media requests omit credentials and depend on cross-origin access. Offline downloads have a separate per-board CORS blocklist in localStorage with independent retry controls in App & Storage. Successful original downloads, including automatic replacements, record the public image page, time and byte count in IndexedDB. Open the PWA download dialog to view or clear this history. Clearing history keeps the files. Deleting a file leaves its history. Existing offline copies remain available. Fresh search pages and image details update matching metadata and can download changed originals again. A failed download leaves the previous copy available. The app stores files and searchable metadata in private browser storage for this origin, separately from favorites exports and the search cache. Removing a board does not remove its copies. Factory reset or clearing site data deletes the library.

## Deployment and source

The [crawler rules](/robots.txt) allow the home page and public documentation. They ask crawlers to skip searches, settings, notifications and board-specific image and profile views. These rules do not restrict access to those URLs.

Vite builds the React app and its service worker for static hosting. The routes above require JavaScript. The deployment provides no public search API of its own. This guide and the [documentation index](/llms.txt) are readable without running the app.

The [source repository](https://github.com/Pony-House/Philomena-Multibooru) includes setup instructions, a [code map](https://github.com/Pony-House/Philomena-Multibooru/blob/HEAD/AGENTS.md), [release history](https://github.com/Pony-House/Philomena-Multibooru/tree/HEAD/changelog) and the GNU Affero General Public License v3. Repository changes may be newer than the deployed app.
