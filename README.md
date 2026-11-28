<div align="center">

# 🧭 Find Marco

**A pure-skill 3D miniature diorama seek-and-find game built entirely with Three.js, vanilla ES modules, procedural PBR graphics, and Web Audio synthesis — zero external assets, zero build step.**

<p>
  <a href="https://intensitystudios.github.io/Find-Marco-Gemini-4-Neon-Extra-with-Three.js-Skills-/">
    <img src="https://img.shields.io/badge/▶_PLAY_FIND_MARCO-20d982?style=for-the-badge&logoColor=0b1220&labelColor=131c2e" alt="Play Find Marco" height="44" />
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/Three.js-0.187.0-e8b948?style=flat-square&logo=threedotjs&logoColor=ffffff&labelColor=131c2e" alt="Three.js 0.187.0" />
  <img src="https://img.shields.io/badge/Zero_Build-Pure_Static_ES_Modules-28f0d8?style=flat-square&labelColor=131c2e" alt="Zero Build" />
  <img src="https://img.shields.io/badge/Assets-100%25_Procedural-ff9e44?style=flat-square&labelColor=131c2e" alt="100% Procedural" />
  <img src="https://img.shields.io/badge/Input-PC_%7C_Touch_%7C_Gamepad_%7C_TV_Remote-56a8f5?style=flat-square&labelColor=131c2e" alt="Multi-Device Input" />
</p>

</div>

---

## 🎯 About the Game

Track down **Marco the Cartographer** and his missing expedition companions & relics across five bustling, procedurally generated 3D miniature worlds. Pan across sunlit plazas, orbit behind canal archways, tilt down under market awnings, and zoom into dense crowds packed with clever lookalike decoys—before the clock runs out.

- **Pure-Skill Seek & Find:** No auto-scanners, arrow pointers, or hint cheats. True 3D line-of-sight occlusion prevents clicking through walls or rooftops—you must actively pan, zoom, orbit, and inspect from multiple angles.
- **Fresh Every Replay:** Every world procedurally generates non-clipping architecture, elevation tiers, crowd formations, lookalike decoys, and verified fair hiding spots on every run.
- **100% Procedural Craft:** Every 3D model, PBR canvas texture, atmospheric sky dome, studio-rendered HUD portrait, HDR bloom discovery effect, and adaptive Web Audio soundtrack is generated live in code.

---

## 🔎 Target Dossier

Click any portrait on the in-game HUD strip (or press `I` / `Tab` / `Y`) to inspect visual traits at any time.

| Target | Role | Points | Key Visual Traits |
| :--- | :--- | :---: | :--- |
| **Marco** *(Primary)* | The Cartographer | `1,000` | Wide-brimmed indigo-teal hat with tall **emerald feather**, saffron double-breasted coat with navy lapels, rolled ivory map scroll on his back |
| **Pip** | Clockwork Fox | `600` | Copper-and-ivory mechanical fox, glowing turquoise eyes, spinning brass wind-up key on its back |
| **Brass Astrolabe** | Navigational Relic | `600` | Triple counter-rotating golden armillary rings, glowing celadon crystal core, carved walnut tripod stand |
| **Bramble** | Courier Pigeon | `600` | Iridescent teal-neck slate pigeon wearing a teal & saffron mail saddlebag with a tiny sealed white letter |
| **Coral Lantern** | Expedition Beacon | `600` | Hexagonal rose-coral glowing stained glass, hammered copper pagoda cap, curved verdigris-teal handle arch |

> **Watch out for Lookalike Decoys:** Crowds include citizens wearing indigo hats (without the emerald feather), saffron coats, and rival explorers designed to punish careless clicking.

---

## 🌍 The Five Worlds

| World | Name | Setting & Lighting | Time Limit | Targets | Crowd & Decoys |
| :---: | :--- | :--- | :---: | :---: | :---: |
| **I** | **Sunstone Terraces** | Mediterranean Coastal Market · Golden Morning | `1:35` | Marco, Pip, Astrolabe | 74 locals · 8 decoys |
| **II** | **Canal Lantern Market** | Venetian Twilight Harbor · Blue-Hour Dusk | `1:50` | Marco, Pip, Astrolabe, Bramble | 108 locals · 14 decoys |
| **III** | **Clockwork Conservatory** | Alpine Botanical Courtyard · Misty Noon | `1:55` | Marco, Pip, Astrolabe, Lantern | 136 locals · 19 decoys |
| **IV** | **Amber Bazaar Citadel** | Canyon Rooftop City · Crimson Sunset | `2:05` | All 5 Targets | 164 locals · 25 decoys |
| **V** | **Starlight Observatory** | Midnight Lantern Citadel · Festival Night | `2:15` | All 5 Targets | 196 locals · 30 decoys |

---

## ⚖️ Scoring & Penalties

- **Streak Multiplier:** Consecutive accurate discoveries increase your score multiplier (`1.0×` → `1.5×` → `2.0×` → `2.5×`).
- **Secondary Find Bonus:** Discovering a companion or relic grants **+4 seconds** on the clock (capped at the stage limit).
- **Misclick & Spam Penalty:** Clicking a decoy, local, or empty scenery deducts **-5 seconds** (**-7 seconds** for rapid hasty clicks), resets your streak, and triggers a `0.85s` inspection cooldown.
- **Stage Clear Bonuses:** Earn extra points for remaining time and a **Zero-Miss Precision Bonus** for spotless clears. Expedition high scores and per-world bests are saved in `localStorage`.

---

## 🎮 Controls

Control hints adapt automatically to your active input device.

| Action | PC (Mouse & Keyboard) | Touch / Mobile | Gamepad | TV Remote / Arrows |
| :--- | :--- | :--- | :--- | :--- |
| **Pan Camera** | Left-Drag / `WASD` / Arrows | 1-Finger Drag *(Pan mode)* | Left Stick / D-Pad | Arrows *(Pan mode)* |
| **Orbit & Tilt** | Right-Drag / Shift-Drag / `Q` `E` `Z` `C` | 2-Finger Twist & Drag *(or Orbit mode)* | Right Stick | Arrows *(Orbit mode)* |
| **Zoom** | Scroll Wheel / `R` `F` / `+` `-` | 2-Finger Pinch | `LT` / `RT` or `LB` / `RB` | Arrows *(Zoom mode)* |
| **Inspect Target** | Left-Click | Tap | `A` / Cross *(center reticle)* | `OK` / `Enter` *(center reticle)* |
| **Switch Cam Mode** | — | `CAM` HUD Chip | — | `M` / `CAM` Chip |
| **Target Dossier** | Click portrait / `I` / `Tab` | Tap portrait | `Y` / Triangle | — |
| **Reset View** | `X` / `Home` / `0` / Reset button | Reset button | `X` / Square | `0` / `Home` |
| **Pause / Back** | `Esc` / `P` | Pause button | `Start` / `B` | `Back` / `Esc` |

- **Landscape TV Mirroring Ready:** Safe-area aware (`env(safe-area-inset-*)`), `touch-action: none` to prevent accidental pinch-zoom or scrolling, compact landscape HUD, and full arrow/D-pad spatial focus navigation on every menu.
- **Audio Controls:** Web Audio API procedural soundtrack & SFX start on first interaction, complete with a mute toggle and an interactive **machined brass rotary volume knob** (drag, scroll wheel, or arrow keys).

---

## 🛠️ Technical Architecture

Built with pure static files and Three.js `0.187.0` via `<script type="importmap">` — no bundler, no npm, no external media.

```text
.
├── index.html          # Entry point, ES import map, responsive HUD & menu markup
├── style.css           # Artisanal brass & slate UI, landscape mobile/TV safe-area layout
├── main.js             # Game loop, occlusion raycasting, scoring, adaptive FPS quality scaler
└── js/
    ├── audio.js        # Procedural Web Audio API adaptive music & SFX engine
    ├── input.js        # Inertial spherical camera rig, trauma shake, PC/Touch/Gamepad/TV input
    ├── levels.js       # 5 procedural diorama worlds, occupancy grid, sightline validation
    ├── materials.js    # Procedural PBR canvas textures, IBL environment, atmospheric sky dome
    ├── models.js       # Static batch builder, 5 hero targets, instanced crowds, 3D portrait studio
    ├── ui.js           # Brass rotary volume knob, dossier strip, spatial menu focus navigator
    ├── utils.js        # Seeded PRNG, easing, damping, formatting, localStorage wrapper
    └── vfx.js          # HalfFloatType selective HDR bloom, optical shockwave pass, burst & ambient VFX
```

### Performance & Lifecycle
- Device pixel ratio capped at `2` with automatic dynamic quality scaling (`high` → `medium` → `low`) if frame rate drops.
- Batched static geometry (`StaticBatchBuilder`) and `InstancedMesh` crowds/particles keep draw calls compact.
- Automatically pauses gameplay and audio whenever the browser tab is hidden.
- Strictly relative paths for seamless hosting on GitHub Pages subpaths.

---

## 💻 Running Locally

Because the game uses ES modules, serve the root directory with any static HTTP server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

---

## ✨ Credits

Made by **[Intensity Studios](https://github.com/IntensityStudios)**

<div align="center">
  <br />
  <a href="https://intensitystudios.github.io/Find-Marco-Gemini-4-Neon-Extra-with-Three.js-Skills-/">
    <img src="https://img.shields.io/badge/▶_PLAY_NOW_ON_GITHUB_PAGES-e8b948?style=for-the-badge&logoColor=0b1220&labelColor=131c2e" alt="Play Now on GitHub Pages" height="40" />
  </a>
</div>
