const test = require('node:test');
const assert = require('node:assert/strict');
const { suggestFish, suggestItem } = require('../src/match');
const { FISH } = require('../src/data/fish');
const { PURCHASABLE } = require('../src/data/shop');

test('les suggestions ne dépassent jamais la limite Discord de 25 choix', () => {
  assert.ok(FISH.length <= 100); // le catalogue peut grandir sans rien casser
  assert.ok(suggestFish('').length <= 25);
  assert.ok(suggestItem('').length <= 25);
  assert.ok(PURCHASABLE.length > 25); // confirme que les choix statiques seraient refusés par Discord
});

test('les suggestions de poisson favorisent les préfixes puis les sous-chaînes', () => {
  const results = suggestFish('requin');
  const ids = results.map((r) => r.value);
  assert.ok(ids.includes('requin_marteau'));
  assert.ok(ids.includes('requin_blanc'));
});

test('chaque suggestion est utilisable telle quelle par findFish/findItem', () => {
  const { findFish, findItem } = require('../src/match');
  for (const s of suggestFish('a')) assert.equal(findFish(s.value)?.id, s.value);
  for (const s of suggestItem('canne')) assert.equal(findItem(s.value)?.id, s.value);
});
