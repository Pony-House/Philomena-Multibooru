import { useEffect, useRef, useState } from 'react';
import { requestImage } from '../../services/imageMemory.js';

const transparentPixel =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/** @param {import('react').ComponentPropsWithoutRef<'img'> & {blankWhileLoading?: boolean}} props */
export function ManagedImage({ src, loading, blankWhileLoading, ...props }) {
  const ref = useRef(/** @type {HTMLImageElement|null} */ (null));
  const [visible, setVisible] = useState(loading !== 'lazy');
  const [image, setImage] = useState(/** @type {{src:string,url:string}|null} */ (null));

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
    if (visible && src) return requestImage(src, (url) => setImage({ src, url }));
  }, [visible, src]);

  const url = visible && image?.src === src ? image?.url : undefined;
  // Keep placeholder events separate from the viewer's real load event.
  if (blankWhileLoading && visible && !url) {
    return <img key="blank" style={props.style} src={transparentPixel} alt="" />;
  }
  return <img {...props} ref={ref} src={url} />;
}
