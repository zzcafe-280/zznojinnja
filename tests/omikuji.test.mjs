import test from 'node:test';
import assert from 'node:assert/strict';
import { OmikujiDraw } from '../omikuji.mjs';

test('choosing or changing a box does not draw a fortune', () => {
  let calls = 0; const draw = new OmikujiDraw(() => { calls++; return 0; });
  assert.equal(draw.draw(), false);
  assert.equal(draw.open(), false);
  assert.equal(draw.choose('unknown'), false);
  assert.equal(draw.choose('ume'), true);
  assert.equal(draw.choose('matsu'), true);
  assert.equal(draw.box, 'matsu');
  assert.equal(draw.result, null);
  assert.equal(calls, 0);
});

test('one result is fixed when shaking starts and no phase permits a second draw', () => {
  let calls = 0; const draw = new OmikujiDraw(() => { calls++; return .95; });
  draw.choose('tsuki'); assert.equal(draw.draw(), true);
  const result = draw.result;
  assert.equal(draw.phase, 'shaking');
  assert.equal(draw.draw(), false); assert.equal(draw.choose('ume'), false);
  assert.equal(draw.open(), false);
  assert.equal(draw.settle(), true);
  assert.equal(draw.draw(), false); assert.equal(draw.choose('matsu'), false);
  assert.equal(draw.open(), true); assert.equal(draw.open(), false);
  assert.equal(draw.draw(), false);
  assert.equal(draw.finish(), true); assert.equal(draw.finish(), false);
  assert.equal(draw.draw(), false); assert.equal(draw.choose('tsuki'), false);
  assert.equal(draw.result, result); assert.equal(draw.result.name, '凶');
  assert.equal(calls, 1);
});

test('a new page instance allows a fresh draw without storage or a daily limit', () => {
  const first = new OmikujiDraw(() => 0); first.choose('ume'); first.draw();
  const reloaded = new OmikujiDraw(() => .8);
  assert.equal(reloaded.phase, 'choose'); assert.equal(reloaded.result, null);
  reloaded.choose('matsu'); assert.equal(reloaded.draw(), true);
  assert.equal(reloaded.result.name, '末吉');
  assert.equal(first.result.name, '大吉');
});
