// Checks a downloaded copy of İBB's live feed and puts it beside the published twin only if it is usable.
//
//   node tools/ops/check_feed.mjs <download folder> [--publish docs/app/data/ibb]
//
// The folder holds traffic-index.json, segment-data.json and segments.json. status.json, with the verdict and the
// reasons, is written next to the published copy either way. Exit code: 0 usable, 1 not usable.
import fs from 'node:fs';
import path from 'node:path';
import { checkFeed } from '../../src/shared/feed.js';

const FILES = { index: 'traffic-index.json', data: 'segment-data.json', segments: 'segments.json' };
const args = process.argv.slice(2);
const at = args.indexOf('--publish');
const publish = at >= 0 ? args.splice(at, 2)[1] : null;
const [folder] = args;
if (!folder || (at >= 0 && !publish)) {
  console.error('usage: node tools/ops/check_feed.mjs <download folder> [--publish <folder>]');
  process.exit(2);
}

const feed = {}, unreadable = [];
for (const [key, file] of Object.entries(FILES)) {
  try {
    feed[key] = JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'));
  } catch (error) {
    unreadable.push(`${file}: ${error.code === 'ENOENT' ? 'missing (download failed)' : 'not valid JSON'}`);
  }
}
const now = new Date();
const { errors, warnings, facts } = checkFeed(feed, now);
const status = { ok: !unreadable.length && !errors.length, checked_at: now.toISOString(), ...facts, errors: [...unreadable, ...errors], warnings };

if (publish) {
  fs.mkdirSync(publish, { recursive: true });
  // (a rejected feed must not leave an earlier copy behind to pass for this one)
  for (const file of Object.values(FILES)) {
    fs.rmSync(path.join(publish, file), { force: true });
    if (status.ok) fs.copyFileSync(path.join(folder, file), path.join(publish, file));
  }
  fs.writeFileSync(path.join(publish, 'status.json'), `${JSON.stringify(status, null, 2)}\n`);
}
console.log(JSON.stringify(status, null, 2));
if (process.env.GITHUB_ACTIONS) {
  for (const e of status.errors) console.log(`::error title=İBB feed::${e}`);
  for (const w of warnings) console.log(`::warning title=İBB feed::${w}`);
}
process.exit(status.ok ? 0 : 1);
