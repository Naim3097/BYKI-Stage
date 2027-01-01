// Saves a beta tester's review. Runs on Vercel as a function at /api/reviews.
//
// Reviews go to the same place as the ones from the BYKI web app: the betaReviews
// collection in Firestore. The browser never writes to the database itself.
// Two environment variables are needed (Vercel, Project Settings, Environment Variables):
//   FIREBASE_SERVICE_ACCOUNT  the service account key (JSON, or base64 of it)
//   BETA_REVIEW_CODES         the invite codes, with commas between them
import { createHash, timingSafeEqual } from 'node:crypto';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { LIMITS, parseReview } from '../src/lib/review.js';

const COLLECTION = 'betaReviews';
const APP_NAME = 'byki-reviews';

const digest = (s) => createHash('sha256').update(s).digest();

/** True when the code is one of the invite codes. Compared in constant time. */
function isValidInviteCode(code) {
  const codes = (process.env.BETA_REVIEW_CODES ?? '').split(',').map((c) => c.trim()).filter(Boolean);
  const given = digest(code);
  let match = false;
  for (const c of codes) {
    if (timingSafeEqual(digest(c), given)) match = true;
  }
  return match;
}

function adminApp() {
  const existing = getApps().find((a) => a.name === APP_NAME);
  if (existing) return existing;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (!raw) return null;
  try {
    const key = JSON.parse(raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'));
    return initializeApp(
      { credential: cert({ projectId: key.project_id, clientEmail: key.client_email, privateKey: key.private_key }) },
      APP_NAME,
    );
  } catch {
    console.error('[BYKI] FIREBASE_SERVICE_ACCOUNT is set but could not be read');
    return null;
  }
}

function readBody(req) {
  let { body } = req;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { return null; }
  }
  return body && typeof body === 'object' && !Array.isArray(body) ? body : null;
}

/** A form on another website must not be able to post here. */
function fromThisSite(req) {
  const { origin, host } = req.headers;
  if (!origin) return true;
  try { return new URL(origin).host === host; } catch { return false; }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  if (!fromThisSite(req)) return res.status(403).json({ error: 'forbidden' });

  const body = readBody(req);
  const code = typeof body?.code === 'string' ? body.code.trim() : '';
  if (!code || code.length > LIMITS.code || !isValidInviteCode(code)) {
    return res.status(403).json({ error: 'invalid_code' });
  }

  const parsed = parseReview(body);
  if (!parsed.ok) return res.status(400).json({ error: 'invalid_review', field: parsed.field });

  const app = adminApp();
  if (!app) return res.status(503).json({ error: 'not_configured' });

  try {
    const doc = await getFirestore(app).collection(COLLECTION).add({
      ...parsed.review,
      inviteCode: code,
      source: 'website',
      createdAt: FieldValue.serverTimestamp(),
    });
    return res.status(200).json({ ok: true, id: doc.id });
  } catch (err) {
    console.error('[BYKI] saving a beta review failed', err);
    return res.status(500).json({ error: 'save_failed' });
  }
}
