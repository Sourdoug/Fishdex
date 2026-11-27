// Liste des serveurs Discord autorisés à utiliser le bot.
// Un serveur rejoint par le bot n'est pas utilisable tant qu'un administrateur
// n'a pas entré la clé d'activation avec `!activer <clé>`.
const fs = require('node:fs');
const path = require('node:path');

const FILE = process.env.ALLOWED_GUILDS_FILE || path.join(__dirname, '..', 'data', 'allowed-guilds.json');

let allowed = new Set();

function load() {
  // ALLOWED_GUILDS (.env) : serveurs pré-autorisés sans passer par la clé (ex. déploiements existants).
  const fromEnv = (process.env.ALLOWED_GUILDS || '').split(',').map((s) => s.trim()).filter(Boolean);
  allowed = new Set(fromEnv);
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    for (const id of raw) allowed.add(id);
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Impossible de lire la liste des serveurs autorisés :', err);
  }
}

function save() {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify([...allowed], null, 2));
}

const isAllowed = (guildId) => allowed.has(guildId);

function allow(guildId) {
  allowed.add(guildId);
  save();
}

module.exports = { load, isAllowed, allow };
