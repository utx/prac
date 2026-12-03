/* ---------------------------------------------------------------
   RIDGE RUNNER: the platform level and the sniper nests (our own pixel art, drawn in code).
   PF.start({canvas, level, kit, practice, onEnd}) runs one level; PF.gen(level) builds its map;
   PF.reach(level) checks with the hero's own physics that the goal can be reached.
   Runs on animation frames; there is no clock or countdown anywhere.
   --------------------------------------------------------------- */
const PF = (() => {
  const TS = 16, ROWS = 17, VW = 480, VH = 270;
  const ARENA_W = 30, ARENA_FLOOR = 12, LEDGES = [[7, 11], [18, 22]];
  /* physics (pixels per frame at 60 frames a second) */
  const PH = { acc: 0.35, air: 0.25, max: 2.0, fric: 0.72, grav: 0.32, fall: 6, jump: -6.2, dbl: -5.4, spring: -9.0, cut: -2.2, coyote: 6, buffer: 6, w: 10, h: 14 };
  const THEMES = [
    { name: "Bronze Canyon", sky: ["#f6c28b", "#f9e3c0"], far: "#d9915a", mid: "#b8673e", top: "#e8a33d", dirt: "#9c5a32", dirt2: "#874a27", block: "#c97a3e", deco: "cactus" },
    { name: "Silver Cliffs", sky: ["#8fb8de", "#dceaf6"], far: "#9aa9bd", mid: "#7586a0", top: "#d7e3ef", dirt: "#5f6f86", dirt2: "#526178", block: "#8a9bb5", deco: "pine" },
    { name: "Gold Forest", sky: ["#141b3a", "#2c3a6b"], far: "#22304f", mid: "#1b2a3a", top: "#3f8f4a", dirt: "#3b2f2a", dirt2: "#2f2521", block: "#6b5a3a", deco: "tree" },
    { name: "Storm Fortress", sky: ["#2a1840", "#5b3b7a"], far: "#3d2a57", mid: "#2b1d40", top: "#9a7fc4", dirt: "#3a3046", dirt2: "#2e2638", block: "#6d5a86", deco: "spire" }];
  /* every big level is its own place, with its own look and its own hazard (David, Nov 2026: "the levels all look too samey … make them much
     more different and challenging right from the start"). All drawn in code, our own. */
  const BIOMES = {
    canyon:  { name: "Dusty Canyon",   sky: ["#f6a86b", "#fbe0b8"], far: "#d98a55", mid: "#b65f36", top: "#e8a33d", dirt: "#9c5a32", dirt2: "#874a27", block: "#c97a3e", bg: "mesa",    pieces: ["boulders", "boulders", "crumble"], zones: ["climb", "cave", "sky"], tip: "Boulders roll down at you: jump them!" },
    ice:     { name: "Frozen Caves",   sky: ["#0f2a4a", "#3d7bb0"], far: "#2a5680", mid: "#1c3f63", top: "#dff4ff", dirt: "#4f7fa8", dirt2: "#44729a", block: "#9fd3f5", bg: "icecave", pieces: ["iceRun", "iceRun", "icicles"], ice: true, zones: ["cave", "sky", "climb"], tip: "ICE! You slide. Icicles drop as you pass." },
    jungle:  { name: "Vine Jungle",    sky: ["#0d3b2e", "#4f9a5a"], far: "#1f5c3a", mid: "#164a2e", top: "#6fcf4a", dirt: "#5a3d22", dirt2: "#4d331c", block: "#8a6a3a", bg: "jungle",  pieces: ["spring", "spring", "thorns", "swoop"], rain: true, zones: ["sky", "climb", "cave"], tip: "Mushroom pads bounce you high. Thorns hurt!" },
    foundry: { name: "Lava Foundry",   sky: ["#2a0f0a", "#7a2a12"], far: "#4a1f16", mid: "#33150f", top: "#ff8a3d", dirt: "#4a3b36", dirt2: "#3e312d", block: "#7a6a64", bg: "foundry", pieces: ["jets", "jets", "belts"], lava: true, zones: ["cave", "climb", "sky"], tip: "Fire jets blast on and off. Mind the lava!" },
    roofs:   { name: "Neon Rooftops",  sky: ["#0b0b2a", "#3b2a6b"], far: "#1c1a45", mid: "#141236", top: "#7af0ff", dirt: "#2e2f4f", dirt2: "#272844", block: "#5a5f9a", bg: "skyline", pieces: ["belts", "belts", "mover", "gapRun"], zones: ["climb", "sky", "cave"], tip: "Conveyor belts push you: jump off in time." },
    peaks:   { name: "Gale Peaks",     sky: ["#6fa8dc", "#e3f1ff"], far: "#a7bfd8", mid: "#7a93b3", top: "#ffffff", dirt: "#6b7d96", dirt2: "#5f7088", block: "#b8c8dc", bg: "peaks",   pieces: ["gapRun", "mover", "crumble"], wind: true, zones: ["climb", "sky", "cave"], tip: "Wind gusts push you: watch for the arrows!" },
    mine:    { name: "Lantern Mine",   sky: ["#120d08", "#2b1f14"], far: "#2a2016", mid: "#1e170f", top: "#c9a46a", dirt: "#4a3824", dirt2: "#3f301f", block: "#7a5a32", bg: "mine",    pieces: ["icicles", "crumble", "stones"], dark: true, zones: ["cave", "climb", "sky"], tip: "It's DARK. Rocks fall from the roof!" },
    storm:   { name: "Thunder Ridge",  sky: ["#1a1030", "#4b2f6b"], far: "#33224d", mid: "#24183a", top: "#b197fc", dirt: "#3a3046", dirt2: "#2e2638", block: "#6d5a86", bg: "storm",   pieces: ["gapRun", "stones", "mover"], bolts: true, zones: ["sky", "cave", "climb"], tip: "Lightning hits the glowing mark: move!" } };
  const BIOME_ORDER = [["canyon", "ice", "jungle", "foundry"], ["roofs", "peaks", "mine", "storm"], ["ice", "foundry", "canyon", "jungle"], ["mine", "storm", "peaks", "roofs"]];
  const BOSS_BIOME = ["canyon", "peaks", "jungle", "storm"];
  const biomeOf = L => BIOMES[L.biome || (L.boss ? BOSS_BIOME[L.world - 1] : BIOME_ORDER[L.world - 1][(L.k != null ? L.k : (L.seed >>> 3)) % 4])];

  /* ---------------- level generation (seeded) ---------------- */
  function rng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function gen(L) {
    const r = rng(L.seed), int = (a, b) => a + Math.floor(r() * (b - a + 1)), w = L.world;
    const len = L.boss ? 52 + 8 * w : 96 + 16 * w;
    const map = [...Array(ROWS)].map(() => []), ents = [];
    let x = 0, gh = 10 + Math.floor(r() * 4);                          /* each stage starts at its own height */
    const ground = (c, h) => { for (let y = 0; y < ROWS; y++) map[y][c] = y >= h ? 1 : 0; };
    const air = c => { for (let y = 0; y < ROWS; y++) map[y][c] = 0; };
    /* the ground enemies, mixed from world 1: crawler bots, hopper bots and spiky rollers */
    const foe = (c) => { const k = r(), t = k < 0.4 ? "walker" : k < 0.7 ? "hopper" : "roller"; ents.push({ t, x: c * TS, y: gh * TS - 10, y0: gh * TS - 10 }); };
    const flat = (n, opt = {}) => { for (let i = 0; i < n; i++) ground(x + i, gh); if (opt.walker && n >= 5) foe(x + Math.floor(n / 2)); if (opt.coins) for (let i = 1; i < n - 1; i += 2) ents.push({ t: "coin", x: (x + i) * TS + 4, y: (gh - 2) * TS + 4 }); x += n; };
    const maxGap = 3, maxStep = w >= 3 ? 3 : 2, walkerP = 0.6 + 0.08 * w, B = biomeOf(L);
    /* the trickier pieces (David, Nov 2026: the start "seems too basic … let's start with some challenge") */
    const reachCells = [], links = [], caves = [], zonesDone = [], zoneAt = [], roofAt = {};
    const piece = name => {
      if (name === "mover") {                       /* a pit too wide to jump: ride the moving platform across */
        const g = int(5, 6 + (w >= 3 ? 1 : 0)); for (let i = 0; i < g; i++) air(x + i);
        ents.push({ t: "mover", x: x * TS, y: gh * TS, wd: 3 * TS, x0: x * TS, x1: (x + g - 3) * TS, v: 0.7 + 0.1 * w });
        for (let i = 0; i < g; i++) reachCells.push([x + i, gh]);
        ents.push({ t: "coin", x: (x + 1) * TS + 4, y: (gh - 2) * TS }, { t: "ammo", x: (x + g - 2) * TS + 4, y: (gh - 3) * TS });
        x += g; flat(int(3, 4));
      } else if (name === "crumble") {              /* a bridge that falls away if you stop on it */
        const g = int(4, 5 + (w >= 2 ? 1 : 0)); for (let i = 0; i < g; i++) { air(x + i); map[gh][x + i] = 6; }
        for (let i = 1; i < g; i += 2) ents.push({ t: "coin", x: (x + i) * TS + 4, y: (gh - 2) * TS });
        x += g; flat(int(3, 4));
      } else if (name === "spring") {               /* a cliff too high to jump: bounce off the spring pad */
        if (gh - 5 < 6) { gh = 11; flat(3); }                            /* (step down first, so there is room for the cliff) */
        flat(2); map[gh][x] = 5; for (let y = gh + 1; y < ROWS; y++) map[y][x] = 1; for (let y = 0; y < gh; y++) map[y][x] = 0; x++;
        flat(2); gh -= 5; ents.push({ t: "ammo", x: x * TS + 4, y: (gh - 2) * TS }); flat(int(4, 6), { coins: true });
      } else if (name === "stones") {               /* stepping stones over a spike pit */
        const n = int(3, 3 + (w >= 2 ? 1 : 0)); flat(1);
        for (let p = 0; p < n; p++) { for (let i = 0; i < 3; i++) { ground(x + i, gh); map[gh - 1][x + i] = 3; } map[gh - 3][x + 1] = 2; ents.push({ t: p === n - 1 ? "ammo" : "coin", x: (x + 1) * TS + 4, y: (gh - 5) * TS }); x += 3; }
        flat(int(3, 4));
      } else if (name === "iceRun") {               /* a long sheet of ice ending at a gap: slide, then jump at the right moment */
        flat(1); const n = int(6, 8 + w); for (let i = 0; i < n; i++) { ground(x + i, gh); map[gh][x + i] = 7; }
        if (r() < 0.5) ents.push({ t: "icicle", x: (x + Math.floor(n / 2)) * TS + 4, y: Math.max(1, gh - 7) * TS, y0: Math.max(1, gh - 7) * TS });
        x += n; const g = int(2, 3); for (let i = 0; i < g; i++) air(x + i); ents.push({ t: "coin", x: (x + 1) * TS + 4, y: (gh - 3) * TS }); x += g; flat(int(3, 4));
      } else if (name === "icicles") {              /* things hang from the roof and drop when you pass under */
        const n = int(7, 9); flat(n, { walker: r() < 0.4 });
        for (let i = 0; i < 1 + (w >= 2 ? 1 : 0) + (r() < 0.5 ? 1 : 0); i++) { const c = x - n + 2 + i * 3; ents.push({ t: "icicle", x: c * TS + 4, y: Math.max(1, gh - 7) * TS, y0: Math.max(1, gh - 7) * TS, rock: B.dark }); }
      } else if (name === "thorns") {               /* a thorn patch with a mushroom pad to bounce over it */
        flat(1); map[gh][x] = 5; for (let y = gh + 1; y < ROWS; y++) map[y][x] = 1; for (let y = 0; y < gh; y++) map[y][x] = 0; x++;
        const n = int(3, 4); for (let i = 0; i < n; i++) { ground(x + i, gh); map[gh - 1][x + i] = 3; } ents.push({ t: "coin", x: (x + 1) * TS + 4, y: (gh - 6) * TS }); x += n; flat(int(3, 4));
      } else if (name === "swoop") { flat(int(6, 8), { walker: true }); ents.push({ t: "swooper", x: (x - 3) * TS, y: (gh - 6) * TS, y0: (gh - 6) * TS, x0: (x - 3) * TS }); }
      else if (name === "jets") {                   /* fire jets blast up through the floor, on and off */
        flat(2); const n = 2 + (w >= 3 ? 1 : 0);
        for (let i = 0; i < n; i++) { flat(1); ents.push({ t: "jet", x: x * TS, y: gh * TS, ph: i * 40 + int(0, 30) }); flat(2); }
        flat(2);
      } else if (name === "belts") {                /* a conveyor belt that carries you towards a gap or spikes */
        flat(1); const n = int(6, 8), d = r() < 0.6 ? 1 : -1; for (let i = 0; i < n; i++) { ground(x + i, gh); map[gh][x + i] = d > 0 ? 9 : 8; }
        x += n; if (d > 0) { const g = int(2, 3); for (let i = 0; i < g; i++) air(x + i); ents.push({ t: "coin", x: (x + 1) * TS + 4, y: (gh - 3) * TS }); x += g; }
        else { ground(x, gh); map[gh - 1][x] = 3; x++; } flat(int(3, 4));
      } else if (name === "gapRun") {               /* three gaps in a row with short landings */
        for (let k = 0; k < 3; k++) { const g = int(2, maxGap); for (let i = 0; i < g; i++) air(x + i); ents.push({ t: "coin", x: (x + 1) * TS + 4, y: (gh - 3) * TS }); x += g; const h = Math.max(8, Math.min(14, gh + int(-1, 1))); gh = h; for (let i = 0; i < 2; i++) ground(x + i, gh); x += 2; }
        flat(2);
      } else if (name === "boulders") { flat(int(7, 9)); ents.push({ t: "boulder", x: (x - 1) * TS, y: (gh - 1) * TS - 2, x0: (x - 1) * TS, y0: (gh - 1) * TS - 2 }); }
      else if (name === "skyway") {               /* from world 2 (David, Nov 2026: "more using of moving platforms above the ground"): a wide pit crossed on two moving platforms, the second one higher */
        const g = int(10, 11 + (w >= 3 ? 1 : 0)), up = gh - 1, hi = gh - 3, v = 0.6 + 0.1 * w;
        for (let i = 0; i < g; i++) air(x + i);
        ents.push({ t: "mover", x: x * TS, y: up * TS, wd: 3 * TS, x0: x * TS, x1: (x + 2) * TS, v }, { t: "mover", x: (x + g - 3) * TS, y: hi * TS, wd: 3 * TS, x0: (x + 4) * TS, x1: (x + g - 3) * TS, v: -v });
        for (let i = 0; i <= 4; i++) reachCells.push([x + i, up]); for (let i = 4; i < g; i++) reachCells.push([x + i, hi]);
        for (let i = 5; i < g - 1; i += 2) ents.push({ t: i === g - 2 || i === g - 3 ? "ammo" : "coin", x: (x + i) * TS + 4, y: (hi - 2) * TS });
        if (w >= 3) ents.push({ t: "drone", x: (x + Math.floor(g / 2)) * TS, y: (hi - 4) * TS, y0: (hi - 4) * TS });
        x += g; flat(int(3, 4));
      } else if (name === "highway") {            /* a moving platform high over a stretch of bots, with gold bullets up top (the low road is the bots) */
        const x0 = x, n = 12; flat(n, { walker: true }); ents.push({ t: "hopper", x: (x0 + 8) * TS, y: gh * TS - 10, y0: gh * TS - 10 });
        map[gh - 2][x0 + 1] = 2;
        ents.push({ t: "mover", x: (x0 + 2) * TS, y: (gh - 4) * TS, wd: 3 * TS, x0: (x0 + 2) * TS, x1: (x0 + n - 4) * TS, v: 0.6 + 0.1 * w });
        for (let i = 3; i <= n - 3; i += 3) ents.push({ t: i === 6 ? "ammo" : "coin", x: (x0 + i) * TS + 4, y: (gh - 6) * TS });
        flat(2);
      } else if (name === "tiers") {                /* a choice: the high road (blocks, bullets) or the low road (bots) */
        const x0 = x; flat(11, { walker: true });
        map[gh - 2][x0 + 1] = 2; for (let i = 3; i <= 9; i++) map[gh - 4][x0 + i] = 2;
        for (let i = 4; i <= 8; i += 2) ents.push({ t: i === 6 ? "ammo" : "coin", x: (x0 + i) * TS + 4, y: (gh - 6) * TS });
        flat(2);
      }
    };

    /* whole stretches of a different kind of ground (David, Nov 2026: the platforming "seems always the same terrain to navigate").
       Each stage has two of them (three from world 3), in its own order, and each place leans to its own kinds:
       a CAVE (a rock roof: low crawls, stalactites to duck under, crushers, things dropping from the roof),
       a CLIFF CLIMB (ledges zig-zag up a cliff face, or a lift rides up it; then a run along the top) and
       SKY ISLANDS (no ground at all: floating islands, a spring up to a high one, a moving platform, a crumbling bridge). */
    const clampH = (h, lo = 8) => Math.max(lo, Math.min(14, h));
    const roofCols = (a, b, rr) => { for (let c = a; c < b; c++) { for (let y = 0; y <= rr; y++) map[y][c] = 11; roofAt[c] = rr; } };
    const island = (c0, wd, h) => { for (let c = c0; c < c0 + wd; c++) { air(c); map[h][c] = 1; if (h + 1 < ROWS) map[h + 1][c] = 1; } };
    const zone = kind => {
      zonesDone.push(kind); zoneAt.push([kind, x]);
      if (kind === "cave") {
        if (gh < 10) { gh = 10; flat(3); }
        flat(2); const c0 = x, n = int(15, 17 + 2 * w); let k = 0;
        while (x - c0 < n) {
          const s0 = x, pk = k === 0 ? 0 : r(); let lowRoof = 0, spikes = false;
          if (pk < 0.22) {                                  /* a tunnel with a bot, and in the ice or the mine something hangs from the roof */
            const n0 = int(5, 6); flat(n0, { coins: r() < 0.5 }); if (k > 0 || r() < 0.5) ents.push({ t: "walker", x: (x - 3) * TS, y: gh * TS - 10, y0: gh * TS - 10 });   /* a crawler bot patrols the tunnel */
            if ((B.ice || B.dark || w >= 3) && x - s0 >= 5) ents.push({ t: "icicle", x: (x - 2) * TS + 4, y: (gh - 4) * TS, y0: (gh - 4) * TS, rock: !B.ice });
          } else if (pk < 0.42) { lowRoof = 1; flat(int(4, 6), { coins: true }); }        /* a low crawl: no room to jump */
          else if (pk < 0.64) {                              /* stalactites over a gap: a small jump, not a big one */
            flat(2); const g = int(1, 2); for (let i = 0; i < g; i++) air(x + i);
            ents.push({ t: "coin", x: x * TS + 4, y: (gh - 2) * TS }); x += g; flat(2); spikes = true;
          } else if (pk < 0.8) { gh = clampH(gh + (r() < 0.5 ? -1 : 1), 10); flat(int(4, 5), { walker: r() < 0.5 }); }
          else { flat(6); ents.push({ t: "crusher", x: (s0 + 2) * TS, y: (gh - 4) * TS, y0: (gh - 4) * TS, y1: gh * TS - 14, ph: int(0, 120) }); }
          if (spikes) { roofCols(s0, x, gh - 6); for (let c = s0 + 1; c < x - 1; c++) map[gh - 5][c] = 10; }
          else roofCols(s0, x, lowRoof ? gh - 3 : gh - 5);
          k++;
        }
        caves.push([c0, x]); flat(5);
      } else if (kind === "climb") {
        if (gh < 11) { gh = clampH(gh + 3); flat(3); }
        const n = gh >= 13 && w >= 2 ? 3 : 2, top = gh - 3 * n;
        flat(2);
        if (r() < (B.bg === "skyline" || B.bg === "mine" || B.bg === "foundry" ? 0.7 : 0.35)) {     /* a lift up the cliff face, over a drop */
          flat(2); for (let i = 0; i < 3; i++) air(x + i);
          ents.push({ t: "mover", vert: true, x: x * TS, y: gh * TS, wd: 3 * TS, x0: x * TS, x1: x * TS, y0: top * TS, y1: gh * TS, v: -(0.7 + 0.1 * w) });
          links.push({ c0: x, c1: x + 2, from: gh, to: top });
          for (let i = 0; i < 3; i++) reachCells.push([x + i, gh], [x + i, top]);
          ents.push({ t: "coin", x: (x + 1) * TS + 4, y: (gh - 3 * n + 2) * TS }); x += 3;
        } else {                                             /* ledges zig-zag up beside the cliff */
          const x0 = x; flat(7, { walker: r() < 0.5 });
          for (let i = 1; i <= n; i++) { const a = (n - i) % 2 === 0 ? x0 + 4 : x0, row = gh - 3 * i; for (let j = 0; j < 3; j++) map[row][a + j] = 2; ents.push({ t: i === n ? "ammo" : "coin", x: (a + 1) * TS + 4, y: (row - 2) * TS }); }
          if (w >= 2) ents.push({ t: "swooper", x: (x0 + 3) * TS, y: (top - 1) * TS, y0: (top - 1) * TS, x0: (x0 + 3) * TS });
          ents.push({ t: "drone", x: (x0 + 3) * TS, y: (gh - 5) * TS, y0: (gh - 5) * TS });
        }
        gh = top; const run = int(6, 8), r0 = x; flat(run, { coins: true }); ents.push({ t: "hopper", x: (r0 + run - 2) * TS, y: gh * TS - 10, y0: gh * TS - 10 });   /* the run along the top, with a hopper bot */
        if (w >= 2 && r() < 0.5) { const s1 = x - 5; map[gh - 1][s1] = 3; }
        gh = clampH(top + int(4, 6)); flat(5);
      } else {                                               /* sky islands over a drop with no bottom */
        flat(2); const end = x + int(15, 17 + 2 * w); let h = clampH(gh, 6), k = 0;
        while (x < end) {
          const pk = k === 0 ? 0 : r();
          if (pk < 0.5) { const g = int(1, 3); for (let i = 0; i < g; i++) air(x + i); if (k === 1 || (k === 3 && w >= 2)) ents.push({ t: "drone", x: x * TS, y: (h - 5) * TS, y0: (h - 5) * TS }); x += g; h = Math.max(6, Math.min(13, h + (g === 3 ? int(-1, 1) : int(-2, 2)))); const wd = int(2, 4); island(x, wd, h); ents.push({ t: "coin", x: (x + 1) * TS + 4, y: (h - 2) * TS }); x += wd; }
          else if (pk < 0.66 && h >= 10) {                   /* a spring pad up to a high island */
            air(x); air(x + 1); x += 2; island(x, 3, h); map[h][x + 1] = 5; x += 3; const g = int(2, 3); for (let i = 0; i < g; i++) air(x + i); x += g;
            h -= int(4, 5); island(x, 3, h); ents.push({ t: "ammo", x: (x + 1) * TS + 4, y: (h - 2) * TS }); x += 3;
          } else if (pk < 0.84) {                            /* a moving platform over a wide gap */
            const g = int(5, 6); for (let i = 0; i < g; i++) { air(x + i); reachCells.push([x + i, h]); }
            ents.push({ t: "mover", x: x * TS, y: h * TS, wd: 3 * TS, x0: x * TS, x1: (x + g - 3) * TS, v: 0.6 + 0.1 * w });
            x += g; island(x, 3, h); x += 3;
          } else {                                           /* a crumbling bridge between islands */
            const g = int(3, 5); for (let i = 0; i < g; i++) { air(x + i); map[h][x + i] = 6; } ents.push({ t: "coin", x: (x + 1) * TS + 4, y: (h - 2) * TS }); x += g; island(x, 2, h); x += 2;
          }
          if (w >= 2 && r() < 0.3) ents.push({ t: "swooper", x: (x - 2) * TS, y: Math.max(2, h - 6) * TS, y0: Math.max(2, h - 6) * TS, x0: (x - 2) * TS });
          k++;
        }
        const g = int(1, 2); for (let i = 0; i < g; i++) air(x + i); x += g; gh = clampH(h); flat(5);
      }
    };
    flat(int(5, 7));
    ents.push({ t: "check", x: 2 * TS, y: gh * TS });
    { const d = int(-1, 1); if (d) { gh += d; flat(int(2, 4)); } }
    /* the opening challenge: every stage starts with a moving platform and a crumbling bridge (boss runs too) */
    /* (in either order, so no two stages start the same way) */
    const opening = [w >= 2 ? "skyway" : "mover", "crumble"]; if (r() < 0.5) opening.reverse();
    piece(opening[0]); piece(opening[1]); piece(B.pieces[0]);          /* … and straight away, this place's own hazard */
    let chests = 0, sinceCheck = 0, nests = 0, wantNests = L.boss ? 0 : w <= 2 ? 2 : 3, sinceNest = 0;
    /* this stage's terrain zones: its own pick and order from the place's kinds */
    const kinds = B.zones.slice(); for (let i = kinds.length - 1; i > 0; i--) { const j = int(0, i); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    const zoneList = kinds.slice(0, L.boss ? 1 : w <= 2 ? 2 : 3), zoneX = zoneList.map((_, i) => i === 0 ? x + int(0, 6) : Math.round(len * (zoneList.length === 2 ? 0.55 : i === 1 ? 0.45 : 0.68)));
    let zi = 0;
    while (x < len - 14) {
      const k = r();
      if (sinceCheck > 30) { flat(4); ents.push({ t: "check", x: (x - 2) * TS, y: gh * TS }); sinceCheck = 0; continue; }
      if (nests < wantNests && x >= Math.round((len - 14) * (nests + 0.8) / (wantNests + 0.6))) {
        ents.push({ t: "sign", x: (x - 5) * TS, y: gh * TS, nest: nests }); ents.push({ t: "ammo", x: (x - 2) * TS + 4, y: (gh - 4) * TS }); flat(3); ents.push({ t: "nest", x: (x) * TS, y: gh * TS, id: nests }); flat(4); ground(x, gh); for (let y = 0; y < gh; y++) map[y][x] = 4; ents.push({ t: "gate", x: x * TS, y: gh * TS, col: x, nest: nests }); x++; flat(3); nests++; sinceNest = 0; sinceCheck += 8; continue;
      }
      if (!L.boss && chests < 2 && x >= Math.round(len * (chests ? 0.68 : 0.3))) { flat(2); ents.push({ t: "chest", x: x * TS + 2, y: gh * TS - 12 }); flat(4); chests++; continue; }
      if (zi < zoneList.length && x >= zoneX[zi]) { flat(3); ents.push({ t: "check", x: (x - 2) * TS, y: gh * TS }); sinceCheck = 0; const x1 = x; zone(zoneList[zi++]); sinceNest += x - x1; continue; }
      if (k < 0.06) { if (w >= 2 && r() < 0.6) piece("highway"); else flat(int(4, 6), { walker: r() < walkerP, coins: r() < 0.5 }); }
      else if (k < 0.18) {                                            /* a gap with coins over it */
        const g = int(2, maxGap); for (let i = 0; i < g; i++) air(x + i);
        for (let i = 0; i < g; i++) ents.push({ t: i === Math.floor(g / 2) ? "ammo" : "coin", x: (x + i) * TS + 4, y: (gh - 3) * TS });   /* a bullet at the top of the jump */
        if (w >= 2 && r() < 0.5) ents.push({ t: "drone", x: (x + Math.floor(g / 2)) * TS - 2, y: (gh - 6) * TS, y0: (gh - 6) * TS });     /* from world 2 a drone patrols over the gap: time the jump */
        x += g; flat(int(3, 5));
      } else if (k < 0.26) {                                          /* a step up or down */
        const d = int(1, maxStep) * (r() < 0.5 ? -1 : 1); gh = Math.max(8, Math.min(14, gh + d)); flat(int(4, 6), { walker: r() < walkerP * 0.6 });
      } else if (k < 0.36) {                                /* floating blocks over a pit */
        const top = gh, n = int(2, 3); let px = x;
        for (let i = 0; i < 2; i++) air(px++);
        for (let p = 0; p < n; p++) {
          const h = Math.max(7, Math.min(13, top - int(0, 2))), wid = int(2, 3);
          for (let i = 0; i < wid; i++) { air(px + i); map[h][px + i] = 2; }
          ents.push({ t: p === n - 1 ? "ammo" : "coin", x: (px + 1) * TS + 4, y: (h - 2) * TS + 4 });
          px += wid; const g = int(1, 2); for (let i = 0; i < g; i++) air(px++);
        }
        if (w >= 2 && r() < 0.45) ents.push({ t: "swooper", x: (x + 2) * TS, y: (top - 7) * TS, y0: (top - 7) * TS, x0: (x + 2) * TS });
        x = px; flat(int(3, 5));
      } else if (k < 0.43) {                                         /* spikes on the ground */
        flat(2); const s = int(1, w === 1 ? 2 : 3); for (let i = 0; i < s; i++) { ground(x + i, gh); map[gh - 1][x + i] = 3; } x += s; flat(int(3, 4));
      } else if (k < 0.52) {                                         /* a run of narrow pillars */
        let h = gh; const n = int(3, 3 + w);
        for (let p = 0; p < n; p++) {
          const g = int(1, 2); for (let i = 0; i < g; i++) air(x++);
          h = Math.max(8, Math.min(14, h + int(-maxStep, Math.min(2, maxStep)))); const wid = w >= 3 ? 1 : int(1, 2);
          for (let i = 0; i < wid; i++) ground(x + i, h);
          if (r() < 0.6) ents.push({ t: p === n - 1 || r() < 0.3 ? "ammo" : "coin", x: x * TS + 4, y: (h - 2) * TS + 4 });
          x += wid;
        }
        air(x++); gh = h; flat(int(3, 4));
      } else if (k < 0.60) {                                         /* a drone patrol (and a swooper from world 2) */
        flat(int(5, 7)); ents.push({ t: "drone", x: (x - 3) * TS, y: (gh - 3) * TS, y0: (gh - 3) * TS });
        if (w >= 2 && r() < 0.6) ents.push({ t: "swooper", x: (x - 1) * TS, y: (gh - 6) * TS, y0: (gh - 6) * TS, x0: (x - 1) * TS });
      } else if (k < 0.66) { flat(int(6, 8), { walker: true, coins: true }); ents.push({ t: "ammo", x: (x - 4) * TS + 4, y: (gh - 3) * TS }); if (w >= 2) foe(x - 2);
        ents.push({ t: "ammo", high: true, x: (x - 6) * TS + 4, y: (gh - 6) * TS });             /* only a double jump reaches this one */ }
      else if (k < 0.70) piece(B.pieces[int(0, B.pieces.length - 1)]);   /* this place's own hazards come often */
      else if (k < 0.76) piece(w >= 2 && r() < 0.7 ? (r() < 0.55 ? "skyway" : "highway") : "mover");
      else if (k < 0.82) piece("crumble");
      else if (k < 0.88) piece(B.ice || B.lava ? B.pieces[0] : "spring");
      else if (k < 0.94) piece(w >= 2 && r() < 0.35 ? "skyway" : "stones");
      else piece("tiers");
      sinceCheck += 6; sinceNest += 6;
    }
    while (!L.boss && zi < zoneList.length) zone(zoneList[zi++]);
    while (!L.boss && chests < 2) { flat(2); ents.push({ t: "chest", x: x * TS + 2, y: gh * TS - 12 }); flat(4); chests++; }
    while (nests < wantNests) { flat(6); ents.push({ t: "sign", x: (x - 5) * TS, y: gh * TS, nest: nests }); flat(3); ents.push({ t: "nest", x: x * TS, y: gh * TS, id: nests }); flat(4); ground(x, gh); for (let y = 0; y < gh; y++) map[y][x] = 4; ents.push({ t: "gate", x: x * TS, y: gh * TS, col: x, nest: nests }); x++; flat(3); nests++; }
    if (L.boss) {
      /* the boss arena: a flat floor one screen wide, a ledge on each side to hide on when the boss rolls */
      flat(4); ents.push({ t: "check", x: (x - 2) * TS, y: gh * TS }); flat(3);
      while (gh !== ARENA_FLOOR) { gh += Math.sign(ARENA_FLOOR - gh); flat(3); }
      flat(3); ents.push({ t: "arena", x: x * TS, y: gh * TS, col: x });
      for (let i = 0; i < ARENA_W; i++) ground(x + i, gh);
      for (const [a, b] of LEDGES) for (let i = a; i <= b; i++) map[gh - 3][x + i] = 2;
      x += ARENA_W; flat(1);
    }
    else { flat(12); ents.push({ t: "goal", x: (x - 5) * TS, y: gh * TS }); }
    { let r0 = 0; while (r0 < ROWS - 1 && map[r0][5] !== 1) r0++; ents.push({ t: "crate", x: 5 * TS, y: r0 * TS - 12 }); }   // a small blaster crate near the start                // a small blaster crate near the start
    { const sentries = L.boss ? 0 : [...Array(nests)].reduce((a, _, i) => a + nestPlan(L, i).need, 0), have = () => ents.filter(e => e.t === "ammo").length;
      const coins = ents.filter(e => e.t === "coin"); for (const st of [3, 2, 1]) for (let i = 0; have() < sentries + 3 && i < coins.length; i += st) coins[i].t = "ammo";
      for (let c = 12; have() < sentries + 3 && c < x - 12; c += have() < sentries ? 3 : 5) { let r0 = 0; while (r0 < ROWS && map[r0][c] !== 1) r0++; if (r0 < ROWS && r0 >= 3 && roofAt[c] === undefined && map[r0 - 1][c] === 0 && map[r0 - 3][c] === 0 && !ents.some(e => Math.abs(e.x - c * TS) < 20 && e.t !== "coin")) ents.push({ t: "ammo", x: c * TS + 4, y: (r0 - 3) * TS }); } }
    const cols = x;
    for (let y = 0; y < ROWS; y++) for (let c = 0; c < cols; c++) map[y][c] = map[y][c] || 0;
    /* hearts: one spare in the middle of longer levels */
    const mid = ents.filter(e => e.t === "check")[1]; if (mid) ents.push({ t: "heart", x: mid.x + 24, y: mid.y - 40 });
    if (B.dark) for (const e of ents.filter(e => e.t === "check" || e.t === "nest" || e.t === "chest")) ents.push({ t: "lantern", x: e.x + 8, y: e.y - 40 });
    return { map, ents, cols, theme: B, biome: B, world: w, reachCells, links, caves, zones: zonesDone, zoneAt, roofAt };
  }
  const solidAt = (G, c, r) => { if (c < 0) return true; if (c >= G.cols) return true; if (r < 0) return false; if (r >= ROWS) return false; const t = G.map[r][c]; return t === 1 || t === 2 || t === 11 || t === 5 || t === 7 || t === 8 || t === 9 || (t === 6 && !(G.broken && G.broken[c + "," + r])) || (t === 4 && !G.open && !(G.gateOpen && G.gateOpen[c])); };
  const spikeAt = (G, c, r) => c >= 0 && c < G.cols && r >= 0 && r < ROWS && G.map[r][c] === 3;

  /* one physics step for a body {x, y, vx, vy, ground} with input {dir, jump (held), jumpPressed} */
  function step(G, b, inp) {
    const ice = b.ground && b.under === 7, a = b.ground ? (ice ? 0.08 : PH.acc) : PH.air;
    if (inp.dir) b.vx = Math.max(-PH.max, Math.min(PH.max, b.vx + inp.dir * a)); else { b.vx *= b.ground ? (ice ? 0.985 : PH.fric) : 0.92; if (Math.abs(b.vx) < 0.05) b.vx = 0; }
    const belt = b.ground ? (b.under === 9 ? 0.9 : b.under === 8 ? -0.9 : 0) : 0;
    if (b.ground) b.coy = PH.coyote; else b.coy = Math.max(0, (b.coy || 0) - 1);
    if (inp.jumpPressed) b.buf = PH.buffer; else b.buf = Math.max(0, (b.buf || 0) - 1);
    if (b.buf > 0 && b.coy > 0) { b.vy = PH.jump; b.coy = 0; b.buf = 0; b.ground = false; b.jumped = true; }
    else if (inp.jumpPressed && !b.ground && b.boots && !b.usedDbl) { b.vy = PH.dbl; b.usedDbl = true; b.buf = 0; b.dbl = 10; }
    if (!inp.jump && b.vy < PH.cut && !b.spring) b.vy = PH.cut;
    if (b.vy >= 0) b.spring = false;
    b.vy = Math.min(PH.fall, b.vy + PH.grav);
    /* move x */
    const dx = b.vx + belt + (b.push || 0); b.x += dx;
    const top = Math.floor(b.y / TS), bot = Math.floor((b.y + PH.h - 1) / TS);
    if (dx > 0) { const c = Math.floor((b.x + PH.w - 1) / TS); for (let r = top; r <= bot; r++) if (solidAt(G, c, r)) { b.x = c * TS - PH.w; b.vx = 0; break; } }
    else if (dx < 0) { const c = Math.floor(b.x / TS); for (let r = top; r <= bot; r++) if (solidAt(G, c, r)) { b.x = (c + 1) * TS; b.vx = 0; break; } }
    /* move y */
    b.y += b.vy; b.ground = false;
    const l = Math.floor(b.x / TS), rr = Math.floor((b.x + PH.w - 1) / TS);
    if (b.vy > 0) { const r = Math.floor((b.y + PH.h) / TS); for (let c = l; c <= rr; c++) if (solidAt(G, c, r) && r < ROWS) { b.y = r * TS - PH.h; b.vy = 0; b.ground = true; b.usedDbl = false; b.under = G.map[r][c];
      if (G.map[r][c] === 5) { b.vy = PH.spring; b.ground = false; b.spring = true; b.bounced = true; } break; } }
    else if (b.vy < 0) { const r = Math.floor(b.y / TS); for (let c = l; c <= rr; c++) if (solidAt(G, c, r)) { b.y = (r + 1) * TS; b.vy = 0; break; } }
    b.onSpike = false;
    for (let c = l; c <= rr; c++) { const r = Math.floor((b.y + PH.h - 4) / TS); if (spikeAt(G, c, r)) b.onSpike = true; }
    { const rh = Math.floor((b.y + 3) / TS); if (rh >= 0 && rh < ROWS) for (let c = Math.floor((b.x + 2) / TS); c <= Math.floor((b.x + PH.w - 3) / TS); c++) if (c >= 0 && c < G.cols && G.map[rh][c] === 10) b.onSpike = true; }   /* a stalactite: mind your head */
  }

  /* ---------------- can the goal be reached? (uses the same physics, no double jump) ---------------- */
  function reach(L) {
    const G = gen(L); G.open = true; for (const [c, rr] of G.reachCells) G.map[rr][c] = 2; const  goal = G.ents.find(e => e.t === "goal" || e.t === "arena");
    const gx = Math.floor(goal.x / TS);
    const startC = 2, stand = new Map(), queue = [];
    const groundRow = c => { for (let r = 0; r < ROWS; r++) if (solidAt(G, c, r)) return r; return -1; };
    const add = (x, y) => { const c = Math.floor((x + PH.w / 2) / TS), k = c + "," + Math.round(y); if (!stand.has(k)) { stand.set(k, [x, y]); queue.push([x, y]);
      const row = Math.round((y + PH.h) / TS); for (const l of G.links) if (row === l.from && c >= l.c0 && c <= l.c1) add(l.c0 * TS + 3, l.to * TS - PH.h); } };   /* ride a lift up */
    add(startC * TS + 3, groundRow(startC) * TS - PH.h);
    const tries = [];
    for (const dir of [1, -1]) for (const hold of [0, 3, 7, 11, 16, 99]) for (const run of [0, 1]) for (const stopAt of [999, 20, 12]) tries.push([dir, hold, run, stopAt]);
    let best = 0;
    while (queue.length && stand.size < 4000) {
      const [sx, sy] = queue.shift();
      best = Math.max(best, Math.floor((sx + PH.w / 2) / TS));
      if (best >= gx) break;
      for (const [dir, hold, run, stopAt] of tries) {
        const b = { x: sx, y: sy, vx: run ? dir * PH.max : 0, vy: 0, ground: true };
        let left = false;
        for (let f = 0; f < 140; f++) {
          step(G, b, { dir: f < stopAt ? dir : 0, jump: hold > 0 && f < hold, jumpPressed: hold > 0 && f === 0 });
          if (b.onSpike || b.y > ROWS * TS) break;
          if (!b.ground) left = true;
          if (left && b.ground) { add(b.x, b.y); break; }
          if (hold === 0 && b.ground && f > 10) { add(b.x, b.y); break; }
        }
      }
    }
    return { ok: best >= gx, best, goal: gx, cols: G.cols };
  }

  /* ---------------- pixel art ---------------- */
  const HERO = ["....kkkkk...", "...khhhhhk..", "..khhhhhhhk.", "..kgggggghk.", "..kgwgwgggk.", "..kssssssk..", "...kssssk...", "..krrrrrrk..", ".kjjrrjjjjk.", ".kjjjjjjjjk.", ".ksjjjjjjsk.", "..kjjjjjjk..", "..kppppppk.."];
  const LEGS = { idle: ["..kppkkppk..", "..kbbk.kbbk.", "..kkk...kkk."], run1: ["..kpk..kppk.", ".kbbk...kbbk", ".kkk.....kkk"], run2: ["...kppkpk...", "...kbbkbbk..", "...kkkkkk..."], jump: [".kbbppppbbk.", ".kkk....kkk.", "............"] };
  const PAL = { k: "#1b1b2f", h: "#7a4a2a", g: "#7fd6ff", w: "#ffffff", s: "#f2c8a0", r: "#ff7a29", j: "#1f9e89", p: "#34405a", b: "#5a3a22" };
  const sprites = {};
  function sprite(name, rows, flip) {
    const k = name + (flip ? "L" : "R"); if (sprites[k]) return sprites[k];
    const c = document.createElement("canvas"); c.width = rows[0].length; c.height = rows.length; const x = c.getContext("2d");
    rows.forEach((row, y) => [...row].forEach((ch, i) => { if (PAL[ch]) { x.fillStyle = PAL[ch]; x.fillRect(flip ? row.length - 1 - i : i, y, 1, 1); } }));
    return sprites[k] = c;
  }

  /* ---------------- the running game ---------------- */
  let S = null, raf = 0;
  const KEYS = {};
  const keyMap = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "up", KeyW: "up", Space: "jump", ArrowDown: "down", KeyS: "down", KeyE: "use", KeyJ: "fire", KeyX: "fire", KeyK: "duck", KeyC: "duck", Escape: "leave", KeyQ: "leave", KeyB: "rocket" };
  function onKey(e, down) {
    if (!S) return;
    if (S.scope && cardUp(S.scope)) { if (down && e.code === "Space") S.anyKey = true; if (e.code === "Space" || keyMap[e.code]) e.preventDefault(); if (!down && keyMap[e.code]) KEYS[keyMap[e.code]] = false; return; }   /* a key let go while a card is up still counts as let go */   /* SPACE closes the ridge report */
    const k = keyMap[e.code]; if (!k) return;
    e.preventDefault();
    if (down && !KEYS[k]) KEYS[k + "P"] = true;
    KEYS[k] = down;
  }
  const kd = e => onKey(e, true), ku = e => onKey(e, false);
  function beep(f, d = 0.06, type = "square", v = 0.04) {
    if (!S || !S.sound) return;
    try { const A = S.ac || (S.ac = new (window.AudioContext || window.webkitAudioContext)()); const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.value = f; g.gain.value = v; o.connect(g); g.connect(A.destination); o.start(); g.gain.exponentialRampToValueAtTime(0.0001, A.currentTime + d); o.stop(A.currentTime + d + 0.02); } catch (e) {}
  }
  function start(opts) {
    stop();
    const G = gen(opts.level), cv = opts.canvas, ctx = cv.getContext("2d");
    cv.width = VW; cv.height = VH; ctx.imageSmoothingEnabled = false;
    const first = G.ents.find(e => e.t === "check");
    S = { G, cv, ctx, opts, kit: Object.assign({}, opts.kit), sound: opts.sound !== false, t: 0, cam: 0, coins: 0, lost: 0, msgs: [], parts: [],
      P: { x: first.x + 3, y: first.y - PH.h, vx: 0, vy: 0, ground: false, face: 1, inv: 0, boots: opts.kit.boots, cd: 0 },
      check: { x: first.x + 3, y: first.y - PH.h }, hearts: opts.kit.hearts, shield: opts.kit.shield ? 1 : 0, ammo: opts.kit.ammo, rounds: opts.kit.rounds,
      ents: G.ents.map((e, i) => Object.assign({ i, alive: true, vx: e.t === "walker" ? -(0.45 + 0.15 * opts.level.world) : 0, ph: i * 1.7 }, e)),
      bolts: [], shells: [], scope: null, over: false, fire: [], invincible: !!opts.invincible, got: 0, streak: 0, flash: 0, hfx: [], stop: 0, shake: 0, incoming: [], splats: [], snipe: { score: 0, ko: 0, head: 0, shots: 0, hits: 0, best: 0, first: 0 }, arena: null, boss: null, waves: [], orbs: [], strikes: [], pops: [], rockets: 0, boomRounds: 0, pip: null };
    S.totalAmmo = S.ents.filter(e => e.t === "ammo").length;
    S.ents.filter(e => e.t === "nest").forEach(e => { e.sentries = makeSentries(e); });
    G.gateOpen = {};
    addEventListener("keydown", kd); addEventListener("keyup", ku);
    let last = performance.now(), acc = 0;
    const loop = now => {
      acc += Math.min(100, now - last); last = now;
      while (acc >= 1000 / 60) { tick(); acc -= 1000 / 60; }
      draw(); if (S && !S.over) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const lv = opts.level;
    if (lv.boss) { msg(`${G.theme.name}: ${(lv.bossName || "the boss")} waits at the end`, 160); msg("Run to the arena!", 200, "#ffd43b"); }
    else { msg(G.theme.name + (lv.stages > 1 ? `, stage ${lv.stage + 1} of ${lv.stages}: reach the flag` : ": reach the flag"), 160); msg("Grab the gold bullets: every one is a sniper round!", 200, "#ffd43b"); }
  }
  function stop() { if (S && S.opts.onCard) S.opts.onCard(null); cancelAnimationFrame(raf); removeEventListener("keydown", kd); removeEventListener("keyup", ku); for (const k in KEYS) KEYS[k] = false; S = null; }
  const msg = (t, d = 90, c = "#fff") => S.msgs.push({ t, d, c });
  const burst = (x, y, c, n = 8) => { for (let i = 0; i < n; i++) S.parts.push({ x, y, vx: (Math.random() - .5) * 3, vy: -Math.random() * 3, d: 30, c }); };
  function hurt(why, amt = 1) {
    if (S.P.inv > 0 || S.invincible) return;
    if (S.shield) { S.shield = 0; S.P.inv = 90; msg("Shield saved you!", 80, "#9fe7ff"); beep(600, .1, "triangle"); return; }
    S.hearts = Math.round((S.hearts - amt) * 4) / 4; S.lost++; S.P.inv = S.scope ? 30 : 100; if (S.streak) msg("Bullet streak lost", 50, "#ffb3b3"); S.streak = 0; beep(140, .15); msg(why, 70, "#ffb3b3");
    if (S.hearts <= 0) { if (S.scope && !S.scope.nest.boss) { lastChance(); return; } if (S.scope) S.scope.lost = true; end(false); }   /* at a nest: back to the start of that round, not the stage */
  }
  function end(win) {
    if (S.over) return; S.over = true;
    const res = { win, coins: S.coins, lost: S.lost, hearts: S.hearts, got: S.got, totalAmmo: S.totalAmmo, snipe: snipeTotals(), nest: !win && !!S.scope };
    setTimeout(() => { const cb = S && S.opts.onEnd; stop(); cb && cb(res); }, win ? 900 : S.scope ? 1400 : 700);
    draw();
  }
  const pressed = k => { const v = KEYS[k + "P"]; KEYS[k + "P"] = false; return v; };

  /*__SNIPER__*/
  /* ---------- the main tick ---------- */
  function tick() {
    if (!S || S.over || S.paused) return;
    S.t++;
    if (S.scope) { scopeFrame(); return; }
    const P = S.P, G = S.G;
    critterTick(); airTick(); if (!S || S.over) return;
    if (S.shake > 0) S.shake--;
    const dir = (KEYS.right ? 1 : 0) - (KEYS.left ? 1 : 0); if (dir) P.face = dir;
    const jp = pressed("jump") || pressed("up");
    /* moving platforms: they move first, and carry the hero standing on them */
    for (const e of S.ents) if (e.t === "mover") {
      if (e.vert) { e.dx = 0; if (e.wait > 0) { e.wait--; e.dy = 0; continue; } e.dy = e.v; e.y += e.v; if (e.y <= e.y0 || e.y >= e.y1) { e.y = Math.max(e.y0, Math.min(e.y1, e.y)); e.v = -e.v; e.wait = 50; } }
      else { e.dx = e.v; e.dy = 0; e.x += e.v; if (e.x <= e.x0 || e.x >= e.x1) { e.x = Math.max(e.x0, Math.min(e.x1, e.x)); e.v = -e.v; } } }
    if (P.onMover) { P.x += P.onMover.dx; P.y += P.onMover.dy; if (P.onMover.vert && !S.tipLift) { S.tipLift = true; msg("LIFT! Ride it up, then step off at the top", 90, "#ffd43b"); } }
    hazardTick(P, G);
    if (!S || S.over) return;
    const footY = P.y + PH.h;
    step(G, P, { dir, jump: KEYS.jump || KEYS.up, jumpPressed: jp });
    P.onMover = null;
    if (P.vy >= 0) for (const e of S.ents) if (e.t === "mover" && P.x + PH.w > e.x + 1 && P.x < e.x + e.wd - 1 && footY <= e.y + 2 && P.y + PH.h >= e.y) { P.y = e.y - PH.h; P.vy = 0; P.ground = true; P.usedDbl = false; P.onMover = e; break; }
    if (P.bounced) { P.bounced = false; beep(330, .06, "triangle"); beep(660, .1, "triangle"); burst(P.x + 5, P.y + 14, "#ffd43b", 8); if (!S.tipSpring) { S.tipSpring = true; msg("SPRING PAD! Hold → to land on the ledge", 90, "#ffd43b"); } }
    /* crumbling blocks: stand on one too long and it falls away (it comes back later) */
    G.broken = G.broken || {}; G.crumbT = G.crumbT || {};
    if (P.ground && !P.onMover) { const rB = Math.floor((P.y + PH.h) / TS); for (let c = Math.floor(P.x / TS); c <= Math.floor((P.x + PH.w - 1) / TS); c++) if (rB < ROWS && G.map[rB][c] === 6 && !G.broken[c + "," + rB]) {
      const key = c + "," + rB; G.crumbT[key] = (G.crumbT[key] || 0) + 1; if (G.crumbT[key] === 1 && !S.tipCrumble) { S.tipCrumble = true; msg("CRUMBLING BRIDGE! Keep running", 80, "#ffb3b3"); }
      if (G.crumbT[key] > 24) { G.broken[key] = 240; G.crumbT[key] = 0; burst(c * TS + 8, rB * TS + 4, "#a0522d", 10); beep(120, .1, "sawtooth"); } } }
    for (const key in G.broken) if (--G.broken[key] <= 0) { const [c, rB] = key.split(",").map(Number); if (P.x + PH.w > c * TS && P.x < c * TS + TS && P.y + PH.h > rB * TS && P.y < rB * TS + TS) G.broken[key] = 20; else { delete G.broken[key]; G.crumbT[key] = 0; } }
    if (jp && P.jumped) { beep(420, .05); P.jumped = false; }
    if (P.dbl > 0) { P.dbl--; if (P.dbl === 9) { burst(P.x + 5, P.y + 14, "#9fe7ff", 6); beep(620, .05); if (!S.tipBoots) { S.tipBoots = true; msg("BOOTS: a second jump in mid-air!", 80, "#b197fc"); } } }
    if (!S.tipStart && S.t === 200) { S.tipStart = true; const k = S.kit; msg(`Your kit: ${S.hearts} hearts${k.shield ? ", a shield" : ""}${k.boots ? ", double-jump boots" : ""}${k.steady ? ", a steady scope" : ""}, ${S.ammo} blaster shots, ${S.rounds} sniper rounds`, 200, "#9fe7ff"); }
    if (P.inv > 0) P.inv--;
    { const pc = Math.floor((P.x + 5) / TS); S.zoneTip = S.zoneTip || {};
      for (const [a, b] of G.caves) if (pc >= a && pc < b && !S.zoneTip["c" + a]) { S.zoneTip["c" + a] = 1; if (!S.tipCave) { S.tipCave = true; msg("INTO THE CAVE! Low roof: mind your head", 100, "#ffd43b"); } } }
    /* the boss arena: once inside, its walls close and the camera holds still */
    if (!S.arena) { const a = S.ents.find(e => e.t === "arena"); if (a && P.x > a.x + 2 * TS) startArena(a); }
    if (S.arena) { const A = S.arena; if (P.x < A.L + 10) { P.x = A.L + 10; P.vx = Math.max(0, P.vx); } if (P.x > A.R - 10 - PH.w) { P.x = A.R - 10 - PH.w; P.vx = Math.min(0, P.vx); } bossTick(); if (!S || S.over) return; }
    if (P.onSpike) hurt("Ouch! Spikes");
    if (P.y > ROWS * TS + 20) { hurt("You fell!"); if (S && !S.over) { P.x = S.check.x; P.y = S.check.y; P.vx = P.vy = 0; } }
    /* shooting the blaster */
    if (P.cd > 0) P.cd--;
    if (pressed("fire")) { if (S.ammo > 0 && P.cd === 0) { S.ammo--; P.cd = 12; S.bolts.push({ x: P.x + (P.face > 0 ? 10 : -2), y: P.y + 6, vx: 5 * P.face, d: 45 }); beep(880, .03); } else if (S.ammo <= 0) msg("No blaster ammo: jump on enemies instead", 50); }
    /* using a nest */
    const nest = S.ents.find(e => e.t === "nest" && Math.abs(e.x - P.x) < 22 && Math.abs(e.y - (P.y + PH.h)) < 20);
    if (nest && (pressed("use") || pressed("down"))) enterNest(nest);
    if (nest && nest.boss && !nest.seen) { nest.seen = true; enterNest(nest); }
    /* bolts */
    for (const b of S.bolts) { b.x += b.vx; b.d--; if (solidAt(G, Math.floor(b.x / TS), Math.floor(b.y / TS))) b.d = 0; if (S.boss && b.d > 0 && boltBoss(b)) b.d = 0;
      for (const e of S.ents) if (e.alive && FOES.includes(e.t) && Math.abs(b.x - (e.x + 6)) < 9 && Math.abs(b.y - (e.y + 5)) < 9) { e.alive = false; b.d = 0; burst(e.x + 6, e.y + 5, "#ffd43b"); S.coins++; beep(300, .06); dropAmmo(e); } }
    S.bolts = S.bolts.filter(b => b.d > 0);
    /* entities */
    for (const e of S.ents) {
      if (!e.alive) continue;
      if (e.fall < 0) { e.fall = Math.min(0, e.fall + 5); e.y = e.y0 + e.fall; if (!e.fall) { burst(e.x + 6, e.y + 10, "#ced4da", 8); beep(160, .06); } continue; }
      if (e.t === "walker") {
        const nx = e.x + e.vx, c = Math.floor((e.vx < 0 ? nx : nx + 12) / TS), r = Math.floor((e.y + 10) / TS);
        if (solidAt(G, c, Math.floor((e.y + 4) / TS)) || !solidAt(G, c, r)) e.vx = -e.vx; else e.x = nx;
      }
      if (e.t === "drone") { e.ph += 0.05; e.x += Math.sin(e.ph * 0.6) * 0.8; e.y = e.y0 + Math.sin(e.ph) * 14; }
      if (e.t === "roller") {                                                  /* rolls fast, turns at edges and walls */
        if (!e.vr) e.vr = -(1.0 + 0.2 * S.G.world); const nx = e.x + e.vr, c = Math.floor((e.vr < 0 ? nx : nx + 12) / TS), rr = Math.floor((e.y + 10) / TS);
        if (solidAt(G, c, Math.floor((e.y + 4) / TS)) || !solidAt(G, c, rr)) e.vr = -e.vr; else e.x = nx; e.spin = (e.spin || 0) + e.vr * 0.3;
      }
      if (e.t === "hopper") {                                                  /* waits, then leaps towards you */
        e.st = (e.st || 0) + 1; const near = Math.abs(P.x - e.x) < 170;
        if (e.air) { e.vy += 0.3; e.x += e.vx; e.y += e.vy; const c = Math.floor((e.x + 6) / TS), rr = Math.floor((e.y + 10) / TS); if (e.vy > 0 && solidAt(G, c, rr)) { e.y = rr * TS - 10; e.air = false; e.st = 0; } if (solidAt(G, Math.floor((e.x + (e.vx > 0 ? 12 : 0)) / TS), Math.floor((e.y + 4) / TS))) e.vx = -e.vx; if (e.y > ROWS * TS) e.alive = false; }
        else if (near && e.st > 70 - 6 * S.G.world) { const d = Math.sign(P.x - e.x) || -1, c2 = Math.floor((e.x + 6 + d * 40) / TS); if (solidAt(G, c2, Math.floor((e.y + 14) / TS)) || solidAt(G, c2, Math.floor((e.y + 30) / TS))) { e.air = true; e.vy = -5; e.vx = d * 1.3; } else e.st = 40; }
      }
      if (e.t === "swooper") {                                                 /* hovers, dives when you pass below, climbs back */
        if (!e.mode) e.mode = "hover";
        if (e.mode === "hover") { e.ph += 0.04; e.x = e.x0 + Math.sin(e.ph) * 30; e.y = e.y0 + Math.sin(e.ph * 2) * 4; if (Math.abs(P.x - e.x) < 50 && P.y > e.y) { e.mode = "dive"; e.tx = P.x; e.ty = P.y; } }
        else if (e.mode === "dive") { const dx = e.tx - e.x, dy = e.ty - e.y, d = Math.hypot(dx, dy); if (d < 4) e.mode = "back"; else { e.x += dx / d * 2.6; e.y += dy / d * 2.6; } }
        else { const dx = e.x0 - e.x, dy = e.y0 - e.y, d = Math.hypot(dx, dy); if (d < 3) e.mode = "hover"; else { e.x += dx / d * 1.4; e.y += dy / d * 1.4; } }
      }
      const hitP = (w, h) => P.x < e.x + w && P.x + PH.w > e.x && P.y < e.y + h && P.y + PH.h > e.y;
      if (FOES.includes(e.t)) {
        if (hitP(12, 10)) {
          if (e.t !== "roller" && P.vy > 0.5 && P.y + PH.h - e.y < 9) { e.alive = false; P.vy = -4.5; burst(e.x + 6, e.y + 4, "#ffd43b"); S.coins++; beep(660, .06); msg("STOMP!", 30); dropAmmo(e); }
          else hurt({ walker: "Bumped by a crawler bot", drone: "Zapped by a drone", hopper: "A hopper bot landed on you", roller: "Spiky roller! Jump over it or blast it", swooper: "A swooper dived on you" }[e.t]);
        }
      } else if (e.t === "chest" && !e.opened && hitP(14, 12)) {
        e.opened = "asking"; S.paused = true; for (const k in KEYS) KEYS[k] = false;
        beep(660, .08, "triangle"); beep(880, .1, "triangle");
        const api = {
          open: lootKey => { if (!S) return null; e.opened = "open"; return Object.assign({ key: lootKey }, LOOT[lootKey], giveLoot(lootKey)); },
          lock: () => { if (S) { e.opened = "locked"; msg("The lock holds", 60, "#ffb3b3"); } },
          resume: () => { if (S) { S.paused = false; for (const k in KEYS) KEYS[k] = false; } } };
        if (S.opts.onChest) S.opts.onChest({ world: S.G.world, pick: pickLoot(), boss: !!e.boss }, api); else { api.lock(); api.resume(); }
      } else if (e.t === "coin" && hitP(8, 8)) { e.alive = false; S.coins++; beep(980, .04, "triangle", .03); }
      else if (e.t === "heart" && hitP(10, 10)) { e.alive = false; S.hearts = Math.min(6, S.hearts + 1); msg("+1 heart", 50, "#ff8787"); beep(760, .1, "triangle"); }
      else if (e.t === "ammo" && hitP(8, 12)) {
        e.alive = false; if (e.high) msg("A high bullet: the boots paid off!", 70, "#b197fc"); S.rounds++; S.got++; S.streak++; S.flash = 40; burst(e.x + 3, e.y + 4, "#ffd43b", 10); beep(880, .05, "triangle"); beep(1320, .07, "triangle");
        msg("+1 SNIPER ROUND", 50, "#ffd43b");
        if (S.streak % 3 === 0) { S.rounds++; msg(`BULLET STREAK x${S.streak}: +1 BONUS ROUND`, 80, "#ffa94d"); beep(1568, .12, "triangle"); }
      }
      else if (e.t === "crate" && hitP(12, 12)) { e.alive = false; const n = S.arena ? 5 : 3; S.ammo += n; msg(`+${n} blaster ammo`, 50, "#ffd43b"); beep(500, .06); }
      else if (e.t === "check" && !e.on && Math.abs(P.x - e.x) < 12) { e.on = true; S.check = { x: e.x + 2, y: e.y - PH.h }; msg("Checkpoint", 40, "#9be15d"); beep(540, .07, "triangle"); }
      else if (e.t === "gate" && !G.gateOpen[e.col] && Math.abs(P.x + PH.w - e.x) < 3 && S.t % 90 === 0) msg("Laser gate locked: win the sniper round at the nest (▼ / E)", 90, "#ffb3b3");
      else if (e.t === "goal" && Math.abs(P.x - e.x) < 12) { e.alive = false; msg("LEVEL CLEAR!", 120, "#9be15d"); beep(523, .1, "triangle"); beep(784, .2, "triangle"); end(true); return; }
    }
    /* shells from sentries left standing: they cover the stretch after their nest */
    for (const n of S.ents.filter(e => e.t === "nest" && !e.boss)) {
      const alive = n.sentries.gate ? 0 : n.sentries.list.filter(s => s.alive).length;
      if (!alive || S.P.inv > 0 || P.x < n.x - 6 * TS || P.x > n.x + 30 * TS) continue;
      n.shellT = (n.shellT || 0) + alive;
      if (n.shellT > 170) { n.shellT = 0; S.shells.push({ x: P.x + 5 + P.vx * 30, y: groundBelow(P.x + 5 + P.vx * 30), d: 70 }); }
    }
    for (const sh of S.shells) { sh.d--; if (sh.d === 0) { burst(sh.x, sh.y, "#ff922b", 14); beep(80, .2, "sawtooth"); if (Math.abs(P.x + 5 - sh.x) < 16 && Math.abs(P.y + PH.h - sh.y) < 24) hurt("Hit by a shell: clear the nest to stop them"); } }
    S.shells = S.shells.filter(s => s.d > 0);
    S.parts.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .15; p.d--; }); S.parts = S.parts.filter(p => p.d > 0);
    S.msgs.forEach(m => m.d--); S.msgs = S.msgs.filter(m => m.d > 0);
    S.cam = S.arena ? S.arena.L : Math.max(0, Math.min(G.cols * TS - VW, P.x - VW * 0.4));
  }
  const FOES = ["walker", "drone", "hopper", "roller", "swooper"];
  /* each place's own hazards: fire jets, icicles and falling rocks, boulders, wind gusts and lightning */
  function hazardTick(P, G) {
    const B = G.biome, hit = (x, y, w, h) => P.x < x + w && P.x + PH.w > x && P.y < y + h && P.y + PH.h > y;
    if (!S.tipBiome && S.t === 90) { S.tipBiome = true; msg(B.name.toUpperCase(), 220, "#ffffff"); msg(B.tip, 220, "#ffd43b"); }
    for (const e of S.ents) {
      if (!e.alive && e.alive !== undefined) continue;
      if (e.t === "jet") {                                           /* 90 off (sputters for the last 30), then 50 of flame 3 tiles high */
        const c = (S.t + e.ph) % 140; e.on = c >= 90; e.warn = c >= 60 && c < 90;
        if (e.on && c === 90 && Math.abs(P.x - e.x) < 200) beep(110, .15, "sawtooth", .04);
        if (e.on && hit(e.x + 2, e.y - 3 * TS, TS - 4, 3 * TS)) hurt("Scorched by a fire jet: wait for it to stop!");
      } else if (e.t === "icicle") {                                 /* shakes when you come close, then drops */
        if (!e.st) { if (Math.abs(P.x + 5 - e.x) < 34 && P.y > e.y) { e.st = 1; beep(900, .05, "square", .02); } }
        else if (e.st < 30) e.st++;
        else if (!e.done) { e.vy = (e.vy || 0) + 0.35; e.y += e.vy; const rr = Math.floor((e.y + 10) / TS);
          if (hit(e.x - 3, e.y, 6, 12)) { hurt(e.rock ? "A rock fell on you!" : "An icicle fell on you!"); e.done = true; e.alive = false; burst(e.x, e.y + 8, e.rock ? "#8c6a4a" : "#dff4ff", 10); }
          else if (solidAt(G, Math.floor(e.x / TS), rr) || e.y > ROWS * TS) { e.done = true; e.alive = false; burst(e.x, e.y + 8, e.rock ? "#8c6a4a" : "#dff4ff", 12); beep(e.rock ? 90 : 1200, .08, "triangle", .03); } }
      } else if (e.t === "crusher") {                                /* a cave crusher: rests up, shakes, slams down, rises slowly */
        const c = (S.t + e.ph) % 170; e.warn = c >= 70 && c < 96;
        e.y = c < 96 ? e.y0 : c < 104 ? e.y0 + (e.y1 - e.y0) * (c - 95) / 8 : c < 130 ? e.y1 : e.y1 - (e.y1 - e.y0) * (c - 129) / 40;
        if (c === 103 && Math.abs(P.x - e.x) < 260) { S.shake = Math.max(S.shake, 4); beep(70, .2, "sawtooth", .06); burst(e.x + 16, e.y1 + 14, "#ced4da", 8); }
        if (c >= 96 && c < 130 && hit(e.x + 1, e.y, 2 * TS - 2, 14)) hurt("Squashed by a crusher: wait till it lifts!");
        if (!S.tipCrush && Math.abs(P.x - e.x) < 90) { S.tipCrush = true; msg("CRUSHER! Wait for it to lift, then run under", 90, "#ffb3b3"); }
      } else if (e.t === "boulder") {                                /* rolls at you when you come near, then comes back again */
        if (!e.roll) { if (P.x > e.x - 200 && P.x < e.x) { e.roll = true; e.vx = -1.6 - 0.2 * G.world; e.vy = 0; } }
        else { e.vy += 0.3; e.x += e.vx; e.y += e.vy; e.spin = (e.spin || 0) + e.vx * 0.12;
          const c = Math.floor((e.x + 7) / TS), rr = Math.floor((e.y + 14) / TS); if (e.vy > 0 && solidAt(G, c, rr)) { e.y = rr * TS - 14; e.vy = 0; }
          if (solidAt(G, Math.floor(e.x / TS), Math.floor((e.y + 6) / TS)) || e.y > ROWS * TS || e.x < S.cam - 40) { e.roll = false; e.x = e.x0; e.y = e.y0; e.vx = 0; }
          if (hit(e.x + 1, e.y + 1, 12, 12)) { hurt("Flattened by a boulder: jump it!"); e.roll = false; e.x = e.x0; e.y = e.y0; } }
      }
    }
    /* wind gusts: a warning, then a push for about two seconds */
    P.push = 0;
    if (B.wind) {
      S.gust = S.gust || { t: 220, dir: 1 }; const g = S.gust; g.t--;
      if (g.t === 60) { g.dir = Math.random() < 0.5 ? -1 : 1; msg(g.dir > 0 ? "GUST →  brace!" : "←  GUST  brace!", 60, "#e7f5ff"); }
      if (g.t <= 0 && g.t > -130) P.push = g.dir * (0.45 + 0.08 * G.world) * (P.ground ? 1 : 1.4);
      if (g.t <= -130) g.t = 200 + Math.floor(Math.random() * 160);
    }
    /* lightning: a glowing mark on the ground, then a strike */
    if (B.bolts) {
      S.zap = S.zap || { t: 160 }; const z = S.zap; z.t--;
      if (z.t === 70) { z.x = P.x + 5 + P.vx * 40 + (Math.random() - .5) * 40; z.y = groundBelow(z.x); }
      if (z.t === 0) { S.zapF = 8; S.shake = 8; beep(70, .3, "sawtooth", .07); burst(z.x, z.y, "#e5dbff", 16); if (Math.abs(P.x + 5 - z.x) < 14 && P.y + PH.h > z.y - 40 && P.y < z.y + 4) hurt("Struck by lightning: move away from the glowing mark!"); }
      if (z.t <= -12) z.t = 150 + Math.floor(Math.random() * 90) - 20 * G.world;
    }
  }
  /* ---------- the boss: a giant golem in an arena one screen wide (our own design, drawn in code) ----------
     Classic-platformer rules: learn its moves, dodge them, and hit it when it is open.
     Stomp → a shockwave runs along the floor both ways (jump it), then its chest core glows open for a moment.
     Throw → fireballs lobbed at you. Roll → it curls into a ball and rolls to the far wall (get up on a ledge);
     it slams the wall and is dazed: its head is low enough to stomp (3 damage) and its core is open (blaster, 1 each).
     Each third of its health lost: it roars and a power crate falls (a bonus question for loot). */
  const BOSSES = [
    { name: "RUSTJAW", body: "#8c4a2f", dark: "#5c2e1c", light: "#c9733f", metal: "#868e96", eye: "#ffd43b", core: "#ff922b", crest: "horns" },
    { name: "FROSTGEAR", body: "#4d6f99", dark: "#2f4566", light: "#9cc3e8", metal: "#d0dbe8", eye: "#7fe3ff", core: "#99e9f2", crest: "icicles" },
    { name: "THORNBARK", body: "#5a4630", dark: "#3a2c1d", light: "#82a04a", metal: "#4b5d34", eye: "#a9e34b", core: "#d8f5a2", crest: "branches" },
    { name: "THE STORM WARDEN", body: "#4b2f6b", dark: "#2b1b40", light: "#9775fa", metal: "#ced4da", eye: "#ffec99", core: "#f3d9fa", crest: "bolt" }];
  const BW = 64, BH = 104;
  function startArena(a) {
    const w = S.G.world, info = BOSSES[w - 1], max = 8 + 3 * w;
    S.arena = { L: a.x, R: a.x + ARENA_W * TS, floor: a.y };
    S.boss = { x: a.x + ARENA_W * TS - BW - 40, drop: -260, vy: 0, hp: max, max, phase: 1, state: "intro", st: 0, face: -1, flash: 0, lift: 0, core: false, ball: false, spin: 0, sink: 0, cyc: 0, info, hint: 0 };
    S.waves = []; S.orbs = []; S.strikes = []; S.pops = []; S.supplyT = 0;
    S.check = { x: a.x + 3 * TS, y: a.y - PH.h };
    S.msgs = []; msg(`BOSS: ${info.name}!`, 150, "#ff6b6b"); beep(110, .4, "sawtooth", .06);
  }
  const bossCycle = (B, w) => B.phase === 1 ? ["stomp", "roll"] : B.phase === 2 ? (w === 4 ? ["stomp", "throw", "storm", "roll"] : ["stomp", "throw", "roll"]) : (w >= 2 ? ["throw", "stomp", "minions", "roll"] : ["throw", "stomp", "roll"]);
  const bossBox = B => { const kneel = B.state === "stun" || B.state === "rise", top = S.arena.floor - B.lift - (B.ball ? 40 : kneel ? 44 : BH); return { l: B.x + 4, r: B.x + BW - 4, top, bot: S.arena.floor - B.lift + (B.ball ? 0 : 0), kneel }; };
  function bossDamage(n, how) {
    const B = S.boss; if (!B || B.hp <= 0 || B.state === "roar" || B.state === "intro") return;
    B.hp = Math.max(0, B.hp - n); B.flash = 12; S.shake = Math.max(S.shake, n > 1 ? 10 : 4);
    S.pops.push({ x: B.x + BW / 2, y: bossBox(B).top - 6, text: n > 1 ? `STOMP! -${n}` : `-${n}`, c: n > 1 ? "#ffd43b" : "#fff", t: 0 });
    beep(n > 1 ? 180 : 320, .1, "square", .05); burst(B.x + BW / 2, bossBox(B).top + 20, B.info.core, n > 1 ? 18 : 8);
    if (B.hp <= 0) { B.state = "dying"; B.st = 0; B.ball = false; B.core = false; S.waves = []; S.orbs = []; S.strikes = []; S.ents.forEach(e => { if (FOES.includes(e.t)) e.alive = false; }); msg(`${B.info.name} IS FINISHED!`, 160, "#9be15d"); return; }
    const third = B.max / 3, phase = B.hp <= third ? 3 : B.hp <= 2 * third ? 2 : 1;
    if (phase > B.phase) { B.phase = phase; B.state = "roar"; B.st = 0; B.ball = false; B.core = false; B.lift = 0; powerCrate(); }
    else if (how === "stomp") { B.state = "rise"; B.st = 0; }
  }
  /* a power crate falls into the middle of the arena (a bonus question for loot), and blaster ammo on the side */
  function powerCrate() {
    const A = S.arena, c = (A.L + A.R) / 2 - 7;
    S.ents.push({ t: "chest", boss: true, x: c, y: A.floor - 12, y0: A.floor - 12, fall: -220, alive: true, i: S.ents.length, ph: 0 });
    dropCrate();
    msg(`${S.boss.info.name} ROARS! A POWER CRATE FALLS: answer its question for loot`, 170, "#ffd43b");
  }
  function dropCrate() { const A = S.arena, x = S.P.x < (A.L + A.R) / 2 ? A.L + 2 * TS : A.R - 3 * TS; S.ents.push({ t: "crate", x, y: A.floor - 12, y0: A.floor - 12, fall: -200, alive: true, i: S.ents.length, ph: 0 }); }
  function bossTick() {
    const B = S.boss, A = S.arena, P = S.P, w = S.G.world, fy = A.floor;
    B.st++; if (B.flash > 0) B.flash--;
    const toward = Math.sign(P.x + 5 - (B.x + BW / 2)) || -1;
    switch (B.state) {
      case "intro": B.vy += 0.5; B.drop = Math.min(0, B.drop + B.vy); if (B.drop === 0 && B.st > 5) { S.shake = 24; beep(70, .4, "sawtooth", .07); burst(B.x + BW / 2, fy, "#ced4da", 24); B.state = "roar0"; B.st = 0; } break;
      case "roar0": if (B.st === 1) msg(B.info.name + " ROARS!", 90, "#ff6b6b"); if (B.st > 70) { B.state = "idle"; B.st = 0; } break;
      case "roar": if (B.st === 1) { S.shake = 30; beep(90, .5, "sawtooth", .07); } if (B.st > 90) { B.state = "idle"; B.st = 0; } break;
      case "idle": {
        B.face = toward; const nx = B.x + toward * (0.35 + 0.1 * B.phase);
        if (Math.abs(P.x + 5 - (B.x + BW / 2)) > 50 && nx > A.L + 8 && nx + BW < A.R - 8) B.x = nx;
        if (B.st > 80 - 12 * B.phase - 4 * w) { const cyc = bossCycle(B, w); B.state = cyc[B.cyc++ % cyc.length]; B.st = 0; }
        break; }
      case "stomp":
        if (B.st <= 36) B.lift = Math.round(14 * Math.sin(B.st / 36 * Math.PI / 2));
        if (B.st === 37) { B.lift = 0; S.shake = 16; beep(70, .3, "sawtooth", .07); const v = 2.0 + 0.25 * w + 0.35 * (B.phase - 1); S.waves.push({ x: B.x + 6, dir: -1, v }, { x: B.x + BW - 6, dir: 1, v }); burst(B.x + BW / 2, fy, "#ced4da", 16); if (!S.tipWave) { S.tipWave = true; msg("SHOCKWAVE! Jump over it", 90, "#ffd43b"); } }
        if (B.st > 50) { B.state = "vent"; B.st = 0; B.ventFor = 80 - 6 * w; }
        break;
      case "vent": B.core = true; if (B.st === 2 && !S.tipCore) { S.tipCore = true; msg("Its core is glowing: BLAST IT (J)!", 100, "#ffd43b"); } if (B.st > B.ventFor) { B.core = false; B.state = "idle"; B.st = 0; } break;
      case "throw": {
        const n = 1 + B.phase + (w >= 3 ? 1 : 0);
        B.face = toward;
        if (B.st > 26 && (B.st - 26) % 20 === 0 && (B.st - 26) / 20 <= n) {
          const x0 = B.x + (B.face > 0 ? BW : 0), y0 = fy - BH - 6, T = 52 - 3 * w, tx = P.x + 5 + (Math.random() - 0.5) * 50 + P.vx * 20, ty = fy - 4, g = 0.2;
          S.orbs.push({ x: x0, y: y0, vx: (tx - x0) / T, vy: (ty - y0 - 0.5 * g * T * T) / T, g }); beep(240, .08, "triangle");
        }
        if (B.st > 26 + 20 * (n + 1)) { B.state = "vent"; B.st = 0; B.ventFor = 55 - 5 * w; }
        break; }
      case "roll":
        if (B.st === 1) { B.dir = B.x + BW / 2 > (A.L + A.R) / 2 ? -1 : 1; msg("IT'S CURLING UP: GET ON A LEDGE!", 90, "#ff6b6b"); beep(200, .2, "sawtooth"); }
        if (B.st > 30) B.ball = true;
        if (B.st > 62 - 3 * w) {
          B.x += B.dir * (3.0 + 0.35 * w + 0.4 * (B.phase - 1)); B.spin += B.dir * 0.25;
          if (B.x <= A.L + 22 || B.x + BW >= A.R - 22) { B.x = Math.max(A.L + 22, Math.min(A.R - 22 - BW, B.x)); B.ball = false; S.shake = 26; beep(60, .5, "sawtooth", .08); burst(B.dir < 0 ? A.L + 4 : A.R - 4, fy - 30, "#ced4da", 26); B.state = "stun"; B.st = 0; B.face = -B.dir; B.core = true; msg("IT'S DAZED: STOMP ITS HEAD or BLAST THE CORE!", 110, "#9be15d"); }
        }
        break;
      case "stun": B.core = true; if (B.st > 170 - 15 * w) { B.state = "rise"; B.st = 0; } break;
      case "rise": B.core = false; if (B.st > 22) { B.state = "idle"; B.st = 0; } break;
      case "minions": if (B.st === 10) { for (const fx of [A.L + 5 * TS, A.R - 6 * TS]) S.ents.push({ t: "hopper", x: fx, y: fy - 10 - 160, y0: fy - 10, air: true, vy: 0, vx: 0, alive: true, i: S.ents.length, ph: 0 }); msg("It calls in hopper bots!", 70, "#ffb3b3"); } if (B.st > 40) { B.state = "idle"; B.st = 0; } break;
      case "storm":
        if (B.st === 1) { S.strikes = [-60, 0, 60].map(d => ({ x: Math.max(A.L + 10, Math.min(A.R - 10, P.x + 5 + d)), t: 0 })); msg("Lightning marks: MOVE!", 70, "#ffec99"); }
        if (B.st > 80) { B.state = "vent"; B.st = 0; B.ventFor = 40; }
        break;
      case "dying": B.sink = Math.min(70, B.st * 0.45); S.shake = 6; if (B.st % 8 === 0) { burst(B.x + Math.random() * BW, fy - Math.random() * BH, B.st % 16 ? "#ffd43b" : B.info.core, 12); beep(80 + Math.random() * 200, .08, "square", .05); }
        if (B.st === 170) { msg("BOSS DEFEATED!", 120, "#9be15d"); beep(523, .12, "triangle"); beep(784, .3, "triangle"); }
        if (B.st > 190) { end(true); return; }
        break;
    }
    if (B.state === "dying" || B.state === "intro") return;
    /* hazards */
    for (const v of S.waves) { v.x += v.dir * v.v; if (P.ground && Math.abs(P.y + PH.h - fy) < 2 && Math.abs(P.x + 5 - v.x) < 8) hurt("The shockwave got you: JUMP over it"); }
    S.waves = S.waves.filter(v => v.x > A.L && v.x < A.R);
    for (const o of S.orbs) { o.x += o.vx; o.y += o.vy; o.vy += o.g; if (Math.abs(o.x - (P.x + 5)) < 8 && Math.abs(o.y - (P.y + 7)) < 10) { o.dead = true; hurt("Hit by a fireball"); } if (o.y >= fy - 3) { o.dead = true; burst(o.x, fy - 3, B.info.core, 10); beep(150, .08, "sawtooth"); } }
    S.orbs = S.orbs.filter(o => !o.dead);
    for (const k of S.strikes) { k.t++; if (k.t === 55) { S.shake = 8; beep(1200, .1, "sawtooth"); if (Math.abs(P.x + 5 - k.x) < 13) hurt("Struck by lightning"); } }
    S.strikes = S.strikes.filter(k => k.t < 70);
    /* touching the boss: a stomp on its head when it is dazed, otherwise it hurts */
    const b = bossBox(B), over = P.x + PH.w > b.l && P.x < b.r && P.y + PH.h > b.top && P.y < b.bot;
    if (over) {
      const onHead = b.kneel && B.state === "stun" && P.vy > 0.5 && P.y + PH.h - b.top < 14 && P.x + PH.w > B.x + 6 && P.x < B.x + BW - 6;
      if (onHead) { P.vy = -6.5; P.y = b.top - PH.h; bossDamage(3, "stomp"); }
      else if (P.inv === 0 && !S.invincible) { hurt(B.ball ? "Flattened by the rolling boss: get on a ledge!" : "You ran into the boss"); P.vx = (P.x + 5 < B.x + BW / 2 ? -1 : 1) * 3; P.vy = -3.5; }
    }
    /* never stuck: when the blaster is empty, ammo crates keep falling */
    if (S.ammo <= 0 && !S.ents.some(e => e.t === "crate" && e.alive)) { if (++S.supplyT > 300) { S.supplyT = 0; dropCrate(); msg("A crate of blaster ammo drops in", 80, "#ffd43b"); } } else S.supplyT = 0;
  }
  /* a blaster bolt reaching the boss: damage when the core glows, a clang when it is shut */
  function boltBoss(bt) {
    const B = S.boss; if (!B || B.hp <= 0 || B.state === "intro" || B.state === "dying") return false;
    const b = bossBox(B); if (!(bt.x > b.l && bt.x < b.r && bt.y > b.top && bt.y < b.bot)) return false;
    const coreTop = b.kneel ? S.arena.floor - 50 : S.arena.floor - B.lift - 80, coreBot = b.kneel ? S.arena.floor - 2 : S.arena.floor - B.lift - 36;
    if (B.core && bt.y >= coreTop && bt.y <= coreBot) bossDamage(1, "bolt");
    else { burst(bt.x, bt.y, "#ced4da", 4); beep(1400, .03, "square", .02); if (++B.hint % 4 === 1) msg(B.core ? "Aim for the glowing core: jump, or shoot from a ledge" : "CLANG! Wait for the core to glow", 70, "#ced4da"); }
    return true;
  }
  function drawBoss(ctx, ox) {
    const B = S.boss, A = S.arena, fy = A.floor, k = B.info, w = S.G.world;
    const fl = B.flash > 0 && B.flash % 4 < 2, C = c => fl ? "#ffffff" : c;
    const bx = Math.round(B.x) + ox, by = fy + Math.round(B.drop) - B.lift + Math.round(B.sink);
    const R = (x, y, ww, hh, c) => { ctx.fillStyle = C(c); ctx.fillRect(bx + x, by + y, ww, hh); };
    ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.fillRect(bx - 6, fy - 3, BW + 12, 4);
    if (B.ball) {
      const cx = bx + 32, cy = fy - 20, rr = 21;
      ctx.fillStyle = C("#1b1b2f"); ctx.beginPath(); ctx.arc(cx, cy, rr + 2, 0, 7); ctx.fill();
      ctx.fillStyle = C(k.body); ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 7); ctx.fill();
      ctx.strokeStyle = C(k.dark); ctx.lineWidth = 3; for (let i = 0; i < 4; i++) { const a = B.spin + i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); ctx.stroke(); }
      ctx.fillStyle = C(k.metal); for (let i = 0; i < 8; i++) { const a = B.spin + i * Math.PI / 4; ctx.fillRect(Math.round(cx + Math.cos(a) * (rr + 3)) - 2, Math.round(cy + Math.sin(a) * (rr + 3)) - 2, 4, 4); }
      ctx.fillStyle = C(k.eye); ctx.fillRect(cx - 4, cy - 3, 8, 4);
      return;
    }
    if (w >= 3) { const g = ctx.createRadialGradient(bx + 32, by - 60, 10, bx + 32, by - 60, 90); g.addColorStop(0, "rgba(255,255,255,.22)"); g.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = g; ctx.fillRect(bx - 60, by - 160, BW + 120, 170); }   /* a backlight on the night worlds */
    const kneel = B.state === "stun" || B.state === "rise", dy = kneel ? 40 : 0, raise = B.state === "throw" && B.st > 10;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, VW, fy); ctx.clip();          /* sinking to its knees: the floor hides the legs */
    /* legs and feet */
    if (kneel) { R(4, -14, 24, 14, k.dark); R(36, -14, 24, 14, k.dark); }
    else { R(8, -30, 18, 30, k.dark); R(38, -30, 18, 30, k.dark); R(4, -8, 26, 8, "#1b1b2f"); R(34, -8, 26, 8, "#1b1b2f"); R(10, -28, 14, 3, k.body); R(40, -28, 14, 3, k.body); }
    /* torso */
    R(0, -80 + dy, 64, 54, "#1b1b2f"); R(2, -78 + dy, 60, 50, k.body); R(2, -78 + dy, 60, 6, k.light); R(2, -34 + dy, 60, 6, k.dark);
    for (let i = 0; i < 4; i++) R(6 + i * 16, -76 + dy, 3, 3, k.metal);
    /* the core: glowing and pulsing when open, a shut grate when not */
    const cx = 32, cy = -56 + dy;
    if (B.core) { const pul = 2 + Math.round(2 * Math.sin(S.t / 3)); ctx.fillStyle = fl ? "#fff" : `rgba(255,255,255,.35)`; ctx.beginPath(); ctx.arc(bx + cx, by + cy, 14 + pul, 0, 7); ctx.fill(); R(cx - 11, cy - 11, 22, 22, "#1b1b2f"); R(cx - 9, cy - 9, 18, 18, k.core); R(cx - 4, cy - 4, 8, 8, "#fff"); }
    else { R(cx - 11, cy - 11, 22, 22, "#1b1b2f"); R(cx - 9, cy - 9, 18, 18, k.metal); for (let i = 0; i < 3; i++) R(cx - 9, cy - 6 + i * 6, 18, 2, k.dark); }
    /* shoulders and arms */
    R(-10, -84 + dy, 20, 18, "#1b1b2f"); R(-9, -83 + dy, 18, 16, k.metal); R(54, -84 + dy, 20, 18, "#1b1b2f"); R(55, -83 + dy, 18, 16, k.metal);
    R(-3, -80 + dy, 3, 3, k.dark); R(64, -80 + dy, 3, 3, k.dark);
    R(-6, -66 + dy, 12, 38, k.body); R(-9, -30 + dy, 18, 14, k.dark);
    const throwSide = B.face > 0;
    if (raise && throwSide) { R(58, -118 + dy, 12, 40, k.body); R(55, -130 + dy, 18, 14, k.dark); ctx.fillStyle = C(k.core); ctx.beginPath(); ctx.arc(bx + 64, by - 136 + dy, 6 + Math.abs(Math.sin(S.t / 4)) * 2, 0, 7); ctx.fill(); }
    else R(58, -66 + dy, 12, 38, k.body);
    if (!(raise && throwSide)) R(55, -30 + dy, 18, 14, k.dark);
    if (raise && !throwSide) { R(-6, -118 + dy, 12, 40, k.body); R(-9, -130 + dy, 18, 14, k.dark); ctx.fillStyle = C(k.core); ctx.beginPath(); ctx.arc(bx, by - 136 + dy, 6 + Math.abs(Math.sin(S.t / 4)) * 2, 0, 7); ctx.fill(); }
    /* head: a heavy helm with one wide glowing visor; the glow follows you. Dazed, it slumps forward onto its chest */
    const hdy = kneel ? dy + 22 : dy, hx = kneel ? B.face * 22 : 0;
    { const R0 = R; const R2 = (x, y, ww, hh, c) => R0(x + hx, y + hdy, ww, hh, c); drawHead(R2, kneel); }
    ctx.restore();
    /* dazed: spinning stars over the head */
    if (B.state === "stun") for (let i = 0; i < 3; i++) { const a = S.t / 9 + i * 2.1, sx = bx + 32 + hx + Math.cos(a) * 20, sy = by - 92 + hdy + Math.sin(a) * 4; ctx.fillStyle = "#ffd43b"; ctx.fillRect(sx - 1, sy - 4, 3, 8); ctx.fillRect(sx - 4, sy - 1, 8, 3); }
    /* telegraphs */
    if (B.state === "roll" && B.st <= 30) { R(-2, -84 + dy, 68, 4, "#ff6b6b"); txt(ctx, "!", bx + 32, by - 120, 18, "#ff3b3b"); }
    if (B.state === "stomp" && B.st < 37) txt(ctx, "▼", bx + 32, by - 116, 12, "#ffd43b");
  }
  function drawHead(R, kneel) {
    const B = S.boss, k = B.info, dy = 0;
    R(14, -106 + dy, 36, 28, "#1b1b2f"); R(16, -104 + dy, 32, 24, k.body); R(16, -104 + dy, 32, 6, k.dark);
    R(20, -95 + dy, 24, 7, "#1b1b2f"); const px = Math.max(0, Math.min(16, Math.round(8 + 8 * Math.sign(S.P.x - B.x - 32)))); R(21, -94 + dy, 22, 5, kneel ? "#495057" : k.eye); R(21 + px, -94 + dy, 6, 5, kneel ? "#868e96" : "#fff");
    R(20, -84 + dy, 24, 5, k.dark); for (let i = 0; i < 5; i++) R(22 + i * 5, -84 + dy, 2, 2, k.metal);
    if (k.crest === "horns") { R(10, -114 + dy, 6, 12, k.light); R(6, -120 + dy, 6, 8, k.light); R(48, -114 + dy, 6, 12, k.light); R(52, -120 + dy, 6, 8, k.light); }
    if (k.crest === "icicles") for (let i = 0; i < 5; i++) R(18 + i * 6, -112 - (i % 2) * 6 + dy, 4, 8 + (i % 2) * 6, k.light);
    if (k.crest === "branches") { R(18, -116 + dy, 3, 12, k.dark); R(12, -120 + dy, 10, 4, k.light); R(43, -116 + dy, 3, 12, k.dark); R(42, -122 + dy, 12, 4, k.light); R(30, -114 + dy, 4, 10, k.light); }
    if (k.crest === "bolt") { R(28, -124 + dy, 6, 8, k.eye); R(24, -118 + dy, 6, 6, k.eye); R(30, -114 + dy, 6, 8, k.eye); }
  }
  function drawArena(ctx, ox) {
    const A = S.arena, fy = A.floor, k = S.boss.info;
    /* pillars that close the arena */
    for (const px of [A.L, A.R - 10]) { ctx.fillStyle = "#1b1b2f"; ctx.fillRect(px + ox - 1, 0, 12, fy); ctx.fillStyle = k.dark; ctx.fillRect(px + ox, 0, 10, fy); ctx.fillStyle = k.light; for (let y = 8; y < fy; y += 24) ctx.fillRect(px + ox + 2, y, 6, 3); }
    for (const v of S.waves) { const x = Math.round(v.x) + ox; ctx.fillStyle = "#ced4da"; ctx.fillRect(x - 6, fy - 6, 12, 6); ctx.fillStyle = "#fff"; ctx.fillRect(x - 3, fy - 11, 6, 5); ctx.fillStyle = "rgba(206,212,218,.5)"; ctx.fillRect(x - 6 - v.dir * 10, fy - 3, 10, 3); }
    for (const o of S.orbs) { const x = Math.round(o.x) + ox, y = Math.round(o.y); ctx.fillStyle = "#1b1b2f"; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); ctx.fillStyle = k.core; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); ctx.fillStyle = "#fff"; ctx.fillRect(x - 1, y - 2, 3, 3); }
    for (const s of S.strikes) { const x = Math.round(s.x) + ox; if (s.t < 55) { ctx.fillStyle = s.t % 10 < 5 ? "#ffec99" : "#ff6b6b"; ctx.fillRect(x - 12, fy - 2, 24, 2); txt(ctx, "⚡", x, fy - 8, 10, "#ffec99"); } else { ctx.fillStyle = "rgba(255,236,153,.9)"; for (let y = 0; y < fy; y += 12) ctx.fillRect(x - 3 + ((y / 12) % 2) * 4, y, 4, 12); } }
  }
  function bossBar(ctx) {
    const B = S.boss; if (!B || B.state === "intro" && B.drop < -100) return;
    const w = 220, x = (VW - w) / 2, y = 22;
    ctx.fillStyle = "rgba(10,12,30,.7)"; ctx.fillRect(x - 4, y - 2, w + 8, 20);
    txt(ctx, B.info.name, VW / 2, y + 8, 8, "#fff");
    ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x, y + 11, w, 6); ctx.fillStyle = "#e03131"; ctx.fillRect(x, y + 11, Math.round(w * B.hp / B.max), 6);
    ctx.fillStyle = "#fff"; for (const f of [1 / 3, 2 / 3]) ctx.fillRect(x + Math.round(w * f), y + 11, 1, 6);
    for (const p of S.pops) { p.t++; txt(ctx, p.text, p.x + Math.round(S.camOx || 0), p.y - p.t * 0.6, 12, p.c); } S.pops = S.pops.filter(p => p.t < 50);
  }

  /* chest loot: something useful that you don't already have, most useful first */
  const LOOT = {
    med: { name: "Med kit", icon: "❤", what: "+1 heart" }, shield: { name: "Shield", icon: "◆", what: "blocks the next hit" },
    ammo: { name: "Sniper ammo box", icon: "◎", what: "+3 sniper rounds" }, boots: { name: "Double-jump boots", icon: "⤒", what: "press jump again in mid-air (for the rest of this level)" },
    steady: { name: "Steady scope", icon: "〰", what: "half the scope sway (for the rest of this level)" }, blaster: { name: "Blaster pack", icon: "✦", what: "+6 blaster shots" },
    bazooka: { name: "Bazooka", icon: "🚀", what: "2 rockets for the sniper nests: aim at a plane, chopper or tank and one rocket blows it up" } };
  function pickLoot() {
    const k = S.kit, list = [];
    if (!k.boots) list.push("boots"); if (!S.shield) list.push("shield"); if (S.hearts < 4) list.push("med"); if (!k.steady) list.push("steady");
    list.push("ammo", "med", "blaster");
    return list[Math.floor(Math.random() * Math.min(3, list.length))];
  }
  function giveLoot(key) {
    const L = LOOT[key], before = { med: S.hearts, ammo: S.rounds, blaster: S.ammo, bazooka: S.rockets }[key];
    if (key === "med") S.hearts = Math.min(8, S.hearts + 1); if (key === "shield") S.shield = 1; if (key === "ammo") S.rounds += 3; if (key === "blaster") S.ammo += 6;
    if (key === "boots") { S.kit.boots = true; S.P.boots = true; } if (key === "steady") S.kit.steady = true; if (key === "bazooka") S.rockets += 2;
    msg(`${L.icon} ${L.name}: ${L.what}`, 140, "#ffd43b"); beep(784, .1, "triangle"); beep(1175, .15, "triangle"); burst(S.P.x + 5, S.P.y, "#ffd43b", 16);
    return { before, after: { med: S.hearts, ammo: S.rounds, blaster: S.ammo, bazooka: S.rockets }[key] };
  }
  /* every second beaten bot drops a bullet (the drop is decided by the bot, so it is the same each play) */
  function dropAmmo(e) { if (e.i % 2) return; const x = e.x + 3; S.ents.push({ t: "ammo", x, y: groundBelow(x) - 12, alive: true, i: S.ents.length, ph: 0 }); S.totalAmmo++; msg("It dropped a bullet!", 50, "#ffd43b"); }
  const groundBelow = x => { const c = Math.floor(x / TS); for (let r = 0; r < ROWS; r++) if (solidAt(S.G, c, r)) return r * TS; return ROWS * TS; };

  /* ---------- surprise visitors (David, Nov 2026: "random stuff running across the screen rarely, like dogs or dinosaurs or an old man on a bike";
     then: they "blend in with the ground … I also want you to die if they hit you") ----------
     Every 20 to 40 seconds or so a warning flashes at the edge of the screen, then a dog, a dinosaur or an old man on a bike charges along
     the level itself, bright and outlined. Jump over it: touching it knocks you out (a shield saves you once). Our own drawings. */
  const CRITTERS = {
    dog:  { v: 2.4, w: 22, h: 16, name: "DOG",       says: ["Out of the way of the dog!", "A runaway dog!"],          ko: "Bowled over by a runaway dog!" },
    dino: { v: 1.5, w: 34, h: 26, name: "DINOSAUR",  says: ["Was that a DINOSAUR?!", "Stomp, stomp, stomp…"],          ko: "Squashed by a dinosaur!" },
    bike: { v: 1.9, w: 30, h: 26, name: "BIKE",      says: ["Ding ding! Grandpa's coming through!", "Look out for the bike!"], ko: "Run over by Grandpa's bike!" } };
  function spawnCritter(kind, dir) {
    kind = kind || ["dog", "dino", "bike"][Math.floor(Math.random() * 3)];
    dir = dir || (Math.random() < 0.7 ? -1 : 1);                          // most come at you from ahead; some from behind
    S.critWarn = { k: kind, dir, t: 0 };
    beep(880, .08, "square", .04); setTimeout(() => beep(880, .08, "square", .04), 160);
  }
  function landCritter(c) {                                              // start on solid ground near its x (step outwards past any pit)
    const top = c2 => { for (let r = Math.max(0, Math.floor(S.P.y / TS) - 4); r < ROWS; r++) if (solidAt(S.G, c2, r)) return r; return -1; };
    let col = Math.floor(c.x / TS);
    for (let k = 0; k < 14 && top(col) < 0; k++) col -= c.dir;
    c.x = col * TS + TS / 2; c.y = Math.max(0, top(col)) * TS;
  }
  function critterTick() {
    if (S.critT === undefined) S.critT = 700 + Math.floor(Math.random() * 900);
    const w = S.critWarn;
    if (w) {                                                               /* 1.2 s of warning, then it charges in from that edge */
      if (++w.t >= 72) { const K = CRITTERS[w.k], c = { k: w.k, dir: w.dir, x: w.dir < 0 ? S.cam + VW + K.w : S.cam - K.w, y: 0, vy: 0, t: 0, hit: false };
        landCritter(c); S.critter = c; S.critWarn = null; const say = K.says[Math.floor(Math.random() * K.says.length)]; msg(say, 80, "#ffd43b");
        if (c.k === "bike") { beep(1568, .06, "triangle", .04); setTimeout(() => beep(1568, .08, "triangle", .04), 140); } else beep(c.k === "dino" ? 90 : 300, .2, "sawtooth", .05); }
      return;
    }
    const c = S.critter;
    if (c) {
      const K = CRITTERS[c.k]; c.t++;
      c.x += c.dir * K.v; c.vy = Math.min(7, c.vy + 0.4); c.y += c.vy;
      const col = Math.floor(c.x / TS), row = Math.floor(c.y / TS);
      if (c.vy >= 0 && solidAt(S.G, col, row) && !solidAt(S.G, col, row - 1)) { c.y = row * TS; c.vy = 0; c.ground = true; } else c.ground = false;
      const ahead = Math.floor((c.x + c.dir * (K.w / 2 + 2)) / TS);
      if (c.ground && solidAt(S.G, ahead, Math.floor((c.y - 6) / TS))) c.vy = -6.5;   // hop up a step
      else if (c.ground && ![0, 1, 2, 3].some(d => solidAt(S.G, ahead, row + d))) c.vy = -6.8;   // leap a pit
      if (c.ground && c.t % 90 === 45 && c.k === "dino") S.shake = Math.max(S.shake, 3);
      if (c.y > VH + 60 || c.x < S.cam - 120 || c.x > S.cam + VW + 120) { S.critter = null; return; }
      /* touching it knocks you out; jumping over it is the way past */
      const P = S.P;
      if (!c.hit && !S.over && P.x < c.x + K.w / 2 && P.x + PH.w > c.x - K.w / 2 && P.y < c.y && P.y + PH.h > c.y - K.h) {
        c.hit = true;
        if (S.invincible || P.inv > 0) return;
        if (S.shield) { S.shield = 0; P.inv = 90; P.vy = -4; msg("Shield saved you from the " + K.name.toLowerCase() + "!", 90, "#9fe7ff"); beep(600, .1, "triangle"); return; }
        S.lost += S.hearts; S.hearts = 0; S.shake = 14; burst(P.x + 5, P.y + 6, "#ff6b6b", 20); beep(120, .4, "sawtooth", .07); msg(K.ko, 120, "#ffb3b3"); end(false);
      }
      return;
    }
    if (window.__noCritter) return;
    if (S.critT <= 1 && S.G.caves.some(([a, b]) => S.P.x / TS > a - 30 && S.P.x / TS < b + 30)) { S.critT = 120; return; }   /* not in or near a cave */
    if (--S.critT <= 0) { spawnCritter(); S.critT = 1200 + Math.floor(Math.random() * 1200); }
  }
  /* the picture is drawn into a small canvas first, so it can get a thick black outline and stand out from the ground */
  let critCv = null, critMask = null;
  function drawCritter(ctx, c, ox) {
    if (!critCv) { critCv = document.createElement("canvas"); critCv.width = 120; critCv.height = 90; critMask = document.createElement("canvas"); critMask.width = 120; critMask.height = 90; }
    const x = critCv.getContext("2d"); x.clearRect(0, 0, 120, 90); x.save(); x.translate(60, 84); x.scale(c.dir * 1.5, 1.5);
    drawCritterBody(x, c); x.restore();
    const m = critMask.getContext("2d"); m.clearRect(0, 0, 120, 90); m.globalCompositeOperation = "source-over"; m.drawImage(critCv, 0, 0); m.globalCompositeOperation = "source-in"; m.fillStyle = "#000"; m.fillRect(0, 0, 120, 90);
    const X = Math.round(c.x) + ox - 60, Y = Math.round(c.y) - 84;
    for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, 1], [-1, 1], [1, -1]]) ctx.drawImage(critMask, X + dx, Y + dy);
    ctx.drawImage(critCv, X, Y);
  }
  /* ---------- air raids from world 2 (David, Nov 2026: "planes that fly over and drop bombs, helicopters that strafe bullets"; our own pixel art) ----------
     A warning first. A plane crosses the sky and drops bombs: each one shows a red mark where it will land, so run clear.
     A helicopter hovers ahead, aims, then sprays a line of bullets along the ground towards you: jump it. Never in a boss arena;
     every raid can be dodged, and nothing ends because time runs out. */
  function airTick() {
    if (S.G.world < 2 || S.arena || window.__noAir) { S.bombs = S.bombs || []; return; }
    S.bombs = S.bombs || [];
    if (S.airT === undefined) S.airT = 600 + Math.floor(Math.random() * 400);
    if (!S.air && --S.airT <= 0) spawnAir(Math.random() < .5 ? "plane" : "heli");
    const A = S.air, w = S.G.world, P = S.P;
    if (A) {
      A.t++;
      if (A.t < 80) { if (A.t === 1) { beep(330, .15, "sawtooth", .04); setTimeout(() => beep(330, .15, "sawtooth", .04), 250); } }
      else if (A.k === "plane") {
        if (A.t === 80) { A.x = S.cam + VW + 40; A.y = 30; }
        A.x -= 2.4;
        if (A.drops < A.n && A.x <= P.x + 120 - A.drops * 32) { A.drops++; S.bombs.push({ x: A.x, y: A.y + 6, vy: 0 }); beep(900, .08, "triangle", .03); }
        if (A.x < S.cam - 70) S.air = null;
      } else {
        const hx = S.cam + 360;
        if (A.t === 80) { A.x = S.cam + VW + 40; A.y = 40; A.state = "in"; }
        if (A.state === "in") { A.x += (hx - A.x) * 0.06; if (Math.abs(A.x - hx) < 3) { A.state = "aim"; A.st = 0; } }
        else if (A.state === "aim") { A.x = hx; A.st++; if (A.st > 55) { A.state = "fire"; A.st = 0; A.sx = hx - 20; beep(200, .3, "square", .04); } }
        else if (A.state === "fire") { A.x = hx; A.st++; A.sx -= 3.2;
          const gy = groundBelow(A.sx);
          if (A.st % 3 === 0 && gy < ROWS * TS) { burst(A.sx, gy, "#ffd43b", 3); if (A.st % 6 === 0) beep(1200, .02, "square", .02); }
          if (gy < ROWS * TS && P.ground && Math.abs(P.x + PH.w / 2 - A.sx) < 7 && Math.abs(P.y + PH.h - gy) < 3) hurt("Strafed! JUMP over the line of bullets");
          if (!S || S.over) return;
          if (A.sx < S.cam - 10 || A.st > 150) { A.passes++; if (A.passes < (w >= 3 ? 2 : 1)) { A.state = "aim"; A.st = 0; } else { A.state = "out"; } } }
        else { A.x += 3; A.y -= 1.2; if (A.y < -30) S.air = null; }
      }
    }
    for (const b of S.bombs) { b.vy += 0.16; b.y += b.vy; const gy = groundBelow(b.x);
      if (b.y >= Math.min(gy, ROWS * TS) - 4) { b.done = true; if (gy < ROWS * TS) { burst(b.x, gy - 4, "#ff922b", 16); burst(b.x, gy - 4, "#495057", 8); S.shake = 6; beep(70, .3, "sawtooth", .07);
        if (Math.abs(P.x + PH.w / 2 - b.x) < 20 && P.y + PH.h > gy - 34 && P.y < gy + 4) hurt("A bomb! Run clear of the red marks"); if (!S || S.over) return; } } }
    S.bombs = S.bombs.filter(b => !b.done);
  }
  function spawnAir(k) { S.air = { k, t: 0, drops: 0, n: S.G.world >= 3 ? 4 : 3, passes: 0, x: -999, y: -99 }; S.airT = (S.G.world >= 3 ? 1000 : 1300) + Math.floor(Math.random() * 500); }
  function drawAir(ctx, ox) {
    const A = S.air, K = "#1b1b2f";
    for (const b of S.bombs || []) { const gy = groundBelow(b.x), x = Math.round(b.x) + ox;
      if (gy < ROWS * TS && S.t % 10 < 6) { ctx.strokeStyle = "#ff2b2b"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 6, gy - 4); ctx.lineTo(x + 6, gy + 2); ctx.moveTo(x + 6, gy - 4); ctx.lineTo(x - 6, gy + 2); ctx.stroke(); }
      ctx.fillStyle = K; ctx.fillRect(x - 3, Math.round(b.y) - 5, 7, 10); ctx.fillStyle = "#495057"; ctx.fillRect(x - 2, Math.round(b.y) - 4, 5, 8); ctx.fillStyle = "#ff6b6b"; ctx.fillRect(x - 2, Math.round(b.y) - 7, 5, 2); }
    if (!A || A.t < 80) return;
    const x = Math.round(A.x) + ox, y = Math.round(A.y);
    if (A.k === "plane") {
      ctx.fillStyle = K; ctx.fillRect(x - 25, y - 6, 50, 12); ctx.fillStyle = "#7a8a96"; ctx.fillRect(x - 24, y - 5, 46, 10); ctx.fillStyle = "#9aa9b5"; ctx.fillRect(x - 24, y - 5, 46, 3);
      ctx.fillStyle = "#5b6b78"; ctx.fillRect(x - 12, y - 2, 18, 4); ctx.fillRect(x + 18, y - 14, 8, 10); ctx.fillStyle = "#e03131"; ctx.fillRect(x + 19, y - 13, 6, 3);
      ctx.fillStyle = "#74c0fc"; ctx.fillRect(x - 21, y - 3, 5, 3); ctx.fillStyle = "#adb5bd"; const p = S.t % 4 < 2; ctx.fillRect(x - 26, y + (p ? -9 : -2), 2, p ? 18 : 4);
      if (A.drops < A.n) { ctx.fillStyle = "#ffd43b"; ctx.fillRect(x - 4, y + 5, 10, 2); }
    } else {
      ctx.fillStyle = K; ctx.fillRect(x - 14, y - 9, 30, 17); ctx.fillStyle = "#3b5a3a"; ctx.fillRect(x - 13, y - 8, 28, 15); ctx.fillStyle = "#74c0fc"; ctx.fillRect(x - 12, y - 6, 8, 7);
      ctx.fillStyle = "#2f4a2f"; ctx.fillRect(x + 14, y - 5, 20, 4); ctx.fillStyle = "#adb5bd"; ctx.fillRect(x + 33, y - 9 + (S.t % 4 < 2 ? 0 : 3), 3, 9);
      ctx.fillStyle = "#495057"; ctx.fillRect(x - 10, y + 8, 22, 2); const rw = 14 + 12 * Math.abs(Math.sin(S.t / 2)); ctx.fillStyle = "#ced4da"; ctx.fillRect(x + 1 - rw, y - 14, rw * 2, 2);
      if (A.state === "aim") { const gy = groundBelow(A.x - 20); ctx.strokeStyle = `rgba(255,40,40,${0.4 + 0.4 * Math.abs(Math.sin(S.t / 4))})`; ctx.setLineDash([5, 4]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 10, y + 6); ctx.lineTo(x - 20, Math.min(gy, ROWS * TS)); ctx.stroke(); ctx.setLineDash([]); }
      if (A.state === "fire") { const sx = Math.round(A.sx) + ox, gy = groundBelow(A.sx); ctx.strokeStyle = "rgba(255,220,120,.8)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 10, y + 6); ctx.lineTo(sx, Math.min(gy, ROWS * TS)); ctx.stroke();
        if (gy < ROWS * TS) { ctx.fillStyle = "#ffd43b"; for (let i = 0; i < 4; i++) ctx.fillRect(sx + i * 5 - 2, gy - 3 - ((S.t + i) % 3) * 2, 2, 2); } }
    }
  }
  function drawAirWarn(ctx) {
    const A = S.air; if (!A || A.t >= 80 || S.t % 16 < 6) return;
    ctx.fillStyle = "rgba(201,42,42,.9)"; ctx.fillRect(VW - 174, 24, 166, 30); ctx.fillStyle = "#ffd43b"; ctx.fillRect(VW - 172, 26, 162, 26);
    txt(ctx, A.k === "plane" ? "◀ BOMBER! RUN FROM THE RED X" : "◀ CHOPPER! JUMP THE BULLETS", VW - 91, 43, 8, "#1b1b2f");
  }
  function drawCritterWarn(ctx) {
    const w = S.critWarn; if (!w || S.t % 16 < 6) return;
    const K = CRITTERS[w.k], right = w.dir < 0, x = right ? VW - 70 : 70;
    ctx.fillStyle = "rgba(201,42,42,.9)"; ctx.fillRect(x - 62, 108, 124, 30); ctx.fillStyle = "#ffd43b"; ctx.fillRect(x - 60, 110, 120, 26);
    txt(ctx, `${right ? "" : "◀ "}${K.name}!${right ? " ▶" : ""}`, x, 122, 11, "#1b1b2f"); txt(ctx, "JUMP IT!", x, 133, 8, "#c92a2a");
  }
  function drawCritterBody(ctx, c) {
    const R = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
    const step = Math.floor(c.t / 5) % 2;
    if (c.k === "dog") {          /* a scruffy brown dog, ears flapping */
      const hop = step ? -1 : 0;
      R(-9, -9 + hop, 16, 6, "#1b1b2f"); R(-8, -8 + hop, 14, 4, "#f8f9fa");                        // body
      R(5, -13 + hop, 7, 6, "#1b1b2f"); R(6, -12 + hop, 5, 4, "#f8f9fa"); R(11, -10 + hop, 2, 2, "#1b1b2f");   // head and nose
      R(6, -14 + hop - step, 2, 3, "#8c5a2b"); R(8, -11 + hop, 1, 1, "#fff");                      // ear, eye
      R(-11, -10 + hop - (step ? 2 : 0), 3, 2, "#f8f9fa");                                       // wagging tail
      const L = step ? [[-7, 2], [4, -1]] : [[-6, -1], [3, 2]];
      for (const [lx, d] of L) { R(lx, -4 + hop, 2, 4 + d, "#8c5a2b"); R(lx + 3, -4 + hop, 2, 4 - d, "#8c5a2b"); }
    } else if (c.k === "dino") {  /* a long-necked green dinosaur, plodding */
      const bob = step;
      R(-18, -16 + bob, 26, 10, "#1b1b2f"); R(-17, -15 + bob, 24, 8, "#5fae4f"); R(-14, -15 + bob, 18, 3, "#7fcf6a");          // body
      R(4, -30 + bob, 5, 16, "#1b1b2f"); R(5, -29 + bob, 3, 15, "#5fae4f");                                                 // neck
      R(4, -34 + bob, 11, 6, "#1b1b2f"); R(5, -33 + bob, 9, 4, "#5fae4f"); R(11, -32 + bob, 1, 1, "#1b1b2f"); R(13, -30 + bob, 2, 1, "#1b1b2f");  // head, eye, smile
      R(-26, -13 + bob, 9, 3, "#5fae4f"); R(-30, -11 + bob, 5, 2, "#5fae4f");                                              // tail
      for (const [lx, up] of [[-15, step], [-9, 1 - step], [0, 1 - step], [5, step]]) R(lx, -7 + bob, 4, 7 - up * 2, "#3f8a37");
      for (let k = 0; k < 4; k++) R(-12 + k * 5, -18 + bob, 3, 2, "#ffd43b");                                              // spots on the back
    } else {                      /* an old man in a flat cap on a bicycle, pedalling slowly */
      const wob = Math.round(Math.sin(c.t / 10));
      const wheel = (x) => { ctx.strokeStyle = "#1b1b2f"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, -6, 6, 0, 7); ctx.stroke(); ctx.save(); ctx.translate(x, -6); ctx.rotate(c.t / 6); R(-1, -6, 1, 12, "#868e96"); R(-6, -1, 12, 1, "#868e96"); ctx.restore(); };
      wheel(-9); wheel(9);
      ctx.strokeStyle = "#c92a2a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-9, -6); ctx.lineTo(-2, -15); ctx.lineTo(7, -15); ctx.lineTo(9, -6); ctx.moveTo(-2, -15); ctx.lineTo(1, -6); ctx.lineTo(9, -6); ctx.stroke();   // frame
      R(-4, -17, 5, 2, "#1b1b2f"); R(6, -19, 2, 4, "#1b1b2f"); R(5, -20, 4, 1, "#1b1b2f");                                  // seat, handlebars
      R(-3, -27 + wob, 6, 10, "#1b1b2f"); R(-2, -26 + wob, 4, 8, "#4c6ef5");                                                // body (blue cardigan)
      R(1, -24 + wob, 6, 2, "#4c6ef5");                                                                                     // arm to the bars
      R(-2, -33 + wob, 6, 6, "#1b1b2f"); R(-1, -32 + wob, 4, 4, "#f1c27d"); R(1, -29 + wob, 4, 2, "#f8f9fa");               // head and white beard
      R(-3, -35 + wob, 8, 3, "#6b4f2a"); R(4, -33 + wob, 3, 1, "#6b4f2a");                                                  // flat cap
      const pd = step ? [[-1, -12], [2, -8]] : [[2, -12], [-1, -8]];
      R(-1, -18 + wob, 2, 4, "#495057"); R(pd[0][0], pd[0][1], 2, 4, "#495057"); R(pd[1][0], pd[1][1], 2, 3, "#495057");    // legs pedalling
    }
  }

  /* ---------- each place's backdrop (parallax) ---------- */
  function drawBG(ctx, G, th) {
    const B = G.biome, cam = S.cam, R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
    const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    const loop = (par, span, fn) => { const off = (cam * par) % span; for (let x = -off - span; x < VW + span; x += span) fn(x, Math.floor((cam * par + x + off) / span)); };
    const hills = (col, par, h, amp, f) => { ctx.fillStyle = col; for (let x = 0; x < VW; x += 4) { const wx = x + cam * par; const y = h + Math.round(amp * Math.sin(wx / f) + amp * 0.5 * Math.sin(wx / (f * 0.37))); ctx.fillRect(x, y, 4, VH - y); } };
    const hsh = i => { let h = (i * 2654435761) >>> 0; return (h % 1000) / 1000; };
    switch (B.bg) {
      case "mesa":                                     /* flat-topped mesas and cacti under a hot sun */
        R(380, 40, 26, 26, "#fff3bf"); R(384, 44, 18, 18, "#ffe066");
        loop(0.15, 150, (x, i) => { const w = 70 + hsh(i) * 50, h = 50 + hsh(i + 7) * 50; R(x, 190 - h, w, h + 80, th.far); R(x - 6, 190 - h, w + 12, 6, "#e8a070"); });
        loop(0.4, 110, (x, i) => { const h = 18 + hsh(i) * 14; R(x, 210 - h, 6, h + 60, th.mid); if (hsh(i + 3) > 0.4) { R(x - 6, 200 - h + 6, 6, 3, th.mid); R(x - 6, 200 - h, 3, 8, th.mid); R(x + 6, 200 - h + 10, 6, 3, th.mid); R(x + 9, 200 - h + 4, 3, 9, th.mid); } });
        hills(th.mid, 0.45, 215, 10, 50); break;
      case "icecave":                                  /* a cave of blue ice: crystals below, teeth of ice above */
        loop(0.2, 60, (x, i) => { const h = 40 + hsh(i) * 60; ctx.fillStyle = th.far; ctx.beginPath(); ctx.moveTo(x, VH); ctx.lineTo(x + 18, VH - h - 60); ctx.lineTo(x + 36, VH); ctx.fill(); });
        loop(0.35, 46, (x, i) => { const h = 20 + hsh(i) * 40; ctx.fillStyle = "#cfe9ff"; ctx.globalAlpha = .35; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 12, h); ctx.lineTo(x + 24, 0); ctx.fill(); ctx.globalAlpha = 1; });
        R(0, 0, VW, 10, th.mid); hills(th.mid, 0.45, 205, 14, 40);
        for (let i = 0; i < 14; i++) { const t2 = (S.t * 0.3 + i * 40) % VH; R((i * 73 + cam * 0.1) % VW, t2, 1, 1, "#e7f5ff"); } break;
      case "jungle":                                   /* huge trees, hanging vines and a dark canopy */
        loop(0.2, 90, (x, i) => { R(x + 30, 40, 22, VH, th.far); ctx.fillStyle = th.far; ctx.beginPath(); ctx.arc(x + 41, 50, 46 + hsh(i) * 14, 0, 7); ctx.fill(); });
        loop(0.45, 70, (x, i) => { R(x + 10, 0, 2, 40 + hsh(i) * 70, "#2b8a3e"); R(x + 8, 40 + hsh(i) * 70, 6, 4, "#40c057"); });
        R(0, 0, VW, 18, "#0b2a1e"); hills(th.mid, 0.45, 200, 16, 30); break;
      case "foundry":                                  /* smokestacks, glowing furnaces and drifting smoke */
        ctx.fillStyle = "rgba(255,120,40,.35)"; ctx.fillRect(0, 170, VW, 100);
        loop(0.2, 120, (x, i) => { const h = 90 + hsh(i) * 70; R(x, VH - h, 24, h, th.far); R(x - 3, VH - h, 30, 6, "#5a2a1e"); const sm = (S.t * 0.4 + i * 30) % 60; ctx.fillStyle = "rgba(90,70,70,.5)"; ctx.beginPath(); ctx.arc(x + 12 + sm * 0.3, VH - h - sm, 6 + sm / 6, 0, 7); ctx.fill(); });
        loop(0.45, 80, (x, i) => { R(x, 180, 50, 90, th.mid); R(x + 16, 200, 18, 12, hsh(i) > 0.5 ? "#ff922b" : "#c92a2a"); }); break;
      case "skyline":                                  /* a city at night: lit windows and a big moon */
        R(70, 30, 30, 30, "#fff9db"); R(78, 34, 6, 6, "#f1e7b0");
        for (let i = 0; i < 40; i++) R((i * 97 + 13) % VW, (i * 53) % 110, 1, 1, "#fff");
        loop(0.2, 60, (x, i) => { const h = 70 + hsh(i) * 90, w = 44; R(x, VH - h, w, h, th.far); for (let yy = VH - h + 8; yy < VH - 10; yy += 12) for (let xx = x + 6; xx < x + w - 6; xx += 10) if (hsh(i * 31 + yy + xx) > 0.55) R(xx, yy, 4, 5, "#ffe066"); });
        loop(0.45, 50, (x, i) => { const h = 40 + hsh(i + 9) * 40; R(x, VH - h, 40, h, th.mid); R(x + 18, VH - h - 12, 2, 12, "#7af0ff"); if (S.t % 40 < 20) R(x + 17, VH - h - 14, 4, 3, "#ff6b6b"); }); break;
      case "peaks":                                    /* sharp snowy peaks and fast clouds */
        loop(0.15, 130, (x, i) => { const h = 100 + hsh(i) * 60; ctx.fillStyle = th.far; ctx.beginPath(); ctx.moveTo(x - 20, VH); ctx.lineTo(x + 65, VH - h - 40); ctx.lineTo(x + 150, VH); ctx.fill(); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(x + 50, VH - h - 18); ctx.lineTo(x + 65, VH - h - 40); ctx.lineTo(x + 80, VH - h - 18); ctx.fill(); });
        for (let i = 0; i < 6; i++) { const cx = ((i * 140 - S.t * (0.6 + i * 0.1) * (S.gust && S.gust.t <= 0 ? S.gust.dir * 4 : 1)) % (VW + 120) + VW + 120) % (VW + 120) - 60; R(cx, 30 + i * 18, 50, 10, "rgba(255,255,255,.8)"); R(cx + 10, 24 + i * 18, 26, 8, "rgba(255,255,255,.8)"); }
        hills(th.mid, 0.45, 205, 18, 40); break;
      case "mine":                                     /* rock walls and wooden supports */
        R(0, 0, VW, VH, th.far);
        loop(0.3, 40, (x, i) => { for (let y = 0; y < VH; y += 24) R(x + hsh(i + y) * 20, y + hsh(i * 3 + y) * 10, 10, 6, th.mid); });
        loop(0.6, 140, (x) => { R(x, 40, 8, VH, "#5a3d22"); R(x + 70, 40, 8, VH, "#5a3d22"); R(x - 4, 36, 86, 8, "#6b4a2a"); }); break;
      case "storm":                                    /* dark spires and rolling thunderclouds */
        loop(0.2, 100, (x, i) => { const h = 80 + hsh(i) * 80; R(x + 20, VH - h, 18, h, th.far); ctx.fillStyle = th.far; ctx.beginPath(); ctx.moveTo(x + 16, VH - h); ctx.lineTo(x + 29, VH - h - 24); ctx.lineTo(x + 42, VH - h); ctx.fill(); if (S.t % 50 < 25) R(x + 27, VH - h - 8, 4, 4, "#e599f7"); });
        for (let i = 0; i < 8; i++) { const cx = ((i * 90 - S.t * 0.3) % (VW + 100) + VW + 100) % (VW + 100) - 50; ctx.fillStyle = "rgba(20,10,40,.7)"; ctx.beginPath(); ctx.arc(cx, 20 + (i % 3) * 10, 30, 0, 7); ctx.fill(); }
        if (S.t % 240 < 4) { ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(0, 0, VW, VH); }
        hills(th.mid, 0.45, 205, 18, 45); break;
      default: hills(th.far, 0.2, 150, 26, 70); hills(th.mid, 0.45, 190, 18, 45);
    }
  }
  /* rain, wind, lightning marks and the dark of the mine, drawn over the level */
  function drawWeather(ctx, G, ox) {
    const B = G.biome, P = S.P;
    if (B.rain) { ctx.strokeStyle = "rgba(200,230,255,.45)"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 60; i++) { const x = (i * 53 + S.t * 3) % (VW + 40) - 20, y = (i * 37 + S.t * 7) % VH; ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 8); } ctx.stroke(); }
    if (B.wind && S.gust) { const g = S.gust;
      if (g.t <= 60 && g.t > 0 && S.t % 10 < 6) txt(ctx, g.dir > 0 ? "→ → →" : "← ← ←", VW / 2, 84, 16, "#e7f5ff");
      if (g.t <= 0) { ctx.fillStyle = "rgba(255,255,255,.6)"; for (let i = 0; i < 24; i++) { const x = ((i * 61 + S.t * 9 * g.dir) % VW + VW) % VW, y = (i * 29) % VH; ctx.fillRect(x, y, 14, 1); } } }
    if (B.bolts && S.zap && S.zap.x !== undefined) { const z = S.zap, x = Math.round(z.x) + ox;
      if (z.t > 0 && z.t <= 70) { const a = 0.4 + 0.4 * Math.abs(Math.sin(S.t / 3)); ctx.fillStyle = `rgba(229,153,247,${a})`; ctx.fillRect(x - 14, z.y - 3, 28, 3); ctx.fillRect(x - 1, z.y - 10, 2, 7); }
      if (z.t <= 0 && z.t > -12) { ctx.fillStyle = "#f8f0ff"; let yy = 0, xx = x; while (yy < z.y) { const nx = xx + (Math.random() - .5) * 10; ctx.fillRect(Math.min(xx, nx), yy, Math.abs(nx - xx) + 3, 14); xx = nx; yy += 14; } } }
    if (S.zapF > 0) { S.zapF--; ctx.fillStyle = `rgba(255,255,255,${S.zapF / 12})`; ctx.fillRect(0, 0, VW, VH); }
    if (B.dark) {                                    /* only a circle round the hero (and the lanterns) is lit */
      const cv = S.darkCv || (S.darkCv = document.createElement("canvas")); cv.width = VW; cv.height = VH; const d = cv.getContext("2d");
      d.fillStyle = "rgba(5,3,0,.93)"; d.fillRect(0, 0, VW, VH); d.globalCompositeOperation = "destination-out";
      const hole = (x, y, r) => { const gr = d.createRadialGradient(x, y, r * 0.35, x, y, r); gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(1, "rgba(0,0,0,0)"); d.fillStyle = gr; d.fillRect(x - r, y - r, r * 2, r * 2); };
      hole(P.x + 5 + ox, P.y + 6, 78 - 6 * G.world);
      for (const e of S.ents) if (e.t === "lantern") { const x = e.x + ox; if (x > -80 && x < VW + 80) hole(x, e.y + 4, 64); }
      d.globalCompositeOperation = "source-over"; ctx.drawImage(cv, 0, 0);
    }
  }

  /* ---------- drawing ---------- */
  function draw() {
    if (!S) return; const { ctx, G } = S, th = G.theme;
    if (S.scope) return drawScope();
    ctx.save(); if (S.shake > 0) ctx.translate(Math.round((Math.random() - .5) * S.shake), Math.round((Math.random() - .5) * S.shake));
    drawBG(ctx, G, th);
    const c0 = Math.floor(S.cam / TS), c1 = c0 + Math.ceil(VW / TS) + 1, ox = -Math.round(S.cam);
    /* inside a cave: a dark rock wall behind, with a few stones and drips, so the sky is shut out */
    for (let c = c0; c <= c1 && c < G.cols; c++) { const rr = G.roofAt[c]; if (rr === undefined) continue; const x = c * TS + ox, y0 = (rr + 1) * TS;
      ctx.fillStyle = "#17110d"; ctx.fillRect(x, y0, TS, VH - y0); ctx.fillStyle = "rgba(255,255,255,.05)"; for (let k = 0; k < 3; k++) ctx.fillRect(x + (c * 7 + k * 5) % 13, y0 + 6 + ((c * 13 + k * 23) % Math.max(8, VH - y0 - 10)), 3, 2);
      if (G.roofAt[c - 1] === undefined || G.roofAt[c + 1] === undefined) { ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(x + (G.roofAt[c - 1] === undefined ? 0 : TS - 4), y0, 4, VH - y0); } }
    /* lift rails, behind the lift */
    for (const e of S.ents) if (e.t === "mover" && e.vert) { const x = e.x + ox; if (x < -60 || x > VW + 20) continue; ctx.fillStyle = "#495057"; ctx.fillRect(x + 2, e.y0 - 6, 3, e.y1 - e.y0 + 14); ctx.fillRect(x + e.wd - 5, e.y0 - 6, 3, e.y1 - e.y0 + 14); ctx.fillStyle = "#868e96"; for (let yy = e.y0; yy < e.y1 + 8; yy += 10) { ctx.fillRect(x + 2, yy, 3, 2); ctx.fillRect(x + e.wd - 5, yy, 3, 2); }
      ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x + e.wd / 2 - 1, e.y0 - 10, 2, e.y - e.y0 + 10); ctx.fillStyle = "#ffd43b"; ctx.fillRect(x - 2, e.y0 - 12, e.wd + 4, 4); }
    for (let c = c0; c <= c1 && c < G.cols; c++) for (let r = 0; r < ROWS; r++) {
      const t = G.map[r][c], x = c * TS + ox, y = r * TS;
      if (t === 1) { const top = r === 0 || (G.map[r - 1][c] !== 1 && G.map[r - 1][c] !== 5); ctx.fillStyle = (c + r) % 2 ? th.dirt : th.dirt2; ctx.fillRect(x, y, TS, TS); if (top) { ctx.fillStyle = th.top; ctx.fillRect(x, y, TS, 4); ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.fillRect(x, y + 4, TS, 1); } ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.fillRect(x + 3 + (c * 7 + r * 3) % 9, y + 7, 2, 2);
        if (r < ROWS - 1 && G.map[r + 1][c] === 0) { ctx.fillStyle = th.dirt2; const d = 3 + (c * 5) % 5; ctx.fillRect(x + 2, y + TS, 5, d); ctx.fillRect(x + 9, y + TS, 4, d - 2); ctx.fillStyle = "#2b8a3e"; ctx.fillRect(x + 7, y + TS, 1, 6 + (c * 3) % 6); } }   /* the underside of a floating island: roots and clumps */
      else if (t === 11) { ctx.fillStyle = (c + r) % 2 ? "#3a2f28" : "#332922"; ctx.fillRect(x, y, TS, TS); ctx.fillStyle = "rgba(255,255,255,.06)"; ctx.fillRect(x + (c * 5 + r * 3) % 11, y + 4, 4, 2);
        if (r < ROWS - 1 && G.map[r + 1][c] !== 11) { ctx.fillStyle = "#3a2f28"; for (let k = 0; k < 4; k++) { const h2 = 2 + ((c * 3 + k * 7) % 4); ctx.beginPath(); ctx.moveTo(x + k * 4, y + TS); ctx.lineTo(x + k * 4 + 2, y + TS + h2); ctx.lineTo(x + k * 4 + 4, y + TS); ctx.fill(); } ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(x, y + TS - 2, TS, 2); } }
      else if (t === 10) { const ice = G.biome.ice; ctx.fillStyle = "#1b1b2f"; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x + k * 5 + 0.5, y); ctx.lineTo(x + k * 5 + 3, y + 13); ctx.lineTo(x + k * 5 + 5.5, y); ctx.fill(); }
        ctx.fillStyle = ice ? "#dff4ff" : G.biome.lava ? "#ffa94d" : "#ced4da"; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x + k * 5 + 1.5, y); ctx.lineTo(x + k * 5 + 3, y + 10); ctx.lineTo(x + k * 5 + 4.5, y); ctx.fill(); } }
      else if (t === 2) { ctx.fillStyle = th.block; ctx.fillRect(x, y, TS, TS); ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fillRect(x, y, TS, 2); ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.fillRect(x, y + TS - 2, TS, 2); ctx.fillRect(x + 7, y + 2, 2, TS - 4); }
      else if (t === 5) { ctx.fillStyle = (c + r) % 2 ? th.dirt : th.dirt2; ctx.fillRect(x, y, TS, TS); ctx.fillStyle = th.top; ctx.fillRect(x, y, TS, 2); ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x + 1, y + 1, TS - 2, 6); ctx.fillStyle = "#ff6b6b"; ctx.fillRect(x + 2, y + 2, TS - 4, 4); ctx.fillStyle = "#ced4da"; for (let k = 0; k < 3; k++) ctx.fillRect(x + 3 + k * 4, y + 6, 2, 4); }
      else if (t === 6) { const key = c + "," + r; if (!(G.broken && G.broken[key])) { const sh = G.crumbT && G.crumbT[key] > 8 ? Math.round((Math.random() - .5) * 2) : 0; ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x + sh, y, TS, 7); ctx.fillStyle = "#b08050"; ctx.fillRect(x + 1 + sh, y + 1, TS - 2, 5); ctx.fillStyle = "#7a5230"; ctx.fillRect(x + 5 + sh, y + 1, 1, 5); ctx.fillRect(x + 10 + sh, y + 3, 1, 3); ctx.fillStyle = "#5a3a22"; ctx.fillRect(x + 3, y + 7, 2, 5); ctx.fillRect(x + 11, y + 7, 2, 5); } }
      else if (t === 7) { ctx.fillStyle = "#9fd8ff"; ctx.fillRect(x, y, TS, TS); ctx.fillStyle = "#e7f8ff"; ctx.fillRect(x, y, TS, 3); ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillRect(x + 3 + (c % 3) * 3, y + 5, 4, 1); ctx.fillStyle = "#5fa8d8"; ctx.fillRect(x, y + TS - 2, TS, 2); }
      else if (t === 8 || t === 9) { ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x, y, TS, TS); ctx.fillStyle = "#495057"; ctx.fillRect(x, y + 1, TS, 6); ctx.fillStyle = "#ffd43b";
        const sh = ((S.t * (t === 9 ? 1 : -1)) % 8 + 8) % 8; for (let k = -8; k < TS; k += 8) { const xx = x + k + sh; if (xx >= x && xx < x + TS - 3) { if (t === 9) { ctx.fillRect(xx, y + 2, 2, 1); ctx.fillRect(xx + 1, y + 3, 2, 1); ctx.fillRect(xx, y + 4, 2, 1); } else { ctx.fillRect(xx + 1, y + 2, 2, 1); ctx.fillRect(xx, y + 3, 2, 1); ctx.fillRect(xx + 1, y + 4, 2, 1); } } }
        ctx.fillStyle = "#868e96"; ctx.fillRect(x, y + 8, TS, TS - 8); ctx.fillStyle = "#343a40"; ctx.fillRect(x + 3, y + 10, 3, 3); ctx.fillRect(x + 10, y + 10, 3, 3); }
      else if (t === 3 && G.biome.lava) { const f = (S.t / 6 + c) % 2 < 1; ctx.fillStyle = "#c92a2a"; ctx.fillRect(x, y + 6, TS, TS - 6); ctx.fillStyle = f ? "#ff922b" : "#ffd43b"; ctx.fillRect(x, y + 6, TS, 3); ctx.fillRect(x + (c * 5) % 12, y + 3 + (f ? 0 : 1), 3, 3); }
      else if (t === 3 && G.biome.bg === "jungle") { ctx.fillStyle = "#2b8a3e"; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x + k * 4, y + TS); ctx.lineTo(x + k * 4 + 2, y + 5); ctx.lineTo(x + k * 4 + 4, y + TS); ctx.fill(); } ctx.fillStyle = "#c92a2a"; ctx.fillRect(x + 1, y + 7, 2, 2); ctx.fillRect(x + 9, y + 6, 2, 2); }
      else if (t === 3) { ctx.fillStyle = "#d3d9e3"; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x + k * 4, y + TS); ctx.lineTo(x + k * 4 + 2, y + 6); ctx.lineTo(x + k * 4 + 4, y + TS); ctx.fill(); } }
    }
    if (G.biome.lava) for (let c = c0; c <= c1 && c < G.cols; c++) if (!G.map[ROWS - 1][c]) { const x = c * TS + ox, f = Math.sin(S.t / 10 + c) * 2;     /* lava at the bottom of every pit */
      ctx.fillStyle = "#c92a2a"; ctx.fillRect(x, (ROWS - 2) * TS + 4 + f, TS, 2 * TS); ctx.fillStyle = "#ff922b"; ctx.fillRect(x, (ROWS - 2) * TS + 4 + f, TS, 4); ctx.fillStyle = "#ffe066"; ctx.fillRect(x + (c * 7) % 12, (ROWS - 2) * TS + 5 + f, 3, 2); }
    for (const e of S.ents) {
      if (!e.alive) continue; const x = Math.round(e.x) + ox, y = Math.round(e.y);
      if (x < -40 || x > VW + 40) continue;
      if (e.t === "jet") { ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x + 2, y - 4, TS - 4, 4); ctx.fillStyle = e.warn || e.on ? "#ff6b6b" : "#868e96"; ctx.fillRect(x + 3, y - 3, TS - 6, 2);
        if (e.warn && S.t % 6 < 3) { ctx.fillStyle = "#ffa94d"; ctx.fillRect(x + 6, y - 8, 4, 4); }
        if (e.on) { const h = 3 * TS, fl = S.t % 4 < 2; ctx.fillStyle = "#e8590c"; ctx.fillRect(x + 2, y - h, TS - 4, h - 4); ctx.fillStyle = fl ? "#ffd43b" : "#ffa94d"; ctx.fillRect(x + 4, y - h + 6, TS - 8, h - 10); ctx.fillStyle = "#fff3bf"; ctx.fillRect(x + 6, y - h + 14, 4, h - 20); }
        continue; }
      if (e.t === "icicle") { const sh = e.st && e.st < 30 ? Math.round((Math.random() - .5) * 2) : 0;
        if (e.rock) { ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x - 5 + sh, y - 1, 10, 11); ctx.fillStyle = "#8c6a4a"; ctx.fillRect(x - 4 + sh, y, 8, 9); ctx.fillStyle = "#b08a64"; ctx.fillRect(x - 3 + sh, y + 1, 3, 2); }
        else { ctx.fillStyle = "#1b1b2f"; ctx.beginPath(); ctx.moveTo(x - 5 + sh, y - 1); ctx.lineTo(x + 5 + sh, y - 1); ctx.lineTo(x + sh, y + 14); ctx.fill(); ctx.fillStyle = "#dff4ff"; ctx.beginPath(); ctx.moveTo(x - 4 + sh, y); ctx.lineTo(x + 4 + sh, y); ctx.lineTo(x + sh, y + 12); ctx.fill(); }
        if (!e.st) { ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.fillRect(x - 1, 0, 2, y); }
        continue; }
      if (e.t === "boulder") { ctx.save(); ctx.translate(x + 7, y + 7); ctx.rotate(e.spin || 0); ctx.fillStyle = "#1b1b2f"; ctx.beginPath(); ctx.arc(0, 0, 8, 0, 7); ctx.fill(); ctx.fillStyle = "#a07a5a"; ctx.beginPath(); ctx.arc(0, 0, 7, 0, 7); ctx.fill(); ctx.fillStyle = "#7a5a3e"; ctx.fillRect(-4, -2, 3, 3); ctx.fillRect(1, 2, 3, 2); ctx.fillRect(2, -5, 2, 2); ctx.restore(); continue; }
      if (e.t === "crusher") { const sh = e.warn ? Math.round((Math.random() - .5) * 2) : 0, top = e.y0 - 2;
        ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x + 12 + sh, top, 8, y - top + 1); ctx.fillStyle = "#868e96"; ctx.fillRect(x + 13 + sh, top, 6, y - top);
        ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x - 1 + sh, y - 1, 2 * TS + 2, 16); ctx.fillStyle = "#5c5f66"; ctx.fillRect(x + sh, y, 2 * TS, 14);
        ctx.fillStyle = "#ffd43b"; for (let k = 0; k < 4; k++) ctx.fillRect(x + 2 + k * 8 + sh, y + 9, 4, 4); ctx.fillStyle = "#1b1b2f"; for (let k = 0; k < 4; k++) ctx.fillRect(x + 6 + k * 8 + sh, y + 9, 4, 4);
        ctx.fillStyle = e.warn && S.t % 8 < 4 ? "#ff6b6b" : "#adb5bd"; ctx.fillRect(x + 6 + sh, y + 3, 4, 3); ctx.fillRect(x + 22 + sh, y + 3, 4, 3);
        if (e.warn && S.t % 6 < 3) { ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(x + 4, e.y1 + 12, 24, 2); }
        continue; }
      if (e.t === "lantern") { ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x - 1, y - 12, 2, 12); ctx.fillRect(x - 4, y, 8, 9); ctx.fillStyle = S.t % 20 < 10 ? "#ffd43b" : "#ffe066"; ctx.fillRect(x - 3, y + 1, 6, 7); continue; }
      if (e.t === "mover") { const w2 = e.wd; ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x - 1, y - 1, w2 + 2, 9); ctx.fillStyle = th.block; ctx.fillRect(x, y, w2, 7); ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(x, y, w2, 2); ctx.fillStyle = "#ffd43b"; for (let k = 4; k < w2 - 4; k += 8) ctx.fillRect(x + k, y + 3, 4, 2); continue; }
      if (e.t === "coin") { const w = 2 + Math.abs(Math.round(3 * Math.sin(S.t / 8 + e.i))); ctx.fillStyle = "#ffd43b"; ctx.fillRect(x + 4 - w, y, w * 2, 8); ctx.fillStyle = "#e67700"; ctx.fillRect(x + 4 - w, y + 7, w * 2, 1); }
      else if (e.t === "walker") { const f = Math.floor(S.t / 8) % 2; ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x - 1, y - 1, 14, 10); ctx.fillStyle = "#8a6a4a"; ctx.fillRect(x, y, 12, 8); ctx.fillStyle = "#b08a62"; ctx.fillRect(x + 1, y, 10, 2); ctx.fillStyle = "#fff"; ctx.fillRect(x + (e.vx < 0 ? 2 : 7), y + 3, 3, 3); ctx.fillStyle = "#e03131"; ctx.fillRect(x + (e.vx < 0 ? 3 : 8), y + 4, 1, 1); ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x + 1 + f * 2, y + 8, 3, 2); ctx.fillRect(x + 8 - f * 2, y + 8, 3, 2); }
      else if (e.t === "hopper") { const sq = e.air ? 0 : Math.max(0, 3 - Math.floor((70 - (e.st || 0)) / 8)); ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x - 1, y - 1 + sq, 14, 11 - sq); ctx.fillStyle = "#2f9e44"; ctx.fillRect(x, y + sq, 12, 9 - sq); ctx.fillStyle = "#8ce99a"; ctx.fillRect(x + 1, y + sq, 10, 2); ctx.fillStyle = "#fff"; ctx.fillRect(x + 2, y + 2 + sq, 3, 3); ctx.fillRect(x + 7, y + 2 + sq, 3, 3); ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x + 3, y + 3 + sq, 1, 1); ctx.fillRect(x + 8, y + 3 + sq, 1, 1); ctx.fillRect(x, y + 9, 4, 1); ctx.fillRect(x + 8, y + 9, 4, 1); }
      else if (e.t === "roller") { const a = e.spin || 0; ctx.fillStyle = "#1b1b2f"; ctx.beginPath(); ctx.arc(x + 6, y + 5, 6.5, 0, 7); ctx.fill(); ctx.fillStyle = "#868e96"; ctx.beginPath(); ctx.arc(x + 6, y + 5, 5, 0, 7); ctx.fill(); ctx.fillStyle = "#e9ecef"; for (let i = 0; i < 6; i++) { const an = a + i * Math.PI / 3; ctx.fillRect(Math.round(x + 6 + Math.cos(an) * 7) - 1, Math.round(y + 5 + Math.sin(an) * 7) - 1, 2, 2); } ctx.fillStyle = "#e03131"; ctx.fillRect(x + 5, y + 4, 2, 2); }
      else if (e.t === "swooper") { const f = S.t % 10 < 5, dive = e.mode === "dive"; ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x + 2, y + 2, 9, 6); ctx.fillStyle = "#5f3dc4"; ctx.fillRect(x + 3, y + 3, 7, 4); ctx.fillStyle = "#b197fc"; if (dive) { ctx.fillRect(x, y, 3, 3); ctx.fillRect(x + 10, y, 3, 3); } else { ctx.fillRect(x - 3, f ? y : y + 4, 5, 2); ctx.fillRect(x + 11, f ? y : y + 4, 5, 2); } ctx.fillStyle = "#ffd43b"; ctx.fillRect(x + 5, y + 7, 3, 2); ctx.fillStyle = "#fff"; ctx.fillRect(x + 4, y + 4, 1, 1); ctx.fillRect(x + 8, y + 4, 1, 1); }
      else if (e.t === "chest") { const open = e.opened === "open", locked = e.opened === "locked", bob = e.opened ? 0 : Math.round(Math.sin(S.t / 10)); ctx.fillStyle = `rgba(255,212,59,${e.opened ? 0 : 0.3 + 0.2 * Math.sin(S.t / 7)})`; ctx.fillRect(x - 3, y - 4 + bob, 20, 18); ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x - 1, y - 1 + bob, 16, 13); ctx.fillStyle = locked ? "#495057" : "#a0522d"; ctx.fillRect(x, y + 4 + bob, 14, 7); ctx.fillStyle = locked ? "#6c757d" : "#c97a3e"; ctx.fillRect(x, open ? y - 4 : y + bob, 14, 4); ctx.fillStyle = "#ffd43b"; ctx.fillRect(x + 6, y + 3 + bob, 2, 3); if (open) { ctx.fillStyle = "#fff3bf"; ctx.fillRect(x + 3, y + 1, 8, 3); } if (!e.opened && Math.abs(S.P.x - e.x) < 60) txt(ctx, e.boss ? "POWER CRATE!" : "TREASURE!", x + 7, y - 10, 7, "#ffd43b"); }
      else if (e.t === "drone") { const f = S.t % 6 < 3; ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x - 1, y + 2, 14, 7); ctx.fillStyle = "#c92a2a"; ctx.fillRect(x, y + 3, 12, 5); ctx.fillStyle = "#ffec99"; ctx.fillRect(x + 5, y + 4, 2, 2); ctx.fillStyle = "#adb5bd"; ctx.fillRect(f ? x - 2 : x, y, f ? 6 : 3, 1); ctx.fillRect(f ? x + 8 : x + 10, y, f ? 6 : 3, 1); ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x + 1, y + 1, 1, 2); ctx.fillRect(x + 10, y + 1, 1, 2); }
      else if (e.t === "heart") { ctx.fillStyle = "#ff6b6b"; ctx.fillRect(x + 1, y + 2, 3, 3); ctx.fillRect(x + 6, y + 2, 3, 3); ctx.fillRect(x, y + 3, 10, 3); ctx.fillRect(x + 2, y + 6, 6, 2); ctx.fillRect(x + 4, y + 8, 2, 1); }
      else if (e.t === "ammo") { if (e.high) { ctx.fillStyle = "rgba(177,151,252,.35)"; ctx.fillRect(x - 5, y - 5, 17, 21); }
        const b = Math.round(2 * Math.sin(S.t / 9 + e.i)), gl = 0.35 + 0.25 * Math.sin(S.t / 6 + e.i); ctx.fillStyle = `rgba(255,212,59,${gl})`; ctx.fillRect(x - 3, y - 3 + b, 13, 17); ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x, y - 1 + b, 7, 12); ctx.fillStyle = "#e8a33d"; ctx.fillRect(x + 1, y + 4 + b, 5, 6); ctx.fillStyle = "#ffd43b"; ctx.fillRect(x + 1, y + 4 + b, 2, 6); ctx.fillStyle = "#adb5bd"; ctx.fillRect(x + 2, y + b, 3, 4); ctx.fillStyle = "#e9ecef"; ctx.fillRect(x + 2, y + b, 1, 3); }
      else if (e.t === "sign") { const n = S.ents.find(q => q.t === "nest" && q.id === e.nest), left = n && !n.sentries.gate ? foesLeft(n.sentries) : 0; ctx.fillStyle = "#5a3a22"; ctx.fillRect(x + 10, y - 20, 3, 20); ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x - 15, y - 44, 54, 25); ctx.fillStyle = left ? "#ffd43b" : "#8ce99a"; ctx.fillRect(x - 14, y - 43, 52, 23); txt(ctx, left ? "SNIPER NEST" : "GATE OPEN", x + 12, y - 34, 7, "#1b1b2f"); if (left) txt(ctx, `${left} TO KNOCK OUT`, x + 12, y - 24, 7, "#c92a2a"); }
      else if (e.t === "crate") { ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x - 1, y - 1, 14, 14); ctx.fillStyle = "#c97a3e"; ctx.fillRect(x, y, 12, 12); ctx.fillStyle = "#ffd43b"; ctx.fillRect(x + 3, y + 4, 6, 4); }
      else if (e.t === "check") { ctx.fillStyle = "#5a3a22"; ctx.fillRect(x, y - 30, 2, 30); ctx.fillStyle = e.on ? "#40c057" : "#adb5bd"; ctx.fillRect(x + 2, y - 30, 12, 8); }
      else if (e.t === "gate") { if (!S.G.gateOpen[e.col]) { ctx.fillStyle = "#495057"; ctx.fillRect(x - 2, 0, 20, 6); ctx.fillRect(x - 2, y - 4, 20, 4); for (let k = 0; k < 3; k++) { ctx.fillStyle = (S.t + k * 5) % 14 < 7 ? "#ff3b3b" : "#ff8787"; ctx.fillRect(x + 2 + k * 5, 6, 2, y - 10); } } else { ctx.fillStyle = "#495057"; ctx.fillRect(x - 2, y - 4, 20, 4); } }
      else if (e.t === "goal") { ctx.fillStyle = "#e9ecef"; ctx.fillRect(x, y - 64, 3, 64); const wv = Math.round(2 * Math.sin(S.t / 6)); ctx.fillStyle = "#ff7a29"; ctx.fillRect(x + 3, y - 64 + wv, 20, 12); ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x + 10, y - 60 + wv, 6, 4); }
      else if (e.t === "nest") {
        const clear = e.sentries.gate || !!e.sentries.card;
        ctx.fillStyle = "#5a3a22"; ctx.fillRect(x - 10, y - 34, 3, 34); ctx.fillRect(x + 9, y - 34, 3, 34); ctx.fillStyle = "#7a4a2a"; ctx.fillRect(x - 12, y - 36, 26, 5); ctx.fillStyle = e.boss ? "#e03131" : clear ? "#40c057" : "#ffd43b"; ctx.fillRect(x - 6, y - 46, 14, 9);
        ctx.fillStyle = "#1b1b2f"; ctx.fillRect(x - 2, y - 44, 6, 2);
        if (Math.abs(S.P.x - e.x) < 22 && !clear) { ctx.fillStyle = "rgba(0,0,0,.65)"; ctx.fillRect(x - 46, y - 64, 94, 13); txt(ctx, "▼ / E: use the scope", x + 1, y - 54, 8, "#fff"); }
      }
    }
    if (S.arena) { drawArena(ctx, ox); drawBoss(ctx, ox); }
    for (const sh of S.shells) { const x = sh.x + ox; ctx.fillStyle = sh.d % 10 < 5 ? "#ff3b3b" : "#ffd43b"; ctx.fillRect(x - 8, sh.y - 2, 16, 2); ctx.fillRect(x - 1, sh.y - 10, 2, 8); }
    for (const b of S.bolts) { ctx.fillStyle = "#9fe7ff"; ctx.fillRect(Math.round(b.x) + ox, Math.round(b.y), 6, 2); }
    if (S.critter) drawCritter(ctx, S.critter, ox);
    drawAir(ctx, ox);
    const P = S.P;
    if (!(P.inv > 0 && S.t % 6 < 3)) {
      const legs = !P.ground ? "jump" : Math.abs(P.vx) > 0.3 ? (Math.floor(S.t / 6) % 2 ? "run1" : "run2") : "idle";
      const img = sprite("hero-" + legs, HERO.concat(LEGS[legs]), P.face < 0);
      ctx.drawImage(img, Math.round(P.x) + ox - 1, Math.round(P.y) - 2);
      if (S.shield) { ctx.strokeStyle = "rgba(159,231,255,.8)"; ctx.strokeRect(Math.round(P.x) + ox - 3, Math.round(P.y) - 4, 16, 20); }
    }
    S.parts.forEach(p => { ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x) + ox, Math.round(p.y), 2, 2); });
    drawWeather(ctx, G, ox);
    ctx.restore();
    S.camOx = ox; hud(); if (S.boss) bossBar(ctx); messages();
  }
  function txt(ctx, s, x, y, size = 10, c = "#fff", align = "center") { ctx.font = `bold ${size}px "Courier New", monospace`; ctx.textAlign = align; ctx.fillStyle = "#1b1b2f"; ctx.fillText(s, x + 1, y + 1); ctx.fillStyle = c; ctx.fillText(s, x, y); }
  const need0 = () => S.ents.some(e => e.t === "nest" && !e.boss && e.x > S.P.x - 40 && e.x - S.P.x < 22 * TS && !e.sentries.gate);
  function hud() {
    const ctx = S.ctx; ctx.fillStyle = "rgba(10,12,30,.55)"; ctx.fillRect(0, 0, VW, 18);
    for (let i = 0; i < Math.ceil(S.hearts); i++) { const x = 6 + i * 12, f = Math.min(1, S.hearts - i);   /* a heart can be part gone (quarter hearts at the nests) */
      for (const [c, w] of [["#5c3b44", 10], ["#ff6b6b", Math.round(10 * f)]]) { ctx.save(); ctx.beginPath(); ctx.rect(x, 0, w, 18); ctx.clip(); ctx.fillStyle = c; ctx.fillRect(x + 1, 5, 3, 3); ctx.fillRect(x + 5, 5, 3, 3); ctx.fillRect(x, 6, 9, 3); ctx.fillRect(x + 2, 9, 5, 2); ctx.fillRect(x + 4, 11, 1, 1); ctx.restore(); } }
    let x = 6 + Math.max(S.hearts, 1) * 12 + 6;
    if (S.shield) { txt(ctx, "◆SHIELD", x, 13, 9, "#9fe7ff", "left"); x += 56; }
    txt(ctx, `BLASTER ${S.ammo}`, x, 13, 9, "#9fe7ff", "left"); x += 76;
    if (S.flash > 0) { S.flash--; ctx.fillStyle = `rgba(255,212,59,${S.flash / 60})`; ctx.fillRect(x - 4, 1, need0() ? 118 : 74, 16); }
    const near = S.ents.find(e => e.t === "nest" && !e.boss && e.x > S.P.x - 40 && e.x - S.P.x < 22 * TS && !e.sentries.gate), need = near ? foesLeft(near.sentries) : 0;
    txt(ctx, `SNIPER ${S.rounds}${need ? ` · NEED ${need}` : ""}`, x, 13, 9, need && S.rounds < need ? "#ff8787" : "#ffd43b", "left"); x += need ? 118 : 74;
    if (S.streak % 3) { txt(ctx, "▮".repeat(S.streak % 3) + "▯".repeat(3 - S.streak % 3), x - 4, 13, 9, "#ffa94d", "left"); x += 30; }
    if (S.kit.boots) { txt(ctx, "BOOTS", x, 13, 9, "#b197fc", "left"); x += 44; }
    if (S.kit.steady) { txt(ctx, "STEADY", x, 13, 9, "#8ce99a", "left"); }
    txt(ctx, `● ${S.coins}`, VW - 8, 13, 9, "#ffd43b", "right");
  }
  function messages() { S.msgs.slice(-2).forEach((m, i) => txt(S.ctx, m.t, VW / 2, 44 + i * 16, 11, m.c)); if (!S.scope) { drawCritterWarn(S.ctx); drawAirWarn(S.ctx); } }
  /* test hooks: used only by tools/check_game4.js */
  const hook = {
    ...snipeHook,
    state: () => S && { x: S.P.x, y: S.P.y, hearts: S.hearts, ammo: S.ammo, rounds: S.rounds, coins: S.coins, scope: !!S.scope, sy: S.scope ? S.scope.y : null, over: S.over, cols: S.G.cols, shield: S.shield, check: S.check },
    teleport: (col) => { if (!S) return; const c = Math.max(0, Math.min(S.G.cols - 1, col)); let r = 0; while (r < ROWS && !solidAt(S.G, c, r)) r++; S.P.x = c * TS + 3; S.P.y = r * TS - PH.h; S.P.vx = S.P.vy = 0; },
    gates: () => S ? S.ents.filter(e => e.t === "gate").map(e => ({ col: e.col, nest: e.nest, open: !!S.G.gateOpen[e.col] })) : [],
    setRounds: n => { if (S) S.rounds = n; },
    critter: (k, dir) => { if (!S) return null; if (k === "onHero") { if (S.critter) { S.critter.x = S.P.x + PH.w / 2; S.critter.y = S.P.y + PH.h; S.critter.vy = 0; } return null; } if (k) spawnCritter(k, dir); const c = S.critter; return S.critWarn ? { warn: S.critWarn.k } : c && { k: c.k, x: c.x, y: c.y, dir: c.dir, hit: c.hit }; },
    toChest: () => { if (!S) return false; const c = S.ents.find(e => e.t === "chest" && !e.opened); if (!c) return false; S.P.x = c.x; S.P.y = c.y - 4; S.P.vx = S.P.vy = 0; return true; },
    chests: () => S ? S.ents.filter(e => e.t === "chest").map(e => e.opened || "closed") : [], paused: () => !!(S && S.paused), splats: () => S ? S.splats.length : 0,
    kit: () => S && Object.assign({}, S.kit, { boots: !!S.P.boots, shield: S.shield, hearts: S.hearts, rounds: S.rounds, ammo: S.ammo }),
    ammo: () => S ? S.ents.filter(e => e.t === "ammo" && e.alive).map(e => ({ x: e.x, y: e.y })) : [],
    grab: () => { if (!S) return; const a = S.ents.find(e => e.t === "ammo" && e.alive); if (a) { S.P.x = a.x - 1; S.P.y = a.y - 2; S.P.vx = S.P.vy = 0; } },
    fire: () => { if (S && S.scope) { S.scope.cd = 0; KEYS.fireP = true; } else if (S) KEYS.fireP = true; },
    key: (k, down) => { if (S && S.scope && cardUp(S.scope)) { if (down && k === "jump") S.anyKey = true; if (!down) KEYS[k] = false; return; } KEYS[k] = down; if (down) KEYS[k + "P"] = true; },
    tap: () => { if (S && S.scope && cardUp(S.scope)) S.anyKey = true; },
    /* the boss */
    toArena: () => { if (!S) return false; const a = S.ents.find(e => e.t === "arena"); if (!a) return false; S.P.x = a.x + 4 * TS; S.P.y = a.y - PH.h; S.P.vx = S.P.vy = 0; return true; },
    boss: () => S && S.boss && { hp: S.boss.hp, max: S.boss.max, phase: S.boss.phase, state: S.boss.state, core: S.boss.core, ball: S.boss.ball, x: S.boss.x, name: S.boss.info.name, waves: S.waves.length, orbs: S.orbs.length },
    /* the new platform pieces */
    pieces: () => S && { movers: S.ents.filter(e => e.t === "mover").map(e => ({ x: e.x, y: e.y, wd: e.wd, vert: !!e.vert })), crushers: S.ents.filter(e => e.t === "crusher").map(e => ({ x: e.x, y0: e.y0, y1: e.y1 })), springs: (() => { const o = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < S.G.cols; c++) if (S.G.map[r][c] === 5) o.push([c, r]); return o; })(), crumbles: (() => { const o = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < S.G.cols; c++) if (S.G.map[r][c] === 6) o.push([c, r, !!(S.G.broken && S.G.broken[c + "," + r])]); return o; })() },
    place: (x, y) => { if (!S) return; S.P.x = x; S.P.y = y; S.P.vx = S.P.vy = 0; S.P.onMover = null; },
    bossDo: st => { if (S && S.boss) { S.boss.state = st; S.boss.st = 0; } },
    bossHp: n => { if (S && S.boss) S.boss.hp = n; },
    stompBoss: () => { if (!S || !S.boss) return; const B = S.boss, b = bossBox(B); S.P.x = B.x + BW / 2 - PH.w / 2; S.P.y = b.top - PH.h - 4; S.P.vy = 2; S.P.vx = 0; },
    shootCore: () => { if (!S || !S.boss) return; const B = S.boss, b = bossBox(B); S.P.x = B.x - 40; S.P.face = 1; S.P.cd = 0; S.ammo = Math.max(S.ammo, 1); S.bolts.push({ x: B.x - 6, y: b.kneel ? S.arena.floor - 20 : S.arena.floor - 56, vx: 5, d: 20 }); },
    air: k => { if (!S) return null; if (k) { spawnAir(k); S.air.t = 79; } return S.air && { k: S.air.k, t: S.air.t, state: S.air.state, x: S.air.x, sx: S.air.sx, drops: S.air.drops, bombs: (S.bombs || []).length }; },
    airTimer: () => S && S.airT, bombs: () => S ? (S.bombs || []).map(b => ({ x: b.x, y: b.y })) : [],
    hurt: () => S && hurt("test"), win: () => S && end(true), lose: () => { if (S) { S.hearts = 1; S.shield = 0; S.P.inv = 0; hurt("test"); } }
  };
  /* ---------------- the title screen (all our own pixel art, drawn in code) ----------------
     A sunset canyon scrolls past; the hero runs and leaps over spiky rollers grabbing gold bullets; a giant golem
     watches from the far ridge with a glowing eye, lit by lightning; the RIDGE RUNNER letters slam in one by one. */
  const FONT = { R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"], I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
    D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"], G: ["01111", "10000", "10000", "10111", "10001", "10001", "01111"],
    E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"], U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"] };
  let T = null;
  function title(opts) {
    titleStop();
    const cv = opts.canvas, ctx = cv.getContext("2d"); cv.width = VW; cv.height = VH; ctx.imageSmoothingEnabled = false;
    T = { ctx, t: 0, cam: 0, P: { y: 0, vy: 0, ground: true }, rollers: [], bullets: [], sparks: [], got: 0, shake: 0, flash: 0, bolt: 0, raf: 0, sound: opts.sound, go: 0, onGo: opts.onGo };
    const words = [["RIDGE", 34], ["RUNNER", 96]], B = 7;
    T.letters = []; let k = 0;
    for (const [w, y] of words) { const wd = w.length * (5 * B + B) - B; w.split("").forEach((c, i) => T.letters.push({ c, x: Math.round((VW - wd) / 2) + i * (6 * B), y, at: 20 + k++ * 9 })); }
    T.B = B;
    let last = performance.now(), acc = 0;
    const loop = now => { acc += Math.min(100, now - last); last = now; while (acc >= 1000 / 60 && T) { titleTick(); acc -= 1000 / 60; } if (!T) return; titleDraw(); T.raf = requestAnimationFrame(loop); };   /* starting the game can close the title in the middle of a frame */
    T.raf = requestAnimationFrame(loop);
  }
  function titleStop() { if (T) cancelAnimationFrame(T.raf); T = null; }
  function titleBeep(f, d, type = "square", v = 0.05, delay = 0) {
    if (!T || !T.sound) return;
    try { const A = T.ac || (T.ac = new (window.AudioContext || window.webkitAudioContext)()); const o = A.createOscillator(), g = A.createGain(), t0 = A.currentTime + delay; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d); o.connect(g); g.connect(A.destination); o.start(t0); o.stop(t0 + d + 0.02); } catch (e) {}
  }
  /* press start: a rising fanfare, a white flash, then the map */
  function titleGo() {
    if (!T || T.go) return; T.go = 1; T.shake = 10;
    [523, 659, 784, 1047].forEach((f, i) => titleBeep(f, .16, "square", .05, i * 0.09)); titleBeep(1568, .5, "triangle", .06, 0.38);
  }
  const GROUND = 232;
  function titleTick() {
    const S2 = T; S2.t++; const t = S2.t;
    S2.cam += 2.2;
    if (S2.shake > 0) S2.shake--; if (S2.flash > 0) S2.flash--;
    /* the letters slam in: a thud and sparks as each one lands */
    for (const L of S2.letters) if (t === L.at + 14) { S2.shake = Math.max(S2.shake, 5); for (let i = 0; i < 10; i++) S2.sparks.push({ x: L.x + Math.random() * 35, y: L.y + 49, vx: (Math.random() - .5) * 3, vy: -Math.random() * 3, d: 30, c: i % 2 ? "#ffd43b" : "#fff" }); }
    if (t === S2.letters[S2.letters.length - 1].at + 30) { S2.flash = 16; S2.shake = 14; }
    /* lightning now and then: the golem on the ridge lights up */
    if (t > 120 && t % 260 === 0) { S2.bolt = 18; S2.flash = Math.max(S2.flash, 8); }
    if (S2.bolt > 0) S2.bolt--;
    /* the hero: a jump whenever a roller comes close */
    const P = S2.P, hx = 120;
    if (t % 90 === 30) S2.rollers.push({ x: VW + 20, spin: 0 });
    if (t % 40 === 10) S2.bullets.push({ x: VW + 10, y: GROUND - 40 - (t % 80 ? 0 : 26), alive: true });
    for (const r of S2.rollers) { r.x -= 3.4; r.spin -= 0.3; }
    S2.rollers = S2.rollers.filter(r => r.x > -30);
    for (const b of S2.bullets) b.x -= 2.2;
    S2.bullets = S2.bullets.filter(b => b.x > -20);
    if (P.ground && S2.rollers.some(r => r.x - hx > 6 && r.x - hx < 40)) { P.vy = -6.6; P.ground = false; }
    if (!P.ground) { P.vy += 0.32; P.y += P.vy; if (P.y >= 0) { P.y = 0; P.vy = 0; P.ground = true; } }
    for (const b of S2.bullets) if (b.alive && Math.abs(b.x - (hx + 5)) < 9 && Math.abs(b.y - (GROUND - 14 + P.y + 6)) < 14) { b.alive = false; S2.got++; for (let i = 0; i < 6; i++) S2.sparks.push({ x: b.x, y: b.y, vx: (Math.random() - .5) * 3, vy: -Math.random() * 2.5, d: 24, c: "#ffd43b" }); }
    S2.sparks.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.d--; }); S2.sparks = S2.sparks.filter(p => p.d > 0);
    if (S2.go && ++S2.go > 46) { const cb = S2.onGo; titleStop(); cb && cb(); }
  }
  function letter(ctx, L, B, y, t) {
    const g = FONT[L.c];
    g.forEach((row, r) => [...row].forEach((on, c) => { if (on !== "1") return; ctx.fillStyle = "#3b1d08"; ctx.fillRect(L.x + c * B + 4, y + r * B + 4, B, B); }));        /* the deep shadow */
    g.forEach((row, r) => [...row].forEach((on, c) => { if (on !== "1") return; ctx.fillStyle = "#1b1b2f"; ctx.fillRect(L.x + c * B - 1, y + r * B - 1, B + 2, B + 2); }));  /* the outline */
    g.forEach((row, r) => [...row].forEach((on, c) => {
      if (on !== "1") return; const x = L.x + c * B, yy = y + r * B;
      ctx.fillStyle = ["#fff3bf", "#ffe066", "#ffd43b", "#fcc419", "#fab005", "#f59f00", "#e67700"][r]; ctx.fillRect(x, yy, B, B);
      ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.fillRect(x, yy, B, 1); ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.fillRect(x, yy + B - 1, B, 1);
      const sw = (t * 3) % 420 - 60; if (Math.abs(x + yy * 0.6 - sw) < 9) { ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.fillRect(x, yy, B, B); }   /* a shine sweeps across */
    }));
  }
  function titleDraw() {
    const { ctx, t } = T;
    ctx.save(); if (T.shake) ctx.translate(Math.round((Math.random() - .5) * T.shake), Math.round((Math.random() - .5) * T.shake));
    /* sky: a sunset with stars coming out */
    const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, "#1b1440"); g.addColorStop(0.45, "#6b2f6b"); g.addColorStop(0.75, "#f0743a"); g.addColorStop(1, "#ffc36b");
    ctx.fillStyle = g; ctx.fillRect(-10, -10, VW + 20, VH + 20);
    for (let i = 0; i < 46; i++) { const x = (i * 97 + 13) % VW, y = (i * 53) % 110, tw = Math.sin(t / 14 + i) > 0.6; ctx.fillStyle = tw ? "#fff" : "rgba(255,255,255,.5)"; ctx.fillRect(x, y, tw ? 2 : 1, tw ? 2 : 1); }
    ctx.fillStyle = "rgba(255,214,120,.35)"; ctx.beginPath(); ctx.arc(70, 176, 46, 0, 7); ctx.fill(); ctx.fillStyle = "#ffd8a8"; ctx.beginPath(); ctx.arc(70, 176, 32, 0, 7); ctx.fill();
    for (let i = 0; i < 4; i++) { ctx.fillStyle = "#f0743a"; ctx.fillRect(30, 168 + i * 8, 80, 2); }
    const hills = (col, par, h, amp, f) => { ctx.fillStyle = col; for (let x = 0; x < VW; x += 3) { const wx = x + T.cam * par; const y = h + Math.round(amp * Math.sin(wx / f) + amp * 0.5 * Math.sin(wx / (f * 0.37))); ctx.fillRect(x, y, 3, VH - y); } };
    hills("#4a2552", 0.15, 150, 22, 80);
    /* the giant on the far ridge: a dark golem whose eye glows; lightning shows it for a moment */
    { const bx = 428, by = 204, lit = T.bolt > 0, c = lit ? "#7a64a0" : "#2b1638", d = lit ? "#5a4680" : "#211030", e = 0.6 + 0.4 * Math.sin(t / 10), sway = Math.round(2 * Math.sin(t / 40));
      const R = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(bx + x, by + y + (y < -40 ? sway : 0), w, h); };
      R(-30, -44, 24, 44, d); R(6, -44, 24, 44, d);                                   /* legs */
      R(-44, -120, 88, 80, c); R(-44, -120, 88, 8, lit ? "#9775fa" : "#3a2050");     /* torso */
      R(-64, -128, 30, 24, d); R(34, -128, 30, 24, d);                                 /* shoulders */
      R(-62, -106, 18, 62, c); R(44, -106, 18, 62, c); R(-66, -48, 26, 20, d); R(40, -48, 26, 20, d);   /* arms and fists */
      R(-24, -160, 48, 40, c); R(-24, -160, 48, 8, d);                                 /* head */
      R(-32, -176, 8, 22, d); R(-38, -184, 8, 12, d); R(24, -176, 8, 22, d); R(30, -184, 8, 12, d);   /* horns */
      ctx.fillStyle = `rgba(255,${120 + 80 * e | 0},60,${0.22 * e})`; ctx.beginPath(); ctx.ellipse(bx, by - 142 + sway, 26, 9, 0, 0, 7); ctx.fill();
      R(-17, -146, 34, 8, "#1b1b2f"); R(-15, -145, 30, 6, `rgb(255,${180 + 60 * e | 0},80)`);   /* the visor eye */
      ctx.fillStyle = `rgba(255,146,43,${0.25 * e})`; ctx.beginPath(); ctx.arc(bx, by - 82 + sway, 20, 0, 7); ctx.fill();
      R(-10, -92, 20, 20, "#1b1b2f"); R(-8, -90, 16, 16, lit ? "#ffd43b" : `rgba(255,146,43,${0.55 + 0.45 * e})`); }  /* the core */
    if (T.bolt > 10) { ctx.strokeStyle = "#fff9db"; ctx.lineWidth = 3; ctx.beginPath(); let x = 300 + (t % 7) * 9, y = 0; ctx.moveTo(x, y); while (y < 120) { x += (Math.random() - .5) * 26; y += 14; ctx.lineTo(x, y); } ctx.stroke(); }
    hills("#2e1a3a", 0.4, 196, 14, 50);
    /* a sniper glint on the ridge */
    if (t % 150 < 20) { const f = 2 + 2 * Math.abs(Math.sin(t / 3)); ctx.fillStyle = "#ff3b3b"; ctx.fillRect(196 - f * 2, 180, f * 4, 2); ctx.fillRect(195, 179 - f * 2, 2, f * 4); }
    /* the ground, scrolling */
    const th = THEMES[0];
    for (let x = -((T.cam * 1) % TS); x < VW; x += TS) for (let y = GROUND; y < VH; y += TS) { const c = Math.floor((x + T.cam) / TS); ctx.fillStyle = (c + y / TS) % 2 ? th.dirt : th.dirt2; ctx.fillRect(Math.round(x), y, TS, TS); }
    ctx.fillStyle = th.top; ctx.fillRect(0, GROUND, VW, 4); ctx.fillStyle = "rgba(0,0,0,.2)"; ctx.fillRect(0, GROUND + 4, VW, 1);
    for (let i = 0; i < 4; i++) { const x = ((i * 140 - T.cam) % 560 + 560) % 560 - 40; ctx.fillStyle = "#2f6b3a"; ctx.fillRect(x, GROUND - 22, 6, 22); ctx.fillRect(x - 6, GROUND - 16, 6, 3); ctx.fillRect(x - 6, GROUND - 16, 3, 8); ctx.fillRect(x + 6, GROUND - 13, 6, 3); ctx.fillRect(x + 9, GROUND - 13, 3, 8); }
    /* gold bullets and spiky rollers */
    for (const b of T.bullets) if (b.alive) { const bb = Math.round(2 * Math.sin(t / 8 + b.x)); ctx.fillStyle = "rgba(255,212,59,.4)"; ctx.fillRect(b.x - 3, b.y - 3 + bb, 13, 17); ctx.fillStyle = "#1b1b2f"; ctx.fillRect(b.x, b.y - 1 + bb, 7, 12); ctx.fillStyle = "#e8a33d"; ctx.fillRect(b.x + 1, b.y + 4 + bb, 5, 6); ctx.fillStyle = "#ffd43b"; ctx.fillRect(b.x + 1, b.y + 4 + bb, 2, 6); ctx.fillStyle = "#e9ecef"; ctx.fillRect(b.x + 2, b.y + bb, 3, 4); }
    for (const r of T.rollers) { const x = r.x, y = GROUND - 11; ctx.fillStyle = "#1b1b2f"; ctx.beginPath(); ctx.arc(x + 6, y + 5, 6.5, 0, 7); ctx.fill(); ctx.fillStyle = "#868e96"; ctx.beginPath(); ctx.arc(x + 6, y + 5, 5, 0, 7); ctx.fill(); ctx.fillStyle = "#e9ecef"; for (let i = 0; i < 6; i++) { const an = r.spin + i * Math.PI / 3; ctx.fillRect(Math.round(x + 6 + Math.cos(an) * 7) - 1, Math.round(y + 5 + Math.sin(an) * 7) - 1, 2, 2); } ctx.fillStyle = "#e03131"; ctx.fillRect(x + 5, y + 4, 2, 2); }
    /* the hero, twice the size, running */
    { const P = T.P, legs = !P.ground ? "jump" : Math.floor(t / 5) % 2 ? "run1" : "run2", img = sprite("hero-" + legs, HERO.concat(LEGS[legs]), false);
      ctx.drawImage(img, 120 - 6, Math.round(GROUND - 32 + P.y), 24, 32);
      if (P.ground && t % 6 < 3) { ctx.fillStyle = "rgba(255,230,180,.6)"; ctx.fillRect(112, GROUND - 3, 4, 3); } }
    T.sparks.forEach(p => { ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); });
    /* the title: each letter drops in and bounces */
    for (const L of T.letters) {
      const dt = t - L.at; if (dt < 0) continue;
      const y = dt < 14 ? L.y - 140 * (1 - dt / 14) ** 2 : dt < 22 ? L.y - Math.round(6 * Math.sin((dt - 14) / 8 * Math.PI)) : L.y + Math.round(1.5 * Math.sin(t / 20 + L.x / 30));
      letter(ctx, L, T.B, y, t);
    }
    const done = t > T.letters[T.letters.length - 1].at + 30;
    if (done) {
      txt(ctx, "ANSWER  ·  GEAR UP  ·  RUN", VW / 2, 164, 10, "#fff3bf");
      if (!T.go ? t % 50 < 34 : t % 6 < 3) { ctx.fillStyle = "rgba(10,8,30,.6)"; ctx.fillRect(VW / 2 - 98, 180, 196, 22); txt(ctx, "PRESS SPACE TO START", VW / 2, 195, 11, "#ffffff"); }
      if (T.got) txt(ctx, `◎ ${T.got}`, VW - 14, 16, 10, "#ffd43b", "right");
    }
    ctx.restore();
    if (T.flash) { ctx.fillStyle = `rgba(255,255,255,${T.flash / 16})`; ctx.fillRect(0, 0, VW, VH); }
    if (T.go) { ctx.fillStyle = `rgba(255,255,255,${Math.min(1, T.go / 30)})`; ctx.fillRect(0, 0, VW, VH); }
  }
  return { start, stop, gen, reach, step, hook, THEMES, LOOT, roast, mood, BIOMES, biomeOf, nestPlan, portrait, pipImg, WHEEL, MISSIONS, FOE, title, titleGo, titleStop, titleState: () => T && { t: T.t, go: T.go, got: T.got } };
})();
