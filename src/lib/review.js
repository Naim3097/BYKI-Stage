// The beta tester review: its shape, its checks, and the words for sharing it to Threads.
// Used by the review page (in the browser) and by api/reviews.js (on the server).

export const PLATFORMS = ['web', 'android', 'iphone'];

export const LIMITS = {
  text: 1500,
  car: 80,
  name: 60,
  code: 64,
  // Threads does not take a post longer than this.
  threadsPost: 500,
};

// What one Threads post can carry. Photos and videos are never sent to BYKI: they go from the phone to Threads.
export const MEDIA = {
  maxFiles: 20,
  maxVideoSeconds: 5 * 60,
};

function text(value, max) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') return null;
  const trimmed = value.replace(/\r\n/g, '\n').trim();
  return trimmed.length > max ? null : trimmed;
}

/**
 * Checks a review. Gives back { ok: true, review } with the cleaned review,
 * or { ok: false, field } naming the first thing that is wrong.
 */
export function parseReview(input) {
  if (!input || typeof input !== 'object') return { ok: false, field: 'rating' };

  const { rating } = input;
  if (typeof rating !== 'number' || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false, field: 'rating' };
  }

  const picked = input.platforms;
  if (!Array.isArray(picked)) return { ok: false, field: 'platforms' };
  const platforms = PLATFORMS.filter((p) => picked.includes(p));
  if (platforms.length === 0 || picked.some((p) => !PLATFORMS.includes(p))) return { ok: false, field: 'platforms' };

  const car = text(input.car, LIMITS.car);
  if (car === null) return { ok: false, field: 'car' };
  const liked = text(input.liked, LIMITS.text);
  if (liked === null) return { ok: false, field: 'liked' };
  const improve = text(input.improve, LIMITS.text);
  if (improve === null) return { ok: false, field: 'improve' };
  const name = text(input.name, LIMITS.name);
  if (name === null) return { ok: false, field: 'name' };

  // A rating alone says little: one of the two answers is needed.
  if (!liked && !improve) return { ok: false, field: 'text' };

  return {
    ok: true,
    review: {
      rating,
      platforms,
      car,
      liked,
      improve,
      name,
      consentPublic: input.consentPublic === true,
      // 'bm' and 'en', as the reviews from the BYKI web app are stored.
      lang: input.lang === 'en' ? 'en' : 'bm',
    },
  };
}

/** Length as Threads counts it: by character, so a star or an emoji is 1. */
export const charCount = (s) => Array.from(s).length;

function clip(s, max) {
  const chars = Array.from(s);
  if (chars.length <= max) return s;
  if (max <= 1) return '';
  return `${chars.slice(0, max - 1).join('').trimEnd()}…`;
}

/**
 * The post a tester can share: their own words, the good and the bad, cut so the whole
 * post fits in one Threads post. `words` are the heading and the "could be better" label
 * in the tester's language (src/content, under review.share).
 */
export function buildShareText({ rating, liked, improve }, siteUrl, words) {
  const stars = '★'.repeat(rating) + '☆'.repeat(5 - rating);
  const head = `${stars}\n${words.heading}`;
  const assemble = (l, i) => [head, l, i && `${words.improve} ${i}`, siteUrl].filter(Boolean).join('\n\n');

  // Room left for the tester's words once the stars, heading, link and spacing are counted.
  const likedLen = charCount(liked);
  const improveLen = charCount(improve);
  const overhead = charCount(assemble(liked && 'x', improve && 'x')) - (likedLen ? 1 : 0) - (improveLen ? 1 : 0);
  const room = Math.max(0, LIMITS.threadsPost - overhead);

  // The two answers share the room; a short one leaves its spare room to the other.
  let likedMax = likedLen;
  let improveMax = improveLen;
  if (likedLen + improveLen > room) {
    const half = Math.floor(room / 2);
    if (likedLen <= half) improveMax = room - likedLen;
    else if (improveLen <= half) likedMax = room - improveLen;
    else { likedMax = half; improveMax = room - half; }
  }

  return assemble(clip(liked, likedMax), clip(improve, improveMax));
}

/** Opens Threads with the words filled in. The tester still presses Post. */
export const threadsIntentUrl = (postText) =>
  `https://www.threads.com/intent/post?text=${encodeURIComponent(postText)}`;
