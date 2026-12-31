// The status family (ruling C55; plan 3.5): the only way to show that something is missing or not there yet.
// Owner: SYS. Every word comes from the page: a heading of at most 8 words, one line of at most 20 and one
// action. "Soon" or "coming" only with a date or an action; with neither, the page hides the element
// (ruling 16 stands). Never a placeholder, brackets, an invented value or "will be listed here".
//
//   <Tag tone="none">Not confirmed</Tag>          a dot and a word, inline (the same element as Rows' <Status>)
//   <Panel heading={w.contact.heading} line={w.contact.line}
//     action={<Link className="link link--standalone" to="/community">{w.contact.action}</Link>} />
//   <Page heading={...} line={...} action={...} />   the panel at page scale: its heading is the page's H1
//
// Panel and Page props: heading, line, action (one node: a Link, a ButtonLink or an <a>); tone, the dot before
// the heading: 'ok' | 'warn' | 'bad' | 'none' (hollow, the default: not set, not there yet); id (the
// heading's id); swap (a key: when it changes after the first render, the panel mounts anew and fades in over
// --dur-swap; instant under reduced motion); className; children (after the action).
// Panel only: as (the heading element, 'h2' by default, at subhead size); marks (the kit's corner marks
// around it: "look here", one set per view). Page only: surface (a surface class for its section).
// - It sits on its section's surface: no fill and no card. The dot uses the roles, so on paper and mist it
//   takes the ink colours (plan 3.1 rule 2).
// - The page holds the height (min-block-size in its own CSS), so a swap never moves the layout.
import { useSwap } from '../lib/swap.js';
import { Status as Tag, StateHeading } from './Rows.jsx';

export { Tag };

export function Panel({ heading, line, action, tone = 'none', as = 'h2', id, marks = false, swap, className, children }) {
  const fade = useSwap(swap);
  return (
    <div key={swap} className={['panel flow', marks && 'marks', fade, className].filter(Boolean).join(' ')}>
      <StateHeading as={as} id={id} tone={tone} className={as === 'h1' ? 't-page' : 't-sub'}>{heading}</StateHeading>
      {line ? <p className="panel__line u-t2">{line}</p> : null}
      {action ? <p className="panel__act">{action}</p> : null}
      {children}
    </div>
  );
}

export function Page({ heading, line, action, tone, id = 'page-h', surface, swap, className, children }) {
  return (
    <section className={[surface, 'sec sec--end', className].filter(Boolean).join(' ')} aria-labelledby={id}>
      <div className="wrap wrap--read">
        <Panel as="h1" id={id} heading={heading} line={line} action={action} tone={tone} swap={swap}>{children}</Panel>
      </div>
    </section>
  );
}
