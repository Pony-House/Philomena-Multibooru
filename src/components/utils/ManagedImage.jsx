import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  workerMode,
  isImageMemoryEnabled,
  requestImage,
  subscribeImageMemory,
} from '../../services/imageMemory.js';

const transparentPixel =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/**
 * Native image attributes with an optional viewer placeholder.
 * @typedef {import('react').ComponentPropsWithoutRef<'img'> & {booruUrl?: string, blankWhileLoading?: boolean}} ImageProps - booruUrl identifies the source board for remote media. Set blankWhileLoading to hide the image until the shared loader supplies a URL.
 */

/**
 * Uses browser loading directly when image memory is disabled.
 * @param {ImageProps} props - Image attributes and placeholder preference.
 */
export function ManagedImage(props) {
  const enabled = useSyncExternalStore(subscribeImageMemory, () =>
    isImageMemoryEnabled(props.booruUrl),
  );
  const worker = useSyncExternalStore(subscribeImageMemory, workerMode);
  if (enabled) return <CachedImage key={String(worker)} {...props} />;
  const { booruUrl, blankWhileLoading, ...attributes } = props;
  return <img {...attributes} />;
}

/**
 * Releases the shared image when offscreen or unmounted.
 * @param {ImageProps} props - Image attributes and placeholder preference.
 */
function CachedImage({ booruUrl, src, loading, blankWhileLoading, ...props }) {
  const ref = useRef(
    /** Visibility target. @type {HTMLImageElement|null} - Image element tracked by the observer. */ (
      null
    ),
  );
  const [visible, setVisible] = useState(loading !== 'lazy');
  const [image, setImage] = useState(
    /** Resolved media. @type {{src:string,url:string}|null} - Original source paired with its display URL. */ (
      null
    ),
  );

  useEffect(() => {
    if (loading !== 'lazy' || !ref.current || !window.IntersectionObserver) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      rootMargin: '200px',
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [loading]);

  useEffect(() => {
    setImage(null);
    if (visible && src) return requestImage(src, booruUrl, (url) => setImage({ src, url }));
  }, [visible, src, booruUrl]);

  const url = visible && image?.src === src ? image?.url : undefined;
  // Keep placeholder events separate from the viewer's real load event.
  if (blankWhileLoading && visible && !url) {
    return <img key="blank" style={props.style} src={transparentPixel} alt="" />;
  }
  return <img {...props} ref={ref} src={url} />;
}
