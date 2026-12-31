// Chapter, take, beat and ledger (02 §8.2, §8.3, §9.5), and the paper page head. Owner: the design-system
// builder. Layout only: every word comes from the page.
//
//   <Chapter id="why" surface="stage" take end labelledBy="why-h">...</Chapter>
//     A section: --section above (--take with `take`, for a take that follows its introduction), --section
//     below with `end` (the last section before the surface changes). surface: 'stage' | 'paper', and from
//     the refinement 'graphite' | 'mist' | 'forest' (ruling C44; plan 3.1 says which page uses which, and R1
//     core uses only the surfaces a page already has). 'raised' is for chrome only (C44), never a section.
//     Any data-* attribute passes through (data-aside on /adapter's #order, and so on).
//   <Take proof={<figure>...</figure>} flip middle>words</Take>
//     The proof (a real thing: the port drawing, the example check, the code card, the XL readout) on
//     columns 1 to 6, the words on 8 to 12 from 1024 px; `flip` puts the proof on the right (takes alternate
//     on the stage), the proof staying first in the DOM; `middle` centres them vertically.
//   <Beat reading={<Readout ... />}>sentence</Beat>     a short reading (1 to 4) beside a sentence (6 to 12)
//   <Ledger a={rows} b={rows} />                        two lists of rows side by side on paper (1 to 6, 8 to 12)
//   <PageHead title="Support" lead="..." read titleClassName="t-page" />
//                                                       a paper page head: the H1 and its lead, nothing above
//                                                       (no eyebrow); `read` narrows it to the reading column;
//                                                       `as` changes the heading level (the H1 by default);
//                                                       titleClassName puts a type role on the heading (t-page on
//                                                       reading pages, DIRECTION 1.3; the plain h1 is t-display)
export function Chapter({ surface, take = false, end = false, labelledBy, className, children, ...rest }) {
  const cls = [surface, take ? 'sec--take' : 'sec', end && 'sec--end', className].filter(Boolean).join(' ');
  return (
    <section {...rest} className={cls} aria-labelledby={labelledBy}>
      <div className="wrap">{children}</div>
    </section>
  );
}

export function Take({ proof, flip = false, middle = false, className, children }) {
  return (
    <div className={['grid', middle && 'grid--middle', className].filter(Boolean).join(' ')}>
      <div className={flip ? 'grid__proof grid__proof--end' : 'grid__proof'}>{proof}</div>
      <div className={flip ? 'grid__text grid__text--start flow' : 'grid__text flow'}>{children}</div>
    </div>
  );
}

export function Beat({ reading, className, children }) {
  return (
    <div className={['grid', 'grid--middle', className].filter(Boolean).join(' ')}>
      <div className="grid__ro">{reading}</div>
      <div className="grid__copy flow">{children}</div>
    </div>
  );
}

export function Ledger({ a, b, className }) {
  return (
    <div className={['grid', className].filter(Boolean).join(' ')}>
      <div className="grid__half-a">{a}</div>
      <div className="grid__half-b">{b}</div>
    </div>
  );
}

export function PageHead({ title, lead, read = false, as: H = 'h1', id, className, titleClassName, children }) {
  return (
    <div className={['head', className].filter(Boolean).join(' ')}>
      <div className={read ? 'wrap wrap--read' : 'wrap'}>
        <H id={id} className={titleClassName}>{title}</H>
        {lead ? <p className="head__lead t-lead">{lead}</p> : null}
        {children}
      </div>
    </div>
  );
}
