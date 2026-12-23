<p align="center"><img src="public/rare-air/icon.svg" width="112" alt="Rare Air logo: a snow-capped peak with a summit flag at dawn" /></p>

# Rare Air

**A daily geography climb.** Seven open prompts a day: *Name a country that borders Germany. Name a river that flows into the Black Sea. Name a city in Ohio.* Any right answer counts, and the fewer people who'd think of yours, the higher you climb.

**Play it:** https://rareair.shantirmizi.com

![Rare Air: home, the Matterhorn at dawn](docs/media/home.png)

The mountain is the real Matterhorn, rebuilt from Swiss laser surveys and aerial photographs and drawn live in the browser. You start among the lights of Zermatt before dawn and climb through the cloud into full sun. Each answer leaves a lantern on the ridge.

![A climb: two answers, the stamp, the altimeter rising](docs/media/climb.gif)

## How it plays

- **Seven prompts, 25 seconds each, one answer.** The same seven for everyone, every day.
- **Rarer answers climb higher.** Every right answer lifts you up an altimeter of real peaks, from Ben Nevis (1,345 m) to Aconcagua (6,961 m):

  | Band | Climb | Meaning |
  |---|---|---|
  | Foothills | +100 m | the answer most people give |
  | Treeline | +250 m | popular, but not the first |
  | Snowline | +500 m | off the main path |
  | Death Zone | +750 m | very few people go this high |
  | Summit | +1,000 m | almost nobody else will say it |
  | Detour | +150 m | right on a technicality (France for the Amazon, via French Guiana) |

- **On the way up** a note tells you what's really found at that height: the top of the Burj Khalifa, Machu Picchu, the highest town on Earth. As the clock runs down, a storm closes in.
- **After every prompt** you see how many people said what you said, the most common and the rarest answers, and a map of every answer that fits.
- **The summit report** shows your altitude, the real mountain you climbed past, how you compare with today's climbers, a climb chart, a logbook (streak, average, best), a postcard of your climb to save, and a share line:

  ```
  Rare Air #4: 3,950 m
  🟪🟨🟪🟩🟩🟦⬜
  ```

- **Free climb** by pack (Everything, Name games, Regions, Neighbours, Capitals, Landmarks, Cities, States & provinces, Rivers peaks & isles, Size & people, Culture, Flags) at Mixed, Easy, Medium or Hard, and a **60-second Sprint**. You never see a prompt twice until you've played its whole pack.
- **Missed a day?** The last two weeks of daily climbs stay open. Playing one late doesn't change your streak.

![The summit report](docs/media/summit.png)

## Forgiving spelling

Bad spellers welcome. Case, accents, punctuation, "the", St/Saint, Mt/Mount and &/and never matter, and every common alternative name is known (UK, Holland, Burma, Kiev, Bombay). Names are compared by how they sound as well as how they're spelt (Columbia, Phillipines, Isreal, Lichtenstein, Kanchenjunga all work), and up to three typos are fixed in long names when only one place is that close. When it isn't sure, it asks: **Did you mean…?** A typo, or the wrong sort of place (a city when it wants a country), never costs you the prompt.

![Spelling: Kanchenjunga and Clevland](docs/media/spelling.gif)

## On your phone, at dawn or by day

<p>
  <img src="docs/media/phone.gif" width="260" alt="Playing on a phone" />
  <img src="docs/media/phone-result.png" width="260" alt="A result on a phone" />
</p>

![The day climb](docs/media/home-light.png)

## How rarity works

There's no list of "right" rare answers. For each prompt:

1. **A survey estimate.** For each prompt, model raters estimated how many of 100 typical UK players would give each answer, in context. North Dakota is obscure in general but it's what half of people say to "borders South Dakota"; Brazil dominates "the Amazon". Answers the panel didn't list share what's left by how well known they are.
2. **Real players.** Every answer is counted (anonymously) in [Convex](https://convex.dev). As a prompt collects answers, the real counts take over from the estimate (the estimate counts as 40 players), and once 20 people have played a prompt the result says "212 of 1,048 players said that". The daily percentile switches to real scores once 20 people have climbed that day.

Difficulty tiers come from a model fitted to blind judgements, and every answer list was written by one agent and fact-checked by another. Details: [`src/quiz/DIFFICULTY.md`](src/quiz/DIFFICULTY.md).

## The bank

1,211 prompts over 11,719 places: 197 countries and their capitals, 6,434 cities and towns, 2,647 landmarks, 707 states, provinces and counties, and 1,524 rivers, peaks, volcanoes, ranges, islands, lakes, seas, deserts and waterfalls. Every prompt has at least four right answers. What makes a good prompt, and what the December 2026 edit changed: [`docs/questions-research.md`](docs/questions-research.md).

| Pack | Easy | Medium | Hard |
|---|---|---|---|
| Cities | 185 | 52 | 47 |
| Rivers, peaks & isles | 156 | 72 | 42 |
| States & provinces | 53 | 46 | 48 |
| Culture | 79 | 38 | 14 |
| Capitals | 69 | 17 | 7 |
| Landmarks | 57 | 18 | 2 |
| Size & people | 35 | 11 | 5 |
| Regions | 40 | 8 | 2 |
| Name games | 42 | 5 | 1 |
| Neighbours | 25 | 6 | 0 |
| Flags | 19 | 6 | 4 |

## Run it yourself

Needs Node 20+.

```bash
npm install
npx convex dev --once     # creates your own Convex project and writes VITE_CONVEX_URL to .env.local (optional)
npm run dev               # http://localhost:5190/quiz/
```

Without Convex the game runs entirely on its estimates.

| Script | What it does |
|---|---|
| `npm run test:quiz` | Unit tests: the bank, matching, scoring, live blending, no-repeat draws, the daily seed. |
| `npm run build` | Type-checks and builds to `dist/`. |
| `npm run quiz:fetch` / `quiz:data` | Re-download the country sources and rebuild `src/quiz/data/countries.json` and the world map. |
| `npm run quiz:cities` | Rebuild the cities (Natural Earth + GeoNames). |
| `npm run quiz:physical` | Rebuild rivers, peaks, islands… from the tables in `scripts/quiz/physical/`. |
| `npm run quiz:survey` | Merge the survey panel's estimates into `src/quiz/data/survey.json`. |
| `npx tsx scripts/quiz/capture-media.ts` | Re-record the screenshots and GIFs in `docs/media/` (needs Chrome, ffmpeg and `npm run dev`). |

Deploys to Vercel (`vercel.json`; `/` redirects to the game); the Convex functions are in `convex/` (`npx convex deploy`).

```
quiz/index.html          the page
src/quiz/main.ts         screens and game flow
src/quiz/scene.ts        the climb: altimeter, field notes, sparks, and the mountain behind them
src/quiz/alps/           the 3D Matterhorn (three.js, GLSL), loaded after first paint
src/quiz/audio.ts        every sound, synthesised: wind, cowbells, pad, stamps
src/quiz/postcard.ts     the picture of your climb
src/quiz/facts.ts        what's found at each height
src/quiz/home.ts         home intro, live demo card, scroll reveals (GSAP, Lenis)
src/quiz/match.ts        forgiving answer matching
src/quiz/prompts.ts      prompt generators and the difficulty model
src/quiz/score.ts        rarity bands, survey + live blending, percentile
src/quiz/live.ts         Convex: anonymous answer counts and daily scores
src/quiz/pool.ts         run drawing, no-repeat memory, the daily seed
src/quiz/data/           countries, cities, states, physical features, survey
convex/                  database schema and functions
scripts/quiz/            data builds and curation tables
scripts/quiz/alps/       builds the mountain from the survey data (Python)
public/rare-air/alps/    the built mountain: heights, photos, trees, houses
```

## How the mountain works

- **The land** is five nested squares, from 2.5 km across at 1.25 m per pixel to 164 km across, drawn as a level-of-detail grid of a few hundred patches. Heights and photos near the peak are swisstopo's; further out they're Terrain Tiles and Sentinel-2. The shading baked into the photos is taken out so the game's own sun can light them.
- **The light** comes from a physical model of the atmosphere, so dawn, the thinning blue and the near-black sky at the top aren't painted. Shadows are traced across the real terrain.
- **The clouds** are volumetric. 46,000 trees and 1,876 buildings stand in the valley around Zermatt.
- **It adapts.** Phones get lighter maps and fewer steps, resolution drops when frames run late, reduced-motion settings are respected, and a still picture stands in where WebGL 2 isn't available.

## Data and credits

Terrain and aerial photos © [swisstopo](https://www.swisstopo.admin.ch/) (swissALTI3D, SWISSIMAGE) · satellite images: [EOxCloudless](https://cloudless.eox.at) by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016), CC BY 4.0 · wider terrain: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) · buildings © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL) · mledoze/countries (ODbL 1.0) · World Bank population (CC BY 4.0) · Natural Earth (public domain) · GeoNames (CC BY 4.0) · Wikipedia pageviews (CC0) · flags from [flag-icons](https://github.com/lipis/flag-icons) (MIT) · type: Archivo · 3D: three.js · animation: GSAP, Lenis. Facts as of December 2026. Rare Air is an original game in the open-answer, rarity-scored genre.

---

## Also here: Roll Call

`/roll/` races every country, cut from the same slab, down the same hill with real rigid-body physics, to find out which country rolls best.

| Script | What it does |
|---|---|
| `npm run shapes` | Rebuilds `public/data/shapes.json` from Natural Earth (via `world-atlas`). |
| `npm run validate` | Checks the simulation against hand-worked physics (29 checks). |
| `npm run rank` | Races every country headless and writes `public/data/rankings.json` (about 6 minutes). |

### How it works

**Shapes.** Natural Earth 1:10m country outlines. Each country uses its largest
landmass only (islands and exclaves are left out). It is projected with a Lambert
azimuthal equal-area projection centred on that landmass, so area is exact and
shape distortion is as small as it can be (no Mercator-sized Greenland or Russia).
Every country is scaled to 1 m² and cut from the same 12 cm slab, so they all weigh
the same; only the outline differs. Countries whose 10m outline has fewer than 24
points are skipped (Vatican, Monaco, Maldives, Tuvalu…), as are territories without
a flag. 221 remain.

**Physics.** [Rapier](https://rapier.rs) 3D (`@dimforge/rapier3d-compat` 0.21),
480 steps a second, 8 solver iterations. The slope is made by tilting gravity, so
the ground is one long seamless collider.

- **Collision shape = convex hull.** On a flat slope only the convex hull can touch
  the ground (bays and fjords never do), so a hull collider is exact, not an
  approximation.
- **Mass properties = exact.** Mass, centre of mass and the full inertia tensor
  come from the real outline (holes included, like Lesotho inside South Africa)
  via Green's theorem, and are set on the collider directly
  (`src/physics/geometry.ts`).
- **Upright mode** locks the x and y rotations so each slab can only roll in its
  own plane: pure rollability. **Free 3D** mode lets it wobble and fall over.
  (Rapier 0.21 freezes spin entirely if you also lock z translation, so we don't.)
- **Stuck rule.** A runner is stopped when it is still for 1 s, or makes less
  than 20 cm of progress in 8 s. The second rule exists because a shape sitting
  on a gently curved part of its hull can sway like a rocking chair for ever:
  rigid-body engines have no rolling resistance to damp it.

**Must-roll slope.** For each hull edge we can work out the range of slopes on
which the country can sit still on that edge (the line of gravity through the
centre of mass has to land inside the edge). The must-roll slope is the top of
the highest range: above it the country cannot rest in any orientation. A circle
is 0°, a hexagon 30°, a square 45°. The roundest countries (Gabon, Sierra Leone,
Cambodia) are around 33°; Chile is 82°.

**Ranking.** Every country starts from rest at 24 evenly spaced tilts on slopes of
10°, 15°, 20°, 25° and 30° (120 runs each, 40 m course). Score = average share of
the course covered; ties go to the faster finish.

### Validation

`npm run validate` checks, among other things:

- polygon area and second moments against brute-force integration;
- Rapier sees exactly the mass and inertia we set;
- a disc accelerates at g·sinθ / (1 + k²/R²) ≈ ⅔·g·sinθ and does not skid
  (within 2.5%: a small, uniform solver bias);
- a hexagon, pentagon and square sit still 1.5° below 30°, 36° and 45°, and roll
  1.5° above;
- rolling 6-, 8- and 12-gons settle at the rimless-wheel steady-state spin,
  ω*² = 2·g·s·sinθ / ((k² + r²)(1 − ρ²)) with ρ = (k² + r²·cos(2π/n)) / (k² + r²)
  (McGeer 1990; Coleman et al. 2002), within 3%;
- a square pushed hard down 20° still stops, as the theory says it must (it keeps
  only ρ² = 6% of its energy per corner strike, too little to vault the next corner);
- in free 3D a fast rolling coin stays up and a standing one topples when tipped.

### Layout

```
src/physics/   geometry.ts (shape maths), race.ts (Rapier world), types.ts — shared by browser and scripts
src/roll/      the Roll Call page: scene.ts (Three.js), main.ts (UI), flags.ts, style.css
scripts/       build-shapes.ts, validate-physics.ts, rank.ts
roll/          the Roll Call HTML entry
```

Data: Natural Earth (public domain) via `world-atlas`; flags from `flag-icons` (MIT).
