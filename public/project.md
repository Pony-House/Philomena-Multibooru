# Philomena Multi-Booru

Philomena Multi-Booru is a React web app for browsing several Philomena-based image boards, such as Derpibooru, from one gallery. Users can search by tags, page through results, open images and videos, read comments, view profiles, manage local favorites and customize themes and playback. Hover over a gallery card to see the source board, uploader and full tag list. Settings lets you disable this panel or adjust its delay from 0 to 5 seconds (default 1 second). Gallery cards show GIF previews of videos with a play icon and a Video label. Playback is available in the viewer. Press Escape or click Back to return to the gallery at the image currently in view.

## How a search works

1. The user configures boards in Settings and chooses active accounts.
2. The browser uses the search query and sorting options to request results from the selected boards through their Philomena APIs.
3. The app combines results for display and caches data in the browser to support pagination. Local favorites can also be searched locally.
4. Opening a result identifies the source board as well as the image ID. Two boards can use the same numeric ID for different images.

## Data and limitations

The deployment serves a static web app. Live results depend on the selected boards, their API capabilities, availability, filters and account permissions. A search URL alone cannot reproduce another user's gallery.

The app uses IndexedDB through JsStore and localStorage for browser-side data such as caches and preferences. Requests to external boards can include search terms and configured API keys. Media loads can also contact external hosts. Treat browser data and account exports as sensitive.

In Settings → Accounts, you can request persistent storage manually or when saving an API key. Declining still saves the account. Automatic cache cleanup is a separate app setting.

## Navigation

| Application path      | Purpose                  |
| --------------------- | ------------------------ |
| `/`                   | Home                     |
| `/search?q=landscape` | Example tag search       |
| `/:host/images/:id`   | Image viewer             |
| `/:host/profiles/:id` | User profile             |
| `/settings`           | Accounts and preferences |
| `/notifications`      | Notifications            |

The placeholders represent a board host and a board-specific identifier. These paths open JavaScript views. For project research, the [documentation index](/llms.txt) and this guide are static files. The deployment provides no public search API of its own.

## Implementation

Vite builds the React application and its service worker for static hosting. The [source repository](https://github.com/JasminDreasond/Philomena-Multibooru) includes build instructions, a code map in AGENTS.md and the GNU Affero General Public License v3 text. The repository may contain changes newer than this deployment.
