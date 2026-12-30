'use strict';
/* Booking conversation state — pure state machine, no I/O.
   Steps: choose service -> give date/time -> give name -> done.
   Copied into every generated bot (lib/booking.js). */

const { formatMoney } = require('./catalogue');

function formatServices(config) {
  const services = (config.booking && config.booking.services) || [];
  const lines = [`*${config.businessName} — Book a service*`, ''];
  services.forEach((svc, i) => {
    let line = `${i + 1}. *${svc.name}*`;
    if (typeof svc.price === 'number') line += ` — ${formatMoney(svc.price, config.currency)}`;
    if (svc.durationMinutes) line += ` (${svc.durationMinutes} min)`;
    lines.push(line);
  });
  lines.push('', 'Reply with the service number, or *menu* to go back.');
  return lines.join('\n');
}

function createBookingSession() {
  return { step: 'service', service: null, when: null, name: null, done: false, cancelled: false };
}

/**
 * Advance the booking with one customer reply.
 * Returns { session, reply } — session is a new object; input is not mutated.
 */
function advanceBooking(config, session, input) {
  const text = String(input || '').trim();
  const next = Object.assign({}, session);

  if (/^(menu|cancel|stop)$/i.test(text)) {
    next.cancelled = true;
    next.done = true;
    return { session: next, reply: 'Booking cancelled. Reply *menu* to see options.' };
  }

  if (next.step === 'service') {
    const services = (config.booking && config.booking.services) || [];
    const n = /^\d+$/.test(text) ? parseInt(text, 10) : NaN;
    if (!Number.isInteger(n) || n < 1 || n > services.length) {
      return { session: next, reply: `Please reply with a number between 1 and ${services.length}.` };
    }
    next.service = services[n - 1];
    next.step = 'when';
    return { session: next, reply: `*${next.service.name}* noted. What day and time suits you? (e.g. Saturday 10:00)` };
  }

  if (next.step === 'when') {
    if (text.length < 3) {
      return { session: next, reply: 'Please give a day and time, e.g. Saturday 10:00.' };
    }
    next.when = text;
    next.step = 'name';
    return { session: next, reply: 'And what name should we book it under?' };
  }

  if (next.step === 'name') {
    if (text.length < 2) {
      return { session: next, reply: 'Please give the name for the booking.' };
    }
    next.name = text;
    next.step = 'done';
    next.done = true;
    return { session: next, reply: formatBookingConfirmation(config, next) };
  }

  return { session: next, reply: 'This booking is already complete. Reply *menu* to start again.' };
}

function formatBookingConfirmation(config, session) {
  const lines = [
    `*Booking received — ${config.businessName}*`,
    '',
    `Service: ${session.service ? session.service.name : '-'}`,
    `When: ${session.when || '-'}`,
    `Name: ${session.name || '-'}`
  ];
  if (session.service && typeof session.service.price === 'number') {
    lines.push(`Price: ${formatMoney(session.service.price, config.currency)}`);
  }
  lines.push('', 'We will confirm shortly. Thank you!');
  return lines.join('\n');
}

module.exports = { formatServices, createBookingSession, advanceBooking, formatBookingConfirmation };
