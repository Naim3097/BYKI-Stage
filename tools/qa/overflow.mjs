// QA: horizontal overflow (07 §13.2; brief §5.4) on every page in both languages, at every width
// (320, 360, 390, 412, 768, 1024, 1280, 1440 and 1920 px), plus the 404.
//
// Fails on:
// - a document wider than the viewport;
// - any element whose visible part reaches past the left or right edge (only the outermost such element is
//   reported; clipping by an ancestor other than <html> and <body> counts, so an image cropped inside its
//   frame is fine, while overflow hidden on <body> does not hide the problem);
// - text clipped by overflow: hidden or clip (the element overflows and a line of text lies outside it).
// Visually hidden text (the .u-sr pattern) is left out.
import { isMain, standalone } from './lib/context.mjs';
import { openPage, settle, evalWith, pool } from './lib/browser.mjs';
import { WIDTHS } from './config.mjs';

/** Runs in the page: what overflows at this width. */
export function measureOverflow(qa) {
  const de = document.documentElement;
  const vw = de.clientWidth;
  const docWidth = Math.max(de.scrollWidth, document.body ? document.body.scrollWidth : 0);
  const out = { vw, docWidth, docOverflow: docWidth > vw + 1, past: [], clipped: [] };
  if (!document.body) return out;
  const skipTags = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT', 'BR', 'WBR', 'HEAD']);
  const offenders = new Set();
  const all = Array.from(document.body.querySelectorAll('*'));
  const htmlClips = getComputedStyle(de).overflowX !== 'visible';
  const bodyClips = getComputedStyle(document.body).overflowX !== 'visible';

  for (const el of all) {
    if (skipTags.has(el.tagName) || !el.getClientRects().length) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    if (r.right <= vw + 1 && r.left >= -1) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || qa.visuallyHidden(el)) continue;
    let under = false;
    for (let a = el.parentElement; a; a = a.parentElement) if (offenders.has(a)) { under = true; break; }
    if (under) continue;
    let left = r.left;
    let right = r.right;
    for (let a = el.parentElement; a && a !== de && a !== document.body; a = a.parentElement) {
      const acs = getComputedStyle(a);
      if (acs.overflowX !== 'visible') {
        const ar = a.getBoundingClientRect();
        left = Math.max(left, ar.left);
        right = Math.min(right, ar.right);
      }
      if (acs.position === 'fixed') break;
    }
    if (right > vw + 1 || left < -1) {
      offenders.add(el);
      out.past.push({
        el: qa.path(el),
        left: Math.round(r.left),
        right: Math.round(r.right),
        text: qa.excerpt(el, 40),
        hiddenByPage: htmlClips || bodyClips,
      });
      if (out.past.length >= 10) break;
    }
  }

  for (const el of all) {
    if (skipTags.has(el.tagName)) continue;
    const cs = getComputedStyle(el);
    const clipX = cs.overflowX === 'hidden' || cs.overflowX === 'clip';
    const clipY = cs.overflowY === 'hidden' || cs.overflowY === 'clip';
    if (!clipX && !clipY) continue;
    if (!el.getClientRects().length || qa.visuallyHidden(el)) continue;
    const overX = clipX && el.scrollWidth > el.clientWidth + 1;
    const overY = clipY && el.scrollHeight > el.clientHeight + 1;
    if (!overX && !overY) continue;
    const er = el.getBoundingClientRect();
    const box = {
      left: er.left + parseFloat(cs.borderLeftWidth),
      right: er.right - parseFloat(cs.borderRightWidth),
      top: er.top + parseFloat(cs.borderTopWidth),
      bottom: er.bottom - parseFloat(cs.borderBottomWidth),
    };
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let hit = null;
    for (let n = walker.nextNode(); n && !hit; n = walker.nextNode()) {
      if (!n.textContent.trim()) continue;
      const p = n.parentElement;
      if (!p || !qa.rendered(p) || qa.visuallyHidden(p)) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const rr of range.getClientRects()) {
        if (rr.width < 1 || rr.height < 1) continue;
        const outX = overX && (rr.right > box.right + 1 || rr.left < box.left - 1);
        const outY = overY && (rr.bottom > box.bottom + 1 || rr.top < box.top - 1);
        if (outX || outY) { hit = { text: qa.norm(n.textContent).slice(0, 50), axis: outX ? 'x' : 'y' }; break; }
      }
    }
    if (hit) {
      out.clipped.push({ el: qa.path(el), overflow: `${cs.overflowX}/${cs.overflowY}`, axis: hit.axis, text: hit.text, ellipsis: cs.textOverflow === 'ellipsis' });
      if (out.clipped.length >= 10) break;
    }
  }
  return out;
}

export async function run(ctx, result) {
  const widths = ctx.opts.widths ?? WIDTHS;
  const views = ctx.views();
  const jobs = views.flatMap((v) => widths.map((w) => ({ v, w })));
  const rows = await pool(jobs, ctx.opts.concurrency, async ({ v, w }) => {
    const o = await openPage(ctx, v.url, { width: w, waitUntil: 'load' });
    try {
      if (o.navError) {
        result.fail(v.url, `could not load: ${o.navError}`, undefined, w);
        return null;
      }
      await settle(o.page);
      const m = await evalWith(o.page, measureOverflow);
      if (m.docOverflow) result.fail(v.url, `the page is ${m.docWidth} px wide in a ${m.vw} px viewport`, { docWidth: m.docWidth }, w);
      for (const p of m.past) {
        result.fail(v.url, `${p.el} reaches ${p.left < -1 ? `x=${p.left}` : `x=${p.right}`} (viewport ${m.vw} px)${p.hiddenByPage ? '; overflow hidden on <html> or <body> hides the scroll bar, not the problem' : ''}`, p, w);
      }
      for (const c of m.clipped) {
        result.fail(v.url, `text clipped by overflow ${c.overflow}${c.ellipsis ? ' (ellipsis)' : ''}: ${c.el} "${c.text}"`, c, w);
      }
      return { url: v.url, width: w, docWidth: m.docWidth, vw: m.vw, past: m.past.length, clipped: m.clipped.length };
    } finally {
      await o.close();
    }
  });
  result.data = { widths, views: rows.filter(Boolean) };
  const bad = new Set(result.failures.map((f) => `${f.page} ${f.width}`));
  result.summary = `${jobs.length} page views (${views.length} pages x ${widths.length} widths); ${bad.size} with overflow or clipped text`;
}

if (isMain(import.meta.url)) standalone('overflow', run);
