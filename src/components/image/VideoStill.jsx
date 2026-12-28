import { useEffect, useRef, useState } from 'react';
import { ManagedImage } from '../utils/ManagedImage.jsx';
import { t } from '../../i18n.js';

/** Detect empty or black lead frames without keeping the pixel buffer.
 * @param {CanvasRenderingContext2D} context - Thumbnail-sized canvas.
 * @returns {boolean} Whether the frame has visible content.
 */
function visible(context) {
  const { width, height } = context.canvas;
  const pixels = context.getImageData(0, 0, width, height).data;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] > 16 && Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) > 16) return true;
  }
  return false;
}

/** Sample later frames only when the first frame is blank. Reuse the loaded cache blob.
 * @param {CanvasRenderingContext2D} context - Target for a decoded still.
 * @param {string} src - Display URL of the animated thumbnail.
 * @param {AbortSignal} signal - Cancel when the page or thumbnail mode changes.
 */
async function sample(context, src, signal) {
  if (typeof ImageDecoder === 'undefined') return;
  const response = await fetch(src, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!response.ok) return;
  const data = await response.arrayBuffer();
  signal.throwIfAborted();
  const decoder = new ImageDecoder({ data, type: 'image/gif' });
  const close = () => decoder.close();
  signal.addEventListener('abort', close, { once: true });
  try {
    await decoder.tracks.ready;
    const count = decoder.tracks.selectedTrack?.frameCount ?? 0;
    for (const index of new Set([Math.floor(count / 2), Math.floor(count / 4), count - 1])) {
      if (index <= 0) continue;
      const { image } = await decoder.decode({ frameIndex: index });
      try {
        context.clearRect(0, 0, context.canvas.width, context.canvas.height);
        context.drawImage(image, 0, 0, context.canvas.width, context.canvas.height);
        if (visible(context)) break;
      } finally {
        image.close();
      }
    }
  } finally {
    signal.removeEventListener('abort', close);
    close();
  }
}

/** Inputs shared by the lazy wrapper and the frame decoder.
 * @typedef {{src:string,board:string,alt:string}} StillProps - Animated thumbnail URL, board origin and accessible label.
 */
/** Keep the frame mounted offscreen while image memory is enabled.
 * @param {StillProps & {eager:boolean}} props - Thumbnail and whether to decode it even offscreen.
 */
export function VideoStill({ eager, ...props }) {
  const container = useRef(
    /** Visibility target. @type {HTMLSpanElement|null} - Card thumbnail viewport. */ (null),
  );
  const [near, setNear] = useState(!window.IntersectionObserver);
  useEffect(() => {
    const target = container.current;
    if (eager || !target || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), {
      rootMargin: '200px',
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [eager]);
  return (
    <span ref={container} className="d-block w-100 h-100">
      {(eager || near) && <FrozenFrame {...props} />}
    </span>
  );
}

/** Freeze a GIF into a PNG without fetching the original video.
 * @param {StillProps} props - Visible thumbnail and board identity.
 */
function FrozenFrame({ src, board, alt }) {
  const [still, setStill] = useState('');
  const canvas = useRef(
    /** Cross-origin fallback. @type {HTMLCanvasElement|null} - Static surface when pixel export is blocked. */ (
      null
    ),
  );
  const request = useRef(
    /** Pending frame decoding. @type {AbortController|null} - Active request. */ (null),
  );
  useEffect(() => () => request.current?.abort(), []);
  const fallback = src.replace(/\.gif(?=[?#]|$)/i, '.png');
  if (still === 'error')
    return (
      <span className="d-flex h-100 align-items-center justify-content-center text-white">
        <i className="fa-solid fa-film me-2" aria-hidden="true" />
        {t('video')}
      </span>
    );
  if (still && still !== 'canvas')
    return (
      <img
        src={still}
        alt={alt}
        className="w-100 h-100 object-fit-contain"
        onError={() => setStill('error')}
      />
    );
  return (
    <>
      <canvas
        ref={canvas}
        role="img"
        aria-label={alt}
        className="w-100 h-100 object-fit-contain"
        hidden={still !== 'canvas'}
      />
      {!still && (
        <ManagedImage
          booruUrl={board}
          src={src}
          alt=""
          className="w-100 h-100 invisible"
          onError={() => setStill(fallback === src ? 'error' : fallback)}
          onLoad={async (event) => {
            const image = event.currentTarget;
            const node = canvas.current;
            const context = node?.getContext('2d');
            if (!node || !context) return;
            request.current?.abort();
            const controller = new AbortController();
            request.current = controller;
            const scale = Math.min(1, 400 / Math.max(image.naturalWidth, image.naturalHeight));
            node.width = Math.max(1, Math.round(image.naturalWidth * scale));
            node.height = Math.max(1, Math.round(image.naturalHeight * scale));
            context.drawImage(image, 0, 0, node.width, node.height);
            try {
              let usable = visible(context);
              if (!usable) {
                await sample(context, image.currentSrc, controller.signal);
                usable = visible(context);
              }
              if (!controller.signal.aborted)
                setStill(usable || fallback === src ? node.toDataURL('image/png') : fallback);
            } catch {
              // A remote image without CORS can still be displayed on an unexported canvas.
              if (!controller.signal.aborted) setStill('canvas');
            }
          }}
        />
      )}
    </>
  );
}
