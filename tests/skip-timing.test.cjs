const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { createContext, runInContext } = require('node:vm');

const settingsSource = readFileSync(resolve(__dirname, '../extension/src/settings.js'), 'utf8');
const sessionSource = readFileSync(resolve(__dirname, '../extension/src/session.js'), 'utf8');

function sessionWithClock(skipDelayMs) {
  let now = 0;
  let timerId = 0;
  const timers = new Map();
  const clicks = [];
  const context = createContext({
    performance: { now: () => now },
    setTimeout: (callback, delay) => {
      const id = ++timerId;
      timers.set(id, { callback, due: now + delay });
      return id;
    },
    clearTimeout: id => timers.delete(id)
  });
  const service = runInContext(settingsSource + '\n' + sessionSource + '\nCountryGateSession', context);
  const next = { element: { click: () => clicks.push(now) }, label: {} };
  const snapshot = { phase: 'connected', country: 'BR', notice: {}, next };
  const session = service.create({
    read: () => snapshot,
    searchingNow: () => false,
    isForeground: () => true,
    onUpdate: () => {}
  });
  session.configure({ allow: ['US'], debug: false, skipDelayMs });
  session.setActive(true);

  function advanceTo(time) {
    while (timers.size) {
      const [id, timer] = [...timers].sort(([, a], [, b]) => a.due - b.due)[0];
      if (timer.due > time) break;
      now = timer.due;
      timers.delete(id);
      timer.callback();
    }
    now = time;
  }

  return { session, snapshot, next, clicks, advanceTo };
}

test('applies exactly the selected additional wait after country verification', () => {
  const verifiedAt = 0;
  for (const delay of [0, 650, 3000]) {
    const { clicks, advanceTo } = sessionWithClock(delay);
    const due = verifiedAt + delay;
    advanceTo(due - 1);
    assert.deepEqual(clicks, []);
    advanceTo(due);
    assert.deepEqual(clicks, [due]);
  }
});

test('Instant still waits for a verified Next control and clicks once', () => {
  const { session, snapshot, next, clicks, advanceTo } = sessionWithClock(0);
  snapshot.next = null;
  advanceTo(500);
  assert.deepEqual(clicks, []);
  snapshot.next = next;
  session.changed();
  advanceTo(560);
  assert.deepEqual(clicks, [500]);
  advanceTo(5000);
  assert.deepEqual(clicks, [500]);
});
