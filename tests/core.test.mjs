import test from 'node:test';
import assert from 'node:assert/strict';
import { yearOf, galleryYears, compactStrokes, paintStroke, fortunes, pickFortune } from '../core.mjs';

test('existing records remain in their original Japanese calendar year, including New Year UTC boundary', () => {
  const legacy = { createdAt: { seconds: Date.parse('2025-12-31T15:01:00Z') / 1000 } };
  assert.equal(yearOf(legacy, 2026), 2026);
  assert.equal(yearOf({ createdAt: { seconds: Date.parse('2025-12-31T14:59:00Z') / 1000 } }, 2026), 2025);
  assert.equal(yearOf({ strokes: [] }, 2026), 2026);
  assert.equal(yearOf({ ...legacy, seasonYear: 2027 }, 2026), 2027);
  assert.deepEqual(galleryYears([legacy, { seasonYear: 2025 }, {}], 2027), [2027, 2026, 2025]);
  assert.equal(legacy.seasonYear, undefined);
});

test('legacy eraser only erases stroke layer and a single tap leaves a visible dot', () => {
  const calls = [], ctx = new Proxy({}, { get: (_, name) => (...args) => calls.push([name, ...args]), set: (_, name, value) => { calls.push([name, value]); return true; } });
  paintStroke(ctx, { type: 'eraser', widthNorm: 0.01, points: [{ x: 0.5, y: 0.5 }] }, 100, 80);
  assert.ok(calls.some(([name, value]) => name === 'globalCompositeOperation' && value === 'destination-out'));
  assert.ok(calls.some(([name, x, y]) => name === 'arc' && x === 50 && y === 40));
  assert.ok(calls.some(([name]) => name === 'fill'));
  assert.equal(calls.at(-1)[0], 'restore');
});

test('payload retains normalized old strokes and new editable text without changing originals', () => {
  const original = [{ type: 'pen', color: '#000', widthNorm: 0.004123456, points: [{ x: .123456, y: .987654 }] }, { type: 'text', text: '願い', color: '#000', widthNorm: .03, points: [{ x: .2, y: .3 }] }];
  const compact = compactStrokes(original);
  assert.deepEqual(compact[0].points[0], { x: .1235, y: .9877 });
  assert.equal(compact[1].text, '願い');
  assert.equal(original[0].points[0].x, .123456);
});

test('all six complete fortunes can be drawn at distribution boundaries', () => {
  const points = [0, .2, .4, .6, .8, .95];
  assert.deepEqual(points.map(n => pickFortune(() => n).name), fortunes.map(f => f.name));
  assert.equal(pickFortune(() => .999999).name, '凶');
  for (const f of fortunes) {
    assert.equal(f.details.length, 10);
    assert.ok(f.details.every(([label, value]) => label && value));
    assert.ok(f.focus && f.furniture && f.luckyColor);
  }
});
