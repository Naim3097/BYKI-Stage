// Steps (02 §9.12): an ordered list read top to bottom, never three cards. Owner: the design-system builder.
//
//   <Steps items={[{ title: 'Plug in BYKI OBD', text: '...' }, ...]} />
//
// A large number in --t3 at head size (decorative: the list itself is ordered), the title at subhead size,
// a sentence in --t2, hairlines between.
export function Steps({ items, className }) {
  return (
    <ol className={['steps', className].filter(Boolean).join(' ')} role="list">
      {items.map((s, i) => (
        <li className="steps__item" key={s.id ?? i}>
          <span className="steps__n" aria-hidden="true">{i + 1}</span>
          <div>
            <p className="steps__title">{s.title}</p>
            {s.text ? <p className="steps__text">{s.text}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
