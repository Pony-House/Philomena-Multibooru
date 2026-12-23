# IndexedDB and JsStore

[connection.js](connection.js) defines the database, worker connection and initialization. Inspect `initDatabase` and the affected readers and writers before changing a table.

- Review `Images`, `Queries`, `Interactions` and `TotalImagesCounter` together when changing cache identity or cleanup. Keep board identity with image IDs.
- Version 5 adds `Downloads` for completed OPFS transfers. Check that clearing history preserves files. Preserve `Accounts`, `Settings` and `LocalFaves` across upgrades. Check [System.js](../services/api/System.js) for account deletion, cache limits and factory reset boundaries.
- For schema changes, plan versioning and migration together. Exercise a fresh database and an upgrade from the previous schema using synthetic records. Reload and verify that existing settings and favorites remain accessible.
