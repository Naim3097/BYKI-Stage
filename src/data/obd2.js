// OBD2 as the standards publish it (SAE J1962, J1979, J2012; ISO 9141-2, 14230-4, 15765-4).
// Numbers and names of standards only. The words that explain them are in src/content, under obd2.

/** Pins every OBD2 car wires: the two grounds and battery power. */
export const alwaysPins = [4, 5, 16];

/** The five protocols an OBD2 car may use, and the pins each one uses. */
export const protocols = [
  { id: 'can', name: 'CAN', standard: 'ISO 15765-4', pins: [6, 14] },
  { id: 'kwp', name: 'KWP2000', standard: 'ISO 14230-4', pins: [7, 15] },
  { id: 'iso', name: 'ISO 9141-2', standard: 'ISO 9141-2', pins: [7, 15] },
  { id: 'pwm', name: 'J1850 PWM', standard: 'SAE J1850', pins: [2, 10] },
  { id: 'vpw', name: 'J1850 VPW', standard: 'SAE J1850', pins: [2] },
];

/** The ten OBD2 services, and whether BYKI uses each. */
export const services = [
  ['01', true], ['02', true], ['03', true], ['04', true], ['05', false],
  ['06', false], ['07', true], ['08', false], ['09', true], ['0A', true],
];

/** The live readings drivers use most: the standard number (PID) and the unit. */
export const readings = [
  ['05', '°C'], ['0C', 'rpm'], ['0D', 'km/h'], ['04', '%'], ['11', '%'], ['06', '%'], ['07', '%'], ['0B', 'kPa'],
  ['0F', '°C'], ['10', 'g/s'], ['0E', '°'], ['42', 'V'], ['2F', '%'], ['1F', 's'], ['33', 'kPa'], ['46', '°C'],
];

/** The standard titles of the codes drivers meet most, as SAE J2012 words them (English in every market). */
export const commonCodes = {
  P0101: 'Mass or Volume Air Flow Sensor "A" Circuit Range/Performance',
  P0113: 'Intake Air Temperature Sensor 1 Circuit High',
  P0117: 'Engine Coolant Temperature Sensor 1 Circuit Low',
  P0118: 'Engine Coolant Temperature Sensor 1 Circuit High',
  P0128: 'Coolant Thermostat (Coolant Temperature Below Thermostat Regulating Temperature)',
  P0130: 'O2 Sensor Circuit (Bank 1 Sensor 1)',
  P0135: 'O2 Sensor Heater Circuit (Bank 1 Sensor 1)',
  P0171: 'System Too Lean (Bank 1)',
  P0172: 'System Too Rich (Bank 1)',
  P0300: 'Random/Multiple Cylinder Misfire Detected',
  P0301: 'Cylinder 1 Misfire Detected',
  P0302: 'Cylinder 2 Misfire Detected',
  P0303: 'Cylinder 3 Misfire Detected',
  P0304: 'Cylinder 4 Misfire Detected',
  P0325: 'Knock Sensor 1 Circuit (Bank 1 or Single Sensor)',
  P0335: 'Crankshaft Position Sensor "A" Circuit',
  P0340: 'Camshaft Position Sensor "A" Circuit (Bank 1 or Single Sensor)',
  P0401: 'Exhaust Gas Recirculation Flow Insufficient Detected',
  P0420: 'Catalyst System Efficiency Below Threshold (Bank 1)',
  P0442: 'Evaporative Emission System Leak Detected (Small Leak)',
  P0455: 'Evaporative Emission System Leak Detected (Large Leak)',
  P0500: 'Vehicle Speed Sensor "A"',
  P0505: 'Idle Control System',
  P0562: 'System Voltage Low',
  P0563: 'System Voltage High',
  P0700: 'Transmission Control System (MIL Request)',
  U0100: 'Lost Communication With ECM/PCM "A"',
  U0101: 'Lost Communication With TCM',
};

/** Whether a code's meaning is set by the standard or by the car's manufacturer. */
function standardCode(system, second, third) {
  if (second === '0') return true;
  if (second === '1') return false;
  if (second === '2') return system === 'P';
  if (system === 'P') return !'0123'.includes(third);
  return true;
}

/**
 * A fault code, taken apart. Null when the text is not a code.
 * area: 'powertrain' or 'network' when the standard names the third character's area, otherwise null.
 */
export function readCode(text) {
  const code = String(text || '').trim().toUpperCase();
  if (!/^[PBCU][0-3][0-9A-F]{3}$/.test(code)) return null;
  const [system, second, third] = code;
  const standard = standardCode(system, second, third);
  let area = null;
  if (standard && system === 'P') area = 'powertrain';
  if (standard && system === 'U' && second === '0') area = 'network';
  return { code, system, second, third, last: code.slice(3), standard, area, title: commonCodes[code] || null };
}
