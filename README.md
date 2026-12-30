# BOT-FACTORY

A config-driven **WhatsApp business bot template engine** by **ANICADE TECH**
(Zambia). Describe a business in one JSON file — catalogue, booking services,
invoice settings, lead-capture questions — and the factory scaffolds a
ready-to-pair WhatsApp bot folder for it.

The factory itself has **zero dependencies** and its logic is fully tested.
The generated bot uses [Baileys](https://github.com/WhiskeySockets/Baileys)
(`@whiskeysockets/baileys`) and must be installed and paired by the owner —
see "Honest status" below.

## Quick start

```bash
node src/cli.js generate examples/business.json
```

This creates `output/lusaka-fresh-bakery/`:

```
output/lusaka-fresh-bakery/
├── index.js        bot entry: menu / catalogue / booking / invoice / lead handlers
├── config.json     the business config (edit this, not the code)
├── lib/            pure logic: catalogue.js, booking.js, invoice.js, lead.js
├── package.json    declares @whiskeysockets/baileys + pino
├── .env.example    OWNER_NUMBER placeholder (copy to .env, fill in)
├── .gitignore      node_modules, .env, auth/
└── README.md       setup + pairing steps for the owner
```

Use `--out <dir>` to generate somewhere else:

```bash
node src/cli.js generate my-shop.json --out ./bots
```

## Config format

See [`examples/business.json`](examples/business.json) for a full example
(a bakery with catalogue, booking, invoices and lead capture).

| Field | Required | Notes |
|---|---|---|
| `businessName` | yes | Also becomes the folder slug, e.g. `lusaka-fresh-bakery`. |
| `tagline` | no | Shown under the welcome line. |
| `currency` | no | Price prefix, default `K` (Zambian kwacha). |
| `ownerNumber` | no | Placeholder only, e.g. `2609XXXXXXXX`. Stripped from the generated bot — the real number goes in its `.env`, never in a committed config. |
| `catalogue` | yes | Non-empty array of `{ name, price, description? }`. |
| `booking.services` | no | Array of `{ name, price?, durationMinutes? }`. Omit `booking` to hide the menu option. |
| `invoice` | no | `{ prefix?, taxRatePercent?, footer? }`. Tax line only appears above 0%. |
| `leadCapture.fields` | no | Array of `{ key, question }`, asked in order. Omit to hide the menu option. |

Invalid configs are rejected with **every** problem listed at once, e.g.
`catalogue[0].price must be a number >= 0`.

## What the generated bot does

- `menu` / `hi` → numbered menu (options adapt to the config).
- **Catalogue** → numbered items; replying with an item number places an
  order, replies with an invoice (prefix, tax, footer from config), and
  notifies the owner number.
- **Booking** → pick a service, give day/time, give a name → confirmation
  to the customer, notification to the owner. `menu`/`cancel` aborts.
- **Lead capture** → asks each configured question, summarises, notifies
  the owner.
- Direct messages only — it never replies in groups.

## Owner setup for a generated bot

1. Node.js 18+, then `npm install` inside the generated folder.
2. Copy `.env.example` to `.env`, set `OWNER_NUMBER` (international format,
   digits only, e.g. `2609XXXXXXXX` with real digits).
3. `npm start` → a pairing code prints in the terminal.
4. WhatsApp → Settings → Linked devices → Link a device → Link with phone
   number instead → enter the code.
5. Keep the process running on a small server/panel host to stay online.
   Session files live in `auth/` — never share or commit them.

## Honest status (v1.0.0)

**Tested and working:** config validation, catalogue formatting, booking
and lead state machines, invoice maths/text, the generator's file output,
and the generated bot's full conversation logic (`handleText`) — all
covered by `npm test` (Node's built-in runner, no WhatsApp connection
needed). The generated `index.js` is syntax-checked in the tests.

**Not yet verified live:** an actual WhatsApp pairing + message round-trip
with Baileys installed. The connection code follows the standard Baileys
linked-device flow (pairing code, reconnect unless logged out), but the
owner's first `npm install` + pairing is the real-world test. Baileys is
an unofficial WhatsApp Web protocol — use a number you are comfortable
linking, and expect to re-pair if WhatsApp logs the session out.

**Not built (by design in v1):** database persistence (orders/bookings/
leads go to the owner as WhatsApp messages), payment collection, delivery
tracking, multi-item carts, admin dashboard.

## Roadmap

- Live pairing verification + a recorded test run.
- Optional JSON-file persistence for orders/bookings/leads.
- Multi-item cart with quantities.
- More templates (salon, restaurant, retail) as example configs.
- Optional payment-confirmation hook for mobile money.

## Development

```bash
npm test                  # 16 tests: logic, validation, generator, generated bot
npm run generate:example  # scaffold the example bakery bot into output/
```

Source layout: `src/config.js` (validation/slug), `src/catalogue.js`,
`src/booking.js`, `src/invoice.js`, `src/lead.js` (pure logic, copied into
each generated bot's `lib/`), `src/templates.js` (generated file contents),
`src/generator.js`, `src/cli.js`.

## License

MIT — see [LICENSE](LICENSE). Copyright (c) 2026 Tresfor / ANICADE TECH.
