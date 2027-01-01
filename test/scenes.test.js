const test = require('node:test');
const assert = require('node:assert/strict');
require('../scripts/engine.js');
require('../scripts/scenes.js');
require('../scripts/scenes-party.js');
require('../scripts/scenes-nature.js');
require('../scripts/scenes-things.js');

const { LED } = globalThis;
const raster = () => [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
];
const create = (scene, extra = {}) =>
  LED.createAnimation(
    scene,
    { seed: 7, text: '2027', density: 1, detail: 1, aspect: 2.4, ...extra },
    raster,
  );
const lit = (grid) => grid.cells.filter((cell) => cell >= 0).length;

test('there are 50 scenes and the original comes first', () => {
  assert.equal(new Set(LED.SCENES.map((scene) => scene.id)).size, 50);
  assert.equal(LED.SCENES[0].id, 'original');
});

for (const scene of LED.SCENES) {
  test(`${scene.id}: lights up, is repeatable and ends nearly dark`, () => {
    for (const aspect of [2.4, 1, 9 / 16]) {
      const first = create(scene, { aspect });
      const second = create(scene, { aspect });
      const poster = first.frame(scene.poster).cells.slice();
      assert.ok(poster.some((cell) => cell >= 0));
      second.frame(6);
      assert.deepEqual(second.frame(scene.poster).cells, poster);
      const share = lit(first.frame(LED.DURATION)) / poster.length;
      assert.ok(share < 0.02, `${share} of dots still lit at the end`);
    }
  });

  test(`${scene.id}: another seed gives another animation`, () => {
    const at = Math.max(scene.poster, 4);
    const a = create(scene).frame(at).cells.slice();
    const b = create(scene, { seed: 8 }).frame(at).cells;
    assert.notDeepEqual(a, b);
  });
}
