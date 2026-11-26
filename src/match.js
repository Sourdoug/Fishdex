// Recherche de poissons / objets de la boutique par code ou par nom (accents ignorés).
// Partagé entre les commandes slash (autocomplétion) et les commandes « ! ».
const { FISH } = require('./data/fish');
const { PURCHASABLE } = require('./data/shop');

// « Carpe koï » -> « carpe_koi »
const normalize = (s) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .trim()
    .replace(/[\s-]+/g, '_');

const itemName = (p) => p.item.name.replace(/ \(x\d+\)/, '');

/** Trouve un élément par code ou par nom exact ; sinon par sous-chaîne s'il n'y a qu'un seul résultat. */
function findByText(list, text, getName) {
  const q = normalize(text);
  if (!q) return null;
  const exact = list.find((x) => x.id === q || normalize(getName(x)) === q);
  if (exact) return exact;
  const partial = list.filter((x) => x.id.includes(q) || normalize(getName(x)).includes(q));
  return partial.length === 1 ? partial[0] : null;
}

const findFish = (text) => findByText(FISH, text, (f) => f.name);
const findItem = (text) => findByText(PURCHASABLE, text, itemName);

/** Suggestions pour l'autocomplétion Discord (25 max), classées par préfixe puis sous-chaîne. */
function suggest(list, text, getLabel, getName) {
  const q = normalize(text || '');
  const starts = [];
  const contains = [];
  for (const x of list) {
    const n = normalize(getName(x));
    if (!q || x.id.startsWith(q) || n.startsWith(q)) starts.push(x);
    else if (x.id.includes(q) || n.includes(q)) contains.push(x);
  }
  return [...starts, ...contains].slice(0, 25).map((x) => ({ name: getLabel(x), value: x.id }));
}

const suggestFish = (text) => suggest(FISH, text, (f) => f.name, (f) => f.name);
const suggestItem = (text) => suggest(PURCHASABLE, text, (p) => `${itemName(p)} — ${p.item.price} pièces`, itemName);

module.exports = { normalize, findFish, findItem, suggestFish, suggestItem };
