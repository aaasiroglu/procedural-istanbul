# Operations

How the published twin runs, how to run it on your own server, and what to do when something breaks.

## Two ways to run it

| | GitHub Pages (today) | Your own server ([`deploy/`](../deploy)) |
|---|---|---|
| İBB traffic | A copy taken at each scheduled build | Live through a proxy, at most one request a minute per endpoint |
| Age of the data | Usually hours: the median gap between builds was 4.8 h, the longest 33.7 h (27 October – 30 December 2026) | Minutes |
| When İBB is down | The site is published without live colours and says so | The last copy is served, with its age |
| Cost and care | None, and no guarantee | A small server; TLS and access control are yours to add |

The workflow asks for a build every hour. GitHub [delays or drops scheduled runs](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) under load, so the schedule is a wish, not a promise. The top bar of the twin always shows the age of the data.

### Your own server

```bash
docker build -f deploy/Dockerfile -t procedural-istanbul .
docker run -d --restart unless-stopped -p 8080:80 procedural-istanbul
curl -f http://localhost:8080/healthz                       # the web server answers
curl -fI http://localhost:8080/api/ibb-traffic-index        # İBB answers through the proxy
```

Open http://localhost:8080/app/. In a closed network, `-e TRAFFIC_UPSTREAM=https://mirror.example` points the proxy to another server with the same three paths. Put a TLS proxy in front before you open it to others. The container holds no secrets and writes nothing but its cache.

Tested on 30 December 2026 against a stand-in for İBB's service (normal answers, and an outage). It has not been run against İBB's real service yet, so check the second `curl` first.

## The feed check

Every build downloads three files and runs [`tools/ops/check_feed.mjs`](../tools/ops/check_feed.mjs) before it publishes them. A copy is refused when the index or the time is unreadable, when there are fewer than 10,000 speeds or geometries, when over 1 % of the rows lack a valid value, or when under 80 % of the speeds have a geometry. A feed that is over an hour old, or half empty, gives a warning only. The limits are in [`src/shared/feed.js`](../src/shared/feed.js).

The verdict is published as `app/data/ibb/status.json`, and appears in the run's summary.

## When something breaks

| You see | Likely cause | Do this |
|---|---|---|
| The `feed-health` job is red, the site is up | İBB was down, or changed its format | Read the errors in the run's summary. "missing (download failed)": wait for the next run. Row or field errors in two runs in a row: open the endpoint, compare its fields with the table below, adapt `feed.js` and `src/main.js` |
| The twin says "İBB verisi alınamadı" | No usable copy was published | As above. The 3D city and the O-D panels do not depend on the feed |
| The twin shows data that is many hours old | GitHub skipped scheduled runs | Actions → *site* → *Run workflow* |
| The `deploy` job fails at "deploy-pages" | GitHub Pages itself; 11 runs up to 30 December 2026 | Rerun the job. The previous version stays online |
| `npm run reproduce` says DIFFERENT | The method or a library changed the estimate | Do not update `expected.json` until you can say which number moved and why |
| A bad version is online | | `git revert` the commit on `main`; the push publishes the previous state |

A scheduled workflow in a public repository is switched off by GitHub after 60 days without repository activity. If the data stops ageing in hours and starts ageing in days, look there first.

## What the feed must contain

| File | Endpoint under `tkmservices.ibb.gov.tr/web/api/TrafficData` | Fields used |
|---|---|---|
| `traffic-index.json` | `/v1/TrafficIndex_Sc1_Cont` | `TI` 0–100 |
| `segment-data.json` | `/v4/SegmentData` | `Date` (Istanbul time); `Data[]`: `S` segment, `V` km/h, `C` class 0–5, `T` type |
| `segments.json` | `/v3/Segments/0` | `S` segment, `G` list of [lat, lon] |

This is İBB's service, without a contract with this project: it can change without notice.

## Handover checklist

- [ ] `npm test`, `npm run test:od` and `npm run reproduce` pass on the new owner's machine
- [ ] The new owner receives GitHub's e-mails for failed workflow runs
- [ ] Someone is named to ask at İBB about the feed and the counters
- [ ] The limits in the [case study](case-study.md#results) have been read, above all that the flows are not calibrated
