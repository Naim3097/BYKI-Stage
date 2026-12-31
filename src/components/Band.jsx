// The band (02 §7.4, §9.18; kit p16): the page's one gradient, with one job. Owner: the design-system builder.
//
//   <Band line="Know before you go." lineLang="en">
//     <h2 className="t-sub">Take the same information to your mechanic</h2>
//     <p>...</p>
//     <p><Link className="link link--standalone" to="/app#ask">More about Ask a mechanic</Link></p>
//   </Band>
//
// Props: line (the large line), lineAs ('p' by default; 'h2' or 'h1' when the line is the heading, as on the
// paid and shipped order states), lineId, lineLang, long (a sentence rather than a few words: headline size,
// wider measure), id, className (the page may add its own, e.g. st-band), aside (R1+), children (the body words),
// and any data-* attribute: data-from="paper" (or another surface) when the section above has a different surface,
// so its colour fades out over the gradient's top (rule T3; components.css).
// - Below 768 px only .band__light (the line, after 12rem of light) sits on the gradient; the body follows on
//   the parent surface with its roles. From 768 px the whole band is the gradient and the words start at the
//   middle of the layout, so every text box sits where white text keeps its contrast (gradient t >= 0.40).
// - aside (R1+, ruling C52; contracts.md §14.11): one composition on the bright half, a MessageCard (R1+) or,
//   from R2, one phone or a phone with one HTML twin. Then the band is one gradient at every width (.band--aside,
//   rules in showcase.css): from 768 px the aside fills the left half, at the bottom, and the line and words keep
//   their place in the right half; below 768 px the aside comes first, in the light, and the line and words
//   follow lower down, 3rem in from the margin, because white body text needs t >= 0.40 and on a phone only the
//   band's lower part gives it (above the aside the words would start at t 0.25 to 0.38; after it, indented, at
//   0.41 to 0.43, measured at 360 to 767 px). The DOM keeps line, words, then aside. Absent, nothing changes.
// - Never: a panel on the dark half, black text on the gradient, a second band on the page, a band in a closed
//   buy state or behind the buy module. Buttons on the band sit below the paragraph (02 §9.16), never on phones'
//   light. In development a second band on the page logs an error.
import { useEffect } from 'react';

export function Band({ line, lineAs: Line = 'p', lineId, lineLang, long = false, id, className, labelledBy, aside, children, ...rest }) {
  useEffect(() => {
    if (import.meta.env?.DEV && document.querySelectorAll('.band').length > 1) {
      console.error('<Band>: a page has at most one band (02 §7.4)');
    }
  }, []);
  const words = children ? <div className="band__words">{children}</div> : null;
  return (
    <section {...rest} className={['band', aside && 'band--aside', className].filter(Boolean).join(' ')} id={id} aria-labelledby={labelledBy}>
      <div className="band__light">
        <div className="wrap">
          <Line className={['band__line', long && 'band__line--long'].filter(Boolean).join(' ')} id={lineId} lang={lineLang}>{line}</Line>
          {aside && words}
          {aside && <div className="band__aside">{aside}</div>}
        </div>
      </div>
      {!aside && words && (
        <div className="band__body">
          <div className="wrap">{words}</div>
        </div>
      )}
    </section>
  );
}
