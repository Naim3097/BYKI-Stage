// The launch offer's order counter on /order (the owner, 1 January 2027, Order page item 3), inside the offer panel:
// "312 of 1,000 ordered", "688 left" and a thin bar. It shows only a real count from the payment service
// (src/commerce/launch-count.js) and renders nothing until one arrives, so the server render never has it.
// Rendered only by the Order page, so its words (order.js `counter`) and code stay off every other page.
import { fill } from '../lib/fill.js';
import { useLaunchCount, launchLimit, counterFigures } from './launch-count.js';

const number = (n) => n.toLocaleString('en-MY');

export function OrderCounter({ w }) {
  const count = useLaunchCount();
  const f = w ? counterFigures(count, launchLimit()) : null;
  if (!f) return null;
  return (
    <div className="offer__count" data-full={f.full ? '' : undefined}>
      <p className="offer__count-text">
        {f.full ? <strong>{w.full}</strong> : (
          <>
            <strong>{fill(w.ordered, { count: number(f.taken) })}</strong>
            <span className="offer__left">{fill(w.left, { left: number(f.left) })}</span>
          </>
        )}
      </p>
      {/* The bar repeats the words above it, so assistive technology reads only the words. A native progress
          element: its value sets the fill, with no style attribute (07 §4.8). */}
      <progress className="offer__bar" value={f.taken} max={f.taken + f.left} aria-hidden="true" />
    </div>
  );
}
