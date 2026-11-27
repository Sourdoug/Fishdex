# 🎣 Bot de pêche Discord

Mini-jeu de pêche pour Discord : lancez votre ligne, attrapez des poissons de différentes raretés, revendez-les au cours du jour et améliorez votre matériel.

## Commandes

Préfixe : `!` (modifiable avec `PREFIX=` dans `.env`). Les mêmes commandes existent aussi en commandes slash (`/pecher`…).

| Commande | Description |
|---|---|
| `!pecher` (`!p`) | Lancer sa ligne en pêche côtière (avec un bouton **Relancer**) |
| `!pecher mer` (ou `large`) | Pêcher en haute mer — nécessite un bateau |
| `!inventaire` (`!inv`) | Voir sa bourriche et la valeur estimée des poissons |
| `!vendre` / `!vendre carpe` | Tout vendre, ou un seul type de poisson |
| `!prix` | Prix de chaque poisson aujourd'hui (📈 / 📉) |
| `!boutique` | Matériel et appâts, avec leur code |
| `!acheter <code>` | Ex. `!acheter canne_fibre` (le nom fonctionne aussi) |
| `!profil` / `!profil @joueur` | Solde, matériel, statistiques |
| `!classement` (`!top`) | Top 10 des joueurs les plus riches |
| `!aide` | Liste des commandes |
| `!give @joueur 500` (`!donner`) | **Admin** (permission « Gérer le serveur ») : donner des pièces, ou en retirer avec un montant négatif |
| `!activer <clé>` | **Admin** : active le bot sur ce serveur avec la clé fournie par son propriétaire |

> Les commandes `!` nécessitent d'activer **Message Content Intent** dans le portail développeur Discord (Bot → Privileged Gateway Intents).

## Activation d'un serveur

Le bot reste présent mais **inactif** sur tout serveur où il est invité tant qu'un administrateur n'a pas entré la clé d'activation (définie dans `.env` via `ACTIVATION_KEY`) avec `!activer <clé>` ou `/activer`. Cela évite qu'un serveur tiers invite le bot et s'en serve sans l'accord du propriétaire. Les serveurs déjà en place peuvent être pré-autorisés sans clé via `ALLOWED_GUILDS` (IDs séparés par des virgules) dans `.env`. Une fois activé, un serveur le reste définitivement (sauvegardé dans `data/allowed-guilds.json`).

## Règles du jeu

**Poissons** — 25 espèces réparties en 6 raretés (déchet, commun, peu commun, rare, épique, légendaire), dans deux zones de pêche : **côtière** (15 espèces, accessible à tous) et **haute mer** 🌊 (10 espèces, nécessite un bateau). Chaque espèce a un **prix de base** et une plage de poids.

**Prix** — `prix = prix de base × (poids / poids moyen) × cours du jour`. Le cours de chaque espèce varie entre ×0,80 et ×1,30 et change chaque jour à minuit UTC : vendez au bon moment !

**Matériel** (améliorable dans la boutique) :

- 🎣 **Canne** : chance de touche et chance d'attraper des poissons rares
- ⚙️ **Moulinet** : temps d'attente entre deux lancers (30 s → 2 s)
- 🧵 **Ligne** : poids maximal — un poisson trop lourd casse la ligne et s'échappe
- 🪣 **Bourriche** : nombre de poissons gardés avant de devoir vendre
- 🪱 **Appâts** : consommables (lots de 10) qui augmentent la touche et la chance de rareté
- 🚤 **Bateau** : indispensable pour `!pecher mer` ; les meilleurs bateaux augmentent aussi la chance de tomber sur un poisson rare en haute mer

**Frais de douane** 🛂 — en haute mer uniquement, un évènement rare (environ 1 prise sur 150) prélève 10 à 25 % de votre solde au retour au port. C'est un risque à accepter pour profiter des espèces les plus rares.

Tout est configurable dans [`src/data/fish.js`](src/data/fish.js) et [`src/data/shop.js`](src/data/shop.js).

## Installation

Prérequis : [Node.js](https://nodejs.org) 18.17 ou plus.

1. Créez une application sur le [portail développeur Discord](https://discord.com/developers/applications), onglet **Bot** → **Reset Token** pour obtenir le token.
2. Invitez le bot : onglet **OAuth2 → URL Generator**, cochez `bot` et `applications.commands`, puis ouvrez l'URL générée.
3. Configurez et lancez :

```bash
npm install
cp .env.example .env    # puis remplissez DISCORD_TOKEN, CLIENT_ID (et GUILD_ID pour tester)
npm run deploy          # enregistre les commandes slash
npm start
```

Les données des joueurs sont sauvegardées dans `data/players.json`.

## Tests

```bash
npm test
```

## Structure

```
src/
  index.js            démarrage du bot
  deploy-commands.js  enregistrement des commandes slash
  commands.js         commandes slash, messages Discord, autocomplétion
  prefix.js           commandes « ! » dans le chat
  match.js            recherche d'un poisson/objet par nom ou code (accents ignorés)
  game.js             logique du jeu (pêche, vente, achat, marché, zones)
  storage.js          sauvegarde JSON des joueurs
  guilds.js           liste des serveurs activés
  data/fish.js        catalogue des poissons et des zones
  data/shop.js        boutique
test/
  game.test.js        tests de la logique de jeu
  prefix.test.js      tests des commandes « ! »
  commands.test.js    tests des commandes slash (autocomplétion incluse)
  match.test.js       tests de la recherche poisson/objet
  guilds.test.js      tests de l'activation des serveurs
```
