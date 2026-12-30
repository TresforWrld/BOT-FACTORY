'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const { slugify, validateConfig, normalizeConfig } = require('../src/config');
const { formatMoney, formatCatalogue, pickCatalogueItem } = require('../src/catalogue');
const { createBookingSession, advanceBooking, formatServices } = require('../src/booking');
const { calculateInvoice, formatInvoice } = require('../src/invoice');
const { createLeadSession, firstLeadQuestion, advanceLead } = require('../src/lead');
const { generateBot } = require('../src/generator');

const example = JSON.parse(
  fs.readFileSync(path.join(__dirname, '..', 'examples', 'business.json'), 'utf8')
);
const config = normalizeConfig(example);

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bot-factory-'));
}

/* ---------- config validation ---------- */

test('example config is valid and slugifies', () => {
  assert.deepEqual(validateConfig(example), { ok: true, errors: [] });
  assert.equal(slugify('Lusaka Fresh Bakery'), 'lusaka-fresh-bakery');
  assert.equal(slugify('  Café & Co! '), 'cafe-co');
  assert.equal(config.slug, 'lusaka-fresh-bakery');
});

test('validation reports every problem at once', () => {
  const bad = {
    businessName: '',
    catalogue: [{ name: '', price: -5 }, 'nope'],
    booking: { services: [{ price: 'free' }] },
    invoice: { taxRatePercent: 150 },
    leadCapture: { fields: [{ key: 'name' }] }
  };
  const { ok, errors } = validateConfig(bad);
  assert.equal(ok, false);
  const joined = errors.join('\n');
  for (const fragment of ['businessName', 'catalogue[0].name', 'catalogue[0].price',
    'catalogue[1]', 'booking.services[0].name', 'booking.services[0].price',
    'invoice.taxRatePercent', 'leadCapture.fields[0].question']) {
    assert.ok(joined.includes(fragment), 'missing error for ' + fragment);
  }
});

test('validation rejects non-objects and empty catalogue', () => {
  assert.equal(validateConfig(null).ok, false);
  assert.equal(validateConfig([1, 2]).ok, false);
  assert.equal(validateConfig({ businessName: 'X', catalogue: [] }).ok, false);
  assert.equal(validateConfig({ businessName: 'X' }).ok, false);
});

/* ---------- catalogue ---------- */

test('catalogue formatting lists numbered items with prices', () => {
  const text = formatCatalogue(config);
  assert.match(text, /\*Lusaka Fresh Bakery — Catalogue\*/);
  assert.match(text, /1\. \*White Bread Loaf\* — K25/);
  assert.match(text, /2\. \*Birthday Cake \(medium\)\* — K450/);
  assert.match(text, /Reply with the item number/);
});

test('money formatting handles thousands and decimals', () => {
  assert.equal(formatMoney(1200, 'K'), 'K1,200');
  assert.equal(formatMoney(25.5, 'K'), 'K25.50');
  assert.equal(formatMoney(0), 'K0');
});

test('picking a catalogue item requires a bare in-range number', () => {
  assert.equal(pickCatalogueItem(config, '2').item.name, 'Birthday Cake (medium)');
  assert.equal(pickCatalogueItem(config, ' 3 ').item.name, 'Meat Pie');
  assert.equal(pickCatalogueItem(config, '0'), null);
  assert.equal(pickCatalogueItem(config, '99'), null);
  assert.equal(pickCatalogueItem(config, 'two'), null);
  assert.equal(pickCatalogueItem(config, '2 cakes'), null);
});

/* ---------- invoice ---------- */

test('invoice totals: quantities, subtotal, tax, total', () => {
  const calc = calculateInvoice(
    [{ name: 'Bread', price: 25, qty: 2 }, { name: 'Cake', price: 450 }],
    { taxRatePercent: 16 }
  );
  assert.equal(calc.lines[0].total, 50);
  assert.equal(calc.subtotal, 500);
  assert.equal(calc.tax, 80);
  assert.equal(calc.total, 580);
});

test('invoice totals: no tax and rounding', () => {
  const calc = calculateInvoice([{ name: 'Pie', price: 18.333, qty: 3 }], {});
  assert.equal(calc.subtotal, 54.99);
  assert.equal(calc.tax, 0);
  assert.equal(calc.total, 54.99);
});

test('invoice text shows prefix, lines and total', () => {
  const text = formatInvoice(config, 1001, [{ name: 'Meat Pie', price: 18, qty: 2 }], 'Mary');
  assert.match(text, /Invoice LFB-1001/);
  assert.match(text, /Billed to: Mary/);
  assert.match(text, /Meat Pie x2 — K36/);
  assert.match(text, /\*Total: K36\*/);
  assert.ok(!text.includes('Tax ('), 'no tax line at 0%');
});

/* ---------- booking ---------- */

test('booking flow: service -> when -> name -> confirmation', () => {
  assert.match(formatServices(config), /1\. \*Cake tasting\* — K100 \(30 min\)/);
  let session = createBookingSession();
  let r = advanceBooking(config, session, '1');
  assert.equal(r.session.step, 'when');
  assert.match(r.reply, /Cake tasting/);
  r = advanceBooking(config, r.session, 'Saturday 10:00');
  assert.equal(r.session.step, 'name');
  r = advanceBooking(config, r.session, 'Mary N');
  assert.equal(r.session.done, true);
  assert.match(r.reply, /Booking received/);
  assert.match(r.reply, /Saturday 10:00/);
  assert.match(r.reply, /Price: K100/);
});

test('booking flow: bad service number and cancel', () => {
  const session = createBookingSession();
  const bad = advanceBooking(config, session, '9');
  assert.equal(bad.session.step, 'service');
  assert.match(bad.reply, /between 1 and 2/);
  const cancelled = advanceBooking(config, session, 'menu');
  assert.equal(cancelled.session.cancelled, true);
});

/* ---------- lead capture ---------- */

test('lead flow asks each field then summarises', () => {
  assert.equal(firstLeadQuestion(config), 'What is your full name?');
  let r = advanceLead(config, createLeadSession(), 'Mary N');
  assert.match(r.reply, /Which area/);
  r = advanceLead(config, r.session, 'Chilenje');
  assert.match(r.reply, /interested in ordering/);
  r = advanceLead(config, r.session, 'Birthday cake');
  assert.equal(r.session.done, true);
  assert.match(r.reply, /name: Mary N/);
  assert.match(r.reply, /interest: Birthday cake/);
});

/* ---------- generator ---------- */

test('generator creates the expected bot folder and files', () => {
  const out = tmpDir();
  const result = generateBot(example, out);
  assert.equal(result.slug, 'lusaka-fresh-bakery');
  const expected = ['package.json', 'index.js', 'config.json', 'README.md',
    '.env.example', '.gitignore',
    path.join('lib', 'catalogue.js'), path.join('lib', 'booking.js'),
    path.join('lib', 'invoice.js'), path.join('lib', 'lead.js')];
  assert.deepEqual(result.files.slice().sort(), expected.slice().sort());
  for (const rel of expected) {
    assert.ok(fs.existsSync(path.join(result.dir, rel)), rel + ' should exist');
  }

  const pkg = JSON.parse(fs.readFileSync(path.join(result.dir, 'package.json'), 'utf8'));
  assert.equal(pkg.name, 'lusaka-fresh-bakery-bot');
  assert.ok(pkg.dependencies['@whiskeysockets/baileys'], 'baileys dependency documented');

  const env = fs.readFileSync(path.join(result.dir, '.env.example'), 'utf8');
  assert.match(env, /^OWNER_NUMBER=$/m, 'placeholder only, no real number');

  const generatedConfig = JSON.parse(fs.readFileSync(path.join(result.dir, 'config.json'), 'utf8'));
  assert.equal(generatedConfig.businessName, 'Lusaka Fresh Bakery');
  assert.equal(generatedConfig.ownerNumber, undefined, 'owner number stripped from generated config');

  // Generated entry point must be syntactically valid Node.
  execFileSync(process.execPath, ['--check', path.join(result.dir, 'index.js')]);
});

test('generated bot conversation works without WhatsApp/Baileys installed', () => {
  const out = tmpDir();
  const { dir } = generateBot(example, out);
  const bot = require(path.join(dir, 'index.js'));

  let r = bot.handleText(null, 'menu');
  assert.match(r.reply, /Welcome to Lusaka Fresh Bakery/);
  assert.match(r.reply, /1\. View catalogue/);
  assert.match(r.reply, /2\. Book a service/);
  assert.match(r.reply, /3\. Leave your details/);

  r = bot.handleText(r.state, '1');
  assert.match(r.reply, /Catalogue/);
  r = bot.handleText(r.state, '3');
  assert.match(r.reply, /Order noted: \*Meat Pie\*/);
  assert.match(r.reply, /Invoice LFB-/);
  assert.match(r.notifyOwner, /New order/);

  r = bot.handleText(null, '2');
  r = bot.handleText(r.state, '1');
  r = bot.handleText(r.state, 'Saturday 10:00');
  r = bot.handleText(r.state, 'Mary N');
  assert.match(r.reply, /Booking received/);
  assert.match(r.notifyOwner, /New booking/);

  r = bot.handleText(null, '3');
  r = bot.handleText(r.state, 'Mary N');
  r = bot.handleText(r.state, 'Chilenje');
  r = bot.handleText(r.state, 'Cake');
  assert.match(r.reply, /has your details/);
  assert.match(r.notifyOwner, /New lead/);
});

test('generator refuses an invalid config', () => {
  assert.throws(
    () => generateBot({ businessName: '', catalogue: [] }, tmpDir()),
    /Invalid business config/
  );
});

test('minimal config (catalogue only) still generates a working menu', () => {
  const out = tmpDir();
  const { dir } = generateBot(
    { businessName: 'Solo Shop', catalogue: [{ name: 'Item', price: 10 }] }, out);
  const bot = require(path.join(dir, 'index.js'));
  const r = bot.handleText(null, 'hi');
  assert.match(r.reply, /1\. View catalogue/);
  assert.ok(!r.reply.includes('Book a service'));
});
