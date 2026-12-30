'use strict';
/* Catalogue formatting — pure functions, shared by the factory tests
   and copied into every generated bot (lib/catalogue.js). */

function formatMoney(amount, currency) {
  const symbol = currency || 'K';
  const value = Number(amount) || 0;
  const text = Number.isInteger(value)
    ? value.toLocaleString('en-US')
    : value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return symbol + text;
}

/** WhatsApp-friendly numbered catalogue text. */
function formatCatalogue(config) {
  const lines = [`*${config.businessName} — Catalogue*`, ''];
  config.catalogue.forEach((item, i) => {
    lines.push(`${i + 1}. *${item.name}* — ${formatMoney(item.price, config.currency)}`);
    if (item.description) lines.push(`   ${item.description}`);
  });
  lines.push('', 'Reply with the item number to order, or *menu* to go back.');
  return lines.join('\n');
}

/** Parse a customer's reply into a catalogue item, or null. */
function pickCatalogueItem(config, reply) {
  const n = parseInt(String(reply || '').trim(), 10);
  if (!Number.isInteger(n) || n < 1 || n > config.catalogue.length) return null;
  // Reject replies like "2 cakes" being read as a plain pick of item 2
  // only when they are not a bare number.
  if (!/^\d+$/.test(String(reply).trim())) return null;
  return { index: n - 1, item: config.catalogue[n - 1] };
}

module.exports = { formatMoney, formatCatalogue, pickCatalogueItem };
