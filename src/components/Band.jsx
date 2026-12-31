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
// wider measure), id, className (the page may add its own, e.g. st-band), children (the body words).
// - Below 768 px only .band__light (the line, after 12rem of light) sits on the gradient; the body follows on
//   the parent surface with its roles. From 768 px the whole band is the gradient and the words start at the
//   middle of the layout, so every text box sits where white text keeps its contrast (gradient t >= 0.40).
// - Never: a panel on the gradient, black text on it, a second band on the page, a band in a closed buy
//   state or behind the buy module. Buttons on the band sit below the paragraph (02 §9.16), never on phones'
//   light. In development a second band on the page logs an error.
import { useEffect } from 'react';

export function Band({ line, lineAs: Line = 'p', lineId, lineLang, long = false, id, className, labelledBy, children }) {
  useEffect(() => {
    if (import.meta.env?.DEV && document.querySelectorAll('.band').length > 1) {
      console.error('<Band>: a page has at most one band (02 §7.4)');
    }
  }, []);
  return (
    <section className={['band', className].filter(Boolean).join(' ')} id={id} aria-labelledby={labelledBy}>
      <div className="band__light">
        <div className="wrap">
          <Line className={['band__line', long && 'band__line--long'].filter(Boolean).join(' ')} id={lineId} lang={lineLang}>{line}</Line>
        </div>
      </div>
      {children ? (
        <div className="band__body">
          <div className="wrap">
            <div className="band__words">{children}</div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
