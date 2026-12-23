# Services and board data

- Start at [api/Philomena.js](api/Philomena.js) for requests and validation errors. Follow response mapping in [Images.js](api/Images.js), [Profile.js](api/Profile.js) and [Filters.js](api/Filters.js). Use synthetic credentials and omit request URLs containing API keys from logs and fixtures.
- In Images, compare `syncUserGalleryPages`, `searchImages` and `countImages`. Test two boards with the same numeric image ID, a failed board alongside a successful one and a query change after pagination. Match interactions by board and image ID.
- [LocalFaves.js](api/LocalFaves.js) searches local records. Check both unfiltered and tag-filtered results, including counts and page boundaries. Preserve the existing export format and numeric storage flags.
- [System.js](api/System.js) manages accounts, settings and cache cleanup. Review the [database guide](../db/AGENTS.md) when changing stored records. Distinguish browser persistence requests from app cache limits.
- Coordinate [galleryHover.js](galleryHover.js) with [AppSettings.jsx](../components/settings/AppSettings.jsx). Stored delays use milliseconds. Trace theme preferences through [theme.js](theme.js) and the [style guide](../scss/AGENTS.md).
