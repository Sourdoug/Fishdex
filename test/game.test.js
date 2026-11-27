const test = require('node:test');
const assert = require('node:assert/strict');
const game = require('../src/game');
const { FISH_BY_ID } = require('../src/data/fish');

// Générateur pseudo-aléatoire qui renvoie une suite de valeurs fixées.
const seq = (...values) => {
  let i = 0;
  return () => values[i++ % values.length];
};

test('un nouveau joueur commence avec 50 pièces et le matériel de base', () => {
  const p = game.createPlayer('1');
  assert.equal(p.coins, 50);
  assert.equal(game.getGear(p).canne.name, 'Canne en bambou');
  assert.equal(p.inventory.length, 0);
});

test('le cours du marché est stable sur une journée et compris entre 0.8 et 1.3', () => {
  const d = new Date('2026-11-12T10:00:00Z');
  const m = game.marketMultiplier('carpe', d);
  assert.equal(m, game.marketMultiplier('carpe', new Date('2026-11-12T23:00:00Z')));
  assert.ok(m >= 0.8 && m <= 1.3);
});

test('le prix dépend du poids', () => {
  const carpe = FISH_BY_ID.carpe;
  assert.ok(game.fishValue(carpe, 14) > game.fishValue(carpe, 3));
  assert.equal(game.fishValue(carpe, (carpe.minKg + carpe.maxKg) / 2), carpe.basePrice);
});

test('le temps de recharge empêche de relancer trop vite', () => {
  const p = game.createPlayer('1');
  game.cast(p, 1_000_000, seq(0.1));
  const res = game.cast(p, 1_005_000, seq(0.1));
  assert.equal(res.type, 'cooldown');
  assert.equal(res.remaining, 25);
});

test('un lancer raté ne donne pas de poisson', () => {
  const p = game.createPlayer('1');
  const res = game.cast(p, 1_000_000, seq(0.99)); // > 0.60 de chance de touche
  assert.equal(res.type, 'miss');
  assert.equal(p.inventory.length, 0);
});

test('une prise ajoute le poisson à la bourriche', () => {
  const p = game.createPlayer('1');
  const res = game.cast(p, 1_000_000, seq(0.1, 0.5, 0, 0));
  assert.equal(res.type, 'catch');
  assert.equal(p.inventory.length, 1);
  assert.equal(p.stats.caught, 1);
});

test('la ligne casse si le poisson est trop lourd', () => {
  const p = game.createPlayer('1');
  // touche, rareté épique (rng proche de 1 en évitant légendaire), plus lourd possible
  const res = game.cast(p, 1_000_000, seq(0.1, 0.985, 0, 0.99));
  assert.equal(res.type, 'break');
  assert.equal(p.inventory.length, 0);
  assert.equal(p.stats.lineBreaks, 1);
});

test('la bourriche pleine empêche de pêcher', () => {
  const p = game.createPlayer('1');
  p.inventory = Array.from({ length: 10 }, () => ({ fishId: 'gardon', kg: 0.3 }));
  assert.equal(game.cast(p, 1_000_000).type, 'full');
});

test('vendre un type de poisson ne vend que celui-là', () => {
  const p = game.createPlayer('1');
  p.inventory = [
    { fishId: 'gardon', kg: 0.3 },
    { fishId: 'carpe', kg: 8 },
    { fishId: 'gardon', kg: 0.5 },
  ];
  const d = new Date('2026-11-12T12:00:00Z');
  const res = game.sell(p, 'gardon', d);
  assert.equal(res.count, 2);
  assert.equal(p.inventory.length, 1);
  assert.equal(p.coins, 50 + res.total);
});

test('tout vendre vide la bourriche', () => {
  const p = game.createPlayer('1');
  p.inventory = [{ fishId: 'saumon', kg: 10 }, { fishId: 'perche', kg: 1 }];
  const res = game.sell(p);
  assert.equal(res.count, 2);
  assert.equal(p.inventory.length, 0);
  assert.ok(res.total > 0);
});

test('acheter une amélioration', () => {
  const p = game.createPlayer('1');
  p.coins = 1000;
  assert.ok(game.buy(p, 'canne_fibre').ok);
  assert.equal(p.coins, 850);
  assert.equal(game.getGear(p).canne.name, 'Canne en fibre');
  // impossible de racheter un niveau inférieur ou égal
  assert.equal(game.buy(p, 'canne_fibre').ok, false);
});

test('impossible d\'acheter sans assez de pièces', () => {
  const p = game.createPlayer('1');
  const res = game.buy(p, 'canne_mythique');
  assert.equal(res.ok, false);
  assert.equal(p.coins, 50);
});

test('les appâts sont achetés par lot et consommés à chaque lancer', () => {
  const p = game.createPlayer('1');
  assert.ok(game.buy(p, 'appat_asticots').ok);
  assert.equal(p.baits.appat_asticots, 10);
  game.cast(p, 1_000_000, seq(0.99));
  assert.equal(p.baits.appat_asticots, 9);
});

test('la chance augmente la probabilité des poissons rares', () => {
  const low = game.rarityWeights(0);
  const high = game.rarityWeights(1);
  const share = (w) => w.legendaire / Object.values(w).reduce((a, b) => a + b, 0);
  assert.ok(share(high) > share(low) * 5);
});

test('les asticots augmentent la chance de touche', () => {
  // canne en bambou : 60 % de touche, 70 % avec des asticots
  const sans = game.createPlayer('1');
  assert.equal(game.cast(sans, 1_000_000, seq(0.65, 0.5, 0, 0)).type, 'miss');

  const avec = game.createPlayer('2');
  avec.baits.appat_asticots = 1;
  assert.equal(game.cast(avec, 1_000_000, seq(0.65, 0.5, 0, 0)).type, 'catch');
  assert.equal(avec.baits.appat_asticots, 0);
});

test('la chance de touche est plafonnée à 98 %', () => {
  const p = game.createPlayer('1');
  p.equipment.canne = 4; // 95 %
  p.baits.appat_leurre = 1; // +20 %
  assert.equal(game.cast(p, 1_000_000, seq(0.985)).type, 'miss');
});

test('les légendaires restent rares même avec le meilleur matériel', () => {
  const w = game.rarityWeights(1.5); // canne mythique + leurre doré
  const total = Object.values(w).reduce((a, b) => a + b, 0);
  assert.ok(w.legendaire / total < 0.04);
});

test('les nouveaux paliers haut de gamme sont achetables et respectent les plafonds', () => {
  const p = game.createPlayer('1');
  p.coins = 500000;
  // achats dans l'ordre croissant, en sautant les paliers intermédiaires déjà acquis
  for (const id of ['canne_titane', 'canne_celeste']) assert.ok(game.buy(p, id).ok, id);
  for (const id of ['moulinet_magnetique', 'moulinet_quantique']) assert.ok(game.buy(p, id).ok, id);
  for (const id of ['ligne_kevlar', 'ligne_incassable']) assert.ok(game.buy(p, id).ok, id);
  for (const id of ['bourriche_chambre', 'bourriche_entrepot']) assert.ok(game.buy(p, id).ok, id);
  assert.ok(game.buy(p, 'appat_enchante').ok);

  const gear = game.getGear(p);
  assert.equal(gear.canne.name, 'Canne céleste');
  assert.equal(gear.moulinet.cooldown, 2);
  assert.equal(gear.ligne.maxKg, 600);
  assert.equal(gear.bourriche.capacity, 300);
  assert.equal(p.baits.appat_enchante, 10);

  // la chance de touche reste plafonnée même avec le meilleur appât
  const res = game.cast(p, 1_000_000, () => 0.985);
  assert.equal(res.type, 'miss'); // 0.985 > 0.98 (plafond)
});

// ---------- Haute mer / bateaux ----------

test('pêcher en haute mer sans bateau est refusé', () => {
  const p = game.createPlayer('1');
  const res = game.cast(p, 1_000_000, Math.random, 'haute_mer');
  assert.equal(res.type, 'no_boat');
  assert.equal(p.stats.casts, 0); // le lancer n'est pas compté
});

test('un bateau débloque la haute mer et ne renvoie que des poissons de cette zone', () => {
  const p = game.createPlayer('1');
  p.coins = 10000;
  assert.ok(game.buy(p, 'bateau_barque').ok);
  for (let i = 0; i < 300; i++) {
    p.lastCast = 0;
    p.inventory = [];
    const res = game.cast(p, 1_000_000, Math.random, 'haute_mer');
    if (res.type === 'catch' || res.type === 'break') {
      assert.equal(res.fish.zone, 'haute_mer');
    }
  }
});

test('sans zone précisée, seuls les poissons côtiers sortent', () => {
  const p = game.createPlayer('1');
  game.buy(p, 'bateau_navire'); // même avec le meilleur bateau
  for (let i = 0; i < 300; i++) {
    p.lastCast = 0;
    p.inventory = [];
    const res = game.cast(p, 1_000_000, Math.random);
    if (res.type === 'catch' || res.type === 'break') {
      assert.equal(res.fish.zone, 'cotier');
    }
  }
});

test('un meilleur bateau augmente la chance de rareté en haute mer', () => {
  const p = game.createPlayer('1');
  game.buy(p, 'bateau_barque');
  const weak = game.getGear(p).bateau.deepLuck;
  p.coins = 500000;
  game.buy(p, 'bateau_peche');
  game.buy(p, 'bateau_chalutier');
  game.buy(p, 'bateau_navire');
  const strong = game.getGear(p).bateau.deepLuck;
  assert.ok(strong > weak);
});

test('rollFish ne plante jamais en haute mer, quelle que soit la graine', () => {
  for (let i = 0; i < 20; i++) {
    const seedValue = i / 20; // toujours < 1, comme Math.random()
    const { fish, kg } = game.rollFish(0.5, () => seedValue, 'haute_mer');
    assert.equal(fish.zone, 'haute_mer');
    assert.ok(kg >= 0);
  }
});

// ---------- Frais de douane (haute mer) ----------

test('la taxe douanière peut être prélevée lors d\'une prise en haute mer', () => {
  const p = game.createPlayer('1');
  p.coins = 10000;
  game.buy(p, 'bateau_barque');
  p.coins = 1000;
  // touche, rareté commune, 1er poisson du pool, poids min, taxe déclenchée (0 < chance), taux médian
  const res = game.cast(p, 1_000_000, seq(0.1, 0.1, 0, 0, 0, 0.5), 'haute_mer');
  assert.equal(res.type, 'catch');
  assert.ok(res.customsTax > 0);
  assert.equal(p.coins, 1000 - res.customsTax);
});

test('la taxe douanière ne s\'applique jamais en pêche côtière', () => {
  const p = game.createPlayer('1');
  p.coins = 1000;
  const res = game.cast(p, 1_000_000, seq(0.1, 0.1, 0, 0, 0, 0.5));
  assert.equal(res.type, 'catch');
  assert.equal(res.customsTax, undefined);
  assert.equal(p.coins, 1000);
});

test('la taxe douanière ne fait jamais descendre le solde sous 0', () => {
  const p = game.createPlayer('1');
  p.coins = 10000;
  game.buy(p, 'bateau_barque');
  p.coins = 10;
  const res = game.cast(p, 1_000_000, seq(0.1, 0.1, 0, 0, 0, 0.9), 'haute_mer');
  assert.equal(res.customsTax, 10);
  assert.equal(p.coins, 0);
});

test('la taxe douanière reste un évènement rare', () => {
  const p = game.createPlayer('1');
  p.coins = 100000;
  game.buy(p, 'bateau_barque');
  let taxed = 0;
  let catches = 0;
  for (let i = 0; i < 2000; i++) {
    p.lastCast = 0;
    p.inventory = [];
    const res = game.cast(p, 1_000_000, Math.random, 'haute_mer');
    if (res.type === 'catch') {
      catches++;
      if (res.customsTax) taxed++;
    }
  }
  assert.ok(catches > 0);
  assert.ok(taxed / catches < 0.05, `taux observé trop élevé : ${taxed}/${catches}`);
});

// ---------- Amende administrative (pendingFine) ----------

test('une amende programmée est prélevée dès le prochain lancer, même raté', () => {
  const p = game.createPlayer('1');
  p.coins = 1000;
  game.setPendingFine(p, 300);
  const res = game.cast(p, 1_000_000, seq(0.99)); // rate (miss)
  assert.equal(res.type, 'miss');
  assert.equal(res.customsTax, 300);
  assert.equal(res.forcedFine, true);
  assert.equal(p.coins, 700);
  assert.equal(p.pendingFine, 0);
});

test('une amende programmée se cumule avec une taxe de douane aléatoire', () => {
  const p = game.createPlayer('1');
  p.coins = 10000;
  game.buy(p, 'bateau_barque');
  p.coins = 1000;
  game.setPendingFine(p, 300);
  const res = game.cast(p, 1_000_000, seq(0.1, 0.1, 0, 0, 0, 0.5), 'haute_mer');
  assert.equal(res.type, 'catch');
  assert.ok(res.customsTax > 300); // taxe aléatoire + amende
  assert.equal(res.forcedFine, true);
});

test('une amende programmée ne descend jamais le solde sous 0 et ne s\'applique qu\'une fois', () => {
  const p = game.createPlayer('1');
  p.coins = 50;
  game.setPendingFine(p, 10000);
  const res = game.cast(p, 1_000_000, seq(0.99));
  assert.equal(res.customsTax, 50);
  assert.equal(p.coins, 0);

  p.coins = 200;
  p.lastCast = 0;
  const res2 = game.cast(p, 2_000_000, seq(0.99));
  assert.equal(res2.customsTax, undefined); // déjà consommée
  assert.equal(p.coins, 200);
});

test('une sauvegarde créée avant les bateaux reçoit bateau: 0 sans planter', () => {
  const old = { id: '1', coins: 300, equipment: { canne: 2, moulinet: 1, ligne: 0, bourriche: 1 }, inventory: [] };
  const p = game.normalizePlayer(old);
  assert.equal(p.equipment.bateau, 0);
  assert.equal(game.getGear(p).bateau.name, 'Pas de bateau');
  assert.equal(game.cast(p, 1_000_000, Math.random, 'haute_mer').type, 'no_boat');
});
