// Hairline rows, status and the limit (02 §9.7, §9.20). Owner: the design-system builder.
// Lists are rows, never card grids (decision 2). Status is a small dot plus a word; a hollow ring means not
// checked, not read or not supported. A limit is a hollow ring and one sentence at body size in --t1.
//
//   <Rows scan labelledBy="get-h">                        <ul class="rows" role="list">; scan plays M3 once
//     <Row title="Cooling" end="88 °C" dot="ok" />          title left, value or status right
//     <Row title="BYKI OBD" desc="A Bluetooth ..." />       --desc: a title and a description
//     <Row big title="ABS" end="Not read" dot="none" />     --big: big-word rows (a ledger)
//     <Row text>You see the total before you pay.</Row>     --text: a sentence row
//     <DotRow tone="ok">The engine and emissions ...</DotRow>   --dot: a sentence led by a status dot
//   </Rows>
//   <Status tone="warn">Pending</Status>                  a dot plus a word, inline
//   <Limit>{w.limit}</Limit>                              <p class="limit">
//   <StateHeading as="h1" tone="ok">Payment received</StateHeading>   a heading that is a state (order
//                                                          status, the checker's verdict): the dot hangs
// tone: 'ok' (resolved), 'warn' (attention), 'bad' (a fault), 'none' (hollow: not checked, not read).
// Dots are decorative (aria-hidden): the word always says the state.
import { useRef } from 'react';
import { useOnce } from '../lib/useMotion.js';

export function Dot({ tone }) {
  return <span className={tone ? `dot dot--${tone}` : 'dot'} aria-hidden="true" />;
}

export function Status({ tone, className, children }) {
  return <span className={['status', className].filter(Boolean).join(' ')}><Dot tone={tone} />{children}</span>;
}

export function Limit({ as: Tag = 'p', className, children, ...rest }) {
  return <Tag {...rest} className={['limit', className].filter(Boolean).join(' ')}>{children}</Tag>;
}

export function Rows({ as: Tag = 'ul', scan = false, labelledBy, className, children }) {
  const ref = useRef(null);
  useOnce(scan ? ref : NO_REF, 'scan');
  return (
    <Tag ref={ref} className={['rows', scan && 'u-scan', className].filter(Boolean).join(' ')} role="list" aria-labelledby={labelledBy}>
      {children}
    </Tag>
  );
}
const NO_REF = { current: null };

export function Row({ title, desc, end, dot, big = false, text = false, className, children }) {
  if (text) return <li className={['row', 'row--text', className].filter(Boolean).join(' ')}>{children}</li>;
  const cls = ['row', desc && 'row--desc', big && 'row--big', className].filter(Boolean).join(' ');
  const endEl = end !== undefined && end !== null ? (
    <span className="row__end">{dot ? <Dot tone={dot} /> : null}{end}</span>
  ) : null;
  if (desc) {
    return (
      <li className={cls}>
        <div className="row__main">
          <span className="row__title">{title}</span>
          <span className="row__desc">{desc}</span>
        </div>
        {endEl}
        {children}
      </li>
    );
  }
  return (
    <li className={cls}>
      <span className="row__title">{title}</span>
      {endEl}
      {children}
    </li>
  );
}

export function DotRow({ tone, className, children }) {
  return (
    <li className={['row', 'row--dot', className].filter(Boolean).join(' ')}>
      <Dot tone={tone} />
      <span>{children}</span>
    </li>
  );
}

export function StateHeading({ as: Tag = 'h1', tone, className, children, ...rest }) {
  return (
    <Tag {...rest} className={['stateh', className].filter(Boolean).join(' ')}>
      <Dot tone={tone} />
      <span>{children}</span>
    </Tag>
  );
}
