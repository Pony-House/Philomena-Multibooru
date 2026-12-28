import { storage } from '../storage.js';
import { logger } from '../Console.mjs';

/**
 * Always use geString when comparing a query against '*'.
 * Additionally, ensure parseQueryResults is used whenever executing a query within a script.
 * This ensures the tagging system remains consistent with the user's settings.
 */

// Video tags
export const videoTags = ['video'];

// Global expression
/**
 * The global tag expression used for filtering.
 */
let globalExpression = ['*'];

// Video mode
if (storage.getBool('app_recVideoMode') === true) {
  globalExpression.push(...videoTags);
  globalExpression = globalExpression.filter((v) => v !== '*');
}

/**
 * A string representing the joined global tags.
 */
const geString = globalExpression.join(', ');

// Welcome warning
logger.log(`Your global query is "${geString}".`);

/**
 * Combines user and global filters.
 * @param {string} query - Submitted search expression.
 * @returns {string} - Global expression for empty input or the combined query.
 */
export const parseQueryResults = (query) => {
  if (query === geString || !query) return geString;
  if (geString === '*') return query;
  return `${geString}, ${query}`;
};

// Export
export { globalExpression, geString };
