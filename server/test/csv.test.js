// The orders CSV (05 §11.4): formula neutralising, quoting, BOM, Malaysia times.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ordersCsv, neutralise, CSV_COLUMNS } from '../commerce/csv.js';
import { makeApp, orderBody, my } from './helpers/setup.js';

test('cells starting with = + - @ tab or CR get an apostrophe', () => {
  for (const v of ['=HYPERLINK("x")', '+60123', '-1', '@SUM(A1)', '\tx', '\rx']) assert.equal(neutralise(v)[0], "'", v);
  for (const v of ['Ali', '12 Jalan', '', null]) assert.notEqual(neutralise(v)[0], "'");
});

test('BOM, CRLF, every cell quoted, quotes doubled, names in any script', () => {
  const csv = ordersCsv([{
    orderNo: 'BYK-7K3M9Q', paidAt: my('2027-01-01T09:02:00'), customerName: '=cmd|"/c calc"!A1', phoneE164: '+60123456789',
    addressLine1: '12 "Jalan" SS 2/24', addressLine2: null, postcode: '47300', city: 'Petaling Jaya', stateCode: 'MY-10',
    items: [{ quantity: 2 }], pioneerNumbers: [7], totalSen: 18800, provider: 'manual', paidPayment: { providerRef: 'BYK-7K3M9Q-1' },
  }, {
    orderNo: 'BYK-AAAAAA', paidAt: null, customerName: '陈美玲', phoneE164: '+60111111111', addressLine1: 'x', addressLine2: '', postcode: '88000',
    city: 'Kota Kinabalu', stateCode: 'MY-12', items: [{ quantity: 1 }], pioneerNumbers: [], totalSen: 10700, provider: 'leanx', paidPayment: { method: 'FPX', providerRef: 'BYK-AAAAAA-2' },
  }]);
  assert.ok(csv.startsWith('\uFEFF'));
  const lines = csv.slice(1).split('\r\n');
  assert.equal(lines.at(-1), '');
  assert.equal(lines.length, 4);
  assert.equal(lines[0], CSV_COLUMNS.map((c) => `"${c}"`).join(','));
  assert.match(lines[1], /^"BYK-7K3M9Q","2027-01-01 09:02","'=cmd\|""\/c calc""!A1","'\+60123456789"/);
  assert.match(lines[1], /"12 ""Jalan"" SS 2\/24"/);
  assert.match(lines[1], /"#007","188\.00","Bank transfer","BYK-7K3M9Q-1"$/);
  assert.match(lines[2], /"陈美玲"/);
  assert.match(lines[2], /"Sabah"/);
  assert.match(lines[2], /"FPX \(LeanX\)","BYK-AAAAAA-2"$/);
});

test('the admin export: filters, headers and a header row when empty', async (tt) => {
  const t = await makeApp();
  tt.after(t.cleanup);
  const empty = await t.admin('GET', '/api/admin/export.csv');
  assert.equal(empty.status, 200);
  assert.equal(empty.headers.get('content-type'), 'text/csv; charset=utf-8');
  assert.match(empty.headers.get('content-disposition'), /^attachment; filename="byki-orders-2027-01-01\.csv"$/);
  assert.equal(empty.headers.get('cache-control'), 'no-store');
  assert.equal(empty.text.split('\r\n').length, 2);

  const a = await t.call('POST', '/api/orders', { body: orderBody(), key: true });
  await t.admin('POST', `/api/admin/orders/${a.json.orderNo}/mark-paid`, { body: { amountSen: 9900, bankRef: 'R', receivedOn: '2027-01-01' } });
  await t.call('POST', '/api/orders', { body: orderBody({ customer: { email: 'b@example.test', phone: '0198765432' } }), key: true });
  const toShip = await t.admin('GET', '/api/admin/export.csv?status=to_ship');
  assert.equal(toShip.text.split('\r\n').length, 3, 'header, one paid order, final newline');
  const all = await t.admin('GET', '/api/admin/export.csv?from=2027-01-01&to=2027-01-01');
  assert.equal(all.text.split('\r\n').length, 4);
  const none = await t.admin('GET', '/api/admin/export.csv?from=2027-01-02');
  assert.equal(none.text.split('\r\n').length, 2);
  assert.equal((await t.admin('GET', '/api/admin/export.csv?from=01-01-2027')).status, 400);
  assert.equal((await t.admin('GET', '/api/admin/export.csv?status=bogus')).status, 400);
  assert.equal((await t.call('GET', '/api/admin/export.csv')).status, 401, 'no token');
});
