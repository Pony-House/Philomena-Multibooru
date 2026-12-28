import { imageKey } from '../services/api/pagination.js';
import { Connection } from 'jsstore';
import { importantTasks } from '../tools/utils.js';

/**
 * Database schema.
 * @typedef {import('jsstore').IDataBase} IDataBase - JsStore database definition with version and tables.
 */
/**
 * Table schema.
 * @typedef {import('jsstore').ITable} ITable - JsStore table name and column definitions.
 */
/**
 * Column map.
 * @typedef {import('jsstore').TColumns} TColumns - Field definitions indexed by column name.
 */
/**
 * Schema migration.
 * @typedef {import('jsstore').IAlterQuery} IAlterQuery - Changes applied during a table upgrade.
 */

/**
 * The current status of the database connection.
 *
 * 0 - `No connection`.
 * 1 - `Connecting`.
 * 2 - `Connected`.
 * @typedef {0|1|2} ConnectionStatus - Numeric stage used by startup checks.
 */

/**
 * Initialization progress.
 * @type {ConnectionStatus} - Current stage of the JsStore connection.
 */
let dbConnStatus = 0;

/**
 * Retrieves the current database connection status.
 * @returns {ConnectionStatus} The current status.
 */
export const getDbConnStatus = () => dbConnStatus;

/**
 * Initialize JsStore worker
 * @returns {Worker} - Worker running the bundled JsStore script.
 */
const getWorkerPath = () => {
  // Standard path for JsStore worker in Vite/Webpack
  return new Worker(new URL('jsstore/dist/jsstore.worker.js', import.meta.url));
};

/**
 * The database connection instance.
 */
export const dbConnection = new Connection(getWorkerPath());

/**
 * Opens the application database.
 * @returns {Promise<void>} - Resolves after database initialization.
 */
export const initDatabase = async () => {
  /**
   * Shared image schema.
   * @type {TColumns} - Columns used for cached images and local favorites.
   */
  const imageColumns = {
    id: { primaryKey: true, dataType: 'number', notNull: true },
    booruUrl: { dataType: 'string', notNull: true },
    name: { dataType: 'string', notNull: true },
    viewUrl: { dataType: 'string', notNull: true },
    tagIds: { dataType: 'array', notNull: true },
    format: { dataType: 'string', notNull: true },
    tags: { dataType: 'array', notNull: true },
    sourceUrls: { dataType: 'array', notNull: true },
    faves: { dataType: 'number', notNull: true },
    size: { dataType: 'number', notNull: true },
    uploaderId: { dataType: 'number', notNull: false },
    description: { dataType: 'string', notNull: true },
    mimeType: { dataType: 'string', notNull: true },
    downvotes: { dataType: 'number', notNull: true },
    upvotes: { dataType: 'number', notNull: true },
    commentCount: { dataType: 'number', notNull: true },
    origSize: { dataType: 'number', notNull: true },
    intensities: { dataType: 'object', notNull: true },
    representations: { dataType: 'object', notNull: true },
    hiddenFromUsers: { dataType: 'number', notNull: true },
    updatedAt: { dataType: 'number', notNull: true },
    createdAt: { dataType: 'number', notNull: true },
    firstSeenAt: { dataType: 'number', notNull: true },
    sha512Hash: { dataType: 'string', notNull: false },
    origSha512Hash: { dataType: 'string', notNull: false },
    thumbnailsGenerated: { dataType: 'number', notNull: true },
    animated: { dataType: 'number', notNull: true },
    aspectRatio: { dataType: 'number', notNull: true },
    duplicateOf: { dataType: 'number', notNull: false },
    deletionReason: { dataType: 'string', notNull: false },
    height: { dataType: 'number', notNull: true },
    width: { dataType: 'number', notNull: true },
    sourceUrl: { dataType: 'string', notNull: true },
    wilsonScore: { dataType: 'number', notNull: true },
  };

  /**
   * Image migration.
   * @type {IAlterQuery} - Versioned changes to shared image fields.
   */
  const imageColumnsAlter = {
    4: {
      add: {
        format: { dataType: 'string', notNull: true },
      },
    },
  };

  /**
   * Gallery cache.
   * @type {ITable} - Schema for board images.
   */
  const tblImages = {
    name: 'Images',
    columns: imageColumns,
    alter: imageColumnsAlter,
  };

  /**
   * Browser favorites.
   * @type {ITable} - Schema for images explicitly saved by the user.
   */
  const tblLocalFaves = {
    name: 'LocalFaves',
    columns: { ...imageColumns },
    alter: { ...imageColumnsAlter },
  };

  /**
   * Board connections.
   * @type {ITable} - Schema for account credentials and activation flags.
   */
  const tblAccounts = {
    name: 'Accounts',
    columns: {
      id: { primaryKey: true, autoIncrement: true, dataType: 'number', notNull: true },
      booruUrl: { dataType: 'string', notNull: true },
      apiKey: { dataType: 'string', notNull: true },
      isActive: { dataType: 'number', notNull: true },
    },
  };

  /**
   * Search membership.
   * @type {ITable} - Schema linking queries to image records.
   */
  const tblQueries = {
    name: 'Queries',
    columns: {
      id: { primaryKey: true, dataType: 'string', notNull: true },
      booruUrl: { dataType: 'string', notNull: true },
      imageId: { dataType: 'number', notNull: true },
      query: { dataType: 'string', notNull: true },
      createdAt: { dataType: 'number', notNull: true },
    },
  };

  /**
   * Storage preferences.
   * @type {ITable} - Schema for persistent settings.
   */
  const tblSettings = {
    name: 'Settings',
    columns: {
      id: { primaryKey: true, dataType: 'number', notNull: true },
      maxItems: { dataType: 'number', notNull: true },
      persistentStorage: { dataType: 'number', notNull: true },
    },
  };

  /**
   * Account activity.
   * @type {ITable} - Schema for image votes and favorites.
   */
  const tblInteractions = {
    name: 'Interactions',
    columns: {
      id: { primaryKey: true, dataType: 'string', notNull: true },
      booruUrl: { dataType: 'string', notNull: true },
      imageId: { dataType: 'number', notNull: true },
      value: { dataType: 'string', notNull: false },
    },
  };

  /**
   * Search counts.
   * @type {ITable} - Schema for cached result totals.
   */
  const tblTotalImagesCounter = {
    name: 'TotalImagesCounter',
    columns: {
      id: { primaryKey: true, dataType: 'string', notNull: true },
      booruUrl: { dataType: 'string', notNull: true },
      query: { dataType: 'string', notNull: true },
      total: { dataType: 'number', notNull: true },
      updatedAt: { dataType: 'number', notNull: true },
    },
  };

  /**
   * Database definition.
   * @type {IDataBase} - Version and tables passed to JsStore.
   */
  const database = {
    name: 'PhilomenaMultiBooru',
    version: 6,
    tables: [
      {
        name: 'Downloads',
        columns: {
          id: { primaryKey: true, autoIncrement: true, dataType: 'number' },
          path: { dataType: 'string' },
          bytes: { dataType: 'number' },
          saved: { dataType: 'number' },
        },
      },
      tblImages,
      ...['BoardImages', 'BoardFavorites'].map((name) => ({
        name,
        columns: {
          ...imageColumns,
          id: { dataType: 'number', notNull: true },
          imageKey: { primaryKey: true, dataType: 'string', notNull: true },
          score: { dataType: 'number' },
        },
      })),
      {
        name: 'GalleryPages',
        columns: {
          id: { primaryKey: true, dataType: 'string' },
          booruUrl: { dataType: 'string' },
          keys: { dataType: 'array' },
          updatedAt: { dataType: 'number' },
        },
      },
      tblLocalFaves,
      tblAccounts,
      tblQueries,
      tblSettings,
      tblInteractions,
      tblTotalImagesCounter,
    ],
  };

  dbConnStatus = 1;
  await importantTasks.enqueue(() => dbConnection.initDb(database));
  // A completed copy is required before retiring any legacy favorites.
  const migrate = async () => {
    const old = await dbConnection.select({ from: 'LocalFaves' });
    if (old.length) {
      await dbConnection.insert({
        into: 'BoardFavorites',
        values: old.map((image) => ({ ...image, imageKey: imageKey(image) })),
        upsert: true,
      });
      await dbConnection.clear('LocalFaves');
    }
    await dbConnection.clear('Images');
    await dbConnection.clear('Queries');
  };
  if (navigator.locks) await navigator.locks.request('philomena-favorites-v6', migrate);
  else await migrate();
  dbConnStatus = 2;
};
