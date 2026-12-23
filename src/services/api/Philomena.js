import { t } from '../../i18n.js';
/** Mark local diagnostics built only from known field names, types and HTTP status codes. */
export class BoardResponseError extends Error {}

/**
 * Helper function to throw standardized and coherent API validation errors.
 * @param {string} context The area or entity where the error occurred.
 * @param {string} field The specific field that failed validation.
 * @returns {never} - Always throws a validation error.
 * @throws {Error} Throws a formatted Philomena API error.
 * @private
 */
export const throwApiError = (context, field) => {
  throw new BoardResponseError(t('apiInvalidField', { field, context }));
};

/**
 * Reusable fetch function for Philomena endpoints.
 * @param {string} booruUrl The base URL of the booru instance.
 * @param {string} endpoint The specific API endpoint to call.
 * @param {string} apiKey The user's authentication key.
 * @param {Record<string, any>} params Additional query parameters for the request.
 * @param {AbortSignal} [signal] - Optional signal for cancelling the fetch.
 * @returns {Promise<any>} The parsed JSON response from the server.
 */
export const fetchPhilomena = async (
  booruUrl,
  endpoint,
  apiKey,
  params = {},
  signal = undefined,
) => {
  const queryParams = new URLSearchParams(apiKey ? { ...params, key: apiKey } : params).toString();
  const url = `${booruUrl}/api/v1/json/${endpoint}?${queryParams}`;

  const response = await fetch(url, signal ? { signal } : {});
  if (!response.ok) {
    throw new BoardResponseError(t('apiHttp', { status: response.status }));
  }

  return response.json();
};
