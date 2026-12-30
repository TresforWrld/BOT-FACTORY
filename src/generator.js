'use strict';
/* BOT-FACTORY generator: scaffolds output/<business-slug>/ from a config.
   Throws with every validation error listed when the config is invalid. */
const fs = require('node:fs');
const path = require('node:path');
const { validateConfig, normalizeConfig } = require('./config');
const templates = require('./templates');

const LIB_MODULES = ['catalogue.js', 'booking.js', 'invoice.js', 'lead.js'];

/**
 * generateBot(config, outRoot) -> { dir, slug, files: [relative paths] }
 */
function generateBot(config, outRoot) {
  const { ok, errors } = validateConfig(config);
  if (!ok) {
    throw new Error('Invalid business config:\n- ' + errors.join('\n- '));
  }

  const normalized = normalizeConfig(config);
  // The real owner number belongs in the generated bot's .env, never in
  // a config file that might be committed — strip it from the copy.
  delete normalized.ownerNumber;

  const dir = path.join(outRoot, normalized.slug);
  fs.mkdirSync(path.join(dir, 'lib'), { recursive: true });

  const files = [];
  function write(rel, content) {
    fs.writeFileSync(path.join(dir, rel), content);
    files.push(rel);
  }

  write('package.json', templates.botPackageJson(normalized));
  write('index.js', templates.botIndexJs(normalized));
  write('config.json', JSON.stringify(normalized, null, 2) + '\n');
  write('README.md', templates.botReadme(normalized));
  write('.env.example', templates.botEnvExample());
  write('.gitignore', templates.botGitignore());

  for (const mod of LIB_MODULES) {
    fs.copyFileSync(path.join(__dirname, mod), path.join(dir, 'lib', mod));
    files.push(path.join('lib', mod));
  }

  return { dir, slug: normalized.slug, files };
}

module.exports = { generateBot, LIB_MODULES };
