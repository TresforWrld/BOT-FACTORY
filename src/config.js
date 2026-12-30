'use strict';
/* Config validation + slug helpers for BOT-FACTORY.
   Pure functions: no I/O, no WhatsApp. */

function slugify(name) {
  return String(name || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function isNonEmptyString(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

function isValidPrice(v) {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0;
}

/**
 * Validate a business config. Returns { ok, errors } — never throws
 * on bad user input, so the CLI can print every problem at once.
 */
function validateConfig(config) {
  const errors = [];
  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    return { ok: false, errors: ['config must be a JSON object'] };
  }

  if (!isNonEmptyString(config.businessName)) {
    errors.push('businessName is required (non-empty string)');
  } else if (!slugify(config.businessName)) {
    errors.push('businessName must contain at least one letter or number');
  }
  if (config.tagline !== undefined && typeof config.tagline !== 'string') {
    errors.push('tagline must be a string when present');
  }
  if (config.currency !== undefined && !isNonEmptyString(config.currency)) {
    errors.push('currency must be a non-empty string when present (e.g. "K")');
  }
  if (config.ownerNumber !== undefined &&
      !(typeof config.ownerNumber === 'string' && /^[0-9+Xx\s-]*$/.test(config.ownerNumber))) {
    errors.push('ownerNumber must be digits or an X placeholder like 2609XXXXXXXX (the real number goes in .env)');
  }

  if (!Array.isArray(config.catalogue) || config.catalogue.length === 0) {
    errors.push('catalogue must be a non-empty array of { name, price } items');
  } else {
    config.catalogue.forEach((item, i) => {
      if (!item || typeof item !== 'object') {
        errors.push(`catalogue[${i}] must be an object`);
        return;
      }
      if (!isNonEmptyString(item.name)) errors.push(`catalogue[${i}].name is required`);
      if (!isValidPrice(item.price)) errors.push(`catalogue[${i}].price must be a number >= 0`);
      if (item.description !== undefined && typeof item.description !== 'string') {
        errors.push(`catalogue[${i}].description must be a string when present`);
      }
    });
  }

  if (config.booking !== undefined) {
    const b = config.booking;
    if (!b || typeof b !== 'object' || Array.isArray(b)) {
      errors.push('booking must be an object when present');
    } else if (!Array.isArray(b.services) || b.services.length === 0) {
      errors.push('booking.services must be a non-empty array when booking is present');
    } else {
      b.services.forEach((svc, i) => {
        if (!svc || typeof svc !== 'object') {
          errors.push(`booking.services[${i}] must be an object`);
          return;
        }
        if (!isNonEmptyString(svc.name)) errors.push(`booking.services[${i}].name is required`);
        if (svc.price !== undefined && !isValidPrice(svc.price)) {
          errors.push(`booking.services[${i}].price must be a number >= 0 when present`);
        }
        if (svc.durationMinutes !== undefined &&
            !(Number.isInteger(svc.durationMinutes) && svc.durationMinutes > 0)) {
          errors.push(`booking.services[${i}].durationMinutes must be a positive integer when present`);
        }
      });
    }
  }

  if (config.invoice !== undefined) {
    const inv = config.invoice;
    if (!inv || typeof inv !== 'object' || Array.isArray(inv)) {
      errors.push('invoice must be an object when present');
    } else {
      if (inv.taxRatePercent !== undefined &&
          !(typeof inv.taxRatePercent === 'number' && inv.taxRatePercent >= 0 && inv.taxRatePercent <= 100)) {
        errors.push('invoice.taxRatePercent must be a number between 0 and 100');
      }
      if (inv.prefix !== undefined && !isNonEmptyString(inv.prefix)) {
        errors.push('invoice.prefix must be a non-empty string when present');
      }
      if (inv.footer !== undefined && typeof inv.footer !== 'string') {
        errors.push('invoice.footer must be a string when present');
      }
    }
  }

  if (config.leadCapture !== undefined) {
    const lead = config.leadCapture;
    if (!lead || typeof lead !== 'object' || Array.isArray(lead)) {
      errors.push('leadCapture must be an object when present');
    } else if (!Array.isArray(lead.fields) || lead.fields.length === 0) {
      errors.push('leadCapture.fields must be a non-empty array when leadCapture is present');
    } else {
      lead.fields.forEach((field, i) => {
        if (!field || typeof field !== 'object') {
          errors.push(`leadCapture.fields[${i}] must be an object`);
          return;
        }
        if (!isNonEmptyString(field.key)) errors.push(`leadCapture.fields[${i}].key is required`);
        if (!isNonEmptyString(field.question)) errors.push(`leadCapture.fields[${i}].question is required`);
      });
    }
  }

  return { ok: errors.length === 0, errors };
}

/** Fill in defaults without mutating the caller's object. */
function normalizeConfig(config) {
  const c = JSON.parse(JSON.stringify(config));
  c.slug = slugify(c.businessName);
  c.currency = c.currency || 'K';
  c.tagline = c.tagline || '';
  c.invoice = Object.assign({ prefix: 'INV', taxRatePercent: 0, footer: '' }, c.invoice || {});
  return c;
}

module.exports = { slugify, validateConfig, normalizeConfig };
