// Partner workshops with a page at /partner/<slug> and /ms/partner/<slug> (03 §1.2; ruling 20). Owner: the
// about-partner builder. src/routes.js reads it for the slugs that get a page, and src/pages/Partner.jsx for
// what the page shows. It ships to every visitor's browser with the router, so it holds plain public data only.
//
// Empty until a workshop gives its written permission (ruling 20). Until then the V10 slugs
// /partner/dseventeen and /partner/mna-dynamic-torque redirect to /about#workshops (vercel.json, 307) and every
// other slug is a 404. A partner page is noindex and never in the sitemap (src/route-table.js).
//
// One entry per workshop, added only with its written permission, and only once the owner has settled Q1 and Q12
// (03 §1.2; 03 §8). The permission itself is kept outside the repository, never here:
//   {
//     slug: 'workshop-name',     lower case letters, digits and single hyphens: the page is /partner/<slug>
//     permission: true,          true only while the workshop's written permission is on file; false hides the page
//     name: 'Workshop Name',     the workshop's name exactly as it approved it: the H1 and the breadcrumb
//     photo: null,               at most one photo, supplied by the workshop with permission and releases
//                                (06 §3.13): an images.mjs module, 3:2, 1200 px, at most 60 KB as AVIF; no
//                                identifiable people, no number plates, no third-party logos
//     alt: { en: '', ms: '' },   that photo's alt text, supplied with it, in both languages
//   }
// Never in an entry: an offer or a price (until Q1, a lawyer's approval and published promotion terms), opening
// hours, phone numbers, names of people (gate 11; D13) or anything that collects leads.
// When an entry is added for one of the V10 slugs, its redirect in vercel.json must go in the same change, or
// the redirect keeps answering first.
export const partners = [];
