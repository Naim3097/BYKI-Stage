// MessageCard: the demo's Ask a mechanic message as one card (src/content/en/demo.js, screens.ask; plan 3.5
// "App showcase", rulings C52, C53; R1+). Owner: SYS. Contract: contracts.md §14.11.
//
//   <MessageCard words={w.band.card} />
//   // home.js band.card: { title: 'Ask a mechanic', rows: [['To', 'A mechanic'], ['With', 'This check']],
//   //   question: 'Sample question', text: 'The engine shakes when I stop at a light. What should I check?',
//   //   note: 'BYKI opens WhatsApp with this message. You press Send there.' }
//
// - words: the page's own words (C50 trim T3): never useWords('demo'), which would pull the 23.8 KB demo words
//   onto the page. A missing (null) string leaves its line out.
// - One per page. It sends nothing and has no control: it shows what the app writes.
// - Look (showcase.css): a paper card (the .paper roles: black words, ink rows) with a soft neutral shadow, so
//   it reads on the band's bright half and where it crosses into the next section (C59: the page sets the
//   offset). No blur, no glass, no tilt in R1+.
import '../styles/showcase.css';

export function MessageCard({ words: w, className }) {
  if (!w) return null;
  return (
    <div className={['msg', 'paper', className].filter(Boolean).join(' ')}>
      {w.title ? <p className="msg__title">{w.title}</p> : null}
      {w.rows?.length ? (
        <dl className="msg__rows">
          {w.rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
      ) : null}
      {w.question ? <p className="msg__q">{w.question}</p> : null}
      {w.text ? <p className="msg__text">{w.text}</p> : null}
      {w.note ? <p className="msg__note">{w.note}</p> : null}
    </div>
  );
}
