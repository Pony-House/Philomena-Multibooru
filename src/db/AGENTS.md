# IndexedDB and JsStore

[connection.js](connection.js) defines the database, worker connection and initialization. Inspect `initDatabase` and the affected readers and writers before changing a table.

- Review `BoardImages`, `GalleryPages`, `Interactions` and `TotalImagesCounter` together when changing cache identity or cleanup. Keep board identity with image IDs.
- Version 6 uses board and image ID keys for `BoardImages` and `BoardFavorites`. Copy version 5 favorites before clearing `LocalFaves`. Legacy `Images` and `Queries` are disposable. Check page membership and eviction with duplicate numeric IDs across boards.
- Version 5 adds `Downloads` for completed OPFS transfers. Check that clearing history preserves files. Preserve `Accounts`, `Settings` and `LocalFaves` across upgrades. Check [System.js](../services/api/System.js) for account deletion, cache limits and factory reset boundaries.
- For schema changes, plan versioning and migration together. Exercise a fresh database and an upgrade from the previous schema using synthetic records. Reload and verify that existing settings and favorites remain accessible.

[jsstore.worker.js](jsstore.worker.js) waits for write commits and retries quota failures inside the JsStore queue. Use Vite’s `?worker` import in connection.js. The `jsstore-worker` alias in [vite.config.js](../../vite.config.js) resolves the worker beside the package entry. [tsconfig.json](../../tsconfig.json) maps this alias and the internal imports used by JsStore’s published worker declarations. Verify those paths on upgrades. Test quota recovery with a populated philomena-media cache and verify persistent failure after five attempts.
