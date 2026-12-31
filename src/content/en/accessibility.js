// Words for the accessibility route (English). Owner: the page builder; meta by the foundation. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8).
// Meta source: 03 §6.2 (ruling C8). The text is content/legal/en/accessibility.md: a short statement from facts
// only (ruling C9), unpublished until a support contact is set and the owner approves it.
export default {
  meta: {
    title: 'Accessibility statement | BYKI',
    description: 'What the BYKI website does to meet WCAG 2.2 AA, what does not work well yet and how to report a problem.',
    ogAlt: 'BYKI. BYKI policies and terms.',
    updated: '2026-12-30',
  },
  // The head: H1 and lead.
  head: {
    h: 'Accessibility statement',
    lead: 'What we aim for, what does not work well yet and how to tell us about a problem.', // [new]
  },
};
