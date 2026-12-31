// The beta tester review. Testers open it from a link with their invite code (?code=...),
// which the server checks when the review is sent. After sending, they can share their own
// words to Threads. Photos and videos stay on the phone and go to Threads through its share menu.
import { useEffect, useRef, useState } from 'react';
import { Button, Label } from '../components/kit.jsx';
import { PageHead } from '../components/page.jsx';
import { useLocale, usePage } from '../i18n.jsx';
import { LIMITS, MEDIA, PLATFORMS, buildShareText, charCount, parseReview, threadsIntentUrl } from '../lib/review.js';
import { site } from '../site.config.js';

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

function MediaGrid({ files, onRemove, removeLabel }) {
  // The pictures are read from the device. Nothing is sent anywhere.
  const [urls, setUrls] = useState([]);
  useEffect(() => {
    const made = files.map((f) => URL.createObjectURL(f));
    setUrls(made);
    return () => made.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);
  if (files.length === 0 || urls.length !== files.length) return null;
  return (
    <ul className="review__media">
      {files.map((f, i) => (
        <li key={`${f.name}-${f.size}-${i}`}>
          {f.type.startsWith('video/')
            ? <video src={`${urls[i]}#t=0.1`} muted playsInline preload="metadata" />
            : <img src={urls[i]} alt={f.name} />}
          {f.type.startsWith('video/') && <span className="review__play" aria-hidden="true">▶</span>}
          <button type="button" onClick={() => onRemove(i)} aria-label={`${removeLabel}: ${f.name}`}>×</button>
        </li>
      ))}
    </ul>
  );
}

export default function Review() {
  const { c, lang } = useLocale();
  const t = c.review;
  usePage(t.meta, { index: false });

  // undefined until the link has been read, so the "invite link needed" words do not flash.
  const [code, setCode] = useState(undefined);
  const [rating, setRating] = useState(0);
  const [platforms, setPlatforms] = useState([]);
  const [car, setCar] = useState('');
  const [liked, setLiked] = useState('');
  const [improve, setImprove] = useState('');
  const [name, setName] = useState('');
  const [consentPublic, setConsentPublic] = useState(false);
  const [media, setMedia] = useState([]);
  const [mediaError, setMediaError] = useState('');
  const [canShareMedia, setCanShareMedia] = useState(false);
  const fileInput = useRef(null);

  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [shareText, setShareText] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCode((new URLSearchParams(window.location.search).get('code') ?? '').trim());
  }, []);

  // Only a phone's share menu (and a few desktop browsers) can hand files to another app.
  useEffect(() => {
    try {
      setCanShareMedia(media.length > 0 && !!navigator.canShare?.({ files: media }));
    } catch {
      setCanShareMedia(false);
    }
  }, [media]);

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
    const next = [...media, ...accepted];
    if (next.length > MEDIA.maxFiles) problem = 'tooMany';
    setMedia(next.slice(0, MEDIA.maxFiles));
    setMediaError(problem);
    if (fileInput.current) fileInput.current.value = '';
  };

  const removeMedia = (index) => {
    setMedia((cur) => cur.filter((_, i) => i !== index));
    setMediaError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    if (sending) return;
    const payload = { rating, platforms, car, liked, improve, name, consentPublic, lang: lang === 'ms' ? 'bm' : 'en' };
    const parsed = parseReview(payload);
    if (!parsed.ok) {
      setError(t.errors[parsed.field]);
      return;
    }
    setError('');
    setSending(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, code }),
      });
      if (res.ok) {
        setShareText(buildShareText(parsed.review, site.url || window.location.origin, t.share));
        window.scrollTo({ top: 0 });
        return;
      }
      const data = await res.json().catch(() => null);
      if (data?.error === 'invalid_review' && t.errors[data.field]) setError(t.errors[data.field]);
      else setError(data?.error === 'invalid_code' ? t.errors.code : t.errors.send);
    } catch {
      setError(t.errors.send);
    } finally {
      setSending(false);
    }
  };

  const shareWithMedia = () => {
    // Some apps drop the words when files are shared, so they are also copied.
    // Not waited for: the share menu must open straight from the tap.
    navigator.clipboard?.writeText(shareText).catch(() => {});
    navigator.share({ files: media, text: shareText }).catch(() => {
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

  if (code === undefined) return null;

  // After sending: thank you, and the words to share.
  if (shareText !== null) {
    const length = charCount(shareText);
    const blocked = length > LIMITS.threadsPost || !shareText.trim();
    return (
      <>
        <PageHead label={t.head.label} title={t.done.h} lead={t.done.lead} />
        <section className="review">
          <div className="wrap">
            <div className="review__form">
              <label className="field">
                <span className="review__name">
                  <Label as="span">{t.done.field}</Label>
                  <span className="small num">{length}/{LIMITS.threadsPost}</span>
                </span>
                <textarea rows={9} value={shareText} onChange={(e) => setShareText(e.target.value)} />
              </label>
              {length > LIMITS.threadsPost && <p className="review__error" role="alert">{t.done.tooLong}</p>}

              <MediaGrid files={media} onRemove={removeMedia} removeLabel={t.form.mediaRemove} />

              <div className="actions">
                {canShareMedia
                  ? <Button disabled={blocked} onClick={shareWithMedia}>{t.done.share}</Button>
                  : <Button href={blocked ? undefined : threadsIntentUrl(shareText)} disabled={blocked}>{t.done.share}</Button>}
                <Button kind="glass" onClick={copyShare}>{copied ? t.done.copied : t.done.copy}</Button>
              </div>
              <p className="small">{canShareMedia ? t.done.hintMedia : t.done.hint}</p>
              {media.length > 0 && !canShareMedia && <p className="review__note">{t.done.noFiles}</p>}
            </div>
          </div>
        </section>
      </>
    );
  }

  // Opened without an invite code.
  if (!code) return <PageHead label={t.head.label} title={t.noCode.h} lead={t.noCode.text} />;

  return (
    <>
      <PageHead label={t.head.label} title={t.head.h} lead={t.head.lead} />
      <section className="review">
        <div className="wrap">
          <form className="review__form" onSubmit={submit} noValidate>
            <div>
              <Label>{t.form.rating}</Label>
              <div className="review__stars" role="radiogroup" aria-label={t.form.rating}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={t.form.stars(n)}
                    className={n <= rating ? 'is-on' : undefined} onClick={() => setRating(n)}>★</button>
                ))}
              </div>
            </div>

            <fieldset className="review__checks">
              <legend className="label">{t.form.platforms}</legend>
              {PLATFORMS.map((p) => (
                <label key={p}>
                  <input type="checkbox" checked={platforms.includes(p)} onChange={() => togglePlatform(p)} />
                  <span>{t.form.platform[p]}</span>
                </label>
              ))}
            </fieldset>

            <label className="field">
              <Label as="span">{t.form.car}</Label>
              <input value={car} maxLength={LIMITS.car} placeholder={t.form.carHint} autoComplete="off"
                onChange={(e) => setCar(e.target.value)} />
            </label>

            <label className="field">
              <Label as="span">{t.form.liked}</Label>
              <textarea rows={4} value={liked} maxLength={LIMITS.text} onChange={(e) => setLiked(e.target.value)} />
            </label>

            <label className="field">
              <Label as="span">{t.form.improve}</Label>
              <textarea rows={4} value={improve} maxLength={LIMITS.text} onChange={(e) => setImprove(e.target.value)} />
            </label>

            <label className="field">
              <Label as="span">{t.form.name}</Label>
              <input value={name} maxLength={LIMITS.name} autoComplete="name" onChange={(e) => setName(e.target.value)} />
            </label>

            <div>
              <Label>{t.form.media}</Label>
              <p className="small review__hint">{t.form.mediaHint}</p>
              <input ref={fileInput} id="review-media" className="review__file" type="file" accept="image/*,video/*" multiple
                aria-label={t.form.media} onChange={(e) => addMedia(e.target.files)} />
              <MediaGrid files={media} onRemove={removeMedia} removeLabel={t.form.mediaRemove} />
              {media.length < MEDIA.maxFiles && (
                <Button kind="glass" small onClick={() => fileInput.current?.click()}>{t.form.mediaAdd}</Button>
              )}
              {mediaError && <p className="review__error" role="alert">{t.errors.media[mediaError]}</p>}
            </div>

            <label className="review__consent">
              <input type="checkbox" checked={consentPublic} onChange={(e) => setConsentPublic(e.target.checked)} />
              <span>{t.form.consent}</span>
            </label>

            {error && <p className="review__error" role="alert">{error}</p>}

            <div className="actions">
              <Button type="submit" disabled={sending}>{sending ? t.form.sending : t.form.submit}</Button>
            </div>
          </form>
        </div>
      </section>
    </>
  );
}
