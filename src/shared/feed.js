// What counts as a usable copy of İBB's live traffic feed, and how old it is. Shared by the browser client and by the
// check that runs before each publication (tools/ops/check_feed.mjs), so both judge the feed by the same rules.

// The feed had ~12,700 speeds and 13,534 geometries in October 2026 (tools/archive/README.md). Far fewer means a cut-off
// download or a changed endpoint, not a quiet day.
export const FEED = {
  minSpeeds: 10000,
  minSegments: 10000,
  minMatched: 0.8,      // share of speeds that have a geometry (about 0.96 when healthy)
  maxNoData: 0.5,       // share of speeds with class 0, "no data"
  staleMinutes: 60,     // at publication: the feed itself has stopped
};

// İBB's Date is Istanbul local time. Without an offset, a browser abroad or a UTC server would read it hours off.
export function feedTime(date) {
  if (typeof date !== 'string') return null;
  const zoned = /(Z|[+-]\d\d:?\d\d)$/i.test(date) ? date : `${date}+03:00`;
  const t = new Date(zoned);
  return Number.isNaN(t.getTime()) ? null : t;
}

export function feedAgeMinutes(date, now = new Date()) {
  const t = feedTime(date);
  return t ? Math.max(0, Math.round((now - t) / 60000)) : null;
}

export function ageLabel(minutes) {
  if (minutes === null) return 'zamanı bilinmiyor';
  if (minutes < 2) return 'şimdi';
  if (minutes < 60) return `${minutes} dk önce`;
  if (minutes < 48 * 60) return `${Math.round(minutes / 60)} saat önce`;
  return `${Math.round(minutes / 1440)} gün önce`;
}

// → { errors, warnings, facts }: errors make a copy unusable, warnings are worth a look but can be shown.
export function checkFeed({ index, data, segments }, now = new Date()) {
  const errors = [], warnings = [], facts = {};

  const ti = index?.TI;
  if (typeof ti !== 'number' || !(ti >= 0 && ti <= 100)) errors.push(`traffic index is not a number from 0 to 100: ${JSON.stringify(ti)}`);
  facts.index = ti ?? null;

  const rows = Array.isArray(data?.Data) ? data.Data : null;
  if (!rows) errors.push('speeds: no Data list');
  else {
    facts.speeds = rows.length;
    if (rows.length < FEED.minSpeeds) errors.push(`speeds: ${rows.length} rows, expected at least ${FEED.minSpeeds}`);
    // (a segment without data, class 0, may come without a speed)
    const bad = rows.filter((r) => !Number.isFinite(r?.S) || !(r?.C >= 0 && r?.C <= 5) || (r.C > 0 && !Number.isFinite(r.V))).length;
    if (bad) (bad > rows.length * 0.01 ? errors : warnings).push(`speeds: ${bad} rows without a valid S, V or C`);
    const empty = rows.filter((r) => r?.C === 0).length / (rows.length || 1);
    facts.no_data_share = Number(empty.toFixed(3));
    if (empty > FEED.maxNoData) warnings.push(`speeds: ${Math.round(empty * 100)} % of the segments report no data`);
    const age = feedAgeMinutes(data.Date, now);
    facts.source_time = feedTime(data.Date)?.toISOString() ?? null;
    facts.age_minutes = age;
    if (age === null) errors.push(`speeds: unreadable Date ${JSON.stringify(data.Date)}`);
    else if (age > FEED.staleMinutes) warnings.push(`the feed's own time is ${age} minutes old`);
  }

  if (!Array.isArray(segments)) errors.push('segments: not a list');
  else {
    facts.segments = segments.length;
    if (segments.length < FEED.minSegments) errors.push(`segments: ${segments.length} rows, expected at least ${FEED.minSegments}`);
    if (rows?.length) {
      const known = new Set(segments.map((s) => s?.S));
      const matched = rows.filter((r) => known.has(r?.S)).length / rows.length;
      facts.matched_share = Number(matched.toFixed(3));
      if (matched < FEED.minMatched) errors.push(`only ${Math.round(matched * 100)} % of the speeds have a geometry`);
    }
  }
  return { errors, warnings, facts };
}
