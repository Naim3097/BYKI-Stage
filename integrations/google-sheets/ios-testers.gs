/**
 * BYKI iPhone tester sign-ups, saved in this Google Sheet (the owner, 1 January 2027, item 11).
 *
 * How it fits: a visitor fills in the form on bykiofficial.com/iphone. The website's server (server/testers/ios.js)
 * checks the details and posts them here with a shared secret. This script checks the secret and the details again,
 * refuses a second row for an email or phone the sheet already has, adds the row, and answers. The website tells the
 * visitor "You are on the list" only after this script has answered "added" or "duplicate".
 *
 * Set up once, as README.md in this folder says: paste this file into the sheet's Apps Script editor
 * (Extensions, Apps Script), run setup(), deploy as a web app (Execute as: Me; Who has access: Anyone), then put the
 * web app URL and the secret in Vercel as IOS_TESTERS_URL and IOS_TESTERS_SECRET.
 *
 * Columns: Submitted (Malaysia time) | Full name | Email | Phone | Language
 * The secret lives in Script Properties (Project Settings), never in this file.
 */

var SHEET_NAME = 'iPhone testers';
var HEADERS = ['Submitted (Malaysia time)', 'Full name', 'Email', 'Phone', 'Language'];
var LIMITS = { name: 80, email: 120, phone: 20 };
var TIME_ZONE = 'Asia/Kuala_Lumpur';

/** Run once from the editor: makes the tab and its headings, and the secret (shown in the execution log). */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Open this script from the sheet (Extensions, Apps Script), then run setup again.');
  ss.setSpreadsheetTimeZone(TIME_ZONE);
  var props = PropertiesService.getScriptProperties();
  props.setProperty('SHEET_ID', ss.getId());
  testersSheet_(ss);
  var secret = props.getProperty('TESTERS_SECRET');
  if (!secret) {
    secret = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    props.setProperty('TESTERS_SECRET', secret);
  }
  Logger.log('Set up. In Vercel, set IOS_TESTERS_SECRET to: ' + secret);
  Logger.log('Next: Deploy, New deployment, Web app (Execute as: Me; Who has access: Anyone), and set IOS_TESTERS_URL to its URL.');
}

/** The website's sign-ups arrive here. Always answers JSON: { ok: true, status } or { ok: false, error }. */
function doPost(e) {
  var body;
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '');
  } catch (err) {
    return reply_({ ok: false, error: 'bad_request' });
  }
  if (!body || typeof body !== 'object') return reply_({ ok: false, error: 'bad_request' });

  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty('TESTERS_SECRET') || '';
  if (!secret || !sameText_(String(body.secret || ''), secret)) return reply_({ ok: false, error: 'unauthorized' });

  var t = clean_(body);
  if (!t) return reply_({ ok: false, error: 'invalid' });

  // One sign-up at a time, so two at the same moment cannot both pass the duplicate check.
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return reply_({ ok: false, error: 'busy' });
  try {
    var sheet = testersSheet_(openSheet_(props));
    var last = sheet.getLastRow();
    if (last > 1) {
      var rows = sheet.getRange(2, 3, last - 1, 2).getValues(); // Email, Phone
      var phoneKey = phoneKey_(t.phone);
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][0]).trim().toLowerCase() === t.email || (phoneKey && phoneKey_(rows[i][1]) === phoneKey)) {
          return reply_({ ok: true, status: 'duplicate' });
        }
      }
    }
    sheet.appendRow([new Date(), safe_(t.name), safe_(t.email), safe_(t.phone), t.lang]);
    SpreadsheetApp.flush();
    return reply_({ ok: true, status: 'added' });
  } catch (err) {
    console.error('iPhone testers: the row was not saved: ' + (err && err.message));
    return reply_({ ok: false, error: 'save_failed' });
  } finally {
    lock.releaseLock();
  }
}

/** Opening the web app address in a browser shows only that it is running; it never shows sign-ups. */
function doGet() {
  return reply_({ ok: true, service: 'BYKI iPhone testers' });
}

// ---- Helpers ----------------------------------------------------------------------------------------------------

function reply_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function openSheet_(props) {
  var id = props.getProperty('SHEET_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

/** The tab, made with its headings if it is missing (so a renamed or deleted tab never loses a sign-up). */
function testersSheet_(ss) {
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.getRange('A2:A').setNumberFormat('yyyy-mm-dd hh:mm:ss');
  }
  return sheet;
}

/** The same checks as the website (src/lib/tester.js), so nothing else can be written here. */
function clean_(b) {
  var name = text_(b.name, LIMITS.name);
  if (!name || !/\p{L}/u.test(name) || /https?:|www\./i.test(name)) return null;
  var email = text_(b.email, LIMITS.email);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  var phone = typeof b.phone === 'string' ? b.phone.trim() : '';
  if (!/^\+60\d{8,10}$/.test(phone)) return null;
  return { name: name, email: email.toLowerCase(), phone: phone, lang: b.lang === 'ms' ? 'ms' : 'en' };
}

function text_(value, max) {
  if (typeof value !== 'string') return null;
  var t = value.replace(/\s+/g, ' ').trim();
  return t && t.length <= max && !/[\u0000-\u001f\u007f-\u009f]/.test(t) ? t : null;
}

/** A number without its country code or leading 0, so +60123456789 and 012-345 6789 match. */
function phoneKey_(value) {
  var d = String(value == null ? '' : value).replace(/\D/g, '');
  if (d.indexOf('60') === 0) d = d.slice(2);
  if (d.indexOf('0') === 0) d = d.slice(1);
  return d;
}

/**
 * Text the sheet must never read as a formula or a number: a leading = + - @ (or tab, return) gets an apostrophe,
 * which the sheet hides. So a phone stays "+60123456789", and a name cannot become a formula.
 */
function safe_(value) {
  return /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
}

/** Compares every character, so the time taken never shows how much of a guessed secret was right. */
function sameText_(a, b) {
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
