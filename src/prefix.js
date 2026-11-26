// Commandes avec préfixe dans le chat (ex. « !pecher »).
// Elles réutilisent les mêmes réponses que les commandes slash.
const { EmbedBuilder } = require('discord.js');
const { handlers, isAdmin } = require('./commands');
const { normalize, findFish, findItem } = require('./match');

const PREFIX = process.env.PREFIX || '!';

// Mots qui demandent la haute mer plutôt que la pêche côtière (par défaut).
const HIGH_SEAS_WORDS = new Set(['mer', 'large', 'haute_mer', 'hautemer', 'haute']);

function helpEmbed() {
  const p = PREFIX;
  return {
    embeds: [
      new EmbedBuilder()
        .setColor(0x1abc9c)
        .setTitle('🎣 Commandes du jeu de pêche')
        .setDescription(
          [
            `\`${p}pecher\` (ou \`${p}p\`) — lancer sa ligne (côtier)`,
            `\`${p}pecher mer\` — pêcher en haute mer (nécessite un bateau)`,
            `\`${p}inventaire\` (ou \`${p}inv\`) — voir sa bourriche`,
            `\`${p}vendre\` — tout vendre · \`${p}vendre carpe\` — vendre un type de poisson`,
            `\`${p}prix\` — prix des poissons aujourd'hui`,
            `\`${p}boutique\` — matériel et appâts`,
            `\`${p}acheter <code>\` — ex. \`${p}acheter canne_fibre\``,
            `\`${p}profil\` ou \`${p}profil @joueur\` — profil de pêcheur`,
            `\`${p}classement\` (ou \`${p}top\`) — les plus riches`,
            `\`${p}give @joueur 500\` — *(admin)* donner des pièces (négatif pour en retirer)`,
          ].join('\n'),
        ),
    ],
  };
}

// Les messages « éphémères » n'existent pas hors commandes slash : on retire ce drapeau.
const toMessage = ({ flags, ...payload }) => ({ ...payload, allowedMentions: { repliedUser: false } });

async function handleMessage(message) {
  if (message.author.bot || !message.content.startsWith(PREFIX)) return;

  const [rawName, ...args] = message.content.slice(PREFIX.length).trim().split(/\s+/);
  const name = normalize(rawName || '');
  const rest = args.join(' ');
  const user = message.author;
  let reply;

  switch (name) {
    case 'pecher':
    case 'peche':
    case 'p': {
      const zone = HIGH_SEAS_WORDS.has(normalize(rest)) ? 'haute_mer' : 'cotier';
      reply = handlers.cast(user, zone);
      break;
    }
    case 'inventaire':
    case 'inv':
      reply = handlers.inventory(user);
      break;
    case 'vendre':
    case 'v': {
      if (!rest || normalize(rest) === 'tout') {
        reply = handlers.sell(user, null);
      } else {
        const fish = findFish(rest);
        reply = fish
          ? handlers.sell(user, fish.id)
          : { content: `❓ Poisson inconnu : « ${rest} ». Voir \`${PREFIX}prix\` pour la liste.` };
      }
      break;
    }
    case 'prix':
      reply = handlers.prices();
      break;
    case 'boutique':
    case 'shop':
      reply = handlers.shop(user);
      break;
    case 'acheter': {
      const item = rest && findItem(rest);
      reply = item
        ? handlers.buy(user, item.id)
        : { content: `❓ Objet inconnu${rest ? ` : « ${rest} »` : ''}. Utilisez le code affiché dans \`${PREFIX}boutique\`, ex. \`${PREFIX}acheter canne_fibre\`.` };
      break;
    }
    case 'profil':
      reply = handlers.profile(message.mentions.users.first() ?? user);
      break;
    case 'classement':
    case 'top':
      reply = await handlers.leaderboard(message.client);
      break;
    case 'give':
    case 'donner': {
      if (!isAdmin(message.member?.permissions)) {
        reply = { content: '⛔ Cette commande est réservée aux administrateurs du serveur.' };
        break;
      }
      // Ignore l'auteur du message auquel on répond (Discord le compte parfois comme mention).
      const repliedId = message.mentions.repliedUser?.id;
      const target = message.mentions.users.find((u) => u.id !== repliedId) ?? message.mentions.users.first();
      const amountArg = args.find((a) => /^[-+]?\d[\d\s_.]*$/.test(a));
      const amount = amountArg ? Number(amountArg.replace(/[\s_.]/g, '')) : NaN;
      reply = handlers.give(user, target, amount);
      break;
    }
    case 'aide':
    case 'help':
      reply = helpEmbed();
      break;
    default:
      return; // commande inconnue : on ignore (évite de répondre aux autres bots à préfixe !)
  }

  await message.reply(toMessage(reply));
}

module.exports = { PREFIX, handleMessage, findFish, findItem };
