// /iphone: BYKI for iPhone, the tester programme (the owner, 1 January 2027, item 11). Shape: 07 §6.2.
// The owner: "BYKI is not yet fully ready for public iOS release, but we do not want to exclude iPhone users.
// Instead, let iOS users register their interest as testers." So the page says the iPhone app is getting ready for
// the App Store (never "not supported", never a date: ruling C37), invites iPhone users to join, and sends Android
// users to the app as usual. The form (src/pages/Iphone.jsx) sends the name, email and phone to api/ios-testers.js,
// which saves them in the owner's Google Sheet; the checks are src/lib/tester.js, the order form's rules.
// The share card is the App page's (public/og/en/app.jpg), so ogAlt describes that card.
export default {
  meta: {
    title: 'BYKI for iPhone: join the tester programme | BYKI',
    description: 'The BYKI app for iPhone is almost ready for the App Store. Join the tester programme to try it early and help us make it even better.',
    ogAlt: 'BYKI. The free BYKI app for your car. Bykie, the BYKI mascot, lit in green.',
    updated: '2027-01-01',
  },

  // The head: what is true now (the app is in testing, almost ready), then the invitation.
  head: {
    title: 'BYKI for iPhone is almost here',
    lead: 'We are putting the finishing touches on the BYKI app for iPhone before it goes to the App Store. Join our testers to try it early and help us make it even better.',
  },

  // The form: the owner's three fields and his button, "Join as a Tester" (in the site's sentence case).
  form: {
    title: 'Join the tester programme',
    name: 'Full name',
    email: 'Email address',
    emailHint: 'Your tester invite is sent here',
    phone: 'Phone number',
    phoneHint: 'For example 012 345 6789',
    submit: 'Join as a tester',
    sending: 'Sending…',
    note: 'We use these details only for the tester programme: to send your invite and keep you posted about the iPhone app. See our [privacy policy](/privacy).',
    noscript: 'This form needs JavaScript. Turn it on in your browser to join.',
  },

  // The first wrong field is named as the order form names it (src/lib/tester.js uses the order form's rules).
  errors: {
    heading: 'Check these details',
    name: 'Enter your full name.',
    email: 'Enter an email address like name@example.com.',
    phone: 'Enter a Malaysian phone number, for example 012 345 6789.',
    // Anything but a saved row (the sheet not set up, Google not answering, no network): never a success.
    send: {
      heading: 'Your details were not saved',
      text: 'Sorry, something went wrong. Please try again in a moment.',
    },
    help: 'Still not working?',
    whatsapp: 'Message us on WhatsApp',
    whatsappText: 'Hi BYKI, I would like to join the iPhone tester programme.',
  },

  // After the sheet has the row: added, or already there (the same email or phone signed up before).
  done: {
    added: {
      title: 'You are on the list',
      text: 'Thank you, {name}. We will email your tester invite to {email} as soon as it is ready.',
    },
    duplicate: {
      title: 'You are already on the list',
      text: 'We already have your details, so there is nothing more to do. We will email your tester invite as soon as it is ready.',
    },
  },

  next: {
    title: 'What happens next',
    steps: [
      { title: 'We email your invite', text: 'When your invite is ready, we send it to the email address you gave us.' },
      { title: 'You try the iPhone app', text: 'Use the BYKI app on your iPhone before it reaches the App Store.' },
      { title: 'You tell us what you think', text: 'Your feedback helps us polish the app for everyone.' },
    ],
  },

  // Android users follow the usual journey: no sign-up (the owner: "without confusion").
  android: {
    title: 'On an Android phone?',
    text: 'No need to sign up: the BYKI app works with {fact:app.platforms}. [See how to get it](/app).',
  },
};
