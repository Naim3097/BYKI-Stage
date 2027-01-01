// The checker's rules (03b §6.3), kept pure so node --test can check them (verdict.test.js).
// Owner: the compatibility builder.
//
// The answers live in the query string (03 §1.4): make, model, year, fuel, origin, for example
// /compatibility?make=perodua&year=2016&fuel=petrol&origin=new. Home's quick check sends make, year and fuel the
// same way. Anything that is not one of the form's own values is dropped, so a hand-made address can never put
// a string the form does not have on the page.

/** The year options, newest first (03b §6.3: 1995 to 2027, then "I don't know"). */
export const FIRST_YEAR = 1995;
export const LAST_YEAR = 2027;
export const YEARS = Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, i) => String(LAST_YEAR - i));

export const FUELS = ['petrol', 'diesel', 'hybrid', 'phev', 'ev'];
export const ORIGINS = ['new', 'recond', 'unsure'];

/**
 * 03b §6.3: Perodua and Proton first, then the other makes, then "Other make". The owner, 1 January 2027 (item 9):
 * list the main makes of petrol cars sold in Malaysia too. The make does not change a verdict: BYKI reads the
 * standard OBD2 system (the app's protocol search, ATSP0, has no make of its own), so fuel and year decide it, and
 * only the owner's tested cars (src/data/tested-cars.js) ever name a make. Makes whose Malaysian range is diesel
 * or electric (Isuzu, Ford, BYD) stay under "Other make". Home's quick check lists the same names (home.js
 * fit.form.makes), and its value is the name in lower case, so each id here is its name in lower case.
 */
export const FIRST_MAKES = [
  { id: 'perodua', name: 'Perodua' },
  { id: 'proton', name: 'Proton' },
  { id: 'bmw', name: 'BMW' },
  { id: 'honda', name: 'Honda' },
  { id: 'hyundai', name: 'Hyundai' },
  { id: 'kia', name: 'Kia' },
  { id: 'lexus', name: 'Lexus' },
  { id: 'mazda', name: 'Mazda' },
  { id: 'mercedes-benz', name: 'Mercedes-Benz' },
  { id: 'mitsubishi', name: 'Mitsubishi' },
  { id: 'nissan', name: 'Nissan' },
  { id: 'subaru', name: 'Subaru' },
  { id: 'suzuki', name: 'Suzuki' },
  { id: 'toyota', name: 'Toyota' },
  { id: 'volkswagen', name: 'Volkswagen' },
];

export const EMPTY = { make: '', model: '', year: '', fuel: '', origin: '' };

const SLUG = /^[a-z0-9][a-z0-9-]{0,39}$/;

/** The answers in a query string, each one checked against the form's own values. */
export function readAnswers(search) {
  const q = new URLSearchParams(search ?? '');
  const get = (key) => String(q.get(key) ?? '').trim().toLowerCase();
  const make = get('make');
  const model = get('model');
  const year = get('year');
  const fuel = get('fuel');
  const origin = get('origin');
  return {
    make: SLUG.test(make) ? make : '',
    model: SLUG.test(model) ? model : '',
    year: year === 'unknown' || YEARS.includes(year) ? year : '',
    fuel: FUELS.includes(fuel) ? fuel : '',
    origin: ORIGINS.includes(origin) ? origin : '',
  };
}

/** The query string for some answers (empty answers are left out), with no leading "?". */
export function answersQuery(a) {
  const q = new URLSearchParams();
  for (const key of ['make', 'model', 'year', 'fuel', 'origin']) if (a?.[key]) q.set(key, a[key]);
  return q.toString();
}

/** True when any answer is given. */
export const anyAnswer = (a) => Boolean(a && (a.make || a.model || a.year || a.fuel || a.origin));

/** The makes to list: FIRST_MAKES, then the data's own makes in name order (never twice). */
export function makesFrom(data) {
  const seen = new Set([...FIRST_MAKES.map((m) => m.id), 'other']);
  const extra = [];
  for (const m of data?.makes ?? []) {
    if (!m || !SLUG.test(String(m.id)) || typeof m.name !== 'string' || !m.name.trim() || seen.has(m.id)) continue;
    seen.add(m.id);
    extra.push({ id: m.id, name: m.name.trim() });
  }
  extra.sort((a, b) => a.name.localeCompare(b.name));
  return [...FIRST_MAKES, ...extra];
}

/** The data's models for a make (none at launch: the page then leaves the Model question out). */
export function modelsFor(make, data) {
  const list = make && make !== 'other' ? data?.models?.[make] : null;
  return Array.isArray(list) ? list.filter((m) => m && SLUG.test(String(m.id)) && typeof m.name === 'string' && m.id !== 'other') : [];
}

/**
 * The answers fitted to the lists the form shows: a make the lists do not have becomes "Other make", and a
 * model is kept only when its make has models in the data. Before the data has loaded, `data` is null and
 * only FIRST_MAKES and "Other make" are known.
 */
export function settle(a, data) {
  const makes = makesFrom(data);
  const make = !a.make ? '' : a.make === 'other' || makes.some((m) => m.id === a.make) ? a.make : 'other';
  const models = modelsFor(make, data);
  const model = a.model && (a.model === 'other' ? models.length > 0 : models.some((m) => m.id === a.model)) ? a.model : '';
  return { ...a, make, model };
}

/** What the form still needs: the fuel always; the year for a petrol car (the key screen's two errors). */
export function missing(a) {
  return { fuel: !a.fuel, year: a.fuel === 'petrol' && !a.year };
}

/** The tested-cars entry for this car, if any (03b §6.3 rule 2: make, model, year range and petrol). */
export function testedMatch(a, data) {
  if (a.fuel !== 'petrol' || !a.make || a.make === 'other' || !a.model || a.model === 'other' || !YEARS.includes(a.year)) return null;
  const y = Number(a.year);
  return (data?.tested ?? []).find((t) => t && t.make === a.make && t.model === a.model
    && Number.isFinite(Number(t.from)) && Number.isFinite(Number(t.to)) && y >= Number(t.from) && y <= Number(t.to)
    && typeof t.date === 'string') ?? null;
}

/**
 * 03b §6.3's verdict, the first match winning:
 * 1. Not supported: diesel, plug-in hybrid or electric;
 * 2. Tested: an entry in the tested cars matches (petrol only);
 * 3. Not tested yet: a petrol hybrid; a model the data marks; an unknown year; a year before the threshold
 *    (a recond import gets its own reason);
 * 4. Expected to work: petrol, the threshold year or later, nothing in the data against it.
 * Returns null while the answers cannot decide (no fuel, or a petrol car without its year), and when the
 * data has no usable threshold.
 * kind: 'tested' | 'expected' | 'untested' | 'no'; reason picks the words; track is the analytics value.
 */
export function verdictFor(a, data) {
  if (!a?.fuel) return null;
  if (a.fuel === 'diesel' || a.fuel === 'phev' || a.fuel === 'ev') return { kind: 'no', reason: a.fuel, track: 'not_supported' };
  const entry = testedMatch(a, data);
  if (entry) return { kind: 'tested', reason: 'tested', track: 'tested', entry };
  if (a.fuel === 'hybrid') return { kind: 'untested', reason: 'hybrid', track: 'not_tested' };
  if (!a.year) return null;
  if (modelsFor(a.make, data).some((m) => m.id === a.model && m.notTested === true)) return { kind: 'untested', reason: 'model', track: 'not_tested' };
  if (a.year === 'unknown') return { kind: 'untested', reason: 'unknown', track: 'not_tested' };
  const from = Number(data?.expectedFrom);
  if (!Number.isInteger(from)) return null;
  if (Number(a.year) < from) return { kind: 'untested', reason: a.origin === 'recond' ? 'recond' : 'older', track: 'not_tested' };
  return { kind: 'expected', reason: 'expected', track: 'expected' };
}
