'use strict';
/* Lead-capture conversation state — pure state machine, no I/O.
   Asks each configured field in order, then summarises.
   Copied into every generated bot (lib/lead.js). */

function fieldsOf(config) {
  return (config.leadCapture && config.leadCapture.fields) || [];
}

function createLeadSession() {
  return { index: 0, answers: {}, done: false, cancelled: false };
}

function firstLeadQuestion(config) {
  const fields = fieldsOf(config);
  return fields.length ? fields[0].question : null;
}

/** Record one answer and return the next question or the summary. */
function advanceLead(config, session, input) {
  const fields = fieldsOf(config);
  const text = String(input || '').trim();
  const next = { index: session.index, answers: Object.assign({}, session.answers), done: false, cancelled: false };

  if (/^(menu|cancel|stop)$/i.test(text)) {
    next.cancelled = true;
    next.done = true;
    return { session: next, reply: 'No problem — cancelled. Reply *menu* to see options.' };
  }
  if (next.index >= fields.length) {
    next.done = true;
    return { session: next, reply: formatLeadSummary(config, next) };
  }
  if (!text) {
    return { session: next, reply: fields[next.index].question };
  }

  next.answers[fields[next.index].key] = text;
  next.index += 1;

  if (next.index < fields.length) {
    return { session: next, reply: fields[next.index].question };
  }
  next.done = true;
  return { session: next, reply: formatLeadSummary(config, next) };
}

function formatLeadSummary(config, session) {
  const lines = [`Thank you! *${config.businessName}* has your details:`, ''];
  fieldsOf(config).forEach((field) => {
    lines.push(`${field.key}: ${session.answers[field.key] || '-'}`);
  });
  lines.push('', 'We will get back to you soon.');
  return lines.join('\n');
}

module.exports = { createLeadSession, firstLeadQuestion, advanceLead, formatLeadSummary };
