// The demo's state and data helpers (04 §5, §8). Owner: the demo builder. No React, no DOM.
// The state machine is the key screen's (direction/final/flows.js, initDemo), ported unchanged:
//   step        1 to 6 (IDS); a step changes only through a visitor action (04 §5.4)
//   screen      home, connect.looking, connect.found, connect.connecting, connect.notFound, connect.btOff,
//               connect.permission, connected, check.wait, check.codes, check.watch, check.done, results, ask
//   sheet       null, stop, code, clear, summary or message (04 §6.9 to §6.13)
//   car         off, ignition or running (the stage's car control); view: running or off (compare)
//   checkMode   full or engineOff; result: the variant the results show (full, engineOff or stopped)
//   progress    0 to 8 (codes, then seven ticks); paused: false, 'visitor', 'hidden' or 'sheet'

export const IDS = ['connect', 'detect', 'check', 'results', 'understand', 'next'];
export const CODES = ['P0171', 'P0300'];

/** The entry state of a step (04 §5.4): used by Next, Back, the step list and deep links. */
export function entry(n, code) {
  const s = {
    step: n, screen: 'home', sheet: null, sheetCode: null, from: null, car: 'ignition', checkMode: null, result: null,
    view: 'running', progress: 0, paused: false, openRows: { engine: true }, clearTried: false, whatIf: null,
    copied: false, copyFailed: false, systemNote: false,
  };
  if (n === 2) s.screen = 'connected';
  if (n === 3) { s.screen = 'connected'; s.car = 'running'; }
  if (n >= 4) { s.screen = 'results'; s.car = 'running'; s.checkMode = 'full'; s.result = 'full'; s.progress = 8; }
  if (n === 5) { s.sheet = 'code'; s.sheetCode = CODES.includes(code) ? code : 'P0171'; s.from = 'screen'; }
  return s;
}

/** The step and code a query asks for (04 §5.7): ?step=connect|...|next and &code=P0171|P0300. */
export function fromQuery(search) {
  const q = new URLSearchParams(search || '');
  const n = IDS.indexOf(q.get('step')) + 1;
  return { step: n > 0 ? n : 1, code: q.get('code') === 'P0300' ? 'P0300' : 'P0171' };
}

/** The query for a state: none at step 1 (the canonical /demo), &code only for P0300 at step 5. */
export function queryFor(search, s) {
  const q = new URLSearchParams(search || '');
  if (s.step > 1) q.set('step', IDS[s.step - 1]); else q.delete('step');
  if (s.step === 5 && s.sheetCode === 'P0300') q.set('code', 'P0300'); else q.delete('code');
  const out = q.toString();
  return out ? `?${out}` : '';
}

/**
 * The closing band's buy-intent action for a store state (rulings C29 and C30): the community page until the store
 * opens (also for null: no answer yet, or the commerce hint closed), the code form on /adapter#order in early access,
 * and the order form (/order) to buy once open. `label` is the key in page.closing.
 */
export function closingAction(state) {
  if (state === 'open') return { to: '/order', label: 'buy' };
  if (state === 'early_access') return { to: '/adapter#order', label: 'code' };
  return { to: '/community', label: 'join' };
}

export const variant = (s) => (s.result === 'stopped' ? 'stopped' : s.view === 'off' ? 'engineOff' : 'full');
export const busy = (s) => s.screen === 'check.codes' || s.screen === 'check.watch';

export const sysOf = (D, id) => D.systems.find((x) => x.id === id);
export const readingOf = (D, id) => D.readings.find((r) => r.id === id);
export const codeOf = (D, id) => D.codes.find((c) => c.code === id) ?? D.codes[0];
export const shownSystems = (D) => D.systems.filter((x) => !x.gate || D.gates[x.gate]);

/** A number as the phone writes it: the minus sign U+2212, and + for the fuel trim (04 §8.3). */
export const signed = (n, plus) => (n < 0 ? `\u2212${Math.abs(n)}` : plus && n > 0 ? `+${n}` : String(n));

/** A voltage with a no-break space before the unit (ruling C3). */
export const volts = (D, v) => `${v}\u00A0${D.units.volt}`;

/** The summary the Copy button copies (04 §6.12). */
export function summaryText(D, s) {
  const v = variant(s);
  const sm = D.summary;
  const readings = v === 'full' ? sm.readings : v === 'engineOff' ? sm.readingsEngineOff : sm.readingsStopped;
  return [sm.head, D.car.modelName, sm.light, ...D.codes.map((c) => c.summaryLine), readings, sm.scope].join('\n');
}

/** Run-time values for {name} tokens in the words. */
export const tokens = (D) => ({
  adapter: D.adapter.name,
  car: D.car.statementName,
  model: D.car.modelName,
  volts: volts(D, D.vehicle.voltsEngineOff),
  voltsRunning: volts(D, D.vehicle.voltsRunning),
});
