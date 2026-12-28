// The shapes a page is laid out in: its head, a band of two columns, a page to read with its parts at the side.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLocale } from '../i18n.jsx';
import { Label, Statement } from './kit.jsx';

/** The head of an inner page: where you are, what the page is, a sentence about it. */
export function PageHead({ label, title, lead, children, media }) {
  return (
    <section className={`page-head${media ? ' page-head--media' : ''}`}>
      <div className="wrap">
        <div className="copy">
          <Label>{label}</Label>
          <Statement as="h1" size="xl" point={title} />
          {lead && <p className="lead">{lead}</p>}
          {children}
        </div>
        {media}
      </div>
    </section>
  );
}

/** A band: what it is about on the left, the matter on the right. */
export function Band({ id, label, title, lead, children, aside, line = true }) {
  return (
    <section className={`section${line ? ' section--line' : ''}`} id={id}>
      <div className="wrap band">
        <div className="copy" data-reveal>
          {label && <Label>{label}</Label>}
          <Statement point={title} />
          {lead && <p className="lead">{lead}</p>}
          {aside}
        </div>
        <div className="band__main" data-reveal style={{ '--delay': '80ms' }}>{children}</div>
      </div>
    </section>
  );
}

/** A page to read: its parts listed at the side, the one being read marked. */
export function Doc({ parts, children }) {
  const { c } = useLocale();
  const [here, setHere] = useState(parts[0][0]);
  const ids = parts.map(([id]) => id).join(' ');

  useEffect(() => {
    const list = ids.split(' ');
    const on = () => {
      let now = list[0];
      for (const id of list) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 160) now = id;
      }
      setHere(now);
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, [ids]);

  return (
    <div className="wrap doc">
      <nav className="doc__nav" aria-label={c.site.onThisPage}>
        <Label>{c.site.onThisPage}</Label>
        {parts.map(([id, name]) => (
          <Link key={id} to={`#${id}`} className={id === here ? 'is-here' : undefined}
            aria-current={id === here ? 'location' : undefined}>{name}</Link>
        ))}
      </nav>
      <div className="doc__body">{children}</div>
    </div>
  );
}

/** One part of a page to read. */
export function Part({ id, title, children }) {
  return (
    <section className="doc__part" id={id} aria-labelledby={`${id}-title`}>
      <Statement id={`${id}-title`} size="m" point={title} />
      {children}
    </section>
  );
}
