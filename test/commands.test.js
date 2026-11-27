const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');

process.env.DATA_FILE = path.join(os.tmpdir(), `fishdex-test-cmd-${process.pid}.json`);
process.env.ALLOWED_GUILDS_FILE = path.join(os.tmpdir(), `fishdex-test-cmd-guilds-${process.pid}.json`);
process.env.ACTIVATION_KEY = 'sesame-test';

const { handleInteraction } = require('../src/commands');
const storage = require('../src/storage');
const guilds = require('../src/guilds');

function fakeInteraction({
  type = 'command', name, user = { id: 'c1', username: 'test' }, options = {}, focused, customId, isAdmin = false, guildId,
}) {
  const replies = [];
  const responds = [];
  const base = {
    user,
    client: {},
    guildId,
    memberPermissions: { has: (perm) => isAdmin },
    isAutocomplete: () => type === 'autocomplete',
    isButton: () => type === 'button',
    isChatInputCommand: () => type === 'command',
    customId,
    commandName: name,
    reply: async (payload) => { replies.push(payload); return payload; },
    respond: async (choices) => { responds.push(choices); },
    options: {
      getString: (key, required) => options[key] ?? (required ? null : null),
      getInteger: (key, required) => options[key] ?? (required ? null : null),
      getUser: () => options.joueur ?? null,
      getFocused: () => focused,
    },
  };
  return { interaction: base, replies, responds };
}

test('/pecher en haute mer sans bateau renvoie le message dédié', async () => {
  const { interaction, replies } = fakeInteraction({ name: 'pecher', options: { zone: 'haute_mer' }, user: { id: 'cmd1' } });
  await handleInteraction(interaction);
  assert.match(replies[0].content, /bateau/i);
});

test('/vendre avec du texte libre résout le poisson (insensible aux accents)', async () => {
  const player = storage.getPlayer('cmd2');
  player.inventory = [{ fishId: 'coelacanthe', kg: 50 }];
  const { interaction, replies } = fakeInteraction({ name: 'vendre', options: { poisson: 'coelacanthe' }, user: { id: 'cmd2' } });
  await handleInteraction(interaction);
  assert.equal(player.inventory.length, 0);
  assert.match(replies[0].embeds[0].data.title, /Vente/);
});

test('/vendre avec un poisson introuvable renvoie une erreur claire', async () => {
  const { interaction, replies } = fakeInteraction({ name: 'vendre', options: { poisson: 'zzz-inconnu' }, user: { id: 'cmd3' } });
  await handleInteraction(interaction);
  assert.match(replies[0].content, /inconnu/i);
});

test('/acheter avec du texte libre résout un bateau', async () => {
  const player = storage.getPlayer('cmd4');
  player.coins = 10000;
  const { interaction, replies } = fakeInteraction({ name: 'acheter', options: { objet: 'barque de peche' }, user: { id: 'cmd4' } });
  await handleInteraction(interaction);
  assert.equal(player.equipment.bateau, 1);
  assert.match(replies[0].embeds[0].data.description, /Barque/);
});

test('autocomplétion : ne dépasse jamais 25 résultats et couvre poisson/objet', async () => {
  const { interaction, responds } = fakeInteraction({ type: 'autocomplete', focused: { name: 'objet', value: 'bat' } });
  await handleInteraction(interaction);
  assert.ok(responds[0].length <= 25);
  assert.ok(responds[0].some((r) => r.value.startsWith('bateau_')));
});

// ---------- Activation d'un serveur ----------

test('/pecher est bloqué sur un serveur non activé, / activer non-admin refusé', async () => {
  const bloque = fakeInteraction({ name: 'pecher', user: { id: 'cmd6' }, guildId: 'guild_non_active_cmd' });
  await handleInteraction(bloque.interaction);
  assert.match(bloque.replies[0].content, /pas encore activé/);

  const nonAdmin = fakeInteraction({ name: 'activer', options: { cle: 'sesame-test' }, guildId: 'guild_non_active_cmd', isAdmin: false });
  await handleInteraction(nonAdmin.interaction);
  assert.match(nonAdmin.replies[0].content, /administrateurs/);
  assert.equal(guilds.isAllowed('guild_non_active_cmd'), false);
});

test('/activer avec la bonne clé débloque le serveur pour les commandes slash', async () => {
  const mauvaiseCle = fakeInteraction({ name: 'activer', options: { cle: 'mauvaise' }, guildId: 'guild_cmd_2', isAdmin: true });
  await handleInteraction(mauvaiseCle.interaction);
  assert.match(mauvaiseCle.replies[0].content, /Clé invalide/);

  const ok = fakeInteraction({ name: 'activer', options: { cle: 'sesame-test' }, guildId: 'guild_cmd_2', isAdmin: true });
  await handleInteraction(ok.interaction);
  assert.match(ok.replies[0].content, /activé/);
  assert.ok(guilds.isAllowed('guild_cmd_2'));

  const pecher = fakeInteraction({ name: 'pecher', user: { id: 'cmd7' }, guildId: 'guild_cmd_2' });
  await handleInteraction(pecher.interaction);
  assert.equal(pecher.replies[0].content, undefined); // réponse normale, pas le message de blocage
});

test('le bouton Relancer conserve la zone de pêche', async () => {
  const player = storage.getPlayer('cmd5');
  player.coins = 10000;
  const buy = require('../src/game').buy(player, 'bateau_barque');
  assert.ok(buy.ok);
  const { interaction, replies } = fakeInteraction({ type: 'button', customId: 'cast:haute_mer', user: { id: 'cmd5' } });
  await handleInteraction(interaction);
  // pas de message "bateau requis" puisque le bateau est acheté
  assert.doesNotMatch(replies[0].content ?? '', /bateau/i);
});
