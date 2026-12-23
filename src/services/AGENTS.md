# Services and board data

- Start at [api/Philomena.js](api/Philomena.js) for requests and validation errors. Follow response mapping in [Images.js](api/Images.js), [Profile.js](api/Profile.js) and [Filters.js](api/Filters.js). Use synthetic credentials and omit request URLs containing API keys from logs and fixtures.
- Only use `BoardResponseError` for localized messages built from known field names, types and HTTP codes. The gallery displays those messages directly. Keep request URLs and raw server data out of them.
- In Images, compare `syncUserGalleryPages`, `searchImages` and `countImages`. Test two boards with the same numeric image ID, a failed board alongside a successful one and a query change after pagination. Match interactions by board and image ID.
- [LocalFaves.js](api/LocalFaves.js) searches local records. Check both unfiltered and tag-filtered results, including counts and page boundaries. Preserve the existing export format and numeric storage flags.
- [System.js](api/System.js) manages accounts, settings and cache cleanup. Review the [database guide](../db/AGENTS.md) when changing stored records. Distinguish browser persistence requests from app cache limits.
- Coordinate [galleryHover.js](galleryHover.js) with [AppSettings.jsx](../components/settings/AppSettings.jsx). Stored delays use milliseconds. Trace theme preferences through [theme.js](theme.js) and the [style guide](../scss/AGENTS.md).
- [imageMemory.js](imageMemory.js) shares image downloads and manages TinyMediaCache references for [ManagedImage.jsx](../components/utils/ManagedImage.jsx). It notifies mounted images when the loading mode changes locally or in another tab. Verify eviction, cancellation and preference changes in [AppSettings.jsx](../components/settings/AppSettings.jsx). Keep the TinyImageLoader aliases in [Vite](../../vite.config.js) and [TypeScript](../../tsconfig.json) aligned until tiny-essentials exports that module.

[offline.js](offline.js) uses TinyOPFSFileSystem for original media and a board/ID index. Serialize library changes with Web Locks. Check refreshes from Images, persistence denial, oldest-first eviction and factory reset.
