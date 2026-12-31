// FloatChip: an HTML chip that repeats a value shown on the screen beside it, word for word, in the page's
// language (plan 3.5 "App showcase", ruling C53; R1+). Owner: SYS. Contract: contracts.md §14.11.
//
//   <FloatChip tone="ok">{w.hero.chip}</FloatChip>        // "Cooling 98 °C", from the page's words file
//
// - tone: 'ok', 'warn' or 'bad': the status dot, drawn by the global .dot. The chip carries .stage, so its dot
//   and words take the dark roles on every surface (its backing is always dark; MessageCard carries .paper the
//   same way): green #09C771 is 4.1:1 on the chip over mist, 9:1 on stage. Leave tone out for no dot. The dot is
//   written here rather than imported from Rows.jsx: an import would make the entry chunk export Dot, a few
//   bytes on every page.
// - children: the words, from the page's words file (never typed in a component). Read by screen readers.
// - At most 2 in the desktop Home hero and 1 anywhere else (C53). Static in R1+: no entrance, no parallax.
// - Look (showcase.css): white words on the --chip backing (black at 72%), solid --raised where transparency is
//   reduced; no backdrop-filter, never a pill (pills are buttons only). In a Hero aside it sits above the
//   picture's shade and sweep; the page places it.
import '../styles/showcase.css';

export function FloatChip({ tone, className, children }) {
  return (
    <p className={['chip', 'stage', className].filter(Boolean).join(' ')}>
      {tone ? <span className={`dot dot--${tone}`} aria-hidden="true" /> : null}
      {children}
    </p>
  );
}
