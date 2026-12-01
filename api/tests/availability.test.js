'use strict';
/**
 * Availability unit tests — pure slot math, no DB needed.
 * Run: npm test (from api/)
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { computeFreeSlots, overlaps, canCancel } = require('../src/availability');

const shopHours = { start_time: '09:00', end_time: '17:00' };

test('full day, 30-min service on a 15-min grid', () => {
  const slots = computeFreeSlots({ serviceDurationMin: 30, shopHours });
  assert.equal(slots[0], '09:00');
  assert.equal(slots[slots.length - 1], '16:30');
  assert.equal(slots.length, 31); // 09:00..16:30 step 15
});

test('booked slot blocks overlapping starts, frees the rest', () => {
  const slots = computeFreeSlots({
    serviceDurationMin: 30, shopHours,
    booked: [{ start_time: '10:00', end_time: '10:30' }],
  });
  assert.ok(!slots.includes('10:00'));
  assert.ok(!slots.includes('09:45')); // 09:45+30 overlaps 10:00
  assert.ok(slots.includes('10:30'));
  assert.ok(slots.includes('09:30'));
});

test('break (lunch) blocks slots that overlap it', () => {
  const slots = computeFreeSlots({
    serviceDurationMin: 30, shopHours,
    breaks: [{ start_time: '13:00', end_time: '14:00' }],
  });
  assert.ok(!slots.includes('13:00'));
  assert.ok(!slots.includes('12:45'));
  assert.ok(slots.includes('14:00'));
  assert.ok(slots.includes('12:30'));
});

test('day-off rota closes the day; holiday closes the day', () => {
  assert.deepEqual(computeFreeSlots({
    serviceDurationMin: 30, shopHours,
    rota: { start_time: '09:00', end_time: '17:00', is_day_off: true },
  }), []);
  assert.deepEqual(computeFreeSlots({ serviceDurationMin: 30, shopHours, onHoliday: true }), []);
});

test('rota narrows shop hours (barber starts later)', () => {
  const slots = computeFreeSlots({
    serviceDurationMin: 30, shopHours,
    rota: { start_time: '11:00', end_time: '15:00', is_day_off: false },
  });
  assert.equal(slots[0], '11:00');
  assert.equal(slots[slots.length - 1], '14:30');
});

test('no rota rows = shop hours (backwards compatible)', () => {
  const slots = computeFreeSlots({ serviceDurationMin: 60, shopHours, rota: null });
  assert.equal(slots[0], '09:00');
  assert.equal(slots[slots.length - 1], '16:00');
});

test('closed shop (no hours) has no slots', () => {
  assert.deepEqual(computeFreeSlots({ serviceDurationMin: 30, shopHours: null }), []);
});

test('overlap helper: touching edges do not overlap', () => {
  assert.equal(overlaps(600, 630, 630, 660), false);
  assert.equal(overlaps(600, 631, 630, 660), true);
});

test('cancel window: inside notice is blocked, outside is allowed, owner overrides', () => {
  const start = new Date('2026-12-02T10:00:00Z');
  const twoHoursBefore = new Date('2026-12-02T08:00:00Z');
  const fiveHoursBefore = new Date('2026-12-02T05:00:00Z');
  assert.equal(canCancel(start, twoHoursBefore, 4, false).allowed, false);
  assert.equal(canCancel(start, fiveHoursBefore, 4, false).allowed, true);
  assert.equal(canCancel(start, twoHoursBefore, 4, true).allowed, true);
  assert.equal(canCancel(start, new Date('2026-12-02T10:30:00Z'), 4, false).allowed, false);
});
