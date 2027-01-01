// /beta-review and /ms/beta-review: the beta tester review, "The paper" (owner item 8, 1 January 2027). Owner: R3
// REVIEWS. A port of the back-end developer's src/pages/Review.jsx (origin/main d6fdd95) into this site: the same
// fields, limits, checks, messages, states, request and answers, built from this site's parts (Form.jsx classes,
// Button.jsx, ExternalLink), type roles and tokens (src/styles/pages/beta-review.css). His src/lib/review.js and
// api/reviews.js are used as they are.
//
// - Testers open it from their invite link (?code=...). The prerender never sees the query, so the server render
//   and the first client render show the form with Send review switched off; the code is read after hydration.
//   Testers see the form at once and nothing flashes for them; a page opened without a code then says "Invite link
//   needed". Without JavaScript the form stays off and a noscript line says why.
// - Sending: parseReview() checks the review in the browser (the same function api/reviews.js runs on the server),
//   then POST /api/reviews { rating, platforms, car, liked, improve, name, consentPublic, lang ('bm' or 'en'), code }.
//   The first problem shows above Send review as an alert (read again on every failed try), and the controls it is
//   about are marked invalid and described by it. The server's answers: 200 { ok, id }; 403 invalid_code; 400
//   invalid_review with its field; anything else (503 not_configured, 500 save_failed, no network) "could not be sent".
// - After sending: thank you, and the tester's own words for Threads (buildShareText: at most 500 characters,
//   editable, with a counter). Share to Threads opens threads.com's post form in a new tab, so this page stays; with
//   photos or videos the device can share, the phone's share menu gets the files and the text (also copied, as some
//   apps drop it). Copy text copies it. Focus moves to the new heading.
// - Photos and videos never leave the device: each gets a blob: URL once, when picked, for its preview (vercel.json's
//   CSP allows blob: in img-src and media-src), freed when removed or when the page goes. They are checked against
//   Threads' limits (src/lib/review.js MEDIA) and only ever handed to the share menu.
// - The site address in the post: the origin the build gives every page in og:url (tools/vite/env.mjs siteOrigin:
//   SITE_URL, site.url or the Vercel production address), else this page's own origin. src/site.config.js url stays
//   empty (ORCH, 1 January 2027).
// - Never in a menu, the footer or the sitemap; noindex; robots.txt disallows it (src/route-table.js, tools/prerender.mjs).
import '../styles/pages/beta-review.css';
import { useEffect, useRef, useState } from 'react';
import { Button, Actions } from '../components/Button.jsx';
import { Check } from '../components/Form.jsx';
import { ExternalLink } from '../components/Link.jsx';
import { fill } from '../lib/fill.js';
import { useWords } from '../content/index.js';
import { usePage } from '../lib/page.js';
import { useHydrated } from '../lib/hydrated.js';
import { LIMITS, MEDIA, PLATFORMS, buildShareText, charCount, parseReview, threadsIntentUrl } from '../lib/review.js';

const STAR = 'M12 2.6l2.9 5.9 6.5.95-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.05 1.1-6.5-4.7-4.6 6.5-.95z';
const LOCAL = /^(?:localhost|127\.0\.0\.1|\[::1\])$/;
const ERROR_ID = 'rv-error';

/** The site's address for the post: the origin this build wrote into og:url, else this page's own origin. */
function siteAddress() {
  const here = window.location.origin;
  try {
    const og = new URL(document.querySelector('meta[property="og:url"]')?.getAttribute('content') ?? '');
    // A build with no origin set points at the local preview (tools/vite/env.mjs): never put that in a public post.
    if (LOCAL.test(og.hostname) && !LOCAL.test(window.location.hostname)) return here;
    return og.origin;
  } catch {
    return here;
  }
}

/** Length of a video in seconds, or null when the browser cannot read it. */
function videoDuration(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    const done = (value) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    video.preload = 'metadata';
    video.onloadedmetadata = () => done(Number.isFinite(video.duration) ? video.duration : null);
    video.onerror = () => done(null);
    video.src = url;
  });
}

/** The picked photos and videos, previewed from the device. Nothing is sent anywhere. */
function MediaGrid({ items, onRemove, removeLabel, listRef }) {
  if (items.length === 0) return null;
  return (
    <ul className="rv__media" role="list" ref={listRef}>
      {items.map((m, i) => (
        <li className="rv__thumb" key={m.id}>
          {m.video
            ? <video className="rv__pic" src={`${m.url}#t=0.1`} muted playsInline preload="metadata" />
            : <img className="rv__pic" src={m.url} alt={m.file.name} />}
          {m.video ? <span className="rv__play" aria-hidden="true" /> : null}
          <button type="button" className="rv__remove" onClick={() => onRemove(i)} aria-label={`${removeLabel}: ${m.file.name}`}>
            <svg className="rv__x" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7.5 7.5l9 9M16.5 7.5l-9 9" /></svg>
          </button>
        </li>
      ))}
    </ul>
  );
}

export default function BetaReview() {
  const { lang } = usePage();
  const w = useWords('beta-review');
  const s = useWords('site');
  const hydrated = useHydrated();
  const optional = s.chrome?.optional ?? null;
  const errorPrefix = s.chrome?.error ?? null;

  // undefined until the link has been read (after hydration), so the "invite link needed" words do not flash.
  const [code, setCode] = useState(undefined);
  const [rating, setRating] = useState(0);
  const [platforms, setPlatforms] = useState([]);
  const [car, setCar] = useState('');
  const [liked, setLiked] = useState('');
  const [improve, setImprove] = useState('');
  const [name, setName] = useState('');
  const [consentPublic, setConsentPublic] = useState(false);
  // [{ id, file, url, video }]: url is the file's blob: preview, made once when picked.
  const [media, setMedia] = useState([]);
  const [mediaError, setMediaError] = useState('');
  const [canShareMedia, setCanShareMedia] = useState(false);
  const fileInput = useRef(null);
  const mediaList = useRef(null);
  const lastId = useRef(0);
  const current = useRef(media);
  current.current = media;
  const refocus = useRef(null);

  const [sending, setSending] = useState(false);
  // { text, field, n }: field is the control it is about (or null), n counts the tries so a repeat is read again.
  const [error, setError] = useState(null);
  const [shareText, setShareText] = useState(null);
  const [copied, setCopied] = useState(false);
  const root = useRef(null);
  const heading = useRef(null);
  const done = shareText !== null;
  const files = media.map((m) => m.file);

  useEffect(() => {
    setCode((new URLSearchParams(window.location.search).get('code') ?? '').trim());
  }, []);

  // The previews' blob: URLs go with the page.
  useEffect(() => () => current.current.forEach((m) => URL.revokeObjectURL(m.url)), []);

  // Only a phone's share menu (and a few desktop browsers) can hand files to another app.
  useEffect(() => {
    const picked = media.map((m) => m.file);
    try {
      setCanShareMedia(picked.length > 0 && !!navigator.canShare?.({ files: picked }));
    } catch {
      setCanShareMedia(false);
    }
  }, [media]);

  // After a file is removed (or the last free place is taken), focus stays in the list: the next file's Remove,
  // else the picker or, after sending, the first action.
  useEffect(() => {
    if (refocus.current === null) return;
    const at = refocus.current;
    refocus.current = null;
    const buttons = mediaList.current?.querySelectorAll('.rv__remove') ?? [];
    if (buttons.length) buttons[Math.min(at, buttons.length - 1)].focus();
    else root.current?.querySelector('#rv-media, .rv__actions .btn')?.focus();
  }, [media]);

  // The thank-you replaces the form: back to the top, and focus on its heading so it is read first.
  useEffect(() => {
    if (!done) return;
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [done]);

  const fail = (field, text) => setError((prev) => ({ field, text, n: (prev?.n ?? 0) + 1 }));
  // The controls a problem is about: 'text' (neither answer written) is about both answers.
  const invalid = (...fields) => Boolean(error?.field && fields.includes(error.field));
  const describedBy = (own, ...fields) => [own, invalid(...fields) ? ERROR_ID : null].filter(Boolean).join(' ') || undefined;

  const togglePlatform = (p) => setPlatforms((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]));

  const addMedia = async (picked) => {
    if (!picked) return;
    let problem = '';
    const accepted = [];
    for (const f of Array.from(picked)) {
      const isVideo = f.type.startsWith('video/');
      if (!isVideo && !f.type.startsWith('image/')) { problem = 'wrongType'; continue; }
      if (isVideo) {
        const seconds = await videoDuration(f);
        if (seconds !== null && seconds > MEDIA.maxVideoSeconds) { problem = 'tooLong'; continue; }
      }
      accepted.push(f);
    }
    const have = current.current;
    if (have.length + accepted.length > MEDIA.maxFiles) problem = 'tooMany';
    const added = accepted.slice(0, Math.max(0, MEDIA.maxFiles - have.length)).map((file) => ({
      id: (lastId.current += 1), file, url: URL.createObjectURL(file), video: file.type.startsWith('video/'),
    }));
    const next = [...have, ...added];
    // The picker goes once the list is full: its focus moves to the last file's Remove.
    if (next.length >= MEDIA.maxFiles && document.activeElement === fileInput.current) refocus.current = next.length - 1;
    setMedia(next);
    setMediaError(problem);
    if (fileInput.current) fileInput.current.value = '';
  };

  const removeMedia = (index) => {
    const gone = current.current[index];
    if (!gone) return;
    URL.revokeObjectURL(gone.url);
    refocus.current = index;
    setMedia(current.current.filter((_, i) => i !== index));
    setMediaError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    if (sending) return;
    const payload = { rating, platforms, car, liked, improve, name, consentPublic, lang: lang === 'ms' ? 'bm' : 'en' };
    const parsed = parseReview(payload);
    if (!parsed.ok) {
      fail(parsed.field, w.errors[parsed.field]);
      return;
    }
    setError(null);
    setSending(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, code }),
      });
      if (res.ok) {
        setShareText(buildShareText(parsed.review, siteAddress(), w.share));
        return;
      }
      const data = await res.json().catch(() => null);
      if (data?.error === 'invalid_review' && typeof w.errors[data.field] === 'string') fail(data.field, w.errors[data.field]);
      else fail(null, data?.error === 'invalid_code' ? w.errors.code : w.errors.send);
    } catch {
      fail(null, w.errors.send);
    } finally {
      setSending(false);
    }
  };

  const shareWithMedia = () => {
    // Some apps drop the words when files are shared, so they are also copied.
    // Not waited for: the share menu must open straight from the tap.
    navigator.clipboard?.writeText(shareText).catch(() => {});
    navigator.share({ files, text: shareText }).catch(() => {
      // The tester closed the share menu, or the device refused: nothing to do.
    });
  };

  const copyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // The clipboard can be blocked. The words can still be selected in the box.
    }
  };

  const errorLine = (id, text, key) => (
    <p className="field__error rv__error" id={id} role="alert" key={key}>
      {errorPrefix ? <span className="u-sr">{`${errorPrefix} `}</span> : null}
      {text}
    </p>
  );

  // After sending: thank you, and the words to share.
  if (done) {
    const length = charCount(shareText);
    const tooLong = length > LIMITS.threadsPost;
    const blocked = tooLong || !shareText.trim();
    let share;
    if (canShareMedia) share = <Button disabled={blocked} onClick={shareWithMedia}>{w.done.share}</Button>;
    else if (blocked) share = <Button disabled>{w.done.share}</Button>;
    else {
      share = (
        <ExternalLink className="btn btn--primary" href={threadsIntentUrl(shareText)} target="_blank" data-primary="">
          {w.done.share}
        </ExternalLink>
      );
    }
    return (
      <div className="rv" ref={root}>
        <div className="wrap wrap--read">
          <h1 className="t-page rv__h" ref={heading} tabIndex={-1}>{w.done.h}</h1>
          <p className="t-lead head__lead">{w.done.lead}</p>
          <div className="rv__body">
            <div className={tooLong ? 'field field--invalid rv__post' : 'field rv__post'}>
              <div className="rv__posthead">
                <label className="field__label" htmlFor="rv-post">{w.done.field}</label>
                <span className="rv__count" id="rv-post-count">{length}/{LIMITS.threadsPost}</span>
              </div>
              <textarea
                id="rv-post"
                className="field__input rv__text"
                rows={9}
                value={shareText}
                onChange={(e) => setShareText(e.target.value)}
                aria-invalid={tooLong ? 'true' : undefined}
                aria-describedby={tooLong ? 'rv-post-count rv-post-e' : 'rv-post-count'}
              />
              {tooLong ? errorLine('rv-post-e', w.done.tooLong) : null}
            </div>

            <MediaGrid items={media} onRemove={removeMedia} removeLabel={w.form.mediaRemove} listRef={mediaList} />

            <Actions stack className="rv__actions">
              {share}
              <Button variant="secondary" onClick={copyShare}>{copied ? w.done.copied : w.done.copy}</Button>
            </Actions>
            <span className="u-sr" aria-live="polite">{copied ? w.done.copied : ''}</span>
            <p className="rv__hint">{canShareMedia ? w.done.hintMedia : w.done.hint}</p>
            {media.length > 0 && !canShareMedia ? <p className="rv__note">{w.done.noFiles}</p> : null}
          </div>
        </div>
      </div>
    );
  }

  // Opened without an invite code.
  if (code === '') {
    return (
      <div className="rv" ref={root}>
        <div className="wrap wrap--read">
          <h1 className="t-page rv__h">{w.noCode.h}</h1>
          <p className="t-lead head__lead">{w.noCode.text}</p>
        </div>
      </div>
    );
  }

  const fieldClass = (...fields) => (invalid(...fields) ? 'field field--invalid' : 'field');
  const setClass = (field) => (invalid(field) ? 'fieldset rv__set field--invalid' : 'fieldset rv__set');
  const invalidAttr = (...fields) => (invalid(...fields) ? 'true' : undefined);
  const opt = optional ? <> <span className="field__opt">{optional}</span></> : null;

  return (
    <div className="rv" ref={root}>
      <div className="wrap wrap--read">
        <h1 className="t-page rv__h">{w.head.h}</h1>
        <p className="t-lead head__lead">{w.head.lead}</p>

        <form className="rv__form" onSubmit={submit} noValidate>
          <fieldset className={setClass('rating')} aria-describedby={describedBy(null, 'rating')}>
            <legend className="field__label">{w.form.rating}</legend>
            <div className="rv__stars">
              {[1, 2, 3, 4, 5].map((n) => (
                <label className={n <= rating ? 'rv__star is-on' : 'rv__star'} key={n}>
                  <input
                    className="rv__star-input"
                    type="radio"
                    name="rv-rating"
                    value={n}
                    checked={rating === n}
                    onChange={() => setRating(n)}
                    aria-invalid={invalidAttr('rating')}
                  />
                  <svg className="rv__star-glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={STAR} /></svg>
                  <span className="u-sr">{fill(w.form.stars, { n })}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className={setClass('platforms')} aria-describedby={describedBy(null, 'platforms')}>
            <legend className="field__label">{w.form.platforms}</legend>
            <div className="rv__checks">
              {PLATFORMS.map((p) => (
                <Check
                  key={p}
                  id={`rv-${p}`}
                  label={w.form.platform[p]}
                  checked={platforms.includes(p)}
                  onChange={() => togglePlatform(p)}
                />
              ))}
            </div>
          </fieldset>

          <div className={fieldClass('car')}>
            <label className="field__label" htmlFor="rv-car">{w.form.car}{opt}</label>
            <span className="field__hint" id="rv-car-h">{w.form.carHint}</span>
            <input
              id="rv-car"
              className="field__input"
              value={car}
              maxLength={LIMITS.car}
              autoComplete="off"
              onChange={(e) => setCar(e.target.value)}
              aria-invalid={invalidAttr('car')}
              aria-describedby={describedBy('rv-car-h', 'car')}
            />
          </div>

          <div className={fieldClass('liked', 'text')}>
            <label className="field__label" htmlFor="rv-liked">{w.form.liked}</label>
            <textarea
              id="rv-liked"
              className="field__input"
              rows={4}
              value={liked}
              maxLength={LIMITS.text}
              onChange={(e) => setLiked(e.target.value)}
              aria-invalid={invalidAttr('liked', 'text')}
              aria-describedby={describedBy(null, 'liked', 'text')}
            />
          </div>

          <div className={fieldClass('improve', 'text')}>
            <label className="field__label" htmlFor="rv-improve">{w.form.improve}</label>
            <textarea
              id="rv-improve"
              className="field__input"
              rows={4}
              value={improve}
              maxLength={LIMITS.text}
              onChange={(e) => setImprove(e.target.value)}
              aria-invalid={invalidAttr('improve', 'text')}
              aria-describedby={describedBy(null, 'improve', 'text')}
            />
          </div>

          <div className={fieldClass('name')}>
            <label className="field__label" htmlFor="rv-name">{w.form.name}{opt}</label>
            <input
              id="rv-name"
              className="field__input"
              value={name}
              maxLength={LIMITS.name}
              autoComplete="name"
              onChange={(e) => setName(e.target.value)}
              aria-invalid={invalidAttr('name')}
              aria-describedby={describedBy(null, 'name')}
            />
          </div>

          <fieldset className="fieldset rv__set">
            <legend className="field__label">{w.form.media}{opt}</legend>
            <p className="field__hint" id="rv-media-h">{w.form.mediaHint}</p>
            <MediaGrid items={media} onRemove={removeMedia} removeLabel={w.form.mediaRemove} listRef={mediaList} />
            {media.length < MEDIA.maxFiles ? (
              <div className="rv__add">
                {/* The input is the control (one tab stop, the system's own picker); its label is drawn as the button. */}
                <input
                  ref={fileInput}
                  id="rv-media"
                  className="rv__file"
                  type="file"
                  accept="image/*,video/*"
                  multiple
                  aria-describedby="rv-media-h"
                  onChange={(e) => addMedia(e.target.files)}
                />
                <label className="btn btn--secondary btn--sm" htmlFor="rv-media">{w.form.mediaAdd}</label>
              </div>
            ) : null}
            {mediaError ? errorLine(undefined, w.errors.media[mediaError]) : null}
          </fieldset>

          <Check
            id="rv-consent"
            label={w.form.consent}
            checked={consentPublic}
            onChange={(e) => setConsentPublic(e.target.checked)}
          />

          <div className="rv__send">
            {error ? errorLine(ERROR_ID, error.text, error.n) : null}
            <Button type="submit" busy={sending} busyLabel={w.form.sending} disabled={!hydrated}>
              {w.form.submit}
            </Button>
            <noscript><p className="rv__hint">{w.form.noscript}</p></noscript>
          </div>
        </form>
      </div>
    </div>
  );
}
