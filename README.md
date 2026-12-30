<div align="center">

# Procedural Istanbul

**A traffic digital twin and analysis engine for Istanbul: O-D matrices estimated from road speeds, simulated at macro, meso and micro level, shown in a 3D city in the browser.**

[**Live 3D twin**](https://aaasiroglu.github.io/procedural-istanbul/app/) · [**Project site**](https://aaasiroglu.github.io/procedural-istanbul/) · [Case study](docs/case-study.md) · [Operations](docs/operations.md) · [Technical report (TR)](docs/rapor/teknik_rapor.pdf) · [Türkçe](README.tr.md)

[![tests](https://github.com/aaasiroglu/procedural-istanbul/actions/workflows/ci.yml/badge.svg)](https://github.com/aaasiroglu/procedural-istanbul/actions/workflows/ci.yml)
[![site](https://github.com/aaasiroglu/procedural-istanbul/actions/workflows/pages.yml/badge.svg)](https://aaasiroglu.github.io/procedural-istanbul/)
![Three.js](https://img.shields.io/badge/Three.js-r186-000?logo=three.js)
![SUMO](https://img.shields.io/badge/SUMO-1.27-2b6cb0)
![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python&logoColor=white)
![Node](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

![The Maslak – Levent – Mecidiyeköy – Beşiktaş – 15 July Bridge corridor](docs/media/hero.jpg)

</div>

Procedural Istanbul covers the **Maslak – Levent – Mecidiyeköy – Beşiktaş – 15 July Bridge** corridor, one of the busiest in Istanbul, and is built from open data. It has two halves:

- **A traffic analysis engine.** İBB, the Istanbul Metropolitan Municipality, publishes speeds, not vehicle counts. The engine estimates the origin–destination (O-D) matrix from those speeds, says how much of each number comes from data, checks it against counts it has never seen, and simulates it at three levels of detail.
- **A 3D twin in the browser.** About 38,000 buildings and 1,170 km of roads, coloured by İBB's congestion feed where it is reachable, with the engine's zones, O-D pairs, bottlenecks and recommendations on top. The cars on screen are for illustration; they are not simulation output.

## The analysis engine

| Level | Model | What it is for | State |
|---|---|---|---|
| **Demand** | O-D matrix over 95 zones, from one-sided speed bounds, counts and an İstanbulkart anchor ([`odme.py`](tools/od/odme.py)) | Who travels from where to where | Total anchored by 23 counters; the spread across zones is still weak |
| **Macro** | Static user-equilibrium assignment, BPR delays, Frank–Wolfe ([`assignment.py`](tools/od/assignment.py)) | Link flows and bottlenecks for a whole hour | Used in every estimate |
| **Meso** | SUMO, queues per road section, with re-routing ([`run_od.py`](tools/sumo/run_od.py), [`shadow.py`](tools/sumo/shadow.py)) | Congestion over time, comparing incident responses | Runs on the full corridor, about 6 times faster than real time. Queues are longer than in reality |
| **Micro** | SUMO, every vehicle with car-following and lane changes (`run_od.py --micro`) | Behaviour at junctions and lanes | First run on the full corridor, 1.6 times faster than real time. Unsignalled junctions lock up; not usable for decisions yet |

The levels share one road network and one O-D matrix, so their results can be compared. None of them is calibrated for signal or lane design yet; [the results](#results-so-far-honestly) say why.

The 3D engine is derived from Yong Su's [Tokyo](https://github.com/jeantimex/tokyo) project (MIT). The Istanbul data pipeline, the transport model, the analytics and the app are developed in this repository.

## Try it

| | |
|---|---|
| **No install** | Open the [live 3D twin](https://aaasiroglu.github.io/procedural-istanbul/app/). The public site has **no live traffic**: İBB's server does not answer GitHub's machines, and the top bar says so. The city, the O-D zones and the recommendations work. Use **Recommendations** and **O-D zones** in the top bar. |
| **Run the published build locally** | `npx serve docs` → http://localhost:3000/app/ (the compiled city is committed under `docs/app`) |
| **Run it on your own server** | `docker build -f deploy/Dockerfile -t procedural-istanbul .` then `docker run -p 8080:80 procedural-istanbul`: the same twin with İBB's feed live through a proxy ([operations](docs/operations.md)) |
| **Reproduce the O-D estimate** | `npm run reproduce`: the reference estimate from the committed data snapshot, checked against its expected numbers (Python + uv, about 5 minutes, no downloads) |
| **Develop the client** | see [Quick start](#quick-start) |

## What is in it

| Area | What it does | Where |
|---|---|---|
| 3D city compiler | OSM + DEM → binary tiles (buildings, roads, bridges, rails, props, signs) | [`tools/pipeline`](tools/pipeline) |
| 3D client | Streaming, lighting and atmosphere, traffic, live İBB layer, recommendations and O-D zone panels | [`src/`](src) |
| SUMO network | OSM → SUMO network, İBB segment matching (95.5 %), smoke tests | [`tools/sumo`](tools/sumo/README.md) |
| Inverse O-D estimator | Censored speed observations, bilevel MAP with UE assignment, data share, level identification | [`tools/od/odme.py`](tools/od/odme.py) |
| Real-corridor estimate | Zones (H3 + gateways), land-use prior, İBB counts, İstanbulkart anchor | [`tools/od`](tools/od/README.md) |
| Shadow simulation | Saves SUMO's state at an incident and races response policies faster than real time | [`tools/sumo/shadow.py`](tools/sumo/shadow.py) |
| App data export | Estimate → zones, O-D pairs, bottlenecks, recommendations for the client | [`tools/report/export_app_data.py`](tools/report/export_app_data.py) |
| Operations | Check of İBB's feed before each publication, container with a live proxy | [`tools/ops`](tools/ops), [`deploy/`](deploy) |
| Live data archive | İBB speeds every 5 minutes as Parquet | [`tools/archive`](tools/archive/README.md) |

```mermaid
flowchart LR
  OSM[OpenStreetMap + DEM] --> P[tools/pipeline<br/>3D compiler]
  P --> T[(3D tiles)]
  T --> W[Browser<br/>Three.js twin]
  IBB[İBB live speeds] --> W
  IBB --> A[(Parquet archive)]
  OSM --> S[tools/sumo<br/>SUMO network + İBB matching]
  A --> O[tools/od<br/>inverse O-D estimate]
  S --> O
  C[İBB counters] --> O
  K[İstanbulkart boardings] --> O
  O --> R[SUMO run<br/>held-out GEH]
  O --> G[Shadow simulation]
  O --> X[tools/report<br/>app data] --> W
```

## Quick start

Requirements: **Node.js 20+**, and for the transport model **Python 3.10+** with [uv](https://docs.astral.sh/uv/).

```bash
git clone https://github.com/aaasiroglu/procedural-istanbul.git
cd procedural-istanbul
npm install
node tools/assets/fetch_textures.mjs        # CC0 textures, once
npm run fetch -- --area=koridor             # OSM and elevation data
npm run compile -- --area=koridor           # 3D tiles into public/tiles/koridor (needs > 4 GB RAM)
npm run dev                                 # http://localhost:5280/?area=koridor
```

The dev server proxies İBB's live feed (`/api/ibb-*`), so live colours work locally. Useful URL parameters: `?guide=0` hides the welcome card, `?recs=1` opens the recommendations, `?zones=1` shows the O-D zones, `?cam=x,z,dist,azimuth,elevation` sets the view, `?time=17.5` fixes the clock.

Transport model (SUMO 1.27 is installed into the project environment by uv on first use). To get the reference result without building anything, start from the snapshot:

```bash
npm run reproduce                           # data/snapshot/koridor → estimate, compared with expected.json
```

The snapshot holds every input of the reference estimate, frozen on 19 October 2026 at 11:30: the SUMO network, the İBB segment matching, the land-use extract, İBB's speeds, the October 2024 counts and the İstanbulkart anchor (about 12 MB). To build the same from today's data:

```bash
npm run sumo:net -- --area=koridor          # OSM → SUMO network (data/sumo/koridor)
npm run sumo:map-ibb -- --area=koridor      # İBB segments → SUMO edges
npm run od:corridor -- --area=koridor       # O-D estimate from live speeds
uv run --group sumo python tools/report/export_app_data.py   # estimate → public/data/od/koridor.json for the app
uv run --group sumo python tools/sumo/shadow.py --area=koridor --narrate
```

Every command, with counts and anchors, is listed in [the technical report, appendix A](docs/rapor/teknik_rapor.pdf). Behind a corporate TLS proxy, set `UV_NATIVE_TLS=1`.

## Tests

```bash
npm test          # 3D data pipeline and İBB feed check (compiled-tile checks are skipped when no tiles are present)
npm run test:od   # inverse O-D estimator on a synthetic city with a known answer (34 checks)
npm run build     # client bundle
npm run reproduce # reference O-D estimate from the snapshot, within tolerance of expected.json
```

CI runs all four on every push ([`ci.yml`](.github/workflows/ci.yml)). [`pages.yml`](.github/workflows/pages.yml) publishes `docs/`, with a checked copy of İBB's feed when İBB answers.

## Results so far, honestly

- **Synthetic city:** on links nobody counted, the error falls from GEH 5.6 to 2.2. 96 % of true values lie within 2.5 standard errors. Single O-D cells are not identifiable, and the model says so.
- **Real corridor:** 23 İBB counters anchor the total level of demand (data share 0.81). The land-use prior had almost **twice** the cars the counts allow.
- **Not yet:** on held-out counters, only about 9 % reach GEH < 5 against a target of 85 %. The total is right, but the spread across zones is weak. Several counters probably count one direction only; İBB has to confirm this.
- **Meso and micro on the same demand:** in 40 simulated minutes, 44 % of 42,042 vehicles arrive in the mesoscopic run and 22 % in the microscopic one. The micro run is held back by junctions that give way to each other ([details](tools/sumo/README.md#mezo-ve-mikro-aynı-taleple-30-aralık-2026)).
- **Shadow simulation:** when a TEM motorway stretch closes, warning drivers at once gets 735 more cars through in 20 minutes. This is a single run, and part of the gain comes from more frequent re-routing.

Details, negative findings included: [`tools/od/README.md`](tools/od/README.md), [`tools/sumo/README.md`](tools/sumo/README.md) and the [technical report](docs/rapor/teknik_rapor.pdf).

## Repository layout

```text
src/world, src/shared   3D engine, traffic, live İBB layer, panels (Three.js)
tools/pipeline          OSM / İBB / DEM → 3D tiles (Node.js)
tools/sumo              SUMO network, İBB matching, dynamic runs, shadow simulation (Python)
tools/od                inverse O-D estimate, UE assignment, anchors, sensor audit, neural solver (Python)
tools/report            figures and the app's data export (Python)
tools/archive           İBB live data archive (Python)
tools/ops               check of İBB's live feed before publication (Node.js)
deploy/                 container: the site with a live İBB proxy (nginx)
data/snapshot           frozen inputs of the reference estimate (npm run reproduce)
docs/                   project site (GitHub Pages), docs/app = published 3D build, technical report,
                        case study, operations
```

## Contributing

Contributions are welcome: code, data checks, documentation or issues. Start with [CONTRIBUTING.md](CONTRIBUTING.md); it has setup notes, conventions and a list of good first tasks. Please follow the [code of conduct](CODE_OF_CONDUCT.md).

## Citing

If you use the method or the data pipeline, please cite it as described in [CITATION.cff](CITATION.cff) (GitHub shows a "Cite this repository" button).

## License and data

Code: [MIT](LICENSE), © 2026 Abdurrahim Arif Aşıroğlu (Istanbul data pipeline, transport model, analytics, app) and © 2026 Yong Su (original 3D engine).

Data and assets:
- roads and buildings © OpenStreetMap contributors (ODbL)
- traffic data © İBB Open Data and UYM
- elevation from Mapzen terrain tiles (SRTM and others)
- textures from Poly Haven (CC0)
- ez-tree and takram three-geospatial (MIT)
