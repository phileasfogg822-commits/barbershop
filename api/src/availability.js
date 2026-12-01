'use strict';
/**
 * Availability — pure functions, no DB, fully unit-testable.
 *
 * Availability = shop hours ∩ barber rota − breaks − holidays − booked.
 * Times are "HH:MM" strings; dates are "YYYY-MM-DD". All computation is in
 * minutes since midnight. The transactional booking path in routes/bookings.js
 * re-checks the same overlap inside a DB transaction + relies on the
 * unique exclusion on (barber_id, starts_at) — this module is the slot math.
 */

function toMinutes(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + m;
}

function toHHMM(minutes) {
  const h = String(Math.floor(minutes / 60)).padStart(2, '0');
  const m = String(minutes % 60).padStart(2, '0');
  return `${h}:${m}`;
}

function overlaps(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Compute free start slots for one barber on one date.
 *
 * @param {Object} opts
 * @param {number} opts.serviceDurationMin
 * @param {number} [opts.slotLengthMin=15] grid step
 * @param {Object|null} opts.shopHours {start_time,end_time} or null (closed)
 * @param {Object|null} opts.rota {start_time,end_time,is_day_off} or null
 *   (null = fall back to shop hours, per SPEC §13 backwards-compatible rule)
 * @param {Array} [opts.breaks] [{start_time,end_time}]
 * @param {boolean} [opts.onHoliday] barber holiday covers this date
 * @param {Array} [opts.booked] [{start_time,end_time}] existing bookings
 * @returns {string[]} free start times "HH:MM"
 */
function computeFreeSlots(opts) {
  const {
    serviceDurationMin,
    slotLengthMin = 15,
    shopHours,
    rota = null,
    breaks = [],
    onHoliday = false,
    booked = [],
  } = opts;
  if (onHoliday) return [];
  if (!shopHours) return [];
  // Rota wins when present; a day-off rota closes the day.
  let window = { start: toMinutes(shopHours.start_time), end: toMinutes(shopHours.end_time) };
  if (rota) {
    if (rota.is_day_off) return [];
    window = {
      start: Math.max(window.start, toMinutes(rota.start_time)),
      end: Math.min(window.end, toMinutes(rota.end_time)),
    };
  }
  if (window.end - window.start < serviceDurationMin) return [];

  const blocked = [
    ...breaks.map((b) => ({ start: toMinutes(b.start_time), end: toMinutes(b.end_time) })),
    ...booked.map((b) => ({ start: toMinutes(b.start_time), end: toMinutes(b.end_time) })),
  ];

  const free = [];
  for (let t = window.start; t + serviceDurationMin <= window.end; t += slotLengthMin) {
    const end = t + serviceDurationMin;
    if (!blocked.some((b) => overlaps(t, end, b.start, b.end))) free.push(toHHMM(t));
  }
  return free;
}

/**
 * Cancellation rule (SPEC §13.6): a booking cannot be cancelled inside the
 * shop's cancellation notice window unless the owner overrides.
 * Returns { allowed: bool, reason?: string }.
 */
function canCancel(startsAt, now, noticeHours, isOwnerOverride) {
  if (isOwnerOverride) return { allowed: true };
  const msLeft = new Date(startsAt).getTime() - new Date(now).getTime();
  if (msLeft <= 0) return { allowed: false, reason: 'This booking has already started or passed' };
  if (msLeft < noticeHours * 60 * 60 * 1000) {
    return {
      allowed: false,
      reason: `Cancellations need at least ${noticeHours} hours' notice — please contact the shop`,
    };
  }
  return { allowed: true };
}

module.exports = { toMinutes, toHHMM, overlaps, computeFreeSlots, canCancel };
