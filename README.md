# Trap-Pik — OpenStreetMap Traffic Management Simulator

**Trap-Pik** is a web-based traffic management simulation game built on real **OpenStreetMap (OSM)** street networks, architected for a future native **macOS** and **Windows** desktop release via Tauri v2.

Take command of real 3–5 block city districts, control traffic lights manually or with timer/congestion automation, deploy local traffic police officers, and keep independent vehicles flowing without gridlock or collisions.

![Trap-Pik — Traffic Management Simulator](docs/screenshot.jpg)

### Download
- **macOS (Apple Silicon / arm64)**: [Download Trap-Pik_0.1.0_aarch64.dmg](https://github.com/jpferreria/trap-pik/raw/main/releases/Trap-Pik_0.1.0_aarch64.dmg) (`5.8 MB`)

---

## Features

- **75 Real OpenStreetMap Districts Across 25 Countries (3 per Country, LHT & RHT Aware)**
  - **Philippines** *(Right-Hand Traffic)* — Bonifacio Global City (Taguig, *default*), Makati CBD (Salcedo), Cebu IT Park (Cebu City)
  - **India** *(**Left-Hand Traffic**)* — Indiranagar 100ft Rd (Bengaluru), Bandra West (Mumbai), Karol Bagh (New Delhi)
  - **USA** *(Right-Hand Traffic)* — Midtown Manhattan (NYC), The Loop (Chicago), Financial District (San Francisco)
  - **China** *(Right-Hand Traffic)* — Jing'an District (Shanghai), Sanlitun / Chaoyang (Beijing), Futian CBD (Shenzhen)
  - **Russia** *(Right-Hand Traffic)* — Patriarch's District (Moscow), Nevsky / Liteyny (Saint Petersburg), Vakhitovsky Center (Kazan)
  - **UK** *(**Left-Hand Traffic**)* — Soho & Broadwick (London), Northern Quarter (Manchester), New Town / George St (Edinburgh)
  - **Singapore** *(**Left-Hand Traffic**)* — Tanjong Pagar / CBD, Bugis / Kampong Glam, Orchard / Somerset
  - **Jamaica** *(**Left-Hand Traffic**)* — Downtown / King St (Kingston), New Kingston / Knutsford (Kingston), Sam Sharpe Square (Montego Bay)
  - **Japan** *(**Left-Hand Traffic**)* — Ginza / Chuo-dori (Tokyo), Shinsaibashi / Namba (Osaka), Shijo-Karasuma (Kyoto)
  - **South Korea** *(Right-Hand Traffic)* — Gangnam / Teheran-ro (Seoul), Euljiro / Myeongdong (Seoul), Seomyeon Center (Busan)
  - **Indonesia** *(**Left-Hand Traffic**)* — SCBD / Sudirman (Jakarta), Braga / Asia Afrika (Bandung), Tunjungan Center (Surabaya)
  - **Mexico** *(Right-Hand Traffic)* — Roma Norte (Mexico City), Centro Historico (Guadalajara), Centro / Barrio Antiguo (Monterrey)
  - **France** *(Right-Hand Traffic)* — Opéra / Saint-Honoré (Paris), Presqu'île / Bellecour (Lyon), Vieux-Port / Castellane (Marseille)
  - **Germany** *(Right-Hand Traffic)* — Mitte / Friedrichstraße (Berlin), Maxvorstadt (Munich), Neustadt / Altstadt (Hamburg)
  - **South Africa** *(**Left-Hand Traffic**)* — City Bowl / Long St (Cape Town), Sandton CBD (Johannesburg), Durban Central (Durban)
  - **Australia** *(**Left-Hand Traffic**)* — Sydney CBD / George St (Sydney), Hoddle Grid / Collins St (Melbourne), Brisbane CBD / Queen St (Brisbane)
  - **Zimbabwe** *(**Left-Hand Traffic**)* — Harare CBD / Samora Machel (Harare), Bulawayo CBD / Fife St (Bulawayo), Mutare CBD / Chitepo St (Mutare)
  - **Chile** *(Right-Hand Traffic)* — Santiago Centro (Santiago), El Almendral (Valparaíso), Plaza Independencia (Concepción)
  - **Brazil** *(Right-Hand Traffic)* — Avenida Paulista (São Paulo), Copacabana (Rio de Janeiro), Savassi / Funcionários (Belo Horizonte)
  - **Colombia** *(Right-Hand Traffic)* — Chapinero / Zona T (Bogotá), Laureles / Estadio (Medellín), Centro Histórico (Cartagena)
  - **Chad** *(Right-Hand Traffic)* — Avenue Charles de Gaulle (N'Djamena), Moundou Centre (Moundou), Sarh Centre (Sarh)
  - **Mali** *(Right-Hand Traffic)* — Commune III / Centre (Bamako), Sikasso Centre (Sikasso), Ségou Centre (Ségou)
  - **New Zealand** *(**Left-Hand Traffic**)* — Queen St / CBD (Auckland), Te Aro / Courtenay (Wellington), Cathedral Square / CBD (Christchurch)
  - **Spain** *(Right-Hand Traffic)* — Salamanca (Madrid), Eixample / Gràcia (Barcelona), Eixample / Ruzafa (Valencia)
  - **Sweden** *(Right-Hand Traffic)* — Östermalm / Norrmalm (Stockholm), Inom Vallgraven (Gothenburg), Gamla Staden / Triangeln (Malmö)
- **Dual District Scope Toggle (`3–5 Blk` Default ↔ `6–10 Blk` Expanded)**
  - Starts in the focused **3–5 block** district by default, with a one-click **6–10 Blk** toggle that fetches and caches the expanded real OpenStreetMap neighborhood (up to 28 signalized intersections, 170 vehicles, 80 walkers, and 6 Traffic Police officers).
- **Dual Map Modes with Instant Toggle**
  - **Vector SVG Mode**: Crisp OSM-derived roads, lane markings, building footprints, parks, and street labels.
  - **OSM Map Mode**: Live MapLibre OpenStreetMap raster tiles synced 1:1 underneath the SVG simulation overlay.
- **Independent Autonomous Vehicles (SVG Sprites)**
  - **Cars, Vans, Trucks, and Motorcycles** driven by an Intelligent Driver Model (IDM) car-following engine and A* routing.
  - Includes motorcycle lane-filtering, brake lights, blinking turn signals, hazard flashers, and driver aggressiveness/patience.
- **Pedestrians (Regular & Jaywalkers)**
  - **Regular Pedestrians**: Wait at zebra crosswalks and cross safely on perpendicular Red or **All Red (Walk)** pedestrian scramble phases; vehicles yield smoothly.
  - **Jaywalkers**: Dart across mid-block lanes with pulsing amber alerts, forcing hard braking or triggering full lane-blocking collision incidents if vehicles cannot stop in time.
  - **Police Deterrence**: Deployed Traffic Police officers suppress jaywalking within a 45m enforcement radius.
- **Traffic Light Controls & Automation**
  - **Manual Override**: Set Phase A (N/S) and Phase B (E/W) independently — including **conflicting greens** (`Both Green`) for realistic collision hazards.
  - **Timer Automation**: Configurable green/yellow/all-red schedules per intersection.
  - **Adaptive Automation**: Congestion-based switching triggered by live queue length and max wait time.
- **Collisions & Traffic Police Dispatch**
  - Collisions block lanes and disrupt upstream traffic until cleared.
  - Deploy **4 country-named Traffic Police officers** (e.g., *Ofc. Reyes* in PH, *Ofc. Sharma* in IN, *PC Smith* in UK) to direct priority traffic at intersections, suppress red-light running, or clear collision wrecks **3× faster**.
- **Local SQLite Database (`@sqlite.org/sqlite-wasm`)**
  - Persists intersection signal rules, best city scores, and collision incident logs locally via SQLite WASM (OPFS with automatic localStorage-mirrored fallback) behind a `StorageAdapter` interface ready for native SQLite in desktop builds.

---

## Quick Start

### Prerequisites
- Node.js 20+ and npm

### Install & Run
```bash
npm install
npm run dev
```
Open `http://localhost:5173/` in your browser.

### Scripts
| Command | Description |
| :--- | :--- |
| `./start.sh` / `start.bat` | Start Trap-Pik in the background on `http://localhost:5173/` |
| `./stop.sh` / `stop.bat` | Stop the running Trap-Pik server |
| `./status.sh` / `status.bat` | Check whether Trap-Pik is running (PID & URL) |
| `./restart.sh` / `restart.bat` | Restart the Trap-Pik server |
| `npm run dev` | Start Vite dev server interactively with COOP/COEP headers |
| `npm run build` | Type-check (`tsc -b`) and build production bundle |
| `npm run preview` | Preview the production build locally |
| `npm test` | Run Vitest unit test suite |
| `npm run desktop:dev` | Launch the native desktop app in dev mode (macOS / Windows) |
| `npm run desktop:build` | Build native installers (`.app`/`.dmg` on macOS, `.msi`/`.exe` on Windows) |
| `node scripts/fetch-osm-cities.mjs` | Re-fetch pre-baked 3–5 block OpenStreetMap JSON snapshots |

---

## Controls

- **Pan / Zoom**: Drag map and scroll wheel.
- **Click a Traffic Light**: Open the Intersection Control panel (Manual / Timer / Adaptive / Deploy Police).
- **Double-Click a Traffic Light**: Quick-swap Phase A ↔ Phase B.
- **Deploy Police**: Click **Deploy** on an officer in the bottom-left panel, then click any intersection or collision marker (or click **Dispatch** directly on an active crash).
- **Toggle Map Style**: Switch between **Vector SVG** and **OSM Map** in the top bar anytime.
- **Save**: Click **Save** in the top-right bar to store your intersection rules and score to local SQLite.

---

## Project Structure

```text
├── scripts/
│   └── fetch-osm-cities.mjs     # Fetches & builds pre-baked OSM city snapshots
├── src/
│   ├── components/
│   │   ├── InspectorPanel.tsx   # Intersection Manual/Timer/Adaptive & police UI
│   │   ├── SvgSprites.tsx       # Top-down SVG vehicles, lights, police & incidents
│   │   └── TrafficViewport.tsx  # Synced MapLibre OSM + SVG viewport
│   ├── data/cities/             # Pre-baked OSM JSON datasets for all 6 countries
│   ├── db/
│   │   └── database.ts          # StorageAdapter & SQLite WASM implementation
│   ├── engine/
│   │   ├── geo.ts               # Local meter projection & polyline math
│   │   ├── roadGraph.ts         # OSM-to-directed-lane graph & A* router
│   │   ├── simulation.ts        # Headless traffic, signal, collision & police engine
│   │   └── simulation.test.ts   # Vitest engine & road graph tests
│   ├── types/game.ts            # Shared TypeScript interfaces
│   └── App.tsx                  # Main game loop & tactical HUD
└── vite.config.ts
```

---

## Native Desktop Apps (macOS & Windows)

Trap-Pik includes a **Tauri v2** native desktop shell in `src-tauri/` with **bundled native on-disk SQLite** (`rusqlite`, stored in `trap-pik.db` inside the OS app data directory).

- **Pre-built macOS Installer**: [Trap-Pik_0.1.0_aarch64.dmg](https://github.com/jpferreria/trap-pik/raw/main/releases/Trap-Pik_0.1.0_aarch64.dmg) (`releases/Trap-Pik_0.1.0_aarch64.dmg`)
- **Run native app in dev mode**:
  ```bash
  npm run desktop:dev
  ```
- **Build native installers**:
  ```bash
  npm run desktop:build
  ```
  - **macOS**: outputs `src-tauri/target/release/bundle/macos/Trap-Pik.app` and `src-tauri/target/release/bundle/dmg/*.dmg`.
  - **Windows**: outputs `src-tauri/target/release/bundle/msi/*.msi` and `src-tauri/target/release/bundle/nsis/*-setup.exe`.
- **Automated CI**: `.github/workflows/build-native.yml` builds both macOS and Windows bundles on `workflow_dispatch` or `v*` git tags.

---

## Attribution

Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL).
