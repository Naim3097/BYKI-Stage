// Words for /beta-review (English), the beta tester review: invited testers rate BYKI, write what worked and what
// did not, then can share their own words to Threads. Owner: R3 REVIEWS (owner item 8, 1 January 2027). Shape: 07
// §6.2 and docs/revamp/build/contracts.md. Rendered by src/pages/BetaReview.jsx.
// Source: the back-end developer's page (origin/main d6fdd95, src/content/en.js `review`), word for word, except:
// - form.stars was a function; it is the token {n} here, filled at run time (words files are plain data);
// - "(optional)" after a label comes from the site words (site.chrome.optional), as on every form of this site, so
//   form.car, form.name and form.media end before it; the label still reads "Your car (optional)";
// - his head.label ("Beta tester") was an eyebrow above the H1; paper page heads here have none (decision 2);
// - meta.description is lengthened to 70 to 155 characters (07 §6.5), and meta.ogAlt describes the home card the
//   page shares; [new] marks those lines and form.noscript.
// Plain data only. {n} is filled at run time. Lines marked [NR] in the Malay file need a native Malay speaker.
export default {
  meta: {
    title: 'Beta tester review | BYKI',
    description: 'Tell us honestly how BYKI worked for you, the good and the bad. This page is for invited BYKI beta testers.', // [new] his first sentence, lengthened
    ogAlt: 'BYKI. Kereta anda ada suara. (Your car has a voice.) A green light arrow on black.', // the home card
    updated: '2027-01-01',
  },

  head: {
    h: 'Your honest review',
    lead: 'Thank you for testing BYKI on the web and in the app. Tell us what you honestly think, the good and the bad. It takes about 2 minutes.',
  },

  form: {
    rating: 'Overall rating',
    stars: '{n} out of 5 stars', // each star's name for screen readers
    platforms: 'Which did you use? Pick all that apply.',
    platform: { web: 'Web', android: 'Android app', iphone: 'iPhone app' },
    car: 'Your car',
    carHint: 'Make, model and year, for example Perodua Myvi 2019',
    liked: 'What worked well?',
    improve: 'What did not work or was confusing?',
    name: 'Your name',
    media: 'Photos or videos',
    mediaHint: 'To share with your review on Threads: up to 20 files, videos up to 5 minutes. The files stay on your phone.',
    mediaAdd: 'Add photos or videos',
    mediaRemove: 'Remove',
    consent: 'BYKI may quote my review publicly, for example on its website or social media.',
    submit: 'Send review',
    sending: 'Sending…',
    noscript: 'Sending a review needs JavaScript. Turn it on in your browser, then open your invite link again.', // [new]
  },

  // One at a time, the first problem src/lib/review.js parseReview() finds, or the server's answer.
  errors: {
    rating: 'Pick a star rating.',
    platforms: 'Pick at least one: web, Android or iPhone.',
    car: 'The car name is too long.',
    liked: 'That answer is too long.',
    improve: 'That answer is too long.',
    name: 'The name is too long.',
    text: 'Write an answer to at least one question.',
    code: 'This invite link is not valid. Please use the link we sent you.',
    send: 'The review could not be sent. Please try again in a moment.',
    media: {
      tooMany: 'Threads allows up to 20 photos or videos in one post.',
      tooLong: 'Videos longer than 5 minutes cannot be posted on Threads.',
      wrongType: 'Only photos and videos can be attached.',
    },
  },

  // Opened without an invite code.
  noCode: {
    h: 'Invite link needed',
    text: 'This page is for BYKI beta testers only. Please open the full link we sent you.',
  },

  // After sending: thank you, and the tester's own words to share.
  done: {
    h: 'Thank you, review received',
    lead: 'Want to share it on Threads? These are your own words. You can edit the text before sharing.',
    field: 'Text for Threads',
    tooLong: 'Too long for one Threads post.',
    share: 'Share to Threads',
    copy: 'Copy text',
    copied: 'Copied',
    hint: 'Threads opens with this text filled in. Press Post there to publish it.',
    hintMedia: 'Your phone’s share menu opens: choose Threads. If the text is missing there, paste it: it has been copied.',
    noFiles: 'This browser cannot pass photos or videos to Threads. Open this page on your phone, or attach them yourself in Threads.',
  },

  // The post itself (src/lib/review.js buildShareText): its heading and the "could be better" label.
  share: {
    heading: 'My review of BYKI, the OBD2 car scanner:',
    improve: 'Could be better:',
  },
};
