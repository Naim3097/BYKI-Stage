// The OBD2 port and its five protocols in /obd2#socket (03 §1.4; 03b §6.8). Owner: the obd2 builder.
// The picker (segmented text, 02 §9.15) sits above the shared port drawing and lights the pins the chosen protocol
// uses; who uses the protocol and the names of its pins sit beside the drawing, and are announced when they change.
// /obd2 has no motion (02 §12.2), so the drawing is simply lit (light={false}). The lit pins are this view's lit
// object.
import { useState } from 'react';
import { Connector } from '../../components/Connector.jsx';
import { Seg } from '../../components/Controls.jsx';
import { fill } from '../../lib/fill.js'; // request obd2-002: fill() without the Text chunk
import { protocols } from '../../data/obd2.js';

const OPTIONS = protocols.map((p) => ({ value: p.id, label: p.name }));

export function Socket({ w }) {
  const [on, setOn] = useState(protocols[0].id);
  const p = protocols.find((x) => x.id === on) ?? protocols[0];
  return (
    <div className="socket">
      <Seg className="socket__pick doc__seg" label={w.pick} options={OPTIONS} value={on} onChange={setOn} />
      <div className="socket__view">
        <Connector
          className="socket__port"
          title={fill(w.figure, { protocol: p.name, pins: p.pins.join(', ') })}
          lit={p.pins}
          light={false}
        />
        <div className="socket__now" aria-live="polite">
          <p className="socket__use">{w.protocols[p.id][0]}</p>
          <ul className="socket__pins" role="list">
            {p.pins.map((n) => <li key={n}>{fill(w.pin, { n, name: w.pins[String(n)] })}</li>)}
          </ul>
        </div>
      </div>
    </div>
  );
}
