import { useEffect, useRef, useState } from 'react';
import { requestImage } from '../../services/imageMemory.js';

/** @param {import('react').ComponentPropsWithoutRef<'img'>} props */
export function ManagedImage({ src, loading, ...props }) {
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

  return (
    <img {...props} ref={ref} src={visible && image && image.src === src ? image.url : undefined} />
  );
}
