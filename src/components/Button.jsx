// Buttons and actions (02 §9.15; kit p20). Owner: the design-system builder.
//
//   <ButtonLink to="/compatibility">Check compatibility</ButtonLink>               primary pill, a site link
//   <ButtonLink to="/demo" variant="secondary">Try the demo</ButtonLink>           outline pill
//   <Button onClick={pay} busy={paying} busyLabel={w.pay.busy}>Pay RM89</Button>   a <button>
//   <Button disabled reason={w.why}>Buy BYKI OBD</Button>                          disabled, its reason beside it
//   <ButtonLink to="/compatibility" yieldTo>...</ButtonLink>                       primary until an earlier
//                                                                                  primary is in view (02 §12.3)
//   <Actions stack>...</Actions>                                                   a row of pills (stacked full
//                                                                                  width below 480 px with stack)
// Props: variant 'primary' (default) | 'secondary'; size 'sm' (44 px, header and demo Back and Next);
// wide (full width); className; any other attribute goes to the element.
// Rules:
// - Pills are for buttons only. One primary per view: a primary carries data-primary, which the header and
//   the next-action bar read (src/lib/view.js). A second primary in the same view uses yieldTo, or is
//   written as secondary.
// - Busy: the label becomes the busy words, aria-busy="true", further taps are ignored, the size stays.
// - Disabled: native disabled on <button>; a link becomes aria-disabled with no href. Give the reason.
// - Hover and press change instantly (no transition). The focus ring is the surface's (02 §9.16).
import { forwardRef, useId, useRef } from 'react';
import { localize, navigate, warm, useLocation } from '../router/index.jsx';
import { splitPath } from '../i18n/index.js';
import { useViewValue } from '../lib/view.js';

function classes({ variant, size, wide, className }) {
  return ['btn', `btn--${variant}`, size === 'sm' && 'btn--sm', wide && 'btn--wide', className].filter(Boolean).join(' ');
}

/** True while this [data-yield] element follows an earlier primary in view. */
function useYielding(ref, on) {
  return useViewValue((s) => Boolean(on && ref.current && s.yielding.has(ref.current)));
}

function Reason({ id, children }) {
  return <span className="btn__why" id={id}>{children}</span>;
}

const plainClick = (e, rest) => !(e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey
  || e.shiftKey || e.altKey || rest.target || rest.download);

/** The router's Link with a ref (useYielding needs the element): a site path, in the page's language. */
const SiteLink = forwardRef(function SiteLink({ to, onClick, onPointerEnter, onFocus, children, ...rest }, ref) {
  const loc = useLocation();
  const href = localize(to, splitPath(loc.pathname).lang);
  if (!href) {
    if (import.meta.env?.DEV) console.error(`<ButtonLink to="${to}">: only paths on this site are allowed`);
    return <a {...rest} ref={ref}>{children}</a>;
  }
  return (
    <a
      {...rest}
      ref={ref}
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (!plainClick(e, rest)) return;
        e.preventDefault();
        navigate(href);
      }}
      onPointerEnter={(e) => { onPointerEnter?.(e); warm(href); }}
      onFocus={(e) => { onFocus?.(e); warm(href); }}
    >
      {children}
    </a>
  );
});

export function Button({
  variant = 'primary', size, wide, busy = false, busyLabel, disabled = false, reason, yieldTo = false,
  type = 'button', className, onClick, children, ...rest
}) {
  const ref = useRef(null);
  const why = useId();
  const yielding = useYielding(ref, yieldTo);
  const v = yielding ? 'secondary' : variant;
  const button = (
    <button
      {...rest}
      ref={ref}
      type={type}
      className={classes({ variant: v, size, wide, className })}
      disabled={disabled || undefined}
      aria-busy={busy ? 'true' : undefined}
      aria-describedby={reason ? why : rest['aria-describedby']}
      data-primary={v === 'primary' && !disabled ? '' : undefined}
      data-yield={yieldTo ? '' : undefined}
      onClick={(e) => {
        if (busy) { e.preventDefault(); return; }
        onClick?.(e);
      }}
    >
      {busy && busyLabel ? busyLabel : children}
    </button>
  );
  if (!reason) return button;
  return <>{button}<Reason id={why}>{reason}</Reason></>;
}

export function ButtonLink({
  to, variant = 'primary', size, wide, disabled = false, reason, yieldTo = false, className, children, ...rest
}) {
  const ref = useRef(null);
  const why = useId();
  const yielding = useYielding(ref, yieldTo);
  const v = yielding ? 'secondary' : variant;
  const cls = classes({ variant: v, size, wide, className });
  const described = reason ? why : rest['aria-describedby'];
  const el = disabled ? (
    <a {...rest} ref={ref} className={cls} role="link" aria-disabled="true" aria-describedby={described}>{children}</a>
  ) : (
    <SiteLink
      {...rest}
      ref={ref}
      to={to}
      className={cls}
      aria-describedby={described}
      data-primary={v === 'primary' ? '' : undefined}
      data-yield={yieldTo ? '' : undefined}
    >
      {children}
    </SiteLink>
  );
  if (!reason) return el;
  return <>{el}<Reason id={why}>{reason}</Reason></>;
}

export function Actions({ stack = false, className, children }) {
  return <div className={['actions', stack && 'actions--stack', className].filter(Boolean).join(' ')}>{children}</div>;
}
