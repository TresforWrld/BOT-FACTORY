#!/usr/bin/env node
'use strict';
/* BOT-FACTORY CLI
   Usage: node src/cli.js generate <config.json> [--out <dir>]
   Default output dir: ./output (relative to the current directory). */
const fs = require('node:fs');
const path = require('node:path');
const { generateBot } = require('./generator');

function usage() {
  console.log('BOT-FACTORY — WhatsApp business bot template engine (ANICADE TECH)');
  console.log('');
  console.log('Usage:');
  console.log('  node src/cli.js generate <config.json> [--out <dir>]');
  console.log('');
  console.log('Example:');
  console.log('  node src/cli.js generate examples/business.json');
}

function main(argv) {
  const [command, configPath, ...rest] = argv;
  if (!command || command === '--help' || command === '-h') {
    usage();
    return command ? 0 : 1;
  }
  if (command !== 'generate' || !configPath) {
    console.error('Unknown command. Expected: generate <config.json>');
    usage();
    return 1;
  }

  let outRoot = path.join(process.cwd(), 'output');
  for (let i = 0; i < rest.length; i += 1) {
    if (rest[i] === '--out' && rest[i + 1]) {
      outRoot = path.resolve(rest[i + 1]);
      i += 1;
    } else {
      console.error('Unknown option: ' + rest[i]);
      return 1;
    }
  }

  let config;
  try {
    config = JSON.parse(fs.readFileSync(path.resolve(configPath), 'utf8'));
  } catch (err) {
    console.error('Could not read config ' + configPath + ': ' + err.message);
    return 1;
  }

  try {
    const result = generateBot(config, outRoot);
    console.log('Generated bot for "' + config.businessName + '" at ' + result.dir);
    result.files.forEach((f) => console.log('  ' + f));
    console.log('');
    console.log('Next steps for the owner:');
    console.log('  cd ' + result.dir);
    console.log('  npm install');
    console.log('  copy .env.example to .env and set OWNER_NUMBER');
    console.log('  npm start   (then enter the pairing code in WhatsApp)');
    return 0;
  } catch (err) {
    console.error(err.message);
    return 1;
  }
}

if (require.main === module) {
  process.exit(main(process.argv.slice(2)));
}

module.exports = { main };
