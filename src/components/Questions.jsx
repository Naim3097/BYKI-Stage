// Questions (02 §9.13): native <details> and <summary> as hairline rows. Owner: the design-system builder.
//
//   <Questions items={[{ id: 'iphone', q: 'Is there an iPhone app?', a: <p>...</p>, open: true }, ...]} />
//
// The question at body size 600; a plus that becomes a minus (a state mark of two 1.5 px strokes, not an
// arrow); the answer in --t2. No accordion closes the others, and every answer is in the HTML for search
// and find-in-page. States: closed, open, hover (the question underlines), focus (ring on the summary).
export function Questions({ items, className }) {
  return (
    <div className={['faq', className].filter(Boolean).join(' ')}>
      {items.map((it, i) => (
        <details className="faq__item" id={it.id} open={it.open || undefined} key={it.id ?? i}>
          <summary className="faq__q">
            <span>{it.q}</span>
            <span className="faq__mark" aria-hidden="true" />
          </summary>
          <div className="faq__a">{typeof it.a === 'string' ? <p>{it.a}</p> : it.a}</div>
        </details>
      ))}
    </div>
  );
}
