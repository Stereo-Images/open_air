const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// Run the same four-player passage twice, including the change of lead.
function perform(mix) {
  let now = 0, tick, score, recipe, state;
  const seeds = [81, 217, 353, 489, 91];
  const scope = vm.createContext({
    self: {}, performance: {timeOrigin: 0, now: () => now * 1000},
    crypto: {getRandomValues(draw) { draw[0] = seeds.shift(); return draw; }},
    setInterval(fn) { tick = fn; }, structuredClone
  });
  scope.importScripts = () => vm.runInContext(fs.readFileSync(require.resolve('../modular-core'), 'utf8'), scope);
  vm.runInContext(fs.readFileSync(require.resolve('../modular-worker'), 'utf8'), scope);
  function player(role) {
    const port = {start() {}, close() {}, postMessage(data) {
      if (data.type === 'error') assert.fail(data.message);
      if (data.type === 'state') state = data;
      if (data.type === 'score') score = data.score;
      if (data.type === 'recipe') recipe = data.recipe;
    }};
    scope.self.onconnect({ports: [port]});
    const send = data => port.onmessage({data});
    send({type: 'configure', role, length: 'long', available: true, level: 0.4});
    return send;
  }
  const host = player('melodic'), second = player('melodic');
  player('melodic'); player('melodic');
  const drums = player('drummer');
  host({type: 'play', tone: 121, seed: 42});
  const channel = id => state.mix.find(r => r.id === id);
  let changed = false;
  for (let i = 0; i < 600; i++) {
    now = i / 10;
    if (i % 10 === 0) host({type: 'ping'});
    tick();
    if (!mix) continue;
    if (i === 20) assert.equal(channel('w2').kind, undefined, 'do not display the next scheduled chord early');
    if (i === 30) {
      assert.equal(channel('w2').kind, 'organ');
      second({type: 'mix', id: 'w2', action: 'mute'});
      assert.ok(channel('bass').audible);
      drums({type: 'mix', id: 'w5', action: 'mute'});
    }
    if (i >= 30) {
      assert.equal(channel('w2').audible, false);
      assert.equal(channel('w5').level, 0.4);
      assert.equal(channel('w5').audible, false);
      if (channel('w2').kind === 'bell') changed = true;
    }
  }
  if (mix) assert.ok(changed, 'the muted organ player took over the bell');
  host({type: 'performance', request: 1});
  host({type: 'score', request: 2});
  return structuredClone({score, recipe});
}

test('live mutes follow the player through a handoff without changing the score or export recipe', () => {
  assert.deepEqual(perform(true), perform(false));
});
