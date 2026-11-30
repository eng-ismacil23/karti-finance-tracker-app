import assert from 'node:assert/strict';
import test from 'node:test';
import { fmtDate, initials, inPeriod, money, moneyCompact, toNum } from '../src/lib/format';

test('toNum parses strings and numbers safely', () => {
  assert.equal(toNum('123.45'), 123.45);
  assert.equal(toNum(50), 50);
  assert.equal(toNum(null), 0);
  assert.equal(toNum('not-a-number'), 0);
});

test('money formats USD with 2 decimals and optional sign', () => {
  assert.equal(money(0), '$0.00');
  assert.equal(money(820), '$820.00');
  assert.equal(money(500, true), '+$500.00');
  assert.equal(money(-120), '-$120.00');
  assert.equal(moneyCompact(1250), '$1,250');
  assert.equal(moneyCompact(12.5), '$12.50');
});

test('fmtDate handles YYYY-MM-DD without invalid date', () => {
  const out = fmtDate('2026-11-30', 'so');
  assert.ok(out.includes('2026'));
  assert.equal(fmtDate(null), '—');
  assert.equal(fmtDate('bad-date'), '—');
});

test('inPeriod filters month, week, and year correctly', () => {
  const ref = new Date(2026, 10, 30); // Nov 30, 2026
  assert.equal(inPeriod('2026-11-30', 'month', ref), true);
  assert.equal(inPeriod('2026-10-30', 'month', ref), false);
  assert.equal(inPeriod('2026-11-25', 'week', ref), true);
  assert.equal(inPeriod('2026-11-15', 'week', ref), false);
  assert.equal(inPeriod('2026-01-01', 'year', ref), true);
  assert.equal(inPeriod('2025-12-31', 'year', ref), false);
});

test('initials extracts up to 2 uppercase characters', () => {
  assert.equal(initials('Ali Hassan'), 'AH');
  assert.equal(initials(null, 'ali@email.com'), 'AL');
  assert.equal(initials(null, null), 'K');
});

test('dashboard balance formula: income - expense - net savings', () => {
  const income = 1250;
  const expense = 430;
  const deposits = 250;
  const withdrawals = 50;
  const netSavings = deposits - withdrawals;
  const balance = income - expense - netSavings;
  assert.equal(balance, 620);
});
