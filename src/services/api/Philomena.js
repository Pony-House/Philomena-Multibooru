import { t } from '../../i18n.js';
/** Mark local diagnostics built only from known field names, types and HTTP status codes. */
export class BoardResponseError extends Error {}

/** Keep a readable HTTP response distinct from a browser fetch rejection. */
export class BoardHttpError extends Error {
  /** Preserve the status for routes that have a dedicated missing-page view.
   * @param {number} status - HTTP response code.
   * @param {string} message - Plain text prepared for the error panel.
   */
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Remove credentials and request URLs while preserving diagnostic line breaks.
 * @param {string} text - Browser or server message.
 * @param {string} apiKey - Key sent with this request, or an empty string.
 * @returns {string} Plain text for rendering through React.
 */
function safeMessage(text, apiKey) {
  let result = text;
  if (apiKey) {
    for (const value of [
      apiKey,
      encodeURIComponent(apiKey),
      new URLSearchParams({ key: apiKey }).toString().slice(4),
    ])
      result = result.replaceAll(value, '…');
  }
  return result
    .replace(/(?:https?:\/\/|\/api\/)[^\s]+/gi, '…')
    .replace(/\b(?:api[_-]?key|key|token|authorization)\s*[:=]\s*\S+/gi, '…')
    .trim();
}

/** Read a short message from an API error or the title of a proxy error page.
 * @param {Response} response - Unsuccessful board response.
 * @param {string} apiKey - Credential to redact before displaying details.
 * @returns {Promise<BoardHttpError>} HTTP status and available server context.
 */
async function httpError(response, apiKey) {
  const { status, headers } = response;
  const body = await response.text().catch(() => '');
  let detail = '';
  if (/^\s*</.test(body) || headers.get('content-type')?.includes('text/html')) {
    detail = body.match(/<(?:title|h1)\b[^>]*>([^<]+)</i)?.[1] ?? '';
  } else {
    try {
      const data = JSON.parse(body);
      detail =
        [
          data?.message,
          data?.error?.message,
          data?.error,
          data?.detail,
          data?.errors?.[0]?.message,
          data?.title,
          data,
        ].find((value) => typeof value === 'string') ?? '';
    } catch {
      if (!/^\s*(?:\{|\[)/.test(body)) detail = body;
    }
  }
  const cloudflare =
    headers.has('cf-ray') ||
    /cloudflare/i.test(headers.get('server') || '') ||
    /cloudflare|cf-error-details/i.test(body);
  const reason = safeMessage(detail || response.statusText, apiKey).replace(/\s+/g, ' ');
  const message = [
    t('apiHttp', { status }),
    cloudflare && !/cloudflare/i.test(reason) ? 'Cloudflare' : '',
    status === 501 ? t('notImplemented') : '',
    reason,
  ]
    .filter(Boolean)
    .join(' ');
  return new BoardHttpError(status, message);
}

/** Keep request diagnostics attached to the original exception without changing cancellation behavior.
 * @type {WeakMap<Error,string>} - Redacted context retained only while the exception is live.
 */
const requestDetails = new WeakMap();

/** Recognize temporary request failures without masking malformed responses or access errors.
 * @param {unknown} error - Failure raised by a board request.
 * @returns {boolean} - Whether a compatible, previously exhausted count may be used.
 */
export function isTransientBoardError(error) {
  if (error instanceof BoardHttpError) return [408, 429, 500, 502, 503, 504].includes(error.status);
  return (
    error instanceof Error &&
    requestDetails.has(error) &&
    (error instanceof TypeError || error.name === 'TimeoutError' || error.name === 'NetworkError')
  );
}

/** Collect the stack and nested network errors without serializing arbitrary request objects.
 * @param {unknown} error - Browser exception or nested cause.
 * @param {string} apiKey - Credential to omit from the report.
 * @param {Set<object>} [seen] - Objects already visited in this chain.
 * @returns {string} Multiline diagnostic with source locations and available network codes.
 */
function describeFailure(error, apiKey, seen = new Set()) {
  if (!error || typeof error !== 'object') return safeMessage(String(error), apiKey);
  if (seen.has(error)) return '';
  seen.add(error);
  const lines = [];
  if (error instanceof Error) {
    const summary = error.name + ' ' + error.message;
    const stack = error.stack || '';
    if (!stack.includes(error.message) || !stack.includes(error.name)) lines.push(summary);
    if (stack) lines.push(stack.replaceAll(location.origin + '/', '/'));
  }
  for (const [field, value] of Object.entries(error)) {
    if (
      /^(code|errno|syscall|status|statusText|reason|type|lineNumber|columnNumber)$/i.test(field) ||
      (!(error instanceof Error) && /^(name|message)$/.test(field))
    ) {
      if (typeof value === 'string' || typeof value === 'number') lines.push(field + ' = ' + value);
    }
  }
  if (error instanceof DOMException) lines.push('code = ' + error.code);
  if ('cause' in error && error.cause !== undefined)
    lines.push('cause → ' + describeFailure(error.cause, apiKey, seen));
  if (error instanceof AggregateError)
    for (const nested of error.errors) lines.push(describeFailure(nested, apiKey, seen));
  return safeMessage(lines.join('\n'), apiKey);
}

/** Format the localized summary and optional technical report for board error panels.
 * @param {unknown} error - Request or validation exception.
 * @param {string} apiKey - Board key excluded from diagnostic text.
 * @returns {string} Summary followed by the report separated by a blank line when available.
 */
export function boardErrorMessage(error, apiKey) {
  const summary = errorSummary(error, apiKey);
  const details = error instanceof Error ? requestDetails.get(error) : undefined;
  return details ? summary.replace(/\s+/g, ' ').slice(0, 300) + '\n\n' + details : summary;
}

/** Explain request failures using only the status and diagnostics available to the page.
 * @param {unknown} error - Caught request or parsing failure.
 * @param {string} apiKey - Board key to exclude from unknown messages.
 * @returns {string} Localized explanation or a sanitized original message.
 */
function errorSummary(error, apiKey) {
  if (error instanceof BoardHttpError || error instanceof BoardResponseError) return error.message;
  if (error instanceof Error) {
    if (error.name === 'TimeoutError') return t('requestTimeout');
    if (error.name === 'AbortError') return t('requestCancelled');
    if (error instanceof SyntaxError) return t('invalidResponse');
    if (error instanceof TypeError && /fetch|NetworkError|Load failed/i.test(error.message)) {
      const detail = navigator.onLine === false ? t('offline') : t('networkFailure');
      return [detail, safeMessage(error.message, apiKey)].filter(Boolean).join(' ');
    }
  }
  return (
    safeMessage(
      error instanceof Error ? error.message : typeof error === 'string' ? error : '',
      apiKey,
    ) || t('galleryFailure')
  );
}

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
  const url = new URL('/api/v1/json/' + endpoint, booruUrl);
  url.search = queryParams;

  const started = performance.now();
  let response;
  try {
    response = await fetch(url, signal ? { signal } : {});
    if (!response.ok) throw await httpError(response, apiKey);
    return await response.json();
  } catch (error) {
    if (error instanceof Error) {
      const lines = [
        'GET ' + url.origin + url.pathname,
        Math.round(performance.now() - started) + ' ms · navigator.onLine = ' + navigator.onLine,
      ];
      if (response) {
        lines.push('HTTP ' + response.status + ' ' + safeMessage(response.statusText, apiKey));
        for (const name of ['content-type', 'server', 'cf-ray', 'retry-after', 'x-request-id']) {
          const value = response.headers.get(name);
          if (value) lines.push(name + ' = ' + safeMessage(value, apiKey));
        }
      }
      lines.push(describeFailure(error, apiKey));
      requestDetails.set(error, lines.join('\n'));
    }
    throw error;
  }
};
