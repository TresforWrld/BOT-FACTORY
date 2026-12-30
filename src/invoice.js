'use strict';
/* Invoice maths + text — pure functions.
   Copied into every generated bot (lib/invoice.js). */

const { formatMoney } = require('./catalogue');

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

/**
 * items: [{ name, price, qty? }]  settings: { taxRatePercent? }
 * Returns { lines: [{name, price, qty, total}], subtotal, tax, total, taxRatePercent }
 */
function calculateInvoice(items, settings) {
  const taxRatePercent = (settings && settings.taxRatePercent) || 0;
  const lines = (items || []).map((item) => {
    const qty = Number.isInteger(item.qty) && item.qty > 0 ? item.qty : 1;
    const price = round2(item.price);
    return { name: item.name, price, qty, total: round2(price * qty) };
  });
  const subtotal = round2(lines.reduce((sum, l) => sum + l.total, 0));
  const tax = round2(subtotal * (taxRatePercent / 100));
  return { lines, subtotal, tax, total: round2(subtotal + tax), taxRatePercent };
}

function formatInvoice(config, invoiceNumber, items, customerName) {
  const settings = config.invoice || {};
  const calc = calculateInvoice(items, settings);
  const prefix = settings.prefix || 'INV';
  const lines = [
    `*${config.businessName}*`,
    `Invoice ${prefix}-${invoiceNumber}`
  ];
  if (customerName) lines.push(`Billed to: ${customerName}`);
  lines.push('');
  calc.lines.forEach((l) => {
    const qtyText = l.qty > 1 ? ` x${l.qty}` : '';
    lines.push(`• ${l.name}${qtyText} — ${formatMoney(l.total, config.currency)}`);
  });
  lines.push('', `Subtotal: ${formatMoney(calc.subtotal, config.currency)}`);
  if (calc.taxRatePercent > 0) {
    lines.push(`Tax (${calc.taxRatePercent}%): ${formatMoney(calc.tax, config.currency)}`);
  }
  lines.push(`*Total: ${formatMoney(calc.total, config.currency)}*`);
  if (settings.footer) lines.push('', settings.footer);
  return lines.join('\n');
}

module.exports = { calculateInvoice, formatInvoice, round2 };
