// The compatibility checker's data (03b §6.3; rulings C10 and C20). Owner: the compatibility builder (07 §2.2).
// Plain data. /compatibility loads it on first use, as its own chunk, never in the page's first load (07 §14):
// src/pages/compatibility/data.js imports it when someone starts on the checker or opens a result link.
//
// Sources (ruling C20): only the old site's compatibility content (772ca36) and 03b §6.3. Nothing is invented:
// a car no source covers gets "Not tested yet", and the owner's tested list replaces this when it arrives (Q10).
// - expectedFrom: the year from which a petrol car is "Expected to work". 03b §6.3 gives [2010] as config that
//   tests set (Q10); ruling C10 makes it a provisional value that only routes a car to "Not tested yet". No
//   page prints it. Request compatibility-001 asks for it as a provisional fact, so it shows on the owner's
//   go-live list; this module keeps it until then.
// - makes: makes after the page's own list (verdict.js FIRST_MAKES: Perodua, Proton, then the main makes of petrol
//   cars sold in Malaysia). None yet.
// - models: per make, the Model question's options. None yet, so the page leaves the question out.
//   notTested: true marks a model the owner knows needs a test (03b §6.3 rule 3, "for example a model known to
//   use K-line").
// - tested: the owner's tested cars (Q10). Empty at launch, so no verdict says "Tested". Each entry is a
//   petrol car (03b §6.3 rule 2), with the date of the test.
//
// Shapes:
//   makes:  [{ id: 'honda', name: 'Honda' }]
//   models: { perodua: [{ id: 'myvi', name: 'Myvi' }, { id: 'kancil', name: 'Kancil', notTested: true }] }
//   tested: [{ make: 'perodua', model: 'myvi', from: 2018, to: 2024, date: '2027-01-15' }]

export const expectedFrom = 2010;

export const makes = [];

export const models = {};

export const tested = [];
