const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');

process.env.DATA_FILE = path.join(os.tmpdir(), `fishdex-test-cmd-${process.pid}.json`);

const { handleInteraction } = require('../src/commands');
const storage = require('../src/storage');

function fakeInteraction({ type = 'command', name, user = { id: 'c1', username: 'test' }, options = {}, focused, customId }) {
  const replies = [];
  const responds = [];
  const base = {
    user,
    client: {},
    memberPermissions: { has: () => false },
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
