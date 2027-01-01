// Tests for src/lib/review.js, the back-end developer's file (origin/main d6fdd95), kept byte for byte: the review's
// shape and every check parseReview() makes (the page and api/reviews.js both run it), the Threads text and link.
// The last tests tie it to this site: the page's words have a line for every answer, and the Threads host is allowed.
// Owner: R3 REVIEWS (owner item 8, 1 January 2027).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIMITS, MEDIA, PLATFORMS, buildShareText, charCount, parseReview, threadsIntentUrl } from './review.js';
import en from '../content/en/beta-review.js';
import ms from '../content/ms/beta-review.js';
import { externalHosts } from '../site.config.js';

const ok = { rating: 4, platforms: ['web'], liked: 'Clear readings.' };
const field = (input) => parseReview(input).field;
const x = (n, c = 'a') => c.repeat(n);
const WORDS = { heading: 'My review of BYKI, the OBD2 car scanner:', improve: 'Could be better:' };
const SITE = 'https://byki.example';

test('limits as the developer set them', () => {
  assert.deepEqual(PLATFORMS, ['web', 'android', 'iphone']);
  assert.deepEqual(LIMITS, { text: 1500, car: 80, name: 60, code: 64, threadsPost: 500 });
  assert.deepEqual(MEDIA, { maxFiles: 20, maxVideoSeconds: 300 });
});

test('parseReview: no object at all is a rating problem', () => {
  for (const input of [undefined, null, 'review', 5, true]) assert.deepEqual(parseReview(input), { ok: false, field: 'rating' });
  assert.equal(field([]), 'rating');
});

test('parseReview: rating is a whole number from 1 to 5', () => {
  for (const rating of [undefined, null, 0, 6, -1, 2.5, '3', NaN, Infinity]) assert.equal(field({ ...ok, rating }), 'rating', String(rating));
  for (const rating of [1, 2, 3, 4, 5]) assert.equal(parseReview({ ...ok, rating }).ok, true);
});

test('parseReview: platforms is a list of web, android and iphone, at least one, nothing else', () => {
  for (const platforms of [undefined, 'web', {}, [], ['tv'], ['web', 'tv'], ['Web']]) {
    assert.equal(field({ ...ok, platforms }), 'platforms', JSON.stringify(platforms));
  }
  // Kept in the fixed order, each once.
  assert.deepEqual(parseReview({ ...ok, platforms: ['iphone', 'web', 'iphone'] }).review.platforms, ['web', 'iphone']);
  assert.deepEqual(parseReview({ ...ok, platforms: ['android'] }).review.platforms, ['android']);
});

test('parseReview: car, answers and name have their limits, counted after trimming', () => {
  const cases = [['car', LIMITS.car], ['liked', LIMITS.text], ['improve', LIMITS.text], ['name', LIMITS.name]];
  for (const [key, max] of cases) {
    assert.equal(parseReview({ ...ok, [key]: x(max) }).ok, true, `${key} at ${max}`);
    assert.equal(parseReview({ ...ok, [key]: `  ${x(max)}\n ` }).ok, true, `${key} at ${max} with spaces`);
    assert.equal(field({ ...ok, [key]: x(max + 1) }), key, `${key} over ${max}`);
    assert.equal(field({ ...ok, [key]: 42 }), key, `${key} not text`);
    assert.equal(field({ ...ok, [key]: ['a'] }), key, `${key} a list`);
  }
});

test('parseReview: the first problem is named, in the order of the form', () => {
  const bad = { rating: 0, platforms: [], car: x(81), liked: x(1501), improve: x(1501), name: x(61) };
  assert.equal(field(bad), 'rating');
  assert.equal(field({ ...bad, rating: 3 }), 'platforms');
  assert.equal(field({ ...bad, rating: 3, platforms: ['web'] }), 'car');
  assert.equal(field({ ...bad, rating: 3, platforms: ['web'], car: '' }), 'liked');
  assert.equal(field({ ...bad, rating: 3, platforms: ['web'], car: '', liked: 'ok' }), 'improve');
  assert.equal(field({ ...bad, rating: 3, platforms: ['web'], car: '', liked: 'ok', improve: '' }), 'name');
});

test('parseReview: one of the two answers is needed', () => {
  assert.equal(field({ rating: 3, platforms: ['web'] }), 'text');
  assert.equal(field({ rating: 3, platforms: ['web'], liked: '   ', improve: '\r\n' }), 'text');
  assert.equal(parseReview({ rating: 3, platforms: ['web'], improve: 'Slow to pair.' }).ok, true);
  assert.equal(parseReview({ rating: 3, platforms: ['web'], liked: 'Clear.' }).ok, true);
});

test('parseReview: the saved review, cleaned, with nothing else in it', () => {
  const r = parseReview({
    rating: 5, platforms: ['android', 'web'], car: ' Perodua Myvi 2019 ', liked: 'Line one\r\nLine two ', improve: null,
    name: undefined, consentPublic: true, lang: 'en', code: 'never-saved', extra: 'dropped',
  });
  assert.deepEqual(r, {
    ok: true,
    review: {
      rating: 5, platforms: ['web', 'android'], car: 'Perodua Myvi 2019', liked: 'Line one\nLine two', improve: '',
      name: '', consentPublic: true, lang: 'en',
    },
  });
});

test('parseReview: consent only when it is true, and lang is en or bm', () => {
  for (const consentPublic of [undefined, 'true', 1, 'yes', {}]) assert.equal(parseReview({ ...ok, consentPublic }).review.consentPublic, false);
  assert.equal(parseReview({ ...ok, consentPublic: true }).review.consentPublic, true);
  assert.equal(parseReview({ ...ok, lang: 'en' }).review.lang, 'en');
  for (const lang of ['bm', 'ms', 'EN', undefined, 3]) assert.equal(parseReview({ ...ok, lang }).review.lang, 'bm', String(lang));
});

test('charCount counts characters as Threads does: a star or an emoji is one', () => {
  assert.equal(charCount('abc'), 3);
  assert.equal(charCount('★☆'), 2);
  assert.equal(charCount('👍🏽'), 2); // a thumb and its skin tone: two code points
  assert.equal(charCount('👍'), 1);
  assert.equal('👍'.length, 2);
});

test('buildShareText: stars, heading, the answers and the site, a blank line apart', () => {
  assert.equal(
    buildShareText({ rating: 4, liked: 'Clear readings.', improve: 'Pairing was slow.' }, SITE, WORDS),
    '★★★★☆\nMy review of BYKI, the OBD2 car scanner:\n\nClear readings.\n\nCould be better: Pairing was slow.\n\nhttps://byki.example',
  );
  assert.equal(buildShareText({ rating: 5, liked: 'Good.', improve: '' }, SITE, WORDS), `★★★★★\n${WORDS.heading}\n\nGood.\n\n${SITE}`);
  assert.equal(buildShareText({ rating: 1, liked: '', improve: 'Bad.' }, SITE, WORDS), `★☆☆☆☆\n${WORDS.heading}\n\nCould be better: Bad.\n\n${SITE}`);
});

test('buildShareText: always one Threads post (500 characters), however long the answers', () => {
  const lengths = [0, 1, 50, 199, 200, 201, 250, 400, 499, 500, 1500];
  for (const a of lengths) {
    for (const b of lengths) {
      if (!a && !b) continue;
      const liked = x(a, 'l');
      const improve = x(b, 'i');
      const post = buildShareText({ rating: 3, liked, improve }, SITE, WORDS);
      assert.ok(charCount(post) <= LIMITS.threadsPost, `${a}+${b}: ${charCount(post)}`);
      assert.ok(post.startsWith(`★★★☆☆\n${WORDS.heading}`), `${a}+${b}: head`);
      assert.ok(post.endsWith(`\n\n${SITE}`), `${a}+${b}: site`);
    }
  }
});

test('buildShareText: words that fit are kept whole; a short answer leaves its room to the long one', () => {
  const both = buildShareText({ rating: 3, liked: x(200, 'l'), improve: x(200, 'i') }, SITE, WORDS);
  assert.ok(both.includes(x(200, 'l')) && both.includes(x(200, 'i')));

  const shortLiked = buildShareText({ rating: 3, liked: 'Short.', improve: x(1500, 'i') }, SITE, WORDS);
  assert.ok(shortLiked.includes('\n\nShort.\n\n'));
  assert.equal(charCount(shortLiked), LIMITS.threadsPost); // the long one fills the rest exactly
  assert.ok(shortLiked.includes('i…\n\n'));

  const shortImprove = buildShareText({ rating: 3, liked: x(1500, 'l'), improve: 'Short.' }, SITE, WORDS);
  assert.ok(shortImprove.includes('Could be better: Short.'));
  assert.ok(shortImprove.includes('l…\n\n'));

  const longBoth = buildShareText({ rating: 3, liked: x(1500, 'l'), improve: x(1500, 'i') }, SITE, WORDS);
  assert.equal(charCount(longBoth), LIMITS.threadsPost);
  assert.equal((longBoth.match(/…/g) ?? []).length, 2);
});

test('buildShareText: emoji count once, and a cut never splits one', () => {
  const post = buildShareText({ rating: 2, liked: x(600, '👍'), improve: '' }, SITE, WORDS);
  assert.ok(charCount(post) <= LIMITS.threadsPost);
  assert.ok(post.length > LIMITS.threadsPost); // more UTF-16 units than characters
  assert.ok(!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/.test(post), 'no lone high surrogate');
});

test('buildShareText with this site\'s words, English and Malay', () => {
  for (const words of [en.share, ms.share]) {
    const post = buildShareText({ rating: 5, liked: x(1500), improve: x(1500) }, SITE, words);
    assert.ok(charCount(post) <= LIMITS.threadsPost);
    assert.ok(post.includes(words.heading) && post.includes(`${words.improve} `));
  }
});

test('threadsIntentUrl: Threads\' post form with the words, which this site may link to', () => {
  const words = '★★★★☆\nMy review: 100% & more #byki?';
  const url = threadsIntentUrl(words);
  assert.equal(url, `https://www.threads.com/intent/post?text=${encodeURIComponent(words)}`);
  const u = new URL(url);
  assert.equal(u.protocol, 'https:');
  assert.equal(u.searchParams.get('text'), words);
  assert.ok(externalHosts.includes(u.hostname), 'www.threads.com is in externalHosts (ExternalLink)');
});

test('the page has words for every answer: each field parseReview names, the server\'s answers, the media checks', () => {
  const fields = ['rating', 'platforms', 'car', 'liked', 'improve', 'name', 'text'];
  for (const w of [en, ms]) {
    for (const f of [...fields, 'code', 'send']) assert.equal(typeof w.errors[f], 'string', f);
    for (const m of ['tooMany', 'tooLong', 'wrongType']) assert.equal(typeof w.errors.media[m], 'string', m);
    for (const k of ['heading', 'improve']) assert.equal(typeof w.share[k], 'string', k);
    for (const p of PLATFORMS) assert.equal(typeof w.form.platform[p], 'string', p);
    assert.match(w.form.stars, /\{n\}/);
  }
  // Every field parseReview can name is reachable, and has its own line.
  const seen = new Set([
    field(null), field({ rating: 3 }), field({ ...ok, car: 1 }), field({ ...ok, liked: 1 }), field({ ...ok, improve: 1 }),
    field({ ...ok, name: 1 }), field({ rating: 3, platforms: ['web'] }),
  ]);
  assert.deepEqual([...seen].sort(), [...fields].sort());
});
