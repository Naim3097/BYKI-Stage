// States, postcodes and delivery zones (05-commerce-architecture.md §6.4).
//
// Postcode prefixes, checked on 29 December 2026 against "Postal codes in Malaysia"
// (https://en.wikipedia.org/wiki/Postal_codes_in_Malaysia), which gives Labuan 87xxx
// to 87033, Sabah 88xxx to 91309 and Sarawak 93xxx to 98859, and assigns no state to
// the prefixes 00, 92 and 99. Pos Malaysia's own list was not fetched (assumed to
// agree). Couriers deliver by postcode, so the zone comes from the postcode, and the
// chosen state must be in the same zone because the zone sets the price.

/** ISO 3166-2:MY codes, so the stored value is the same in both languages. */
export const STATES = {
  'MY-01': { en: 'Johor', ms: 'Johor', zone: 'west' },
  'MY-02': { en: 'Kedah', ms: 'Kedah', zone: 'west' },
  'MY-03': { en: 'Kelantan', ms: 'Kelantan', zone: 'west' },
  'MY-04': { en: 'Melaka', ms: 'Melaka', zone: 'west' },
  'MY-05': { en: 'Negeri Sembilan', ms: 'Negeri Sembilan', zone: 'west' },
  'MY-06': { en: 'Pahang', ms: 'Pahang', zone: 'west' },
  'MY-07': { en: 'Pulau Pinang', ms: 'Pulau Pinang', zone: 'west' },
  'MY-08': { en: 'Perak', ms: 'Perak', zone: 'west' },
  'MY-09': { en: 'Perlis', ms: 'Perlis', zone: 'west' },
  'MY-10': { en: 'Selangor', ms: 'Selangor', zone: 'west' },
  'MY-11': { en: 'Terengganu', ms: 'Terengganu', zone: 'west' },
  'MY-12': { en: 'Sabah', ms: 'Sabah', zone: 'east' },
  'MY-13': { en: 'Sarawak', ms: 'Sarawak', zone: 'east' },
  'MY-14': { en: 'Kuala Lumpur', ms: 'Wilayah Persekutuan Kuala Lumpur', zone: 'west' },
  'MY-15': { en: 'Labuan', ms: 'Wilayah Persekutuan Labuan', zone: 'east' },
  'MY-16': { en: 'Putrajaya', ms: 'Wilayah Persekutuan Putrajaya', zone: 'west' },
};

/**
 * The zone of a postcode, or an error code.
 * @returns {{ zone: 'west'|'east' } | { error: 'postcode_format'|'postcode_unknown' }}
 */
export function zoneOfPostcode(postcode) {
  if (typeof postcode !== 'string' || !/^\d{5}$/.test(postcode)) return { error: 'postcode_format' };
  const prefix = Number(postcode.slice(0, 2));
  if (prefix === 0 || prefix === 92 || prefix === 99) return { error: 'postcode_unknown' };
  if (prefix >= 87) return { zone: 'east' }; // 87 Labuan, 88 to 91 Sabah, 93 to 98 Sarawak
  return { zone: 'west' }; // 01 to 86
}

/**
 * Zone for a postcode and state pair. A mismatch inside a zone (Kuala Lumpur with a
 * Selangor postcode) is accepted; a mismatch across zones is refused.
 * @returns {{ zone: 'west'|'east' } | { error: string, field: string }}
 */
export function deliveryZone(postcode, stateCode) {
  const state = STATES[stateCode];
  if (!state) return { error: 'state_unknown', field: 'address.state' };
  const byPostcode = zoneOfPostcode(postcode);
  if (byPostcode.error) return { error: byPostcode.error, field: 'address.postcode' };
  if (byPostcode.zone !== state.zone) return { error: 'postcode_zone_mismatch', field: 'address.postcode' };
  return { zone: byPostcode.zone };
}

/** "Peninsular Malaysia" or "Sabah, Sarawak and Labuan", for staff emails and views. */
export function zoneName(zone, locale = 'en') {
  if (zone === 'east') return locale === 'ms' ? 'Sabah, Sarawak dan Labuan' : 'Sabah, Sarawak and Labuan';
  return locale === 'ms' ? 'Semenanjung Malaysia' : 'Peninsular Malaysia';
}
