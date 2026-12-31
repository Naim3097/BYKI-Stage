// Pictures (07 §9.3). `image` (and `narrow`, for phones) is the module tools/images.mjs writes:
//   { width, height, avif: [[w, url], ...], webp: [[w, url], ...], fallback }
// It renders AVIF then WebP sources (narrow first, for max-width 767px) and an <img> with width, height
// and alt. `priority` (at most once per page) loads it eagerly with fetchpriority="high" and registers the
// LCP preload with HeadCollector, which only the server render provides (src/entry-server.jsx).
// `caption` wraps it in figure.pic. Device pictures carry none while src/data/media.js has provisional false
// (ruling 18); site words media.deviceCaption is the caption only if it is set back to true.
import { createContext, useContext } from 'react';

const HeadContext = createContext(null);

/** Server only: collects what components tell the head. `collector` is { preloads: [], priority: 0 }. */
export function HeadCollector({ collector, children }) {
  return <HeadContext.Provider value={collector}>{children}</HeadContext.Provider>;
}

const srcset = (list) => (list ?? []).map(([w, url]) => `${url} ${w}w`).join(', ');

function register(collector, image, narrow, sizes) {
  collector.priority += 1;
  if (collector.priority > 1 && import.meta.env?.DEV) console.warn('<Picture priority> is allowed once per page');
  if (narrow?.avif?.length) {
    collector.preloads.push({ type: 'image/avif', imagesrcset: srcset(narrow.avif), imagesizes: sizes, media: '(max-width: 767px)' });
    collector.preloads.push({ type: 'image/avif', imagesrcset: srcset(image.avif), imagesizes: sizes, media: '(min-width: 768px)' });
  } else if (image.avif?.length) {
    collector.preloads.push({ type: 'image/avif', imagesrcset: srcset(image.avif), imagesizes: sizes });
  }
}

export function Picture({ image, narrow, alt, sizes = '100vw', priority = false, caption, className, imgClassName }) {
  const collector = useContext(HeadContext);
  if (typeof alt !== 'string') throw new Error('<Picture> needs alt: describe the picture, or "" when it is decorative');
  if (!image) return null; // not supplied yet (src/data/media.js): render nothing rather than a broken image
  if (priority && collector) register(collector, image, narrow, sizes);
  const picture = (
    <picture className={className}>
      {narrow?.avif?.length ? <source type="image/avif" media="(max-width: 767px)" srcSet={srcset(narrow.avif)} sizes={sizes} /> : null}
      {narrow?.webp?.length ? <source type="image/webp" media="(max-width: 767px)" srcSet={srcset(narrow.webp)} sizes={sizes} /> : null}
      {image.avif?.length ? <source type="image/avif" srcSet={srcset(image.avif)} sizes={sizes} /> : null}
      {image.webp?.length ? <source type="image/webp" srcSet={srcset(image.webp)} sizes={sizes} /> : null}
      <img
        className={imgClassName}
        src={image.fallback}
        width={image.width}
        height={image.height}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? undefined : 'async'}
        fetchpriority={priority ? 'high' : undefined}
      />
    </picture>
  );
  if (!caption) return picture;
  return (
    <figure className="pic">
      {picture}
      <figcaption className="pic__cap">{caption}</figcaption>
    </figure>
  );
}
