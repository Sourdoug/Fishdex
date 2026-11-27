const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');

// Sauvegarde isolée pour ne pas toucher aux vraies données.
process.env.DATA_FILE = path.join(os.tmpdir(), `fishdex-test-${process.pid}.json`);
process.env.ALLOWED_GUILDS_FILE = path.join(os.tmpdir(), `fishdex-test-guilds-${process.pid}.json`);
process.env.ACTIVATION_KEY = 'sesame-test';

const { handleMessage, findFish, findItem } = require('../src/prefix');
const storage = require('../src/storage');
const guilds = require('../src/guilds');

// Serveur de test pré-activé (pour tous les tests qui ne portent pas sur l'activation elle-même).
guilds.load();
guilds.allow('g1');

// Faux message Discord : enregistre la réponse envoyée.
function fakeMessage(content, userId = 'u1', guildId = 'g1') {
  const msg = {
    content,
    author: { id: userId, bot: false, username: 'testeur', displayAvatarURL: () => '' },
    guild: guildId ? { id: guildId } : null,
    mentions: { users: { first: () => undefined } },
    client: {},
    replies: [],
    reply: async (payload) => msg.replies.push(payload),
  };
  return msg;
}

test('trouve un poisson par code, par nom avec accents ou par début de nom', () => {
  assert.equal(findFish('carpe').id, 'carpe');
  assert.equal(findFish('Carpe koï').id, 'carpe_koi');
  assert.equal(findFish('cœlacanthe').id, 'coelacanthe');
  assert.equal(findFish('esturg').id, 'esturgeon');
  assert.equal(findFish('xyz'), null);
});

test('trouve un objet par code ou par nom', () => {
  assert.equal(findItem('canne_fibre').id, 'canne_fibre');
  assert.equal(findItem('Canne en fibre').id, 'canne_fibre');
  assert.equal(findItem('leurre').id, 'appat_leurre');
  assert.equal(findItem('canne'), null); // ambigu
});

test('!pecher répond et ignore les messages sans préfixe ou de bots', async () => {
  const m = fakeMessage('!pecher');
  await handleMessage(m);
  assert.equal(m.replies.length, 1);
  assert.equal(m.replies[0].flags, undefined);

  const plain = fakeMessage('pecher');
  await handleMessage(plain);
  assert.equal(plain.replies.length, 0);

  const bot = fakeMessage('!pecher');
  bot.author.bot = true;
  await handleMessage(bot);
  assert.equal(bot.replies.length, 0);
});

test('une commande inconnue est ignorée', async () => {
  const m = fakeMessage('!play musique');
  await handleMessage(m);
  assert.equal(m.replies.length, 0);
});

test('!acheter puis !vendre modifient le joueur', async () => {
  const player = storage.getPlayer('u2');
  player.coins = 200;
  await handleMessage(fakeMessage('!acheter canne en fibre', 'u2'));
  assert.equal(player.equipment.canne, 1);
  assert.equal(player.coins, 50);

  player.inventory = [{ fishId: 'carpe', kg: 8 }, { fishId: 'gardon', kg: 0.3 }];
  await handleMessage(fakeMessage('!vendre carpe', 'u2'));
  assert.equal(player.inventory.length, 1);
  await handleMessage(fakeMessage('!vendre', 'u2'));
  assert.equal(player.inventory.length, 0);
});

test('!aide liste les commandes', async () => {
  const m = fakeMessage('!aide');
  await handleMessage(m);
  assert.match(m.replies[0].embeds[0].data.description, /!pecher/);
});

// ---------- !give ----------
const { PermissionFlagsBits, Collection } = require('discord.js');

function giveMessage(content, { admin, target }) {
  const m = fakeMessage(content, 'admin1');
  m.member = { permissions: { has: (perm) => admin && perm === PermissionFlagsBits.ManageGuild } };
  const users = new Collection(target ? [[target.id, target]] : []);
  m.mentions = { users, repliedUser: null };
  return m;
}
const victime = { id: 'u3', username: 'raleur', bot: false };

test('!give est refusé aux joueurs sans permission', async () => {
  const player = storage.getPlayer('u3');
  const before = player.coins;
  const m = giveMessage('!give <@u3> 500', { admin: false, target: victime });
  await handleMessage(m);
  assert.equal(player.coins, before);
  assert.match(m.replies[0].content, /réservée aux administrateurs/);
});

test('!give donne puis retire des pièces (jamais sous 0)', async () => {
  const player = storage.getPlayer('u3');
  player.coins = 50;
  await handleMessage(giveMessage('!give <@u3> 500', { admin: true, target: victime }));
  assert.equal(player.coins, 550);
  await handleMessage(giveMessage('!donner <@u3> -10000', { admin: true, target: victime }));
  assert.equal(player.coins, 0);
});

test('!give refuse un montant invalide ou un bot', async () => {
  const player = storage.getPlayer('u3');
  player.coins = 50;
  for (const content of ['!give <@u3>', '!give <@u3> abc', '!give <@u3> 0', '!give <@u3> 99999999']) {
    const m = giveMessage(content, { admin: true, target: victime });
    await handleMessage(m);
    assert.match(m.replies[0].content, /❌/);
  }
  const bot = giveMessage('!give <@b1> 10', { admin: true, target: { id: 'b1', username: 'bot', bot: true } });
  await handleMessage(bot);
  assert.match(bot.replies[0].content, /bots/);
  assert.equal(player.coins, 50);
});

// ---------- Haute mer ----------

test('!pecher mer sans bateau est refusé poliment', async () => {
  const m = fakeMessage('!pecher mer', 'u4');
  await handleMessage(m);
  assert.match(m.replies[0].embeds ? m.replies[0].embeds[0]?.data?.description ?? m.replies[0].content : m.replies[0].content, /bateau/i);
});

test('!pecher mer fonctionne une fois le bateau acheté', async () => {
  const player = storage.getPlayer('u4');
  player.coins = 10000;
  await handleMessage(fakeMessage('!acheter barque de pêche', 'u4'));
  assert.ok(player.equipment.bateau >= 1);

  const m = fakeMessage('!pecher large', 'u4'); // synonyme de "mer"
  await handleMessage(m);
  assert.equal(m.replies.length, 1);
  assert.doesNotMatch(m.replies[0].content ?? '', /bateau/i);
});

test('trouve les nouveaux poissons de haute mer', () => {
  assert.equal(findFish('requin marteau').id, 'requin_marteau');
  assert.equal(findFish('grand requin blanc').id, 'requin_blanc');
  assert.equal(findFish('poisson-lune').id, 'poisson_lune');
});

test('trouve les nouveaux bateaux dans la boutique', () => {
  assert.equal(findItem('navire industriel').id, 'bateau_navire');
  assert.equal(findItem('chalutier').id, 'bateau_chalutier');
});

// ---------- Activation d'un serveur ----------

test('un serveur non activé refuse les commandes de jeu mais pas !aide', async () => {
  const pecher = fakeMessage('!pecher', 'u5', 'guild_non_active');
  await handleMessage(pecher);
  assert.match(pecher.replies[0].content, /pas encore activé/);

  const aide = fakeMessage('!aide', 'u5', 'guild_non_active');
  await handleMessage(aide);
  assert.ok(aide.replies[0].embeds); // !aide répond normalement
});

test('!activer refuse une mauvaise clé ou un non-admin', async () => {
  const mauvaiseCle = giveMessage('!activer mauvaise-cle', { admin: true });
  mauvaiseCle.guild = { id: 'guild_a_activer' };
  await handleMessage(mauvaiseCle);
  assert.match(mauvaiseCle.replies[0].content, /Clé invalide/);
  assert.equal(guilds.isAllowed('guild_a_activer'), false);

  const nonAdmin = giveMessage('!activer sesame-test', { admin: false });
  nonAdmin.guild = { id: 'guild_a_activer' };
  await handleMessage(nonAdmin);
  assert.match(nonAdmin.replies[0].content, /administrateur/);
  assert.equal(guilds.isAllowed('guild_a_activer'), false);
});

test('!activer avec la bonne clé débloque le serveur', async () => {
  const activation = giveMessage('!activer sesame-test', { admin: true });
  activation.guild = { id: 'guild_a_activer' };
  await handleMessage(activation);
  assert.match(activation.replies[0].content, /activé/);
  assert.ok(guilds.isAllowed('guild_a_activer'));

  const pecher = fakeMessage('!pecher', 'u6', 'guild_a_activer');
  await handleMessage(pecher);
  assert.equal(pecher.replies[0].content, undefined); // réponse normale de pêche, pas le message de blocage
  assert.ok(pecher.replies[0].embeds);
});
