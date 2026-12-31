// /demo (04; "The instrument"): the interactive diagnostic demo, a simulation on sample data. Owner: the demo builder.
// Contract: docs/revamp/build/contracts.md. One H1 (in DemoApp); the page CSS and the phone CSS (with Inter,
// which only this route loads: ruling C6) are imported here.
// Keyed on the language: the other language starts at the step's entry state (04 §5.7).
import '../styles/pages/demo.css';
import '../demo/demo.css';
import { usePage } from '../lib/page.js';
import { DemoApp } from '../demo/DemoApp.jsx';

export default function Demo() {
  const { lang } = usePage();
  return <DemoApp key={lang} />;
}
