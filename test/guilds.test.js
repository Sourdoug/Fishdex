const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const FILE = path.join(os.tmpdir(), `fishdex-test-guilds-module-${process.pid}.json`);
process.env.ALLOWED_GUILDS_FILE = FILE;
process.env.ALLOWED_GUILDS = 'g_env_1,g_env_2';

const guilds = require('../src/guilds');

test('les serveurs listés dans ALLOWED_GUILDS sont autorisés dès le chargement', () => {
  guilds.load();
  assert.ok(guilds.isAllowed('g_env_1'));
  assert.ok(guilds.isAllowed('g_env_2'));
  assert.equal(guilds.isAllowed('inconnu'), false);
});

test('allow() persiste sur disque et survit à un rechargement', () => {
  guilds.load();
  guilds.allow('g_nouveau');
  assert.ok(guilds.isAllowed('g_nouveau'));
  assert.ok(fs.existsSync(FILE));

  guilds.load(); // simule un redémarrage du bot
  assert.ok(guilds.isAllowed('g_nouveau'));
  assert.ok(guilds.isAllowed('g_env_1')); // toujours fourni par ALLOWED_GUILDS
});
