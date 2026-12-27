import test from 'node:test';
import assert from 'node:assert';
const BASE = process.env.BASE_URL;
test('contract', { skip: !BASE && 'set BASE_URL' }, async () => {
  assert.deepEqual(await (await fetch(BASE + '/api/health')).json(), { status: 'ok' });
  const { balls } = await (await fetch(BASE + '/api/matches/demo/balls?since=0')).json();
  assert.ok(balls.every((b, i) => !i || b.seq > balls[i - 1].seq));
  assert.equal((await fetch(BASE + '/api/matches/demo/simulate', { method: 'POST' })).status, 401);
});
