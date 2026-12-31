// A page that its builder has not written yet (Phase 4 foundation skeleton). It renders the page's one
// H1 (the page's name from site words) and the file that replaces it, then any children (Home and
// /adapter pass the buy module and the demo teaser, so their contracts are exercised from day one).
// Page builders delete their use of it; nothing else depends on it.
import { useWords } from '../content/index.js';
import { usePage } from '../lib/page.js';

export function Placeholder({ children }) {
  const { route } = usePage();
  const site = useWords('site');
  return (
    <>
      <section className="ph sec sec--end" aria-labelledby="ph-h">
        <div className="wrap">
          <h1 className="ph__h" id="ph-h">{site.pages[route.id] ?? route.id}</h1>
          <p className="ph__file"><code>src/pages/{route.page}.jsx</code></p>
        </div>
      </section>
      {children}
    </>
  );
}
