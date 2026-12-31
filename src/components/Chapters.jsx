// Chapter navigation on long pages (03 §2.6; 02 §9.1, M6). Owner: the design-system builder.
//
//   <Chapters items={[{ id: 'overview', label: 'Overview' }, { id: 'order', label: 'Buy' }, ...]}
//             words={{ label: 'Chapters', button: 'Chapter: {name}. Show all chapters' }} />
//     /adapter only, placed right after the hero. From 1024 px it renders the sticky chapter row under the
//     header (.chapbar--links), the current chapter by weight with aria-current="location". Below 1024 px it
//     renders nothing itself: it registers the chapters, and once the hero has left the view the header shows
//     the current chapter's name as a button that opens the chapter list (a sheet). A chapter is current once
//     its top has passed 40% of the viewport; a section without a chapter keeps the chapter before it.
//     items: { id (the section's id), label, short (an optional shorter name for the phone header) }. Items
//     whose section is hidden (an unconfirmed chapter) should not be passed.
//     words: the list's name and the button's accessible name, with {name}; site words chrome.chapters and
//     chrome.chapter replace them once the foundation adds them (request design-system-000).
//
//   <OnThisPage items={[{ id: 'start', label: 'Quick start' }, ...]} label={site.chrome.onThisPage} />
//     /guide, /obd2, /how-it-works, /privacy and the legal pages: a list of the page's sections. Sticky beside
//     the text from 1024 px (the page puts it in its own column), at the top of the page on phones, not sticky.
import { useEffect, useId } from 'react';
import { Link } from '../router/index.jsx';
import { usePage } from '../lib/page.js';
import { useWords } from '../content/index.js';
import { useViewValue, setChapters } from '../lib/view.js';

export function Chapters({ items, words }) {
  const { path } = usePage();
  const site = useWords('site');
  const current = useViewValue((s) => s.chapter) ?? items[0]?.id;
  const key = items.map((i) => `${i.id}:${i.label}:${i.short ?? ''}`).join('|');
  const label = site.chrome.chapters ?? words?.label;
  const button = site.chrome.chapter ?? words?.button;

  useEffect(() => {
    setChapters(items, { label, button });
    return () => setChapters(null);
  }, [key, label, button]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <nav className="chapbar chapbar--links raised" aria-label={label}>
      <div className="chapbar__in">
        {items.map((c) => (
          <Link
            key={c.id}
            className="chapbar__link"
            to={`${path}#${c.id}`}
            data-label={c.label}
            aria-current={c.id === current ? 'location' : undefined}
          >
            {c.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function OnThisPage({ items, label, className }) {
  const { path } = usePage();
  const id = useId();
  if (!items?.length) return null;
  return (
    <nav className={['onpage', className].filter(Boolean).join(' ')} aria-labelledby={id}>
      <h2 className="onpage__h" id={id}>{label}</h2>
      <ul className="onpage__list" role="list">
        {items.map((it) => (
          <li key={it.id}>
            <Link className="onpage__link" to={`${path}#${it.id}`}>{it.label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
