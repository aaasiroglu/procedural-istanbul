// The feed check must accept a healthy copy and name what is wrong with a broken one.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT } from '../pipeline/config.mjs';
import { ageLabel, checkFeed, feedAgeMinutes, feedTime } from '../../src/shared/feed.js';

const now = new Date('2026-10-19T08:35:00Z'); // 11:35 in Istanbul
const make = (n = 12700) => ({
  index: { TI: 42, TI_An: 40, TI_Av: 45 },
  data: { Date: '2026-10-19T11:30:00', Data: Array.from({ length: n }, (_, i) => ({ D: '11:29', T: 'BM', S: i, V: 40, C: 1 + (i % 5) })) },
  segments: Array.from({ length: 13534 }, (_, i) => ({ S: i, Z: 'Beşiktaş', G: '[[41.05,29.0],[41.06,29.0]]' })),
});
const errorsOf = (change) => { const f = make(); change(f); return checkFeed(f, now).errors.join(' | '); };

// time: Istanbul local without an offset, and an explicit offset, are the same instant
assert.equal(feedTime('2026-10-19T11:30:00').toISOString(), '2026-10-19T08:30:00.000Z');
assert.equal(feedTime('2026-10-19T11:30:00+03:00').toISOString(), '2026-10-19T08:30:00.000Z');
assert.equal(feedAgeMinutes('2026-10-19T11:30:00', now), 5);
assert.equal(feedTime('yesterday'), null);
assert.deepEqual([0, 5, 59, 290, 4320, null].map(ageLabel), ['şimdi', '5 dk önce', '59 dk önce', '5 saat önce', '3 gün önce', 'zamanı bilinmiyor']);
console.log('ok   feed time and age');

const healthy = checkFeed(make(), now);
assert.deepEqual([healthy.errors, healthy.warnings], [[], []]);
assert.match(errorsOf((f) => { f.index = {}; }), /traffic index/);
assert.match(errorsOf((f) => { f.data = { error: 'maintenance' }; }), /no Data list/);
assert.match(errorsOf((f) => { f.data.Data.length = 300; }), /300 rows/);
assert.match(errorsOf((f) => { f.data.Data.forEach((r) => { r.Hiz = r.V; delete r.V; }); }), /without a valid S, V or C/);
assert.match(errorsOf((f) => { f.data.Date = null; }), /unreadable Date/);
assert.match(errorsOf((f) => { f.segments.forEach((s) => { s.S += 1e6; }); }), /0 % of the speeds have a geometry/);
const frozen = make(); frozen.data.Date = '2026-10-19T08:00:00';
assert.deepEqual(checkFeed(frozen, now).errors, []);
assert.match(checkFeed(frozen, now).warnings.join(), /215 minutes old/);
console.log('ok   healthy, cut-off, renamed, mismatched and frozen feeds are told apart');

// the command: publishes a good copy, and removes it again when the next download is bad
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'feed-')), raw = path.join(dir, 'raw'), out = path.join(dir, 'out');
fs.mkdirSync(raw);
const put = (f) => { for (const [k, name] of [['index', 'traffic-index'], ['data', 'segment-data'], ['segments', 'segments']]) fs.writeFileSync(path.join(raw, `${name}.json`), JSON.stringify(f[k])); };
const run = () => spawnSync(process.execPath, [path.join(ROOT, 'tools/ops/check_feed.mjs'), raw, '--publish', out], { env: { ...process.env, GITHUB_ACTIONS: '' } }).status;
const status = () => JSON.parse(fs.readFileSync(path.join(out, 'status.json'), 'utf8'));
put(make());
assert.equal(run(), 0);
assert.ok(status().ok && fs.existsSync(path.join(out, 'segments.json')));
fs.writeFileSync(path.join(raw, 'segment-data.json'), '<html>502</html>');
assert.equal(run(), 1);
assert.match(status().errors.join(), /segment-data.json: not valid JSON/);
assert.ok(!fs.existsSync(path.join(out, 'segments.json')));
fs.rmSync(dir, { recursive: true });
console.log('ok   only a usable copy is published, with its status beside it');
