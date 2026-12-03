  /* =====================================================================================================
     THE SNIPER NESTS (game4/sniper.js: tools/build_game4.py joins it into platform.js at the SNIPER marker,
     so it shares the platform's closure: S, KEYS, msg, beep, burst, txt, hurt, end …). All drawn in code, our own.
     David, Nov 2026:
       - before the shooting, a spin of the PRIZE WHEEL (bazooka: one rocket downs a plane, chopper or tank;
         extra rounds; med kit; shield; explosive rounds; thermal scope; double points);
       - clear rules: the soldiers on the ridge are the round. Knock them ALL out to WIN THE ROUND (the gate opens);
         lose all your hearts and you LOSE THE ROUND. More come during the round: running in, by parachute from the
         plane, down a zipline, by jetpack, or jumping off a train;
       - better enemies: riflemen, medics (wake up knocked-out enemies), riot shields (hit them when the shield drops),
         jetpack troopers, mortar crews, decoys (don't waste a round), and the Fox, a rival sniper;
       - missions: clear the ridge, demolition (fuel barrels), rescue (don't hit the scientists), convoy (keep the
         truck safe), train run, sniper duel;
       - every nest looks like its place (lens fog in the ice, leaves in the jungle, heat shimmer in the foundry,
         darkness and flares in the mine, lightning on Thunder Ridge, neon on the rooftops …);
       - polish: shell casings, muzzle smoke, scope kick, big knock-down tumbles, combo calls, and Pip the parrot,
         the spotter, who calls out what's happening and roasts you at the end.
     There is still no clock anywhere: the arrivals follow the game's own frames and nothing ends because time runs out.
     ===================================================================================================== */
  const FAR = 198, RW = 26, RH = 22, FH = 30;
  /* 3D ridge (David, Nov 2026: "give the sniper round more a 3D perspective"): the ground runs back to a horizon and
     the rocks stand in three rows. Near ones are big and low, far ones small and high, and from world 2 a rock's row
     matches its range (100 m near, 200 m middle, 300 m far), so the drop dots match what you see. */
  const SCI_BASE = 238, SCI_K = 1.15, HZ = 156, LANES = [{ base: 222, k: 1.1 }, { base: 197, k: 0.92 }, { base: 177, k: 0.72 }];
  const laneOf = (ss, at) => { const i = ss.rocks.indexOf(at); return i < 0 ? 1 : ss.rockLane[i]; };
  const slotX = (ss, at, side) => at + side * 36 * LANES[laneOf(ss, at)].k;
  const cardOut = (kind, data) => { if (S && S.opts.onCard) S.opts.onCard(kind, data); };
  const MISSIONS = {
    assault: { name: "Clear the ridge", goal: "Knock out every enemy on the ridge. No tricks: just good shooting.", bonus: 0 },
    demo:    { name: "Demolition", goal: "Shoot a red fuel barrel when enemies are close to it: knock out 2 with one blast.", bonus: 800 },
    rescue:  { name: "Rescue", goal: "Lost scientists in white coats wander the ridge. Don't hit any of them!", bonus: 800 },
    convoy:  { name: "Convoy", goal: "Our supply truck is driving across. Stop the enemies shooting it until it gets past.", bonus: 1000 },
    train:   { name: "Train run", goal: "Enemies are riding a train. Knock out every rider before they jump off.", bonus: 1000 },
    duel:    { name: "Sniper duel", goal: "The Fox, a rival sniper, hides high on the ridge. He moves after every hit: 3 hits to beat him.", bonus: 1500 } };
  const MISSION_BY_WORLD = [["assault", "demo", "rescue"], ["demo", "rescue", "convoy", "train", "assault"], ["duel", "train", "convoy", "demo", "rescue"], ["duel", "convoy", "train", "demo", "rescue", "assault"]];
  const FOE = {
    rifle:  { name: "Rifleman", hp: 1, tip: "Peeks out and shoots. A red glint means he's aiming: shoot first, or hold K to duck." },
    medic:  { name: "Medic", hp: 1, tip: "Never shoots, but runs to knocked-out enemies and wakes them up. Get him first!" },
    shield: { name: "Shield trooper", hp: 1, tip: "Bullets bounce off his riot shield. He lowers it to shoot: that's your moment." },
    jet:    { name: "Jetpack trooper", hp: 1, tip: "Flies around the sky (no bullet drop up there). He hovers to shoot: hit him then." },
    mortar: { name: "Mortar crew", hp: 1, tip: "Lobs shells over the rocks. Hit him while he stands to load, or duck when the shell whistles down." },
    fox:    { name: "The Fox", hp: 3, tip: "A rival sniper high on the ridge. Very fast shots, and he moves after every hit. 3 hits (a headshot counts 2)." },
    decoy:  { name: "Decoy", hp: 0, tip: "A straw dummy in a bucket helmet. It isn't an enemy: shooting it wastes a round." },
    sci:    { name: "Scientist", hp: 0, tip: "A friendly scientist in a white coat. Don't hit them!" } };
  const ARRIVE = { run: "running in", chute: "by parachute", zip: "down a zipline", jet: "by jetpack", train: "on a train",
    bike: "on a dirt bike, over a ramp", balloon: "by hot-air balloon", cannon: "fired from a cannon", drill: "drilling up out of the ground", glide: "by hang glider" };
  const rocksFor = w => w >= 3 ? [80, 190, 300, 410] : [110, 240, 370];
  const PERCH = [[78, FAR - 52], [240, FAR - 62], [402, FAR - 52]];
  const nearRock = (rocks, x) => rocks.slice().sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0];

  /* what waits at a nest: decided by the level's seed, so a stage is the same every play (the check uses this too) */
  function nestPlan(L, id) {
    const w = L.world, r = rng((((L.seed >>> 0) ^ Math.imul(id + 1, 2654435761)) >>> 0) || 1), list = MISSION_BY_WORLD[w - 1];
    const mission = list[((L.seed >>> 5) + id) % list.length], pick = a => a[Math.floor(r() * a.length)];
    let start, arrive;
    /* the new surprise arrivals (David, Nov 2026: "more fun surprising enemy types"): a dirt bike over a ramp, a hot-air balloon,
       a human cannonball, a drill machine bursting out of the ground and a hang glider; none of them shoots on the way in */
    const ground = () => pick(["run", "bike", "cannon", "drill"]), sky = () => pick(["chute", "balloon", "glide"]);
    if (w === 1) { start = ["rifle", pick(["rifle", "medic"])]; arrive = [[pick(["run", "bike", "cannon"]), "rifle"], [sky(), "rifle"]]; }
    else if (w === 2) { start = ["rifle", "rifle", pick(["rifle", "medic"])]; arrive = [[pick(["zip", "run", "bike", "drill", "cannon"]), "rifle"], pick([["jet", "jet"], [sky(), "rifle"]])]; }
    else if (w === 3) { start = ["rifle", "mortar", pick(["rifle", "medic"])]; arrive = [[sky(), "rifle"], [pick(["zip", "run", "bike", "drill", "cannon"]), "rifle"], ["jet", "jet"]]; }
    else { start = ["rifle", "mortar", pick(["rifle", "medic"])]; arrive = [[sky(), "rifle"], [pick(["zip", "drill", "cannon", "bike"]), "rifle"], ["jet", "jet"]]; }   /* no riot shields any more (David, Nov 2026: "too hard") */
    if (mission === "duel") start[0] = "fox";
    if (mission === "train") arrive = Array.from({ length: w === 2 ? 2 : 3 }, () => ["train", "rifle"]).concat(arrive.filter(a => a[0] === "jet"));
    const all = start.concat(arrive.map(a => a[1]));
    return { mission, start, arrive, total: all.length, need: all.reduce((a, k) => a + FOE[k].hp, 0), decoys: w === 1 ? 0 : 1,
      scientists: mission === "rescue" ? (w === 1 ? 2 : 3) : 0, barrels: mission === "demo" ? 2 : 0 };
  }
  const rangeAt = (ss, x) => { const i = ss.rocks.indexOf(nearRock(ss.rocks, x)); return ss.ranges[(i + ss.nest.id) % ss.ranges.length]; };
  let FID = 0;
  function newFoe(ss, kind, at, side, extra) {
    const ln = kind === "fox" ? null : LANES[laneOf(ss, at)];
    const f = Object.assign({ id: ++FID, kind, at, side, x: at, tx: kind === "fox" ? at : slotX(ss, at, side), base: ln ? ln.base : FAR, k: ln ? ln.k : 0.62, lane: kind === "fox" ? 3 : laneOf(ss, at), state: "hide", st: 0, hold: 40 + Math.random() * 60, hp: FOE[kind].hp, alive: true, range: 100, flash: 0 }, extra || {});
    if (!f.range || f.range === 100) f.range = kind === "fox" ? (ss.w >= 2 ? 300 : 100) : rangeAt(ss, at);
    ss.list.push(f); return f;
  }
  /* a free place beside a rock (two per rock), nearest to x if given */
  function freeSlot(ss, x) {
    const taken = s => ss.list.some(q => q.alive && q.kind !== "fox" && q.at === s[0] && q.side === s[1]) || ss.npcs.some(n => n.k === "decoy" && !n.gone && n.at === s[0] && n.side === s[1]);
    let slots = []; for (const r of ss.rocks) slots.push([r, -1], [r, 1]);
    if (x !== undefined) slots.sort((a, b) => Math.abs(slotX(ss, a[0], a[1]) - x) - Math.abs(slotX(ss, b[0], b[1]) - x)); else slots.sort(() => Math.random() - .5);
    return slots.find(s => !taken(s)) || slots[0];
  }
  function makeSentries(nest, plan) {
    const L = S.opts.level, w = L.world; plan = plan || nestPlan(L, nest.id);
    const rocks = rocksFor(w), ranges = w === 1 ? [100] : [100, 200, 300];
    const ss = { nest, plan, w, rocks, ranges, rockLane: rocks.map((r, i) => w >= 2 ? ranges[(i + nest.id) % ranges.length] / 100 - 1 : [1, 0, 1, 0][i]), list: [], npcs: [], barrels: [], zips: [], queue: plan.arrive.map(a => ({ how: a[0], kind: a[1] })), qt: 600,
      mis: { k: plan.mission, done: false, failed: false, paid: false }, stat: { ko: 0, head: 0, shots: 0, hits: 0, streak: 0, best: 0, first: 0, score: 0, veh: 0, combo: 0, kstreak: 0, revives: 0, decoys: 0, sci: 0, blasts: 0 },
      gate: false, card: null, veh: null, vehOff: !!window.__noVeh, trans: null, train: null, truck: null, hurt: 0, x2: false, thermal: false, fog: 0, flare: 300, light: 260, lightT: 0, wonT: -1, prize: null, wind: 0 };
    /* the start: one per slot, spread over the rocks */
    let slot = 0; const slots = []; for (let i = 0; i < 2; i++) ss.rocks.forEach((r, j) => slots.push([r, (i + j) % 2 ? -1 : 1]));
    plan.start.forEach((k, i) => { if (k === "fox") { const p = PERCH[1]; newFoe(ss, "fox", 1, 0, { x: p[0], tx: p[0], base: p[1], st: 0, hold: 90 }); return; }
      const [at, side] = slots[slot++]; newFoe(ss, k, at, side, { st: 0, hold: 50 + i * 45 }); });
    for (let i = 0; i < plan.decoys; i++) { const [at, side] = slots[slot++ % slots.length]; ss.npcs.push({ k: "decoy", at, side, x: slotX(ss, at, side), lane: laneOf(ss, at), up: 0, st: 80 + i * 70, hold: 0 }); }
    for (let i = 0; i < plan.scientists; i++) ss.npcs.push({ k: "sci", x: 60 + i * 150 + Math.random() * 40, dir: i % 2 ? -1 : 1, st: 0, stop: 0 });
    for (let i = 0; i < plan.barrels; i++) { const r = ss.rocks[[1, 3, 0, 2][i % 4] % ss.rocks.length], side = ss.list.some(q => q.at === r && q.side === 1) ? 1 : -1, ln = laneOf(ss, r); ss.barrels.push({ x: r + side * 18 * LANES[ln].k, lane: ln, alive: true }); }
    if (plan.mission === "convoy") ss.truck = { x: -60, hp: 3, v: 0.3, flash: 0 };
    return ss;
  }
  const foesLeft = ss => ss.list.filter(q => q.alive).length + ss.queue.length + (ss.trans ? ss.trans.drops.length : 0);
  /* when a round is lost, the next rounds get quietly easier: enemies aim less often and their bullets take longer to arrive
     (David, Nov 2026). A round won without a hit eases it back one step. */
  let EASE = 0;
  const EASE_AIM = [1, 0.72, 0.52, 0.38];
  const pts = (ss, n) => { if (ss.noPoints) return 0; const v = Math.round(n * (ss.x2 ? 2 : 1)); ss.stat.score = Math.max(0, ss.stat.score + v); return v; };

  /* ---------- the prize wheel (David: "a spin the wheel option … a bazooka … extra bullets …") ---------- */
  const PRIZES = [
    { k: "bazooka", name: "Bazooka", what: "2 rockets. Put the crosshair on a plane, chopper or tank and fire (J): one rocket blows it up.", rar: "legendary" },
    { k: "ammo3", name: "+3 sniper rounds", what: "Three more shots for this ridge and the rest of the stage.", rar: "rare" },
    { k: "thermal", name: "Thermal scope", what: "Enemies glow hot, even in the dark, the fog, the leaves, or hiding behind cover. Decoys show cold.", rar: "epic" },
    { k: "med", name: "Med kit", what: "+1 heart.", rar: "rare" },
    { k: "boom", name: "Explosive rounds", what: "Your next 3 shots explode: they knock out anyone close by, even behind a rock.", rar: "epic" },
    { k: "ammo6", name: "+6 sniper rounds", what: "Six more shots for this ridge and the rest of the stage.", rar: "epic" },
    { k: "shield", name: "Shield", what: "Blocks the next hit completely (+1 heart instead if you already have one).", rar: "rare" },
    { k: "x2", name: "Double points", what: "Every point on this ridge counts twice.", rar: "legendary" },
    { k: "tank", name: "Armoured tank", what: "Fight this ridge from a tank: bullets and shells bounce off you, and every shot is a missile that knocks out everyone close by and blows up vehicles.", rar: "legendary" },
    { k: "mgun", name: "Machine gun", what: "60 bullets: hold J for a non-stop stream. It sprays a little, so sweep it across them.", rar: "epic" }];
  /* the wheel's slices (David, Nov 2026: "make the spin the wheel much more likely to give a shield or a bazooka"): 4 of the 14 slices each */
  const WHEEL = ["bazooka", "ammo3", "shield", "mgun", "bazooka", "med", "shield", "boom", "bazooka", "tank", "shield", "thermal", "bazooka", "mgun", "shield", "x2", "bazooka", "ammo6", "shield"].map(k => PRIZES.find(p => p.k === k));
  /* (David, Nov 2026: a rare TANK slice, "bullets bounce off you and every shot is a missile", and a MACHINE GUN, "a continuous stream of bullets") */
  function givePrize(ss, k) {
    if (k === "bazooka") S.rockets += 2; if (k === "ammo3") S.rounds += 3; if (k === "ammo6") S.rounds += 6; if (k === "med") S.hearts = Math.min(8, S.hearts + 1);
    if (k === "shield") { if (S.shield) S.hearts = Math.min(8, S.hearts + 1); else S.shield = 1; }
    if (k === "tank") ss.tank = true; if (k === "mgun") S.mg = (S.mg || 0) + 60;
    if (k === "boom") S.boomRounds += 3; if (k === "thermal") ss.thermal = true; if (k === "x2") ss.x2 = true;
    ss.prize = k;
  }
  function wheelData(sc, extra) { const ss = sc.nest.sentries; return Object.assign({ nest: sc.nest.id + 1, mission: MISSIONS[ss.plan.mission].name, items: WHEEL.map(p => ({ k: p.k, name: p.name, what: p.what, rar: p.rar })) }, extra || {}); }

  /* ---------- entering a nest: the wheel, then the gear card, then the round ---------- */
  function gearInfo(sc) {
    const ss = sc.nest.sentries, w = S.G.world, k = S.kit, p = ss.plan, kinds = {};
    for (const q of ss.list.filter(q => q.alive)) kinds[q.kind] = (kinds[q.kind] || 0) + 1;
    for (const a of ss.queue) kinds[a.kind] = (kinds[a.kind] || 0) + 1;
    if (ss.npcs.some(n => n.k === "decoy")) kinds.decoy = ss.npcs.filter(n => n.k === "decoy").length;
    if (ss.npcs.some(n => n.k === "sci")) kinds.sci = ss.npcs.filter(n => n.k === "sci").length;
    const how = [...new Set(ss.queue.map(a => ARRIVE[a.how]))];
    return { nest: sc.nest.id + 1, world: w, rounds: S.rounds, steady: !!k.steady, hearts: S.hearts, shield: !!S.shield, boots: !!k.boots, dots: w >= 2,
      rockets: S.rockets, boomRounds: S.boomRounds, thermal: ss.thermal, x2: ss.x2, prize: ss.prize && WHEEL.find(q => q.k === ss.prize),
      total: foesLeft(ss), now: ss.list.filter(q => q.alive).length, coming: ss.queue.length, how, need: ss.plan.need,
      mission: Object.assign({ k: p.mission }, MISSIONS[p.mission]), biome: S.G.biome.name, look: NEST_LOOK[S.G.biome.bg] ? NEST_LOOK[S.G.biome.bg].tip : "",
      foes: Object.keys(kinds).map(kd => ({ kind: kd, n: kinds[kd], name: FOE[kd].name, tip: FOE[kd].tip, img: portrait(kd), friend: kd === "decoy" || kd === "sci" })), threats: vehKinds(w), barrels: ss.barrels.length };
  }
  function enterNest(n) {
    const ss = n.sentries;
    if (ss.gate) { msg("This ridge is clear: carry on to the flag!", 100, "#9be15d"); return; }
    ss.card = null; for (const k in KEYS) KEYS[k] = false;
    const show = !window.__noIntro;
    S.scope = { nest: n, x: 240, y: 150, cd: 0, duck: false, flash: 0, fx: 0, fy: 0, supply: 0, kick: 0, wipe: 0,
      wheel: show && !n.spun ? { t: 0, spun: false, at: 0, idx: -1, done: false } : null, intro: null, splash: null };
    if (S.scope.wheel) cardOut("wheel", wheelData(S.scope));
    else if (show && !n.briefed) { n.briefed = true; S.scope.intro = { t: 0 }; cardOut("gear", gearInfo(S.scope)); }
    else if (show || window.__splash) startSplash(S.scope, !!n.entered);
    n.spun = n.spun || !S.scope.wheel && !show;
    S.msgs = []; S.pip = null;
    const left = foesLeft(ss);
    msg(`Knock out all ${left} to win the round`, 120, "#ffe066");
    say(n.entered ? `Back again! ${left} still to knock out.` : `Pip here, your spotter! ${ss.list.filter(q => q.alive).length} on the ridge${ss.queue.length ? `, ${ss.queue.length} more coming` : ""}. Knock out every one to win!`, 2);
    n.entered = true;
    if (S.kit.steady && !S.tipSteady) { S.tipSteady = true; msg("STEADY SCOPE: half the sway, from your briefing", 140, "#8ce99a"); }
    beep(500, .08, "triangle");
  }
  /* the cards wait for SPACE (or a tap): nothing on the ridge moves meanwhile */
  function cardTick(sc) {
    const ss = sc.nest.sentries, go = S.anyKey; S.anyKey = false; for (const k in KEYS) if (k.endsWith("P")) KEYS[k] = false;
    if (sc.wheel) {
      const W = sc.wheel; W.t++;
      if (!W.spun) { if (go && W.t > 10) { W.spun = true; W.at = W.t; W.idx = Math.floor(Math.random() * WHEEL.length); if (window.__wheelIdx != null) W.idx = window.__wheelIdx; cardOut("wheel", wheelData(sc, { spin: true, idx: W.idx })); beep(700, .05, "triangle"); } return true; }
      const e = W.t - W.at;
      if (!W.done) { if (e < 140 && e % Math.max(3, Math.floor(e / 9)) === 0) beep(1000 - e * 3, .02, "square", .03);
        if (e >= 150) { W.done = true; givePrize(ss, WHEEL[W.idx].k); cardOut("wheel", wheelData(sc, { spin: true, idx: W.idx, done: true, prize: WHEEL[W.idx] })); beep(784, .1, "triangle"); beep(1175, .2, "triangle"); burst(240, 140, "#ffd43b", 20); } return true; }
      if (go && e > 165) { sc.wheel = null; sc.nest.spun = true; for (const k in KEYS) KEYS[k] = false;
        if (!sc.nest.briefed) { sc.nest.briefed = true; sc.intro = { t: 0 }; cardOut("gear", gearInfo(sc)); } else { cardOut(null); startSplash(sc, true); }
        say(`${WHEEL[W.idx].name}! ${WHEEL[W.idx].k === "bazooka" ? "Point it at a vehicle and fire." : "Nice spin."}`, 2); }
      return true;
    }
    if (sc.intro) { sc.intro.t++; if (go && sc.intro.t > 12) { sc.intro = null; cardOut(null); for (const k in KEYS) KEYS[k] = false; beep(660, .08, "triangle"); startSplash(sc, false); } return true; }
    if (sc.splash) { const P = sc.splash; P.t++; if (P.t > 14 && P.t <= 14 + 8 * P.foes.length && (P.t - 14) % 8 === 0) beep(300 + 40 * ((P.t - 14) / 8), .05, "square", .04);
      if (P.t === 24 + 8 * P.foes.length) { beep(523, .1, "triangle"); beep(784, .16, "triangle"); }
      if (P.t >= 200 || (go && P.t > 30)) { sc.splash = null; for (const k in KEYS) KEYS[k] = false; beep(880, .06, "triangle"); } return true; }
    if (ss.card) { ss.card.t++; if (go && ss.card.t > 20) { closeCard(); for (const k in KEYS) KEYS[k] = false; } return true; }
    return false;
  }
  const cardUp = sc => !!(sc && (sc.wheel || sc.intro || sc.splash || sc.nest.sentries.card));
  /* the start of every round (David, Nov 2026): a splash that says how many enemies there are, and that every one must be knocked out */
  function startSplash(sc, again) {
    const ss = sc.nest.sentries, up = ss.list.filter(q => q.alive), come = ss.queue.map(a => a.kind).concat(ss.trans ? ss.trans.drops.map(d => d.kind || "rifle") : []);
    sc.splash = { t: 0, again, retry: !!ss.noPoints, up: up.length, coming: come.length, foes: up.map(q => [q.kind, true]).concat(come.map(k => [k || "rifle", false])) };
    beep(196, .15, "sawtooth", .05);
  }
  function drawSplash(ctx, sc) {
    const P = sc.splash, n = P.foes.length, t = P.t, ease = x => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;
    const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, "rgba(40,6,10,.92)"); g.addColorStop(1, "rgba(8,6,24,.94)"); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    ctx.save(); ctx.globalAlpha = 0.12; ctx.fillStyle = "#ff6b6b"; for (let i = 0; i < 12; i++) { ctx.save(); ctx.translate(VW / 2, 120); ctx.rotate(i * Math.PI / 6 + t / 90); ctx.fillRect(0, -6, 400, 12); ctx.restore(); } ctx.restore();
    const s1 = ease(t / 12), big = 1 + 1.5 * (1 - s1);
    ctx.save(); ctx.globalAlpha = s1; txt(ctx, P.retry ? "RETRY FROM THE NEST: NO POINTS THIS TIME" : P.again ? "BACK ON THE RIDGE" : "SNIPER ROUND", VW / 2, 40, 12, P.retry ? "#ffa8a8" : "#ffd43b"); ctx.restore();
    const shown = Math.min(n, Math.max(0, Math.floor((t - 14) / 8) + 1)), num = t < 14 ? 0 : shown;
    ctx.save(); ctx.translate(VW / 2, 86); ctx.scale(big, big); ctx.rotate(-0.04);
    ctx.font = `900 italic 44px Impact, "Arial Black", sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.lineWidth = 7; ctx.strokeStyle = K;
    const word = `${num} ENEM${num === 1 ? "Y" : "IES"}`; ctx.strokeText(word, 0, 0); ctx.fillStyle = "#ff6b6b"; ctx.fillText(word, 0, 0); ctx.fillStyle = "#ffe3e3"; ctx.save(); ctx.beginPath(); ctx.rect(-300, -40, 600, 30); ctx.clip(); ctx.fillText(word, 0, 0); ctx.restore();
    ctx.textBaseline = "alphabetic"; ctx.restore();
    /* one figure for each enemy: red ones on the ridge now, grey ones still coming */
    const gap = Math.min(40, 400 / Math.max(1, n)), x0 = VW / 2 - gap * (n - 1) / 2;
    P.foes.forEach(([kind, on], i) => { const at = 14 + 8 * i; if (t < at) return; const p = ease((t - at) / 8), x = x0 + i * gap, y = 122 - 16 * (1 - p) + (t > at + 8 ? Math.sin((t + i * 9) / 10) * 1.5 : 0);
      ctx.save(); ctx.globalAlpha = p; ctx.fillStyle = on ? "rgba(255,59,59,.35)" : "rgba(173,181,189,.25)"; ctx.beginPath(); ctx.ellipse(x, y + 33, 14, 4, 0, 0, 7); ctx.fill();
      ctx.translate(x, y); if (!on) ctx.globalAlpha = 0.55 * p; drawFigure(ctx, kind, kind === "jet" ? "fly" : "stand"); ctx.restore(); });
    const r2 = ease((t - 18 - 8 * n) / 10);
    if (r2 > 0) { ctx.save(); ctx.globalAlpha = r2;
      txt(ctx, `${P.up} on the ridge${P.coming ? `  ·  ${P.coming} more coming in` : ""}`, VW / 2, 178, 10, "#e9ecef");
      const pulse = 1 + 0.05 * Math.sin(t / 6); ctx.translate(VW / 2, 206); ctx.scale(pulse, pulse); ctx.fillStyle = "#ffd43b"; ctx.strokeStyle = K; ctx.lineWidth = 3; ctx.beginPath(); ctx.rect(-170, -15, 340, 26); ctx.fill(); ctx.stroke();
      txt(ctx, n === 1 ? "KNOCK HIM OUT TO WIN THE ROUND!" : `KNOCK OUT ALL ${n} TO WIN THE ROUND!`, 0, 3, 12, "#c92a2a"); ctx.restore();
      ctx.save(); ctx.globalAlpha = r2 * (0.6 + 0.4 * Math.sin(t / 8)); txt(ctx, "SPACE: GO!", VW / 2, 244, 10, "#fff"); ctx.restore(); }
  }

  /* ---------- Pip the parrot, the spotter (our own character) ---------- */
  function say(t, prio = 1) { if (!S || prio < 2) return; const p = S.pip; if (p && p.t < 150 && p.prio > prio) return; S.pip = { text: t, t: 0, prio }; }

  /* ---------- where things are (hit boxes) ---------- */
  const sway = () => { const a = S.kit.steady ? 2.5 : 5.5; return [S.scope.x + a * Math.sin(S.t / 23), S.scope.y + a * 0.8 * Math.sin(S.t / 31 + 1)]; };
  const AIR = { fly: 1, hover: 1, chute: 1, zip: 1, train: 1, leap: 1, bike: 1, ball: 1, glide: 1, balloon: 1, drill: 1 };
  function eBox(s) {
    if (s.state === "fly" || s.state === "hover") return { l: s.x - 7, r: s.x + 7, top: s.y - 15, head: s.y - 6, bot: s.y + 12, vis: true, air: true };
    if (s.state === "chute") return { l: s.x - 9, r: s.x + 9, top: s.y - 22, head: s.y + 3, bot: s.y + 14, vis: true, air: true };
    if (s.state === "zip") return { l: s.x - 7, r: s.x + 7, top: s.y + 2, head: s.y + 11, bot: s.y + 30, vis: true, air: true };
    if (s.state === "train") return { l: s.x - 7, r: s.x + 7, top: s.y, head: s.y + 9, bot: s.y + (s.roof ? 18 : 14), vis: true, air: true };
    if (s.state === "leap") return { l: s.x - 7, r: s.x + 7, top: s.y, head: s.y + 10, bot: s.y + FH, vis: true, air: true };
    if (s.state === "bike") return { l: s.x - 10, r: s.x + 10, top: s.y - 27, head: s.y - 19, bot: s.y, vis: true, air: true };
    if (s.state === "ball") return { l: s.x - 9, r: s.x + 9, top: s.y - 9, head: s.y - 9, bot: s.y + 9, vis: true, air: true };
    if (s.state === "glide") return { l: s.x - 8, r: s.x + 8, top: s.y + 2, head: s.y + 11, bot: s.y + 28, vis: true, air: true };
    if (s.state === "balloon") return { l: s.x - 8, r: s.x + 8, top: s.y + 16, head: s.y + 25, bot: s.y + 34, vis: true, air: true };
    if (s.state === "drill") { const up = Math.max(0, Math.min(1, (s.dt - 70) / 30)), L = LANES[s.lane || 0], top = L.base - FH * L.k * up;
      return up <= 0 ? { l: 0, r: -1, top: 0, head: 0, bot: -1, vis: false, air: true } : { l: s.x - 7 * L.k, r: s.x + 7 * L.k, top, head: top + 10 * L.k, bot: L.base, vis: true, air: true }; }
    const k = s.k || 1, up = s.state === "hide" ? 0 : s.state === "peek" ? 0.55 : s.state === "heal" ? 0.72 : 1, top = s.base - FH * k * up;
    return { l: s.x - 7 * k, r: s.x + 7 * k, top, head: top + 10 * k, bot: s.kind === "fox" ? s.base - 9 * k : s.base, vis: up > 0 };
  }
  const shieldUp = s => s.kind === "shield" && s.alive && (s.state === "peek" || s.state === "run" || s.state === "hide") && !(s.expose > 0);
  const inBox = (b, x, y, pad = 2) => x >= b.l - pad && x <= b.r + pad && y >= b.top - pad && y <= b.bot;
  const dropOf = s => AIR[s.state] ? 0 : (s.range / 100 - 1) * 8;
  const laneDrop = lane => S.G.world >= 2 ? lane * 8 : 0;
  const inRock = (ss, x, y, lane) => ss.rocks.some((r, i) => { if (lane !== undefined && ss.rockLane[i] !== lane) return false; const L = LANES[ss.rockLane[i]]; return y <= L.base + 4 && ((x - r) / (RW * L.k)) ** 2 + ((y - L.base) / (RH * L.k)) ** 2 < 1; });
  const vehBox = v => v.k === "plane" ? [v.x - 25, v.y - 14, v.x + 25, v.y + 8] : v.k === "heli" ? [v.x - 22, v.y - 14, v.x + 22, v.y + 11] : [v.x - 23, v.y - 27, v.x + 23, v.y];
  function vehAt(ss, x, y) { for (const v of [ss.trans, ss.veh]) if (v && !v.dead) { const b = vehBox(v); if (x > b[0] && x < b[2] && y > b[1] && y < b[3]) return v; } return null; }

  /* the bazooka: B (or the rocket button) fires a rocket at the vehicle under the crosshair; it is never wasted on empty sky */
  function scopeRocket() {
    const sc = S.scope, ss = sc.nest.sentries; if (sc.cd > 0 || ss.gate) return;
    if (S.rockets <= 0) { msg("No rockets: the bazooka comes from the prize wheel and treasure chests", 70, "#ffb3b3"); beep(90, .1); return; }
    const [ax, ay] = sway(), v = vehAt(ss, ax, ay);
    if (v) return fireRocket(ss, v, ax, ay);
    const any = [ss.trans, ss.veh].find(q => q && !q.dead);
    msg(any ? "Put the crosshair ON the vehicle, then fire" : "No vehicle to rocket yet: wait for a chopper, tank or plane", 70, "#ffa94d"); beep(220, .06, "triangle", .03);
  }
  /* ---------- first-aid and shield boxes (David, Nov 2026: "earn more hearts by shooting a first aid box and answering a question - also to be able to earn shields") ----------
     Every so often a box floats down by parachute (sooner when hearts are low). Shoot it (that shot is free) and a question
     comes up: right = +2 hearts, or a shield; wrong = it stays shut. It lands and waits a while if you miss it. */
  const BOX_GROUND = 208;
  const boxAt = (b, x, y) => Math.abs(x - b.x) < 15 && y > b.y - 30 && y < b.y + 11;
  function boxTick(ss) {
    if (window.__noBox && !ss.forceBox) return;
    const b = ss.box;
    if (!b) { if (ss.boxT === undefined) ss.boxT = 420; if (S.hearts <= 1) ss.boxT = Math.min(ss.boxT, 90); if (--ss.boxT > 0) return; spawnBox(ss); return; }
    b.t++;
    if (!b.landed) { b.y += 0.34; b.x += Math.sin(b.t / 40) * 0.35; if (b.y >= BOX_GROUND) { b.y = BOX_GROUND; b.landed = b.t; burst(b.x, b.y + 6, "#c9b48a", 6); } }
    else if (b.t - b.landed > 720) { ss.box = null; ss.boxT = 780 + Math.floor(Math.random() * 360); }
  }
  function spawnBox(ss, kind) {
    kind = kind || (S.hearts <= 2 ? "med" : !S.shield && Math.random() < 0.45 ? "shield" : "med");
    ss.box = { kind, x: 70 + Math.random() * 340, y: 62, t: 0, landed: 0 };
    say(kind === "med" ? "A FIRST-AID BOX! Shoot it and answer a question for +2 hearts!" : "A SHIELD BOX! Shoot it and answer a question for a shield!", 3); beep(988, .08, "triangle"); beep(1318, .1, "triangle");
  }
  function nestLoot(k) {
    if (k === "med") { const before = S.hearts; S.hearts = Math.min(8, S.hearts + 2); return { key: "med", name: "First aid", icon: "❤", what: "+2 hearts", before, after: S.hearts }; }
    if (S.shield) { const before = S.hearts; S.hearts = Math.min(8, S.hearts + 1); return { key: "med", name: "Shield (you had one, so a heart instead)", icon: "◆", what: "+1 heart", before, after: S.hearts }; }
    S.shield = 1; return { key: "shield", name: "Shield", icon: "◆", what: "blocks the next hit" };
  }
  function shootBox(ss) {
    const b = ss.box, sc = S.scope; ss.box = null; ss.boxT = 840 + Math.floor(Math.random() * 360); sc.cd = 20; sc.kick = 8;
    burst(b.x, b.y, b.kind === "med" ? "#ff6b6b" : "#74c0fc", 16); beep(660, .08, "triangle"); beep(990, .12, "triangle");
    S.hfx.push({ k: "pop", x: b.x, y: b.y - 20, text: b.kind === "med" ? "FIRST AID!" : "SHIELD BOX!", sub: "answer to open it", c: b.kind === "med" ? "#ff8787" : "#74c0fc", t: 0 });
    if (!S.opts.onChest) { const r = nestLoot(b.kind); msg(`${r.name}: ${r.what}`, 90, "#9be15d"); return; }
    S.paused = true; for (const k in KEYS) KEYS[k] = false;
    const api = { open: k => S ? nestLoot(k) : null, lock: () => { if (S) msg("The box stays shut", 60, "#ffb3b3"); }, resume: () => { if (S) { S.paused = false; for (const k in KEYS) KEYS[k] = false; } } };
    S.opts.onChest({ world: S.G.world, pick: b.kind, direct: true, label: b.kind === "med" ? "FIRST-AID BOX: ANSWER TO OPEN IT (+2 HEARTS)" : "SHIELD BOX: ANSWER TO OPEN IT", art: b.kind === "med" ? "hearts" : "shield", back: "Back to the ridge ▶" }, api);
  }
  function drawBox(ctx, b) {
    const x = Math.round(b.x), y = Math.round(b.y), med = b.kind === "med", pulse = 0.4 + 0.3 * Math.sin(S.t / 6);
    ctx.fillStyle = `rgba(${med ? "255,120,120" : "116,192,252"},${pulse * 0.45})`; ctx.beginPath(); ctx.arc(x, y - 6, 22, 0, 7); ctx.fill();
    if (!b.landed) { ctx.strokeStyle = "rgba(30,30,40,.7)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 7, y - 8); ctx.lineTo(x - 13, y - 24); ctx.moveTo(x + 7, y - 8); ctx.lineTo(x + 13, y - 24); ctx.stroke();
      ctx.fillStyle = K; ctx.beginPath(); ctx.arc(x, y - 24, 15, Math.PI, 0); ctx.fill(); for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? "#fff" : (med ? "#e03131" : "#1c7ed6"); ctx.beginPath(); ctx.moveTo(x, y - 24); ctx.arc(x, y - 24, 14, Math.PI + i * Math.PI / 4, Math.PI + (i + 1) * Math.PI / 4); ctx.fill(); } }
    ctx.fillStyle = K; ctx.fillRect(x - 9, y - 8, 18, 15); ctx.fillStyle = med ? "#f8f9fa" : "#1c7ed6"; ctx.fillRect(x - 8, y - 7, 16, 13);
    if (med) { ctx.fillStyle = "#e03131"; ctx.fillRect(x - 2, y - 5, 4, 9); ctx.fillRect(x - 5, y - 2, 10, 3); }
    else { ctx.fillStyle = "#e7f5ff"; ctx.beginPath(); ctx.moveTo(x - 4, y - 5); ctx.lineTo(x + 4, y - 5); ctx.lineTo(x + 4, y); ctx.lineTo(x, y + 4); ctx.lineTo(x - 4, y); ctx.closePath(); ctx.fill(); }
    txt(ctx, med ? "SHOOT: +2 ♥" : "SHOOT: SHIELD", x, y - (b.landed ? 14 : 44), 7, med ? "#ffc9c9" : "#d0ebff");
  }
  /* the tank's armour round the edge of the view, while the tank prize lasts */
  function drawTankFrame(ctx) {
    ctx.fillStyle = "#3d4a2c"; ctx.fillRect(0, VH - 22, VW, 22); ctx.fillRect(0, 31, 14, VH); ctx.fillRect(VW - 14, 31, 14, VH);
    ctx.fillStyle = "#56653d"; ctx.fillRect(0, VH - 22, VW, 4); ctx.fillStyle = "#1b1b2f"; for (let x = 10; x < VW; x += 30) { ctx.fillRect(x, VH - 12, 3, 3); } for (let y = 50; y < VH; y += 30) { ctx.fillRect(5, y, 3, 3); ctx.fillRect(VW - 8, y, 3, 3); }
    txt(ctx, "TANK: BULLETS BOUNCE OFF · EVERY SHOT IS A MISSILE", VW / 2, VH - 7, 8, "#e9fac8");
  }
  /* ---------- firing ---------- */
  function scopeFire(mg) {
    const sc = S.scope, ss = sc.nest.sentries, st = ss.stat; if (sc.cd > 0 || ss.gate) return;
    const [ax0, ay0] = sway(), ax = mg ? ax0 + (Math.random() - .5) * 12 : ax0, ay = mg ? ay0 + (Math.random() - .5) * 12 : ay0;
    if (ss.box && boxAt(ss.box, ax0, ay0)) return shootBox(ss);                /* a first-aid or shield box: shooting it is free */
    if (S.rockets > 0 || ss.tank) { const v = vehAt(ss, ax, ay); if (v) return fireRocket(ss, v, ax, ay, ss.tank); }   /* J on a vehicle fires the bazooka when you have a rocket (David, Nov 2026); a tank's every shot is a missile */
    let boomShot = false;
    if (ss.tank) { sc.cd = 34; sc.flash = 8; sc.kick = 16; st.shots++; boomShot = true; beep(90, .25, "sawtooth", .07); beep(300, .12, "square", .04); S.shake = Math.max(S.shake, 6);
      S.hfx.push({ k: "missile", x0: VW / 2, y0: VH + 6, x: ax, y: ay, t: 0 }, { k: "smoke", x: VW / 2, y: VH - 14, t: 0 }); }
    else if (mg) { S.mg--; sc.cd = 4; sc.flash = 3; sc.kick = 4; st.shots++; beep(220 + Math.random() * 60, .03, "square", .03);
      if (S.t % 2) S.hfx.push({ k: "casing", x: VW - 70, y: VH - 40, vx: 2.4 + Math.random(), vy: -3.5 - Math.random() * 1.5, t: 0 });
      if (!S.mg) { msg("Machine gun empty: back to the rifle", 80, "#ffd43b"); } }
    else {
      if (S.rounds <= 0) { msg("Out of sniper rounds", 60, "#ffb3b3"); say("Out of rounds! Hang on, a supply drop is coming.", 2); beep(90, .1); return; }
      S.rounds--; sc.cd = 32; sc.flash = 6; sc.kick = 10; st.shots++;
      beep(150, .1); beep(90, .08, "sawtooth"); setTimeout(() => beep(2600, .03, "triangle", .02), 380);
      S.hfx.push({ k: "casing", x: VW - 70, y: VH - 40, vx: 2.4 + Math.random(), vy: -3.5 - Math.random() * 1.5, t: 0 }, { k: "smoke", x: VW / 2 + 20, y: VH - 20, t: 0 });
      boomShot = S.boomRounds > 0; if (boomShot) S.boomRounds--; }
    S.hfx.push({ k: "flashpt", x: ax, y: ay, t: 0 });
    const hit = resolveShot(ss, ax, ay);
    sc.fx = hit.x; sc.fy = hit.y;
    if (boomShot && !ss.gate) blast(ss, hit.x, hit.lane !== undefined ? LANES[hit.lane].base - 6 : Math.min(hit.y, FAR - 6), 36 * (hit.lane !== undefined ? LANES[hit.lane].k : 1), "round", hit.lane);
    if (!hit.ok) { st.streak = 0; st.kstreak = 0; }
  }
  function resolveShot(ss, ax, ay) {
    const st = ss.stat;
    /* 1. in the air (close: no bullet drop): paratroopers, jetpacks, zipliners, train riders, then the vehicles */
    for (const s of ss.list) if (s.alive && s.state === "balloon" && Math.hypot(ax - s.x, ay - s.y) < 19) {      /* POP: the pilot bails out by parachute */
      s.state = "chute"; s.y += 30; st.hits++; st.streak++; burst(s.x, s.y - 30, "#ff6b6b", 18); burst(s.x, s.y - 30, "#ffd43b", 10); beep(900, .06, "square", .05); beep(300, .2, "sawtooth", .04);
      S.hfx.push({ k: "pop", x: s.x, y: s.y - 50, text: "POP!", sub: `+${pts(ss, 50)} · he's bailing out`, c: "#ffd43b", t: 0 }); say("You popped the balloon! Now get the parachute!", 2); return { ok: true, x: ax, y: ay }; }
    for (const s of ss.list) if (s.alive && AIR[s.state] && inBox(eBox(s), ax, ay)) return hitFoe(ss, s, ax, ay, eBox(s));
    const v = vehAt(ss, ax, ay); if (v) { vehHit(ss, v, ax, ay); return { ok: true, x: ax, y: ay }; }
    if (ss.truck && !ss.truck.dead && ax > ss.truck.x - 24 && ax < ss.truck.x + 24 && ay > FAR + 12 && ay < FAR + 36) { say("Hey! That's OUR truck!", 3); msg("FRIENDLY TRUCK: don't shoot it", 50, "#ffb3b3"); return { ok: false, x: ax, y: ay }; }
    /* 2. on the ground, front row first (a near rock or soldier is in the way of anything behind it);
          each row's distance decides the drop (aim high for far ones) */
    for (const n of ss.npcs) if (n.k === "sci" && !n.down && !n.gone) { const b = { l: n.x - 8, r: n.x + 8, top: SCI_BASE - FH * SCI_K, bot: SCI_BASE }; if (inBox(b, ax, ay, 1)) return hitSci(ss, n, ax, ay); }
    for (const lane of [0, 1, 2]) {
      const L = LANES[lane], y = ay + laneDrop(lane);
      /* a fuel barrel stands in front of its rock, so it is hit before the rock */
      for (const b of ss.barrels) if (b.alive && b.lane === lane && ax > b.x - 7 * L.k && ax < b.x + 7 * L.k && y > L.base + 3 * L.k - 18 * L.k && y < L.base + 4 * L.k) { b.alive = false; st.hits++; blast(ss, b.x, L.base - 8 * L.k, 52 * L.k, "barrel", lane); return { ok: true, x: ax, y, lane }; }
      if (inRock(ss, ax, y, lane)) { burst(ax, y, "#c8c0b0"); msg("COVER!", 30, "#ffd8a8"); return { ok: false, x: ax, y, lane }; }
      for (const s of ss.list) {
        if (!s.alive || AIR[s.state] || s.kind === "fox" || s.lane !== lane) continue; const b = eBox(s); if (!b.vis) continue; const yy = ay + dropOf(s);
        if (shieldUp(s) && ax > s.x - 11 * s.k && ax < s.x + 11 * s.k && yy > b.top - 3 && yy < s.base) { clang(ss, ax, yy); return { ok: false, x: ax, y: yy, lane }; }
        if (inBox(b, ax, yy)) return Object.assign(hitFoe(ss, s, ax, yy, b), { lane });
      }
      for (const n of ss.npcs) if (n.k === "decoy" && n.lane === lane && !n.gone && !n.hit && n.up > 0.2) { const top = L.base - FH * L.k * n.up; if (ax > n.x - 8 * L.k && ax < n.x + 8 * L.k && y > top - 2 && y < L.base) return hitDecoy(ss, n, ax, y); }
    }
    for (const s of ss.list) if (s.alive && s.kind === "fox") { const b = eBox(s), yy = ay + dropOf(s); if (b.vis && inBox(b, ax, yy)) return hitFoe(ss, s, ax, yy, b); }
    const y = ay + laneDrop(1);
    for (const s of ss.list) if (s.alive && s.kind === "fox" && Math.abs(ax - s.x) < 15 * s.k && ay + 16 > s.base - 12 * s.k && ay + 16 < s.base + 2) { burst(ax, ay + 16, "#2b8a3e"); msg("THE BUSH!", 30, "#ffd8a8"); return { ok: false, x: ax, y: ay + 16 }; }
    burst(ax, Math.min(y, FAR + 30), "#c9b48a", 5); S.hfx.push({ k: "miss", x: ax, y: Math.min(y, FAR + 20), t: 0 });
    msg(y > ay + 1 ? "MISS: check the dots" : "MISS", 40);
    return { ok: false, x: ax, y: Math.min(y, FAR + 20) };
  }
  function hitFoe(ss, s, x, y, b) {
    const st = ss.stat, head = y <= b.head, dir = x < s.x ? 1 : -1;
    s.hp -= head ? 2 : 1; S.coins += head ? 3 : 1; st.hits++; st.streak++; st.best = Math.max(st.best, st.streak); s.flash = 9;
    let p = 0;
    if (s.state === "aim" || s.state === "hover" || s.state === "load" || s.taim != null) { S.coins += 2; st.first++; p += 50; s.first = true; }
    burst(x, y, head ? "#ff3b3b" : "#ffd43b", head ? 18 : 12);
    if (head) S.hfx.push({ k: "ring", x, y, t: 0 });
    S.stop = head ? 9 : 6; S.shake = head ? 10 : 6;
    beep(head ? 1175 : 784, .07, "triangle", .06); beep(head ? 1760 : 1046, head ? .16 : .1, "triangle", .05);
    if (s.hp <= 0) { const word = s.state === "bike" ? "WIPEOUT!" : s.state === "ball" ? "CANNONBALL CATCH!" : s.state === "glide" ? "GLIDER SHOT!" : s.state === "balloon" ? "BASKET SHOT!" : s.state === "drill" ? "DIG SHOT!" : s.state === "chute" ? "SKY SHOT!" : s.state === "zip" ? "ZIPLINE SHOT!" : s.state === "train" ? "TRAIN SHOT!" : AIR[s.state] ? "AIR SHOT!" : head ? "HEADSHOT!" : "HIT!";
      const extra = AIR[s.state] ? 50 : 0; knockout(ss, s, head ? "head" : "body", dir, p + extra, word, b); }
    else { const v = pts(ss, p + 50); S.hfx.push({ k: "mark", x, y, head, t: 0 }, { k: "pop", x: s.x, y: b.top - 12, text: head ? "HEADSHOT!" : "HIT!", sub: `+${v}`, c: head ? "#ff4d4d" : "#fff", t: 0 });
      if (s.kind === "fox") { foxMove(ss, s); say(`The Fox is hit! ${s.hp} more to go. He's moving: find him!`, 3); } else s.hideIn = 10; }
    return { ok: true, x, y };
  }
  /* a knock-out: a big tumble, points, combos, and the count of who's left */
  function knockout(ss, s, how, dir, extra, word, b) {
    const st = ss.stat, head = how === "head"; b = b || eBox(s);
    s.alive = false; s.hp = 0; s.koT = 0; s.koHead = head; s.koDir = dir; s.wasAir = !!AIR[s.state] && s.state !== "leap" && s.state !== "drill";
    s.rag = { x: s.x, y: (b.top + b.bot) / 2, vx: dir * (how === "blast" ? 2.6 : 1.6), vy: s.wasAir ? 0.5 : how === "blast" ? -5 : -3.4, rot: 0, vr: dir * 0.24, land: false, bounced: false, ground: s.base - 4 * (s.k || 1) };
    s.canRevive = !s.wasAir && s.kind !== "fox" && !s.revived;
    if (s.state === "train") { s.onTrain = true; }
    s.state = "ko"; if (s.healer) s.healer = null;
    for (const m of ss.list) if (m.alive && m.kind === "medic" && m.body === s.id) m.body = null;
    if (s.kind === "medic" && s.body) { const q = ss.list.find(q => q.id === s.body); if (q) q.healer = null; s.body = null; }
    st.ko++; if (head) st.head++; if (s.wasAir) st.veh++;
    st.kstreak++; st.combo = Math.max(st.combo, st.kstreak);
    let p = (extra || 0) + (head ? 250 : 100) + (st.streak >= 3 ? 25 * st.streak : 0);
    if (s.kind === "fox") p += 400;
    const v = pts(ss, p);
    let combo = "";
    if (st.kstreak >= 2) { const n = st.kstreak; combo = ` · ${n === 2 ? "DOUBLE!" : n === 3 ? "TRIPLE!" : n === 4 ? "QUAD!" : "UNSTOPPABLE!"}`; pts(ss, 100 * (n - 1)); setTimeout(() => { beep(523, .08, "triangle"); beep(784, .1, "triangle"); beep(1046, .16, "triangle"); }, 120); }
    if (word) S.hfx.push({ k: "mark", x: s.x, y: b.head - 2, head, t: 0 }, { k: "pop", x: s.x, y: b.top - 12, text: word, sub: `+${v}${s.first ? " · SHOT FIRST" : ""}${combo}`, c: head ? "#ff4d4d" : s.wasAir ? "#74c0fc" : "#ffffff", t: 0 });
    if (head) S.hfx.push({ k: "helmet", x: s.x, y: b.top, vx: dir * 1.4, vy: -3.2, t: 0, kind: s.kind });
    if (s.kind === "fox") S.hfx.push({ k: "pop", x: s.x, y: b.top - 30, text: "THE FOX IS DOWN!", c: "#9be15d", t: -10 });
    if (ss.qt > 240) ss.qt = 240;
    if (s.kind === "fox" && ss.mis.k === "duel") missionDone(ss);
    if (s.onTrain && ss.mis.k === "train" && !ss.list.some(q => q.alive && q.state === "train") && !ss.queue.some(a => a.how === "train") && !ss.mis.failed) missionDone(ss);
    const left = foesLeft(ss);
    if (left === 1) say("One left! Finish it!", 2);
  }
  function foxMove(ss, s) {
    const o = [0, 1, 2].filter(i => i !== s.at), i = o[Math.floor(Math.random() * o.length)];
    S.hfx.push({ k: "puff", x: s.x, y: s.base - 16, t: 0 }); s.at = i; s.x = s.tx = PERCH[i][0]; s.base = PERCH[i][1]; s.state = "hide"; s.st = 0; s.hold = 80; s.taim = null;
  }
  function clang(ss, x, y) { ss.stat.streak = 0; ss.stat.kstreak = 0; S.hfx.push({ k: "clang", x, y, t: 0 }); burst(x, y, "#e9ecef", 10); beep(1800, .05, "square", .05); beep(2400, .08, "triangle", .04); msg("CLANG! The shield stopped it", 50, "#ced4da"); say("Bullets bounce off that shield. Wait till he lowers it to shoot!", 2); }
  function hitDecoy(ss, n, x, y) { n.hit = true; n.ht = 0; ss.stat.decoys++; ss.stat.streak = 0; ss.stat.kstreak = 0; burst(x, y, "#e9cf8a", 14); S.hfx.push({ k: "pop", x: n.x, y: FAR - 50, text: "DECOY!", sub: "a wasted round", c: "#ffd43b", t: 0 }); beep(220, .1, "triangle"); say(pickOne(["That's a straw dummy! Look for the bucket helmet.", "A DECOY! The real ones have visors.", "You shot a scarecrow. It had it coming, I guess."]), 3); return { ok: false, x, y }; }
  function hitSci(ss, n, x, y) {
    n.down = 110; ss.stat.sci++; const v = pts(ss, -300); ss.stat.streak = 0; ss.stat.kstreak = 0;
    S.hfx.push({ k: "pop", x: n.x, y: FAR - 50, text: "A SCIENTIST!", sub: `${v} points`, c: "#ff8787", t: 0 }); burst(x, y, "#ffffff", 10); beep(200, .2, "sawtooth");
    if (ss.mis.k === "rescue") missionFail(ss, "a scientist was hit");
    say("NOT THE SCIENTIST! White coats are friends!", 3); return { ok: false, x, y };
  }
  /* an explosion on the ridge: everyone close is knocked out, even behind cover (fuel barrels, explosive rounds) */
  function blast(ss, x, y, R, why, lane) {
    boom(x, y, true); let n = 0;
    const near = s => lane === undefined || AIR[s.state] ? true : s.lane === lane;
    for (const s of ss.list) if (s.alive && near(s)) { const b = eBox(s), cy = (b.top + b.bot) / 2; if (Math.abs(s.x - x) < R && Math.abs((AIR[s.state] ? cy : s.base - 10 * s.k) - y) < R) { knockout(ss, s, "blast", s.x < x ? -1 : 1, 0, why === "barrel" ? "KABOOM!" : "BLAST!", b); n++; } }
    for (const d of ss.npcs) if (d.k === "decoy" && (lane === undefined || d.lane === lane) && !d.hit && !d.gone && Math.abs(d.x - x) < R) { d.hit = true; d.ht = 0; }
    for (const d of ss.npcs) if (d.k === "sci" && (lane === undefined || lane === 0) && !d.down && !d.gone && Math.abs(d.x - x) < R) hitSci(ss, d, d.x, SCI_BASE - 10);
    for (const b of ss.barrels) if (b.alive && (lane === undefined || b.lane === lane) && Math.abs(b.x - x) < R) { b.alive = false; setTimeout(() => { if (S && S.scope && S.scope.nest.sentries === ss) blast(ss, b.x, LANES[b.lane].base - 8 * LANES[b.lane].k, 52 * LANES[b.lane].k, "barrel", b.lane); }, 180); }
    if (n >= 2) { const v = pts(ss, 200 * (n - 1)); S.hfx.push({ k: "pop", x: VW / 2, y: 120, text: `COLLATERAL x${n}!`, sub: `+${v}`, c: "#ffa94d", t: -8, big: true }); ss.stat.blasts++; if (why === "barrel" && ss.mis.k === "demo") missionDone(ss); }
    if (why === "barrel") say(n ? (n >= 2 ? "KABOOM! Two at once! Now THAT'S demolition." : "KABOOM! Got one with the barrel!") : "KABOOM! …but nobody was near it. Wait till they're close!", 2);
  }
  function missionDone(ss) { if (ss.mis.done || ss.mis.failed) return; ss.mis.done = true; const v = pts(ss, MISSIONS[ss.mis.k].bonus); S.hfx.push({ k: "pop", x: VW / 2, y: 70, text: "MISSION COMPLETE!", sub: v ? `+${v}` : "", c: "#9be15d", t: -4, big: true }); beep(523, .1, "triangle"); beep(659, .1, "triangle"); beep(988, .2, "triangle"); S.coins += 5; }
  function missionFail(ss, why) { if (ss.mis.done || ss.mis.failed) return; ss.mis.failed = true; ss.mis.why = why; S.hfx.push({ k: "pop", x: VW / 2, y: 70, text: "MISSION FAILED", sub: why, c: "#ff8787", t: -4 }); beep(180, .3, "sawtooth"); }

  /* ---------- vehicles: helicopters and tanks come and go; the plane brings paratroopers; the bazooka ---------- */
  /* three hits (a tank's hatch counts double) and it blows up for mega points (David, Nov 2026); one rocket does it at once */
  const VEH = { plane: { hp: 3, pts: 1000, name: "PLANE DESTROYED!" }, heli: { hp: 3, pts: 1500, name: "CHOPPER DESTROYED!" }, tank: { hp: 3, pts: 1500, name: "TANK DESTROYED!" } };
  const vehKinds = w => w === 1 ? ["plane", "heli"] : ["plane", "heli", "tank"];
  function spawnVeh(ss, kind) {
    const w = S.G.world, dir = Math.random() < .5 ? 1 : -1, k = kind || (w === 1 ? "heli" : Math.random() < .5 ? "heli" : "tank"), x = dir > 0 ? -50 : VW + 50;
    if (k === "plane") return launchTransport(ss, [{ how: "chute", kind: "rifle" }]);
    const v = { k, dir, x, hp: VEH[k].hp, st: 0, flash: 0 };
    if (k === "heli") { v.y = 96 + Math.random() * 24; v.hx = 120 + Math.random() * 240; v.state = "in"; }
    if (k === "tank") { v.y = FAR - 2; v.hx = 100 + Math.random() * 280; v.state = "in"; v.shots = 0; }
    ss.veh = v; msg({ heli: "CHOPPER INCOMING! Shoot it before it fires", tank: "A TANK! Hit the hatch on top for double damage" }[k], 110, "#ffd43b"); beep(180, .2, "sawtooth", .04);
    say(k === "heli" ? `Chopper! ${S.rockets ? "Bazooka time! Aim at it and fire!" : "3 hits and it blows up."}` : `Tank! ${S.rockets ? "Rocket it: aim at it and fire!" : "Hit the yellow hatch for double."}`, 2);
  }
  function launchTransport(ss, group) {
    const w = S.G.world, dir = Math.random() < .5 ? 1 : -1, xs = group.map((g, i) => 130 + (i + 0.5) * (220 / group.length) + Math.random() * 30);
    ss.trans = { k: "plane", dir, x: dir > 0 ? -50 : VW + 50, y: 46 + Math.random() * 14, vx: dir * (1.5 + 0.15 * w), hp: 3, flash: 0, st: 0, drops: group.map((g, i) => ({ x: dir > 0 ? xs[i] : VW - xs[i], kind: g.kind })) };
    msg("A PLANE! Shoot the paratroopers before they land", 110, "#ffd43b"); beep(180, .2, "sawtooth", .04);
    say("Plane! Paratroopers coming: hit them in the air for a SKY SHOT!", 2);
  }
  function dropChute(ss, x, y, kind) { const [at, side] = freeSlot(ss, x); newFoe(ss, kind || "rifle", at, side, { state: "chute", x, y, st: 0 }); beep(600, .05, "triangle"); }
  function vehTick(ss) {
    const w = S.G.world;
    const busy = ss.trans || ss.train || ss.list.some(q => q.alive && AIR[q.state]);
    if (!ss.veh && !ss.vehOff && !ss.gate && w >= 2 && !busy) { if (ss.vt === undefined) ss.vt = 700 + Math.floor(Math.random() * 300); if (--ss.vt <= 0) { spawnVeh(ss); ss.vt = 1100 - 60 * w + Math.floor(Math.random() * 400); } }
    const T = ss.trans;
    if (T) { T.st++; if (T.flash > 0) T.flash--;
      if (T.dead) { if (T.st > 6) ss.trans = null; }
      else { T.x += T.vx; T.drops = T.drops.filter(d => { if ((T.dir > 0 && T.x >= d.x) || (T.dir < 0 && T.x <= d.x)) { dropChute(ss, T.x, T.y + 8, d.kind); return false; } return true; });
        if ((T.x < -60 || T.x > VW + 60) && !T.drops.length) ss.trans = null; } }
    const v = ss.veh;
    if (v) {
      v.st++; if (v.flash > 0) v.flash--;
      if (v.dead) { if (v.st > 6) ss.veh = null; }
      else if (v.k === "heli") {
        if (v.state === "in") { v.x += v.dir * 3.2; if ((v.dir > 0 && v.x >= v.hx) || (v.dir < 0 && v.x <= v.hx)) { v.state = "hover"; v.st = 0; } }
        else if (v.state === "hover") { v.y += Math.sin(v.st / 12) * 0.3; const aimAt = 50, fireAt = aimAt + 95 - 10 * w; v.aim = v.st >= aimAt && v.st < fireAt;
          if (v.st === fireAt) { S.incoming.push({ x0: v.x - v.dir * 14, y0: v.y + 4, t: 0, dur: Math.max(26, 44 - 4 * w) }); beep(240, .08, "sawtooth"); S.hfx.push({ k: "muzzle", x: v.x - v.dir * 6, y: v.y, t: 0 }); }
          if (v.st > fireAt + 40) { v.state = "out"; v.aim = false; } }
        else { v.x += v.dir * 4; v.y -= 0.6; if (v.x < -60 || v.x > VW + 60) ss.veh = null; }
      } else if (v.k === "tank") {
        if (v.state === "in") { v.x += v.dir * (0.6 + 0.1 * w); if ((v.dir > 0 && v.x >= v.hx) || (v.dir < 0 && v.x <= v.hx)) { v.state = "fire"; v.st = 0; } }
        else if (v.state === "fire") { const at = 70 + 110 * v.shots; v.aim = v.st >= at - 60 && v.st < at;
          if (v.st === at) { v.shots++; S.incoming.push({ x0: v.x, y0: v.y - 14, t: 0, dur: Math.max(28, 48 - 4 * w) }); beep(70, .3, "sawtooth", .07); S.shake = 6; S.hfx.push({ k: "muzzle", x: v.x + 12, y: v.y - 16, t: 0 }); }
          if (v.shots >= 2 && v.st > at + 50) { v.state = "out"; v.aim = false; v.dir = -v.dir; } }
        else { v.x += v.dir * 1.2; if (v.x < -60 || v.x > VW + 60) ss.veh = null; }
      }
    }
  }
  /* a big explosion: flash, fireball, shockwave, flying wreckage and smoke */
  function boom(x, y, ground) {
    const parts = [], blobs = [];
    for (let i = 0; i < 18; i++) { const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 4; parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (ground ? 3 : 1.5), r: Math.random() * 6, s: 2 + Math.floor(Math.random() * 4) }); }
    for (let i = 0; i < 7; i++) blobs.push([(Math.random() - .5) * 34, (Math.random() - .5) * 22 - (ground ? 8 : 0), 10 + Math.random() * 14]);
    S.hfx.push({ k: "boom", x, y, parts, blobs, t: 0 });
    S.stop = 10; S.shake = 22;
    beep(60, .7, "sawtooth", .09); beep(90, .5, "square", .06); setTimeout(() => beep(45, .6, "sawtooth", .06), 120);
  }
  /* a rocket kill is a HUGE, over-the-top crash (David, Nov 2026: "an awesome explosion, crash animation – like v exaggerated"):
     a white-out, a slow-motion freeze, the vehicle breaking into big spinning pieces trailing fire and smoke (a rotor blade, a wing,
     a turret blasted sky-high), chain explosions, each piece smashing into the ground with another blast, a mushroom cloud, a ground
     shockwave and a giant KA-BOOOM! All our own drawing. */
  const CRASH_GROUND = 214;
  function crash(v) {
    const d = v.dir || 1, P = (shape, vx, vy, vr, ox = 0, oy = 0) => ({ shape, x: v.x + ox, y: v.y + oy, vx, vy, r: 0, vr, land: false, trail: [] });
    const pieces = v.k === "heli" ? [P("hbody", -d * 1.2, -2.5, 0.22), P("rotor", d * 3.5, -7, 0.9, 0, -14), P("tail", -d * 3, -4.5, -0.4, -d * 22, 0), P("skid", d * 1.5, -3, 0.5, 0, 8)]
      : v.k === "plane" ? [P("fuse", d * 1.6, -1.5, 0.12), P("wing", -d * 2.2, -6, 0.6, 0, -2), P("fin", -d * 3.4, -5, -0.5, -d * 22, -10), P("prop", d * 4, -6.5, 1.1, d * 24, 0)]
      : [P("turret", d * 0.8, -11, 0.35, 0, -22), P("hull", 0, -3.5, 0.05, 0, -8), P("track", -d * 3, -5, -0.6, -12, -2), P("track", d * 3, -5.5, 0.6, 12, -2)];
    S.hfx.push({ k: "crash", vk: v.k, d, pieces, t: 0, x: v.x, y: v.y, chain: [6, 13, 21, 30].map(t => [t, (Math.random() - .5) * 46, (Math.random() - .5) * 26]) });
    S.hfx.push({ k: "kaboom", t: -6, x: VW / 2, y: 150, word: pickOne(["KA-BOOOOM!", "KABLAMMO!", "KER-SPLODE!", "BOOOOOM!!"]) });
    S.stop = 22; S.shake = 34;
    beep(40, 1.2, "sawtooth", .1); beep(70, .9, "square", .07); setTimeout(() => beep(55, .9, "sawtooth", .09), 180); setTimeout(() => beep(35, 1.1, "sawtooth", .09), 420);
  }
  function crashTick(f) {
    for (const [t, dx, dy] of f.chain) if (f.t === t) { boom(f.x + dx, f.y + dy, false); S.stop = 0; S.shake = Math.max(S.shake, 18); }
    for (const q of f.pieces) {
      if (q.land) { if (f.t % 3 === 0 && q.trail.length < 40) q.trail.push({ x: q.x + (Math.random() - .5) * 6, y: q.y - 4, t: 0, fire: Math.random() < 0.4 }); }
      else { q.vy += 0.22; q.x += q.vx; q.y += q.vy; q.r += q.vr; if (f.t % 2 === 0) q.trail.push({ x: q.x, y: q.y, t: 0, fire: Math.random() < 0.55 });
        if (q.y >= CRASH_GROUND && q.vy > 0) { q.land = true; q.y = CRASH_GROUND; q.vr = 0; boom(q.x, CRASH_GROUND - 6, true); S.shake = Math.max(S.shake, 26);
          S.hfx.push({ k: "quake", x: q.x, t: 0 }); if (!f.mush) { f.mush = true; S.hfx.push({ k: "mush", x: q.x, t: 0 }); } } }
      q.trail.forEach(p => { p.t++; p.y -= 0.5; p.x += Math.sin((p.t + p.x) / 7) * 0.3; }); q.trail = q.trail.filter(p => p.t < 46);
    }
  }
  function drawCrashPiece(ctx, q, vk) {
    for (const p of q.trail) { const a = 1 - p.t / 46; if (p.fire && p.t < 12) { ctx.fillStyle = p.t < 5 ? `rgba(255,243,191,${a})` : `rgba(255,146,43,${a})`; ctx.beginPath(); ctx.arc(p.x, p.y, 3 + p.t * 0.25, 0, 7); ctx.fill(); }
      else { ctx.fillStyle = `rgba(40,40,46,${0.55 * a})`; ctx.beginPath(); ctx.arc(p.x, p.y, 3 + p.t * 0.32, 0, 7); ctx.fill(); } }
    ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.r); ctx.scale(1.7, 1.7);
    const R = (x, y, w, h, c) => { ctx.fillStyle = K; ctx.fillRect(x - 1, y - 1, w + 2, h + 2); ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    const burnt = q.land ? "#343a40" : null;
    if (q.shape === "hbody") { R(-15, -8, 28, 15, burnt || "#3b5a3a"); ctx.fillStyle = "#74c0fc"; ctx.fillRect(4, -6, 8, 6); ctx.fillStyle = "#ff922b"; ctx.fillRect(-12, -5, 6, 6); }
    else if (q.shape === "rotor") { R(-24, -1, 48, 3, "#ced4da"); R(-2, -3, 4, 6, "#495057"); }
    else if (q.shape === "tail") { R(-12, -2, 24, 4, burnt || "#2f4a2f"); R(-14, -6, 3, 9, "#adb5bd"); }
    else if (q.shape === "skid") { R(-11, -1, 22, 2, "#495057"); }
    else if (q.shape === "fuse") { R(-22, -5, 40, 10, burnt || "#7a8a96"); ctx.fillStyle = "#74c0fc"; ctx.fillRect(12, -3, 5, 3); ctx.fillStyle = "#ff922b"; ctx.fillRect(-20, -3, 8, 6); }
    else if (q.shape === "wing") { R(-18, -2, 36, 4, burnt || "#5b6b78"); }
    else if (q.shape === "fin") { R(-4, -8, 8, 14, burnt || "#7a8a96"); ctx.fillStyle = "#e03131"; ctx.fillRect(-3, -7, 6, 3); }
    else if (q.shape === "prop") { R(-1, -10, 2, 20, "#adb5bd"); R(-10, -1, 20, 2, "#adb5bd"); }
    else if (q.shape === "turret") { R(-10, -6, 20, 10, burnt || "#6b7d44"); R(8, -4, 20, 3, "#4b5a30"); R(-4, -9, 8, 3, "#ffd43b"); }
    else if (q.shape === "hull") { R(-20, -6, 40, 10, burnt || "#5c6b3a"); }
    else if (q.shape === "track") { R(-9, -3, 18, 6, "#212529"); ctx.fillStyle = "#495057"; for (let i = 0; i < 3; i++) ctx.fillRect(-7 + i * 6, -1, 3, 2); }
    ctx.restore();
  }
  function vehHit(ss, v, x, y) {
    const st = ss.stat, hatch = v.k === "tank" && y < v.y - 16 && Math.abs(x - v.x) < 7, dmg = hatch ? 2 : 1;
    v.hp -= dmg; v.flash = 8; st.hits++; st.streak++; st.best = Math.max(st.best, st.streak); S.coins += 1;
    let p = hatch ? 100 : 50;
    if (v.aim) { p += 50; st.first++; v.aim = false; if (v.k === "heli") v.state = "out"; }
    const shown = pts(ss, p);
    S.hfx.push({ k: "mark", x, y, head: hatch, t: 0 }, { k: "pop", x: v.x, y: v.y - 14, text: hatch ? "HATCH HIT! x2" : "HIT!", sub: `+${shown}`, c: hatch ? "#ff4d4d" : "#fff", t: 0 });
    burst(x, y, "#ffd43b", 10); S.stop = 5; S.shake = Math.max(S.shake, 6); beep(784, .07, "triangle", .06);
    if (v.hp <= 0) vehKill(ss, v, false);
  }
  function vehKill(ss, v, rocket) {
    if (v.dead) return; const st = ss.stat; v.dead = true; v.st = 0; v.hp = 0;
    const mega = pts(ss, VEH[v.k].pts); st.ko++; st.veh++; st.boom = (st.boom || 0) + 1; S.coins += 10;
    boom(v.x, v.y - (v.k === "tank" ? 12 : 0), v.k === "tank");
    if (rocket) crash(v);
    S.hfx.push({ k: "pop", x: VW / 2, y: 70, text: rocket ? "ROCKET KILL!" : "MEGA KILL!", sub: `${VEH[v.k].name} +${mega}`, c: "#ff922b", t: rocket ? 20 : -2, big: true });
    if (v.k === "plane" && v.drops && v.drops.length) { v.drops.forEach((d, i) => dropChute(ss, v.x + (i - (v.drops.length - 1) / 2) * 22, v.y + 6, d.kind)); v.drops = []; say("The plane's down! The paratroopers bailed out: get them!", 3); }
    else say(pickOne(["KABOOM! That was a big one.", "Vehicle down! Mega points!", "Whoa! Nice blast!"]), 2);
  }
  function fireRocket(ss, v, x, y, free) {
    const sc = S.scope; if (!free) S.rockets--; sc.cd = 36; sc.kick = 16; ss.stat.shots++; ss.stat.hits++;
    S.hfx.push({ k: "rocket", x0: VW / 2 + 40, y0: VH + 10, x, y, v, t: 0 }, { k: "smoke", x: VW / 2 + 40, y: VH - 14, t: 0 }, { k: "smoke", x: VW / 2 + 60, y: VH - 8, t: -4 });
    beep(110, .4, "sawtooth", .07); beep(300, .25, "square", .04);
    msg(free ? "MISSILE AWAY!" : `ROCKET AWAY! (${S.rockets} left)`, 60, "#ffa94d");
  }

  /* ---------- arrivals during the round: running in, parachutes, ziplines, jetpacks, the train ---------- */
  const MAXUP = w => w === 1 ? 2 : 3;
  function arrivals(ss) {
    if (!ss.queue.length) return;
    if (ss.list.filter(q => q.alive).length >= MAXUP(ss.w)) { ss.qt = Math.max(ss.qt, 120); return; }
    if (!ss.list.some(q => q.alive) && ss.qt > 90) ss.qt = 90;            /* nobody left on the ridge: the next ones come quickly */
    if (--ss.qt > 0) return;
    const a = ss.queue[0];
    if (a.how === "chute") { if (ss.trans) { ss.qt = 60; return; } const g = []; while (ss.queue.length && ss.queue[0].how === "chute") g.push(ss.queue.shift()); launchTransport(ss, g); }
    else if (a.how === "train") { if (ss.train) { ss.qt = 60; return; } const g = []; while (ss.queue.length && ss.queue[0].how === "train") g.push(ss.queue.shift()); launchTrain(ss, g); }
    else { ss.queue.shift(); spawnArrival(ss, a); }
    ss.qt = 420 + Math.floor(Math.random() * 180) - 20 * ss.w;
  }
  function spawnArrival(ss, a) {
    const dir = Math.random() < .5 ? 1 : -1, edge = dir > 0 ? -14 : VW + 14;
    if (a.how === "jet") { newFoe(ss, "jet", ss.rocks[0], 1, { state: "fly", x: edge, y: 70 + Math.random() * 40, y0: 70 + Math.random() * 40, vx: dir * (1.0 + 0.1 * ss.w), st: 0, ft: 0 }); say("Jetpack trooper in the sky! No drop up there: aim right at him.", 2); return; }
    const [at, side] = freeSlot(ss, dir > 0 ? 0 : VW), lb = LANES[laneOf(ss, at)].base, tx = slotX(ss, at, side);
    if (a.how === "bike") { newFoe(ss, a.kind, at, side, { state: "bike", x: edge, y: LANES[0].base, vx: dir * 2.6, ramp: edge + dir * (70 + Math.random() * 60), jumped: false, vy: 0 }); say("DIRT BIKE! He's going for the ramp: get him in the air!", 3); beep(180, .3, "sawtooth", .04); return; }
    if (a.how === "balloon") { const y0 = 54 + Math.random() * 20; newFoe(ss, a.kind, at, side, { state: "balloon", x: edge, y: y0, y0, vx: dir * 0.85, dropX: Math.max(60, Math.min(VW - 60, tx)) }); say("A HOT-AIR BALLOON! Pop it, or hit the pilot in the basket!", 3); return; }
    if (a.how === "cannon") { const x0 = dir > 0 ? 14 : VW - 14, y0 = LANES[0].base - 16, T = 96; newFoe(ss, a.kind, at, side, { state: "ball", x: x0, y: y0, vx: (tx - x0) / T, vy: -5.8, spin: 0, land: lb });
      S.hfx.push({ k: "cannon", x: x0, y: LANES[0].base, dir, t: 0 }); S.shake = Math.max(S.shake, 6); beep(70, .4, "sawtooth", .07); say("He fired himself out of a CANNON! Catch him in the air!", 3); return; }
    if (a.how === "drill") { newFoe(ss, a.kind, at, side, { state: "drill", x: tx, dt: 0 }); say("The ground's shaking... something's DRILLING up!", 3); beep(90, .5, "sawtooth", .03); return; }
    if (a.how === "glide") { const x0 = edge, y0 = 34, T = 170; newFoe(ss, a.kind, at, side, { state: "glide", x: x0, y: y0, vx: (tx - x0) / T, vy: (lb - 28 - y0) / T }); say("HANG GLIDER coming in! Shoot him before he lands!", 3); return; }
    if (a.how === "zip") { const z = { x0: dir > 0 ? 2 : VW - 2, y0: 26, x1: slotX(ss, at, side), y1: LANES[laneOf(ss, at)].base - 32 * LANES[laneOf(ss, at)].k }; ss.zips.push(z); newFoe(ss, a.kind, at, side, { state: "zip", zt: 0, zip: z, x: z.x0, y: z.y0 }); say("Zipline! Get him before he lands!", 2); beep(1400, .2, "sawtooth", .02); return; }
    newFoe(ss, a.kind, at, side, { state: "run", x: edge, st: 0 }); say(`Enemy running in from the ${dir > 0 ? "left" : "right"}!`, 2);
  }
  function launchTrain(ss, g) {
    const T = { x: -200, v: 0.75, y: HZ + 6, cars: 3 }; ss.train = T;
    g.forEach((a, i) => { const roof = i % 2 === 1, off = 26 + i * 56 + (roof ? 8 : 0), dropX = 150 + i * 95 + Math.random() * 30, [at, side] = freeSlot(ss, dropX);
      newFoe(ss, a.kind, at, side, { state: "train", off, roof, dropX, x: T.x + off, y: 0, st: 0, tst: Math.floor(Math.random() * 80), range: 100 }); });
    say("TRAIN! Knock out the riders before they jump off!", 3); beep(330, .3, "square", .04); setTimeout(() => beep(262, .4, "square", .04), 300);
  }
  function trainTick(ss) {
    const T = ss.train; if (!T) return; T.x += T.v; T.st = (T.st || 0) + 1;
    if (T.x > VW + 20) ss.train = null;
  }

  /* ---------- the round, every frame ---------- */
  /* losing all your hearts at a nest (David, Nov 2026: "when I fail a sniper … I want to restart from the sniper nest (but not get points)"):
     ROUND LOST, then the same round again from the nest, with hearts back and enough rounds, but it earns no points */
  /* out of hearts at a nest (David, Nov 2026: "rather than just losing the round it asks you a question and you can gain three hearts back"):
     a LAST CHANCE question; right = 3 hearts and straight back into the round, wrong = the round is lost (then retried from the nest) */
  function lastChance() {
    const sc = S.scope; if (sc.lost || sc.chance) return;
    if (!S.opts.onChest || window.__noChance) return nestLost();
    sc.chance = true; S.incoming = []; S.paused = true; S.shake = 10; for (const k in KEYS) KEYS[k] = false;
    beep(140, .25, "sawtooth", .06); say("Down to zero! Answer this one right and you're back in!", 4);
    const api = {
      open: () => { if (!S) return null; S.hearts = 3; S.P.inv = 90; S.incoming = []; return { key: "med", name: "Back in the fight", icon: "❤", what: "3 hearts back", before: 0, after: 3 }; },
      lock: () => {},
      resume: () => { if (!S || !S.scope) return; S.paused = false; sc.chance = false; for (const k in KEYS) KEYS[k] = false;
        if (S.hearts <= 0) nestLost(); else { msg("BACK IN THE FIGHT: 3 HEARTS!", 100, "#9be15d"); S.hfx.push({ k: "pop", x: VW / 2, y: 110, text: "BACK IN!", sub: "3 hearts", c: "#8ce99a", t: 0 }); } } };
    S.opts.onChest({ world: S.G.world, pick: "med", direct: true, chance: true, label: "LAST CHANCE! ANSWER RIGHT FOR 3 HEARTS", art: "hearts", back: "Back to the ridge ▶" }, api);
  }
  function nestLost() {
    const sc = S.scope; if (sc.lost) return; sc.lost = true; sc.lostT = 0; S.incoming = []; S.shake = 10; EASE = Math.min(3, EASE + 1);
    beep(110, .4, "sawtooth", .06); setTimeout(() => beep(82, .5, "sawtooth", .06), 220); say("Down! We'll try this ridge again: no points this time.", 4);
  }
  function retryNest() {
    const n = S.scope.nest, old = n.sentries;
    n.sentries = makeSentries(n); n.sentries.noPoints = true; n.sentries.thermal = old.thermal; n.sentries.tank = old.tank; n.retries = (n.retries || 0) + 1;
    S.hearts = Math.max(S.kit.hearts, 3); S.shield = S.kit.shield ? 1 : 0; S.P.inv = 0; S.rounds = Math.max(S.rounds, n.sentries.plan.need + 2);
    S.hfx = []; S.splats = []; S.stop = 0; S.scope = null;
    enterNest(n); msg("RETRY: the same ridge again, but this round earns no points", 160, "#ffb3b3");
  }
  function scopeFrame() {
    const sc = S.scope, ss = sc.nest.sentries;
    if (sc.lost) { if (++sc.lostT >= 110) retryNest(); return; }
    S.hfx.forEach(f => { f.t++; if (f.k === "helmet") { f.x += f.vx; f.y += f.vy; f.vy += 0.25; } if (f.k === "casing") { f.x += f.vx; f.y += f.vy; f.vy += 0.35; if (f.y > VH - 6 && f.vy > 0) { f.vy = -f.vy * 0.4; f.vx *= 0.6; } }
      if (f.k === "rocket" && f.t === 10) vehKill(ss, f.v, true); if (f.k === "crash" && (!S.stop || S.t % 3 === 0)) crashTick(f); });   /* slow motion while the picture freezes */
    S.hfx = S.hfx.filter(f => f.t < ({ pop: 70, helmet: 60, ouch: 50, boom: 60, crash: 190, kaboom: 110, mush: 150, quake: 40, casing: 55, smoke: 70, puff: 40, clang: 26, rocket: 11, missile: 18, cannon: 90, bikeoff: 60, balloonaway: 200, flashpt: 7, flare: 200, bolt: 34 }[f.k] || 26));
    for (const q of ss.list) { if (q.flash > 0) q.flash--; if (q.koT !== undefined) q.koT++; if (q.rag) ragTick(q.rag); if (q.hideIn > 0 && --q.hideIn === 0 && q.alive) { q.state = "hide"; q.st = 0; q.hold = 30; if (q.kind !== "fox") q.x = q.at; } }
    if (S.shake > 0) S.shake--; if (sc.kick > 0) sc.kick *= 0.8; if (sc.kick < 0.3) sc.kick = 0;
    if (S.pip) S.pip.t++;
    if (S.P.inv > 0) S.P.inv--;
    if (S.stop > 0) { S.stop--; return; }
    if (!cardUp(sc)) scopeTick();
    else cardTick(sc);
    S.parts.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .15; p.d--; }); S.parts = S.parts.filter(p => p.d > 0); S.msgs.forEach(m => m.d--); S.msgs = S.msgs.filter(m => m.d > 0);
  }
  function ragTick(r) {
    if (r.land) return; r.vy += 0.3; r.x += r.vx; r.y += r.vy; r.rot += r.vr;
    if (r.y >= r.ground) { if (!r.bounced && r.vy > 1.5) { r.bounced = true; r.vy = -r.vy * 0.35; r.y = r.ground; r.vx *= 0.5; burst(r.x, r.ground + 4, "#c9b48a", 8); beep(110, .06, "triangle"); }
      else { r.land = true; r.y = r.ground; r.rot = (r.vr >= 0 ? 1 : -1) * Math.PI / 2; burst(r.x, r.ground + 4, "#c9b48a", 6); } }
  }
  function scopeTick() {
    const sc = S.scope, ss = sc.nest.sentries, w = S.G.world;
    /* the round is won: a short celebration, then the report */
    if (ss.gate) { if (ss.wonT >= 0 && ++ss.wonT === 90) ss.card = cardFor(ss, true); return; }
    for (const b of S.incoming) {                                              /* bullets and shells flying at you */
      if (!b.eased) { b.eased = true; b.dur = Math.round(b.dur * (1 + 0.18 * EASE)); }
      b.t++;
      if (b.t === b.dur) {
        if (ss.tank && !sc.duck) { msg(b.mortar ? "BOOM! The shell bounced off your armour" : "CLANG! Bullets bounce off your tank", 50, "#ced4da"); beep(1400, .05, "square", .03); S.hfx.push({ k: "clang", x: VW / 2 - 60 + Math.random() * 120, y: VH - 50, t: 0 }); S.shake = Math.max(S.shake, 4); }
        else if (sc.duck) { msg(b.mortar ? "BOOM! The shell missed you" : "WHOOSH! Ducked just in time", 60, "#9be15d"); beep(900, .05, "triangle"); S.hfx.push({ k: "whoosh", t: 0 }); if (b.mortar) { S.shake = 8; beep(70, .3, "sawtooth", .06); } }
        else { const h0 = S.hearts, s0 = S.shield; hurt(b.mortar ? "A mortar shell! Duck when it whistles (hold K)" : "Sniped! When a bullet comes, hold K to duck", 0.25);   /* a hit at a nest costs a quarter heart (David, Nov 2026) */ if (!S || S.over) return;
          if (S.hearts < h0 || S.shield < s0) { ss.hurt++; S.hfx.push({ k: "ouch", t: 0, lost: S.hearts < h0, amt: h0 - S.hearts }); S.shake = 12; } if (S.hearts < h0) { splat(); say(S.hearts <= 1 ? "LAST HEART! Duck when you see a glint!" : pickOne(["Ouch! Duck when you see the red glint (K).", "That hurt! Shoot first, or hold K."]), 3); } }
      }
    }
    S.incoming = S.incoming.filter(b => b.t < b.dur);
    const wasDuck = sc.duck; sc.duck = !!KEYS.duck;
    if (!sc.duck) {
      const v = 2.4; if (KEYS.left) sc.x -= v; if (KEYS.right) sc.x += v; if (KEYS.up || KEYS.jump) sc.y -= v; if (KEYS.down) sc.y += v;
      sc.x = Math.max(16, Math.min(VW - 16, sc.x)); sc.y = Math.max(24, Math.min(VH - 30, sc.y));
      if (S.mg > 0 && KEYS.fire) { pressed("fire"); if (sc.cd <= 0) scopeFire(true); }   /* the machine gun: hold J */
      else if (pressed("fire")) scopeFire();
      if (pressed("rocket")) scopeRocket();
    } else if (ss.fog > 0) { ss.fog = Math.max(0, ss.fog - 0.04); sc.wipe = 12; if (!wasDuck && ss.fog > 0.3) beep(500, .06, "triangle", .02); }
    if (pressed("leave") || pressed("use")) { ss.card = cardFor(ss, false); return; }
    if (sc.cd > 0) sc.cd--; if (sc.flash > 0) sc.flash--; if (sc.wipe > 0) sc.wipe--;
    /* out of rounds: a slow supply drop (never stuck) */
    if (S.rounds <= 0) { if (++sc.supply === 300) { S.rounds += 2; msg("Supply drop: +2 sniper rounds (gather bullets to skip the wait)", 120, "#9be15d"); say("Supply drop! Two more rounds. Make them count!", 2); sc.supply = 0; } else if (sc.supply === 1) msg("Out of rounds: a supply drop is on its way…", 120, "#ffd43b"); } else sc.supply = 0;
    arrivals(ss); vehTick(ss); trainTick(ss); looksTick(ss); boxTick(ss);
    if (ss.truck) truckTick(ss);
    npcTick(ss);
    for (const s of ss.list) if (s.alive && !s.freeze) foeTick(ss, s, w);
    ss.list = ss.list.filter(q => q.alive || !q.rag || q.canRevive || (q.koT || 0) < 160);
    if (!ss.gate && foesLeft(ss) === 0) winRound(ss);
  }
  function winRound(ss) {
    ss.gate = true; ss.wonT = 0; S.incoming = []; ss.box = null; if (!ss.hurt && EASE > 0) EASE--;
    const g = S.ents.find(e => e.t === "gate" && e.nest === ss.nest.id); if (g) S.G.gateOpen[g.col] = true;
    if (ss.mis.k === "rescue" && !ss.mis.failed) missionDone(ss);
    if (ss.mis.k === "convoy" && ss.truck && !ss.truck.dead) missionDone(ss);
    if (ss.mis.k === "train" && !ss.mis.failed) missionDone(ss);
    if (ss.mis.k === "assault") ss.mis.done = true;
    const won = pts(ss, 500), flaw = ss.hurt ? 0 : pts(ss, 300);
    if (ss.noPoints) ss.bonus = [["Retry from the nest: no points", 0]]; else ss.bonus = [["Round won", won]].concat(flaw ? [["No hits taken", flaw]] : []).concat(ss.mis.done && MISSIONS[ss.mis.k].bonus ? [[MISSIONS[ss.mis.k].name, Math.round(MISSIONS[ss.mis.k].bonus * (ss.x2 ? 2 : 1))]] : []);
    S.hfx.push({ k: "pop", x: VW / 2, y: 110, text: "ROUND WON!", sub: ss.noPoints ? "THE GATE IS OPEN (a retry: no points)" : `+${won}${flaw ? ` · NO HITS TAKEN +${flaw}` : ""}`, c: "#ffd43b", t: -20, big: true });
    S.coins += 5; beep(392, .1, "triangle"); setTimeout(() => { beep(523, .1, "triangle"); beep(659, .12, "triangle"); }, 150); setTimeout(() => beep(1046, .3, "triangle"), 330);
    say("ROUND WON! The gate is open!", 4);
  }
  function foeTick(ss, s, w) {
    s.st++; if (s.expose > 0) s.expose--;
    /* on the ground, a soldier stands in his rock's row; running to another rock he moves smoothly to its row */
    if (!AIR[s.state] && s.kind !== "fox") {
      const lane = s.state === "run" && s.body ? (s.bodyLane !== undefined ? s.bodyLane : laneOf(ss, s.at)) : laneOf(ss, s.at), L = LANES[lane];
      if (s.state === "run") { s.base += (L.base - s.base) * 0.12; s.k += (L.k - s.k) * 0.12; } else if (s.state !== "heal") { s.base = L.base; s.k = L.k; }
      s.lane = lane; s.range = w >= 2 ? (lane + 1) * 100 : 100;
    }
    const glint = (s.kind === "fox" ? 48 : 70) - 8 * w + (s.kind === "shield" ? 20 : 0);
    switch (s.state) {
      case "chute": s.y += 0.45 + 0.05 * w; s.x += Math.sin(s.st / 30) * 0.3;
        if (s.y >= LANES[laneOf(ss, s.at)].base - 26) { s.state = "run"; s.base = s.y + 26; s.tx = slotX(ss, s.at, s.side); s.st = 0; say("A paratrooper landed! One more on the ridge.", 1); } return;
      case "zip": { s.zt++; const p = Math.min(1, s.zt / 110), z = s.zip; s.x = z.x0 + (z.x1 - z.x0) * p; s.y = z.y0 + (z.y1 - z.y0) * p - 2;
        if (p >= 1) { s.state = "peek"; s.x = s.tx; s.base = LANES[laneOf(ss, s.at)].base; s.st = 0; s.hold = 50; ss.zips = ss.zips.filter(q => q !== z); } return; }
      case "fly": case "hover": { s.ft++; if (s.state === "fly") { s.x += s.vx; if ((s.x > VW - 30 && s.vx > 0) || (s.x < 30 && s.vx < 0)) s.vx = -s.vx; s.y = s.y0 + Math.sin(s.st / 34) * 18;
          if (s.ft > 230 - 20 * w && s.x > 40 && s.x < VW - 40) { s.state = "hover"; s.ft = 0; } }
        else { s.y += Math.sin(s.ft / 8) * 0.3; if (s.ft === glint + 25) { S.incoming.push({ x0: s.x, y0: s.y, t: 0, dur: Math.max(22, 36 - 4 * w) }); beep(260, .08, "sawtooth"); S.hfx.push({ k: "muzzle", x: s.x + 18, y: s.y - 2, t: 0 }); }
          if (s.ft > glint + 50) { s.state = "fly"; s.ft = 0; } } return; }
      case "train": { const T = ss.train; if (!T) { s.state = "leap"; s.vx = 0; s.vy = 0; return; }
        s.x = T.x + s.off; s.y = s.roof ? T.y - 24 - 18 : T.y - 24 + 3;
        if (s.taim != null) { s.taim++; if (s.taim === glint + 25) { S.incoming.push({ x0: s.x, y0: s.y + 6, t: 0, dur: Math.max(22, 36 - 4 * w) }); beep(220, .08, "sawtooth"); S.hfx.push({ k: "muzzle", x: s.x + 18, y: s.y + 4, t: 0 }); s.taim = null; s.tst = 0; } }
        else if (++s.tst > 150 && s.x > 30 && s.x < VW - 30) s.taim = 0;
        if (s.x >= s.dropX) { s.state = "leap"; s.taim = null; s.vx = (s.tx > s.x ? 1 : -1) * 0.8; s.vy = -3; if (ss.mis.k === "train") missionFail(ss, "a rider jumped off the train"); say("He jumped off the train! He's on the ridge now.", 2); }
        return; }
      case "bike": { if (!s.jumped && (s.vx > 0 ? s.x >= s.ramp : s.x <= s.ramp)) { s.jumped = true; s.vy = -4.3; burst(s.x, s.y, "#c9b48a", 8); beep(520, .1, "square", .04); }
        s.x += s.vx; if (s.jumped) { s.vy += 0.22; s.y += s.vy; if (s.vy > 0 && s.y >= LANES[0].base) { S.hfx.push({ k: "bikeoff", x: s.x, y: LANES[0].base, vx: s.vx * 0.8, t: 0 }); burst(s.x, LANES[0].base, "#c9b48a", 10); beep(200, .1, "triangle");
          s.state = "run"; s.base = LANES[0].base; s.k = LANES[0].k; s.y = undefined; s.st = 0; } }
        if (s.x < -40 || s.x > VW + 40) { s.state = "run"; s.x = Math.max(0, Math.min(VW, s.x)); s.y = undefined; } return; }
      case "ball": s.vy += 0.12; s.x += s.vx; s.y += s.vy; s.spin += 0.35;
        if (s.vy > 0 && s.y >= s.land - 9) { s.state = "run"; s.base = s.land; s.y = undefined; s.st = 0; burst(s.x, s.land, "#c9b48a", 12); S.shake = Math.max(S.shake, 3); beep(110, .12, "triangle"); } return;
      case "glide": s.x += s.vx; s.y += s.vy; if (s.y >= LANES[laneOf(ss, s.at)].base - 28) { s.state = "run"; s.base = s.y + 28; s.y = undefined; s.st = 0; burst(s.x, s.base, "#c9b48a", 6); } return;
      case "balloon": s.x += s.vx; s.y = s.y0 + Math.sin(s.st / 40) * 3;
        if (s.vx > 0 ? s.x >= s.dropX : s.x <= s.dropX) { S.hfx.push({ k: "balloonaway", x: s.x, y: s.y, vx: s.vx, t: 0 }); s.state = "chute"; s.y += 30; say("The pilot jumped! Parachute: sky shot!", 2); } return;
      case "drill": s.dt++; if (s.dt === 70) { burst(s.x, LANES[laneOf(ss, s.at)].base, "#c9b48a", 18); S.shake = Math.max(S.shake, 5); beep(80, .3, "sawtooth", .06); }
        if (s.dt >= 110) { s.state = "peek"; s.base = LANES[laneOf(ss, s.at)].base; s.k = LANES[laneOf(ss, s.at)].k; s.lane = laneOf(ss, s.at); s.st = 0; s.hold = 60; } return;
      case "leap": s.vy += 0.3; s.x += s.vx; s.y += s.vy; if (s.y + FH >= LANES[laneOf(ss, s.at)].base) { s.base = s.y + FH; s.y = undefined; s.state = "run"; s.st = 0; burst(s.x, s.base, "#c9b48a", 6); } return;
      case "aim": {
        if (s.st >= glint + 25) {                                              /* the shot: a bullet you can see coming (or at the truck) */
          const b = eBox(s);
          if (s.tgt === "truck" && ss.truck && !ss.truck.dead) truckHit(ss, s);
          else { S.incoming.push({ x0: s.x - 10, y0: b.top + 9, t: 0, dur: Math.max(16, 34 - 4 * w - (s.kind === "fox" ? 8 : 0)) }); beep(220, .08, "sawtooth"); }
          S.hfx.push({ k: "muzzle", x: s.x + 8, y: b.top + 6, t: 0 });
          s.state = "hide"; s.st = 0; s.hold = 35 + Math.random() * 40; s.tgt = null; if (s.kind !== "fox") s.x = s.at;
        }
        return; }
      case "load": if (s.st >= 80 - 4 * w) { S.incoming.push({ mortar: true, x0: s.x, y0: FAR - 40, t: 0, dur: 84 - 6 * w }); S.hfx.push({ k: "mortarUp", x: s.x + 10, y: FAR - 24, t: 0 }); beep(160, .12, "square", .05); say("Mortar shell! Duck when it whistles down (K).", 2);
          s.state = "hide"; s.st = 0; s.hold = 120 + Math.random() * 60; s.x = s.at; } return;
      case "run": { const sp = s.kind === "medic" ? 1.0 + 0.2 * w : 0.6 + 0.25 * w; s.x += Math.sign(s.tx - s.x) * sp;
        if (Math.abs(s.tx - s.x) <= sp) { s.x = s.tx; s.st = 0;
          if (s.kind === "medic" && s.body) { s.state = "heal"; say("MEDIC! He's waking someone up: stop him!", 3); }
          else { s.state = "peek"; s.hold = 50 + Math.random() * 50 - 5 * w; } }
        return; }
      case "heal": { const q = ss.list.find(q => q.id === s.body);
        if (!q || q.alive) { s.body = null; s.state = "peek"; s.st = 0; s.hold = 30; return; }
        if (s.st >= 170) { revive(ss, q); s.body = null; const [at, side] = freeSlot(ss, s.x); s.at = at; s.side = side; s.tx = slotX(ss, at, side); s.state = "run"; s.st = 0; }
        return; }
    }
    if (s.st < s.hold) return;
    const r = Math.random(), out = () => { if (s.kind !== "fox") s.x = slotX(ss, s.at, s.side); };
    if (s.kind === "medic") {
      const body = ss.list.find(q => !q.alive && q.canRevive && q.rag && q.rag.land && !q.healer && (q.koT || 0) > 50);
      if (body && r < 0.7) { body.healer = s.id; s.body = body.id; s.tx = body.rag.x + (body.rag.x > s.x ? -12 : 12); s.bodyLane = body.lane; s.state = "run"; s.st = 0; return; }
    }
    if (s.state === "hide") { if (s.kind !== "fox") s.side = Math.random() < 0.5 ? -1 : 1; out();
      const aimP = (s.kind === "fox" ? 0.75 : s.kind === "medic" ? 0 : (0.45 + 0.08 * w)) * EASE_AIM[EASE];
      if (r < aimP) { if (s.kind === "mortar") { s.state = "load"; s.st = 0; } else { s.state = "aim"; s.st = 0; s.tgt = ss.truck && !ss.truck.dead && ss.truck.x > 20 && ss.truck.x < VW - 20 && Math.random() < 0.5 ? "truck" : null; if (s.tgt) say("He's aiming at the TRUCK! Shoot him first!", 2); } }
      else { s.state = "peek"; s.st = 0; s.hold = 45 + Math.random() * 40 - 5 * w; } }
    else if (s.state === "peek") {
      if (s.kind !== "fox" && r < 0.2 + 0.1 * w) { const [at, side] = freeSlot(ss); s.at = at; s.side = side; s.tx = slotX(ss, at, side); s.state = "run"; s.st = 0; }
      else { s.state = "hide"; s.st = 0; s.hold = 40 + Math.random() * 60; if (s.kind !== "fox") s.x = s.at; } }
  }
  function revive(ss, q) {
    q.alive = true; q.hp = 1; q.revived = true; q.canRevive = false; q.state = "run"; q.x = q.rag.x; q.base = q.rag.ground + 4 * (q.k || 1); q.rag = null; q.koT = undefined; q.healer = null; q.st = 0;
    const [at, side] = freeSlot(ss, q.x); q.at = at; q.side = side; q.tx = slotX(ss, at, side); q.range = rangeAt(ss, at);
    ss.stat.revives++; S.hfx.push({ k: "pop", x: q.x, y: FAR - 50, text: "REVIVED!", c: "#ff8787", t: 0 }); beep(660, .1, "triangle"); beep(440, .15, "triangle");
    say("Too late, he woke him up! Medics first next time.", 3);
  }
  function truckTick(ss) {
    const T = ss.truck; if (T.flash > 0) T.flash--;
    if (T.dead) return; T.x += T.v;
    if (T.x > VW + 60) { ss.truck = null; if (ss.mis.k === "convoy") missionDone(ss); say("The truck made it across! Convoy safe!", 3); }
  }
  function truckHit(ss, s) {
    const T = ss.truck; T.hp--; T.flash = 10; burst(T.x, FAR + 22, "#ff922b", 12); beep(120, .2, "sawtooth", .05); S.shake = 5;
    if (T.hp <= 0) { T.dead = true; boom(T.x, FAR + 20, true); missionFail(ss, "the truck was destroyed"); say("They got the truck! Win the round anyway!", 3); }
    else say(`The truck's hit! ${T.hp} more and it's done for.`, 3);
  }
  function npcTick(ss) {
    for (const n of ss.npcs) {
      n.st++;
      if (n.k === "decoy") { if (n.hit) { n.ht++; if (n.ht > 70) n.gone = true; continue; }
        if (n.st > n.hold) { n.st = 0; n.raise = !n.raise; n.hold = n.raise ? 140 + Math.random() * 80 : 120 + Math.random() * 140; }
        n.up += ((n.raise ? 1 : 0) - n.up) * 0.15; continue; }
      if (n.k === "sci") { if (n.gone) continue;
        if (n.down > 0) { if (--n.down === 0) { n.run = true; n.dir = n.x < VW / 2 ? -1 : 1; } continue; }
        if (n.run) { n.x += n.dir * 1.6; if (n.x < -20 || n.x > VW + 20) n.gone = true; continue; }
        if (n.stop > 0) { n.stop--; continue; }
        n.x += n.dir * 0.32; if (n.x < 30 || n.x > VW - 30) n.dir = -n.dir; if (Math.random() < 0.004) n.stop = 90; }
    }
  }
  /* each place's own weather at the nest (see NEST_LOOK below) */
  function looksTick(ss) {
    const bg = S.G.biome.bg;
    if (bg === "icecave") { ss.fog = Math.min(1, ss.fog + 1 / 1500); if (ss.fog > 0.45 && !ss.fogSaid) { ss.fogSaid = true; say("The lens is fogging up! Hold K for a moment to wipe it.", 2); } }
    if (bg === "mine") { if (--ss.flare <= 0) { ss.flare = 380 + Math.floor(Math.random() * 120); S.hfx.push({ k: "flare", x: 80 + Math.random() * 320, y: 140, t: 0 }); beep(900, .2, "sine", .02); }
      if (!ss.darkSaid) { ss.darkSaid = true; say("It's dark down here! Watch for red visors, and wait for the flares.", 1); } }
    if (bg === "storm") { if (--ss.light <= 0) { ss.light = 240 + Math.floor(Math.random() * 240); ss.lightT = 40; S.hfx.push({ k: "bolt", x: 60 + Math.random() * 360, t: 0 }); setTimeout(() => beep(55, .6, "sawtooth", .06), 200); } if (ss.lightT > 0) ss.lightT--; }
  }

  /* ---------- the reports ---------- */
  function cardFor(ss, won) {
    const st = ss.stat, acc = st.shots ? Math.round(100 * st.hits / st.shots) : 0;
    const ridgeBest = S.opts.bestRidge || 0, isBest = st.score > ridgeBest && st.score > 0;
    if (isBest) { S.newRidgeBest = st.score; beep(523, .1, "triangle"); beep(659, .1, "triangle"); beep(1046, .25, "triangle"); }
    const left = foesLeft(ss), m = mood(Object.assign({}, st, { acc, gate: ss.gate, left, won, hurt: ss.hurt }));
    const c = Object.assign({}, st, { acc, isBest, ridgeBest, t: 0, mood: m, gate: ss.gate, won, left, total: ss.plan.total, roast: pickOne(ROASTS[m]),
      mission: Object.assign({ k: ss.mis.k, done: ss.mis.done, failed: ss.mis.failed, why: ss.mis.why || "" }, MISSIONS[ss.mis.k]), bonus: ss.bonus || [], prize: ss.prize && WHEEL.find(q => q.k === ss.prize), pip: pipImg() });
    cardOut("report", c);
    return c;
  }
  function closeCard() { const ss = S.scope.nest.sentries; S.scope = null; ss.card = null; cardOut(null); S.pip = null; if (!ss.gate) msg(`The gate is still shut: ${foesLeft(ss)} enemies left at the nest`, 120, "#ffb3b3"); }
  /* the level's sniper totals, added up from every nest once at the end (so nothing is counted twice) */
  function snipeTotals() {
    const t = { score: 0, ko: 0, head: 0, shots: 0, hits: 0, best: 0, first: 0, ridgeMax: 0, rounds: 0 };
    for (const n of S.ents.filter(e => e.t === "nest")) { const st = n.sentries.stat; for (const k of ["score", "ko", "head", "shots", "hits", "first", "veh", "combo", "decoys", "sci"]) t[k] = (t[k] || 0) + (st[k] || 0); t.best = Math.max(t.best, st.best); t.ridgeMax = Math.max(t.ridgeMax, st.score); if (n.sentries.gate) t.rounds++; }
    return t;
  }
  /* the commentator (Pip): a playful roast after every ridge, whether it went badly or well; it teases the aim, never the child */
  const ROASTS = {
    none: ["You didn't fire a single shot. Very peaceful. Very strange.", "Zero shots. Are you a sniper or a bird-watcher? (I'm a bird. I'd know.)", "The rifle wants to know if it did something wrong."],
    zero: ["Zero hits! The enemies are still laughing. Were you aiming at the clouds?", "Not one hit. The rocks say thanks for leaving them alone.", "Your bullets went on a holiday. Nobody knows where.", "Missed them all! Even the enemies felt sorry for you."],
    shut: ["You left with enemies still on the ridge. They're having a party without you.", "Leaving already? The ridge isn't clear, and the gate's still shut!", "Tactical retreat! Very wise. Now come back and finish them."],
    decoy: ["You shot more straw dummies than soldiers. The scarecrows want a word.", "Decoys: 2. You: 0. Look for the bucket helmets!"],
    sci: ["You hit a scientist! They were just here to study rocks.", "The scientists would like you to stop shooting at the clever people."],
    bad: ["That aim was so wobbly the scope got seasick.", "You hit more rocks than a landslide does.", "The enemies asked if you were shooting with your eyes shut.", "Some hits! Mostly misses. The misses are winning."],
    ok: ["Half hits, half misses. Perfectly... medium.", "Not bad! Not great either. A solid 'meh' from the ridge.", "Some of your shots hit. The others are still flying somewhere."],
    good: ["Okay, okay, you're good. Don't let it go to your head (your bullets did).", "Sharp shooting! The enemies want a rematch. And a hug.", "Nice! Your teacher would give that a sticker. A small one."],
    veh: ["KABOOM! The pilots would like their vehicle back. In one piece, please.", "You knocked things out of the SKY. The pilots would like a word.", "Planes, choppers, tanks... is there anything you won't shoot?"],
    heads: ["So many headshots the enemies are ordering bigger helmets.", "Headshot after headshot. The helmet shop is sold out."],
    flawless: ["Round won without a scratch! Did you bribe the enemies?", "Flawless! Not one hit taken. I'm a parrot and even I'm impressed.", "Not a scratch on you. The enemies have filed a complaint. It was ignored."],
    perfect: ["Every shot hit! Did you bribe the enemies?", "100% accuracy. Now try being this accurate with your spelling.", "Perfect aim. The enemies have filed a complaint. It was ignored."] };
  const pickOne = a => a[Math.floor(Math.random() * a.length)];
  /* which kind of roast fits (the page shows a matching emoji) */
  function mood(st) {
    if (!st.shots) return "none";
    if (!st.hits) return "zero";
    if ((st.sci || 0) >= 1) return "sci";
    if ((st.decoys || 0) >= 2) return "decoy";
    if (st.gate === false && (st.left || 0) > 0) return "shut";
    if (st.acc >= 100 && st.hits >= 3) return "perfect";
    if (st.won && !st.hurt && st.acc >= 70) return "flawless";
    if ((st.veh || 0) >= 2) return "veh";
    if (st.head >= 3 && st.head >= st.ko / 2) return "heads";
    return st.acc < 35 ? "bad" : st.acc < 65 ? "ok" : "good";
  }
  function roast(st) { return pickOne(ROASTS[mood(st)]); }

  /* =====================================================================================================
     DRAWING
     ===================================================================================================== */
  const K = "#1b1b2f";
  const LOOK = {
    rifle:  { helm: "#5c6b3a", suit: "#2f9e44", suit2: "#237a35", visor: "#ff6b6b", skin: "#f2c8a0" },
    medic:  { helm: "#f8f9fa", suit: "#e9ecef", suit2: "#ced4da", visor: "#74c0fc", skin: "#e0ac7e", cross: true },
    shield: { helm: "#212529", suit: "#364fc7", suit2: "#283c9e", visor: "#ffd43b", skin: "#c68e64" },
    mortar: { helm: "#7a4a2a", suit: "#a0703c", suit2: "#7f5730", visor: "#ff922b", skin: "#f2c8a0" },
    jet:    { helm: "#e8590c", suit: "#fd7e14", suit2: "#d9480f", visor: "#99e9f2", skin: "#f2c8a0" },
    fox:    { helm: "#d9480f", suit: "#5c3d2e", suit2: "#4a3125", visor: "#212529", skin: "#fff4e6", ears: true },
    decoy:  { helm: "#868e96", suit: "#c9a75a", suit2: "#a8873e", visor: null, skin: "#e9cf8a", straw: true },
    sci:    { helm: "#7a4a2a", suit: "#ffffff", suit2: "#dee2e6", visor: "#a5d8ff", skin: "#f2c8a0", coat: true } };
  /* one of our figures, front view, drawn from its top centre (0, 0), 30 px tall.
     pose: stand | aim | run1 | run2 | kneel | chute | fly | hands | load */
  function drawFigure(ctx, kind, pose, o) {
    o = o || {}; const L = LOOK[kind], hot = o.heat, C = c => hot || (o.flash ? "#ffffff" : c);
    const R = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    const part = (c, x, y, w, h) => { if (!hot) R(K, x - 1, y - 1, w + 2, h + 2); R(C(c), x, y, w, h); };
    if (kind === "jet") { part("#adb5bd", -11, 11, 4, 11); part("#adb5bd", 7, 11, 4, 11); if (pose === "fly" && !hot) { const f = S && S.t % 4 < 2; R(f ? "#ffd43b" : "#ff922b", -10, 22, 2, f ? 6 : 4); R(f ? "#ff922b" : "#ffd43b", 8, 22, 2, f ? 4 : 6); } }
    /* legs (a stick for a decoy) */
    if (L.straw) part("#7a5230", -1, 21, 3, 10);
    else if (pose === "kneel") { part(C(L.suit2), -6, 22, 5, 4); part(C(L.suit2), 1, 22, 6, 4); part("#343a40", -7, 25, 6, 3); part("#343a40", 2, 25, 6, 3); }
    else if (pose === "fly" || pose === "chute") { part(C(L.suit2), -5, 22, 4, 7); part(C(L.suit2), 1, 22, 4, 6); part("#343a40", -5, 28, 4, 2); part("#343a40", 1, 27, 4, 2); }
    else { const a = pose === "run1" ? 2 : pose === "run2" ? -2 : 0; part(C(L.suit2), -6 + a, 22, 5, 7); part(C(L.suit2), 1 - a, 22, 5, 7); part("#343a40", -7 + a, 28, 6, 2); part("#343a40", 1 - a, 28, 6, 2); }
    /* body */
    part(C(L.suit), -7, 11, 14, 12); R(C(L.suit2), -7, 19, 14, 2);
    if (L.coat) { R(C("#dee2e6"), -1, 12, 2, 10); R(C("#74c0fc"), 3, 13, 2, 3); }
    if (L.cross && !hot) { R("#e03131", -1, 13, 2, 6); R("#e03131", -3, 15, 6, 2); }
    if (kind === "shield" && !hot) R("#91a7ff", -5, 12, 10, 2);
    /* arms and the rifle */
    const armC = C(L.suit);
    if (pose === "hands" || pose === "chute" || pose === "load") { part(armC, -10, 3, 3, 10); part(armC, 7, 3, 3, 10); part(C(L.skin), -10, 1, 3, 3); part(C(L.skin), 7, 1, 3, 3);
      if (pose === "chute" && !hot) { R("#ced4da", -9, -6, 1, 8); R("#ced4da", 8, -6, 1, 8); }
      if (pose === "load" && !hot) { R(K, -3, -6, 6, 8); R("#495057", -2, -5, 4, 6); R("#ffd43b", -2, -6, 4, 2); } }
    else if (pose === "aim" && !L.straw) { part(armC, -9, 12, 3, 5); part(armC, 6, 12, 3, 5); part(C(L.skin), -6, 13, 3, 3); part(C(L.skin), 3, 14, 3, 3);
      if (!hot) { R(K, -4, 8, 8, 8); R("#343a40", -3, 9, 6, 6); R("#868e96", -3, 9, 6, 1); R("#111", -1, 11, 3, 3); R(K, -6, 7, 3, 3); } }
    else { part(armC, -10, 12, 3, 9); part(armC, 7, 12, 3, 9); part(C(L.skin), -10, 20, 3, 3); part(C(L.skin), 7, 20, 3, 3);
      if (!L.straw && !L.coat && kind !== "medic" && !hot) { ctx.strokeStyle = K; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-9, 21); ctx.lineTo(9, 12); ctx.stroke(); ctx.strokeStyle = "#495057"; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-9, 21); ctx.lineTo(9, 12); ctx.stroke(); }
      if (L.coat && !hot) { R(K, 6, 14, 6, 8); R("#f1f3f5", 7, 15, 4, 6); R("#868e96", 8, 16, 2, 1); R("#868e96", 8, 18, 2, 1); }
      if (kind === "medic" && !hot) { R(K, -12, 16, 6, 6); R("#e03131", -11, 17, 4, 4); R("#fff", -10, 18, 2, 2); } }
    /* head */
    part(C(L.skin), -5, 5, 10, 7);
    if (L.straw) { if (!hot) { R(K, -3, 7, 1, 1); R(K, -2, 8, 1, 1); R(K, -3, 9, 1, 1); R(K, -1, 7, 1, 1); R(K, -1, 9, 1, 1); R(K, 1, 7, 1, 1); R(K, 2, 8, 1, 1); R(K, 1, 9, 1, 1); R(K, 3, 7, 1, 1); R(K, 3, 9, 1, 1); R("#a8873e", -3, 10, 6, 1); } }
    else if (L.coat) { if (!hot) { R(K, -4, 7, 3, 2); R(K, 1, 7, 3, 2); R(L.visor, -3, 7, 1, 1); R(L.visor, 2, 7, 1, 1); R(K, -1, 7, 2, 1); R("#c0392b", -1, 10, 3, 1); } }
    else if (!hot) { R(K, -5, 6, 10, 3); R(o.dark ? "#ff2b2b" : L.visor, -4, 7, 8, 1); if (kind === "fox") { R("#fff4e6", -5, 9, 10, 3); R(K, -1, 9, 2, 1); } }
    /* helmet, hood, cap or hair */
    if (L.straw) { part(C(L.helm), -6, -1, 12, 6); if (!hot) { R("#adb5bd", -6, -1, 12, 1); ctx.strokeStyle = K; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, -1, 5, Math.PI, 0); ctx.stroke(); } }
    else if (L.coat) { part(C(L.helm), -6, 1, 12, 5); R(C(L.helm), -6, 5, 2, 3); R(C(L.helm), 4, 5, 2, 3); }
    else { if (L.ears) { ctx.fillStyle = hot || K; ctx.beginPath(); ctx.moveTo(-7, 2); ctx.lineTo(-5, -6); ctx.lineTo(-1, 1); ctx.fill(); ctx.beginPath(); ctx.moveTo(7, 2); ctx.lineTo(5, -6); ctx.lineTo(1, 1); ctx.fill();
        if (!hot) { ctx.fillStyle = L.helm; ctx.beginPath(); ctx.moveTo(-6, 1); ctx.lineTo(-5, -4); ctx.lineTo(-2, 1); ctx.fill(); ctx.beginPath(); ctx.moveTo(6, 1); ctx.lineTo(5, -4); ctx.lineTo(2, 1); ctx.fill(); } }
      part(C(L.helm), -6, 0, 12, 6); part(C(L.helm), -7, 4, 14, 2);
      if (L.cross && !hot) { R("#e03131", -1, 1, 2, 4); R("#e03131", -2, 2, 4, 2); }
      if (!hot) R("rgba(255,255,255,.3)", -5, 1, 6, 1); }
  }
  /* a figure as a picture for the page's cards */
  const PORT = {};
  function portrait(kind) {
    if (PORT[kind]) return PORT[kind];
    try { const c = document.createElement("canvas"); c.width = 72; c.height = 72; const x = c.getContext("2d"); x.imageSmoothingEnabled = false;
      x.fillStyle = kind === "sci" || kind === "decoy" ? "#3b5bdb" : kind === "fox" ? "#862e9c" : "#c92a2a"; x.fillRect(0, 0, 72, 72);
      x.save(); x.translate(36, 14); x.scale(1.7, 1.7); x.translate(0, 0); drawFigure(x, kind, kind === "sci" ? "stand" : kind === "jet" ? "fly" : kind === "mortar" ? "load" : "stand"); x.restore();
      if (kind === "shield") { x.fillStyle = "rgba(160,185,220,.75)"; x.fillRect(20, 26, 32, 40); x.strokeStyle = K; x.lineWidth = 3; x.strokeRect(20, 26, 32, 40); x.fillStyle = K; x.fillRect(28, 34, 16, 4); }
      return (PORT[kind] = c.toDataURL()); } catch (e) { return ""; }
  }
  /* Pip the parrot (our own character), as a picture for the page's ridge report */
  let PIPIMG = null;
  function pipImg() { if (PIPIMG) return PIPIMG; try { const c = document.createElement("canvas"); c.width = 64; c.height = 64; const x = c.getContext("2d"); x.imageSmoothingEnabled = false; x.save(); x.scale(2, 2); drawPip(x, 14, 4, 0); x.restore(); return (PIPIMG = c.toDataURL()); } catch (e) { return ""; } }
  function drawPip(ctx, x, y, t) {
    const b = Math.round(Math.sin(t / 10) * 1.5), R = (c, a, bb, w, h) => { ctx.fillStyle = c; ctx.fillRect(x + a, y + bb + b, w, h); };
    R(K, 3, 1, 10, 22); R(K, 1, 6, 14, 14); R("#40c057", 4, 2, 8, 20); R("#2f9e44", 2, 7, 12, 12); R("#ffd43b", 4, 14, 6, 6);
    R("#e03131", 4, 1, 6, 3); R(K, 9, 4, 3, 3); R("#fff", 9, 4, 2, 2); R(K, 12, 6, 5, 4); R("#ffa94d", 12, 6, 4, 3); R("#e8590c", 12, 8, 3, 1);
    R("#1c7ed6", 0, 9, 4, 10); R("#1971c2", 0, 16, 3, 5); R(K, 4, 22, 2, 4); R(K, 9, 22, 2, 4); R("#ffa94d", 4, 22, 1, 3); R("#ffa94d", 9, 22, 1, 3);
    R("#e03131", 5, 21, 3, 6); R("#fab005", 7, 22, 2, 5);
  }
  /* each place's own look at the nest */
  const NEST_LOOK = {
    mesa:    { cover: "#a0703c", cover2: "#c48a4e", tip: "Dusty Canyon: heat and dust, nothing to hide behind but boulders." },
    icecave: { cover: "#a5d8ff", cover2: "#e7f5ff", tip: "Frozen Caves: the lens fogs up. Hold K for a moment to wipe it." },
    jungle:  { cover: "#2b8a3e", cover2: "#51cf66", tip: "Vine Jungle: big leaves sway across the scope and hide the enemies." },
    foundry: { cover: "#5c5f66", cover2: "#868e96", tip: "Lava Foundry: the heat makes the air shimmer. Wait for a steady moment." },
    skyline: { cover: "#4c4f86", cover2: "#7a7fc4", tip: "Neon Rooftops: night time. Enemies hide behind the air-con boxes." },
    peaks:   { cover: "#868e96", cover2: "#ffffff", tip: "Gale Peaks: snow blows across the view." },
    mine:    { cover: "#6b4f2a", cover2: "#8c6a3e", tip: "Lantern Mine: it's DARK. Look for red visors and wait for the flares." },
    storm:   { cover: "#4b3a66", cover2: "#7a64a3", tip: "Thunder Ridge: dark between the lightning flashes." } };
  function drawNestBG(ctx, B, ss) {
    const t = S.t, bg = B.bg;
    const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, B.sky[0]); g.addColorStop(1, B.sky[1]); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    const R = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    if (bg === "mesa") { ctx.fillStyle = "#ffe8a8"; ctx.beginPath(); ctx.arc(390, 60, 22, 0, 7); ctx.fill();
      for (const [x, w2, h] of [[20, 90, 70], [150, 60, 50], [250, 120, 80], [400, 70, 60]]) { R(B.far, x, HZ - h, w2, h); R(B.mid, x + 6, HZ - h + 10, w2 - 12, 4); R("rgba(0,0,0,.12)", x + w2 - 10, HZ - h, 10, h); }
      for (const x of [60, 200, 340, 450]) { R("#2b8a3e", x, HZ - 18, 4, 18); R("#2b8a3e", x - 5, HZ - 12, 4, 2); R("#2b8a3e", x - 5, HZ - 16, 2, 5); R("#2b8a3e", x + 5, HZ - 11, 4, 2); R("#2b8a3e", x + 7, HZ - 15, 2, 5); } }
    else if (bg === "icecave") { ctx.fillStyle = "#cfe8ff"; for (let x = 0; x < VW; x += 30) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 15, 24 + (x * 7) % 30); ctx.lineTo(x + 30, 0); ctx.fill(); }
      for (let x = 0; x < VW; x += 4) { const y = 120 + Math.round(14 * Math.sin(x / 50) + 6 * Math.sin(x / 17)); R(B.far, x, y, 4, VH); }
      R("rgba(160,220,255,.25)", 0, 100, VW, 60); }
    else if (bg === "jungle") { for (let x = -10; x < VW; x += 46) { R(B.mid, x + (x * 3) % 17, 30, 12, HZ - 30); R("rgba(0,0,0,.2)", x + (x * 3) % 17 + 8, 30, 4, HZ - 30); }
      for (let x = 0; x < VW; x += 4) { const y = 128 + Math.round(10 * Math.sin(x / 30) + 6 * Math.sin(x / 11)); R(B.far, x, y, 4, VH); }
      ctx.strokeStyle = "#2b8a3e"; ctx.lineWidth = 2; for (let x = 30; x < VW; x += 70) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + 12 * Math.sin(t / 60 + x), 50, x - 4, 90); ctx.stroke(); } }
    else if (bg === "foundry") { for (const x of [50, 150, 330, 430]) { R("#2b1a14", x, 40, 22, HZ - 40); R("#ff922b", x + 2, 40, 18, 3); for (let i = 0; i < 4; i++) { const yy = 34 - ((t / 2 + i * 14 + x) % 56); ctx.fillStyle = `rgba(90,80,80,${0.5 - i * 0.1})`; ctx.beginPath(); ctx.arc(x + 11 + Math.sin(yy / 9) * 4, yy, 8 + i * 2, 0, 7); ctx.fill(); } }
      for (let x = 0; x < VW; x += 4) { const y = 138 + Math.round(8 * Math.sin(x / 40)); R(B.far, x, y, 4, VH); }
      const gl = ctx.createLinearGradient(0, HZ - 30, 0, HZ + 10); gl.addColorStop(0, "rgba(255,120,40,0)"); gl.addColorStop(1, "rgba(255,120,40,.35)"); ctx.fillStyle = gl; ctx.fillRect(0, HZ - 30, VW, 40); }
    else if (bg === "skyline") { ctx.fillStyle = "#fff9db"; ctx.beginPath(); ctx.arc(70, 50, 16, 0, 7); ctx.fill(); ctx.fillStyle = B.sky[0]; ctx.beginPath(); ctx.arc(78, 46, 14, 0, 7); ctx.fill();
      for (let i = 0; i < 12; i++) { const x = i * 42 - 6, h = 60 + ((i * 37) % 70), top = HZ - h; R(i % 2 ? "#1c1a45" : "#22205a", x, top, 38, h);
        for (let wy = top + 6; wy < HZ - 6; wy += 10) for (let wx = x + 5; wx < x + 34; wx += 9) if (((wx * 7 + wy * 3 + i) % 5) < 2) R((wx + wy + Math.floor(t / 90)) % 7 ? "#ffe066" : "#74c0fc", wx, wy, 4, 5); }
      const on = Math.floor(t / 20) % 6 !== 0; R(on ? "#f783ac" : "#5c2a45", 300, 90, 54, 12); ctx.fillStyle = on ? "#fff0f6" : "#7a4060"; ctx.font = "bold 9px monospace"; ctx.textAlign = "center"; ctx.fillText("NOODLES", 327, 99); }
    else if (bg === "peaks") { ctx.fillStyle = "#fff"; for (const [x, h, w2] of [[60, 110, 90], [200, 140, 120], [360, 120, 100]]) { ctx.fillStyle = B.far; ctx.beginPath(); ctx.moveTo(x - w2, HZ); ctx.lineTo(x, HZ - h); ctx.lineTo(x + w2, HZ); ctx.fill(); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(x - w2 * 0.28, HZ - h * 0.72); ctx.lineTo(x, HZ - h); ctx.lineTo(x + w2 * 0.28, HZ - h * 0.72); ctx.fill(); } }
    else if (bg === "mine") { R("#1e170f", 0, 0, VW, 40); for (const x of [40, 200, 360]) { R("#5a3a22", x, 20, 8, HZ - 20); R("#5a3a22", x - 20, 20, 120, 8); }
      for (let x = 0; x < VW; x += 4) { const y = 132 + Math.round(10 * Math.sin(x / 35)); R(B.far, x, y, 4, VH); }
      for (const x of LANTERNS) { R(K, x - 1, 28, 2, 12); R(K, x - 4, 40, 8, 10); R(t % 30 < 15 ? "#ffd43b" : "#ffe066", x - 3, 41, 6, 8); } }
    else { /* storm */ for (const [x, h] of [[70, 90], [180, 130], [300, 100], [420, 140]]) { ctx.fillStyle = B.far; ctx.beginPath(); ctx.moveTo(x - 18, HZ); ctx.lineTo(x, HZ - h); ctx.lineTo(x + 18, HZ); ctx.fill(); }
      ctx.fillStyle = "rgba(30,20,50,.8)"; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(i * 60 + (t / 6) % 60, 26 + (i % 2) * 8, 34, 0, 7); ctx.fill(); } }
    if (ss.plan.mission === "duel") for (const [px, py] of PERCH) { R(K, px - 22, py - 1, 44, 6); R(B.mid, px - 21, py, 42, 4); R("rgba(255,255,255,.2)", px - 21, py, 42, 1); }
    drawGround(ctx, B);
    if (ss.train || ss.plan.mission === "train") { R("#495057", 0, HZ + 4, VW, 2); for (let x = 0; x < VW; x += 10) R("#6b4f2a", x, HZ + 6, 5, 2); }
  }
  const LANTERNS = [80, 240, 400];
  /* the ground plane runs back to the horizon: lighter and hazier far away, bands that get thinner with distance,
     lines that meet at a point on the horizon, and small stones and tufts that shrink as they recede */
  const hex = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  function drawGround(ctx, B) {
    const g = ctx.createLinearGradient(0, HZ, 0, VH); g.addColorStop(0, B.far); g.addColorStop(0.35, B.dirt2 || B.dirt); g.addColorStop(1, B.dirt); ctx.fillStyle = g; ctx.fillRect(0, HZ, VW, VH - HZ);
    ctx.fillStyle = B.top; ctx.fillRect(0, HZ, VW, 2);
    for (let i = 1; i <= 10; i++) { const y = HZ + (VH - HZ) * (i / 10) ** 1.7; ctx.fillStyle = i % 2 ? "rgba(0,0,0,.07)" : "rgba(255,255,255,.05)"; ctx.fillRect(0, y, VW, 1 + i * 0.4); }
    const vx = VW / 2, vy = HZ - 70; ctx.save(); ctx.beginPath(); ctx.rect(0, HZ, VW, VH - HZ); ctx.clip(); ctx.strokeStyle = "rgba(0,0,0,.08)"; ctx.lineWidth = 1;
    for (let i = -8; i <= 8; i++) { ctx.beginPath(); ctx.moveTo(vx, vy); ctx.lineTo(vx + i * 150, VH + 200); ctx.stroke(); } ctx.restore();
    for (let i = 0; i < 26; i++) { const d = (i * 37 % 26) / 26, y = HZ + 4 + (VH - HZ - 10) * d * d, x = (i * 173) % VW, sz = 1 + d * 3; ctx.fillStyle = hex(B.top, 0.35 + d * 0.3); ctx.fillRect(x, y, sz * 2, sz); }
    ctx.fillStyle = hex(B.sky[1], 0.35); ctx.fillRect(0, HZ, VW, 8);                       /* haze where the ground meets the sky */
  }
  /* air between the rows: things further away look paler */
  const haze = (ctx, B, y, a) => { ctx.fillStyle = hex(B.sky[1], a); ctx.fillRect(0, 0, VW, y); };
  function drawCover(ctx, x0, B, lane) {
    const L = NEST_LOOK[B.bg] || NEST_LOOK.mesa, bg = B.bg, LN = LANES[lane === undefined ? 1 : lane];
    ctx.save(); ctx.translate(x0, LN.base); ctx.scale(LN.k, LN.k);
    ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.beginPath(); ctx.ellipse(4, 3, RW + 6, 5, 0, 0, 7); ctx.fill();     /* its shadow on the ground */
    ctx.fillStyle = K; ctx.beginPath(); ctx.ellipse(0, 2, RW + 1, RH + 1, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = L.cover; ctx.beginPath(); ctx.ellipse(0, 2, RW, RH, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = L.cover2; ctx.beginPath(); ctx.ellipse(-6, -6, RW * 0.5, RH * 0.45, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,.16)"; ctx.beginPath(); ctx.ellipse(8, 2, RW * 0.6, RH * 0.8, 0, Math.PI * 1.5, 0); ctx.fill();   /* the shaded side gives it some roundness */
    const R = (c, a, b, w, h) => { ctx.fillStyle = c; ctx.fillRect(a, b, w, h); };
    if (bg === "skyline") { R(K, -14, -14, 28, 12); R("#adb5bd", -13, -13, 26, 10); for (let i = -11; i < 12; i += 4) R("#495057", i, -12, 2, 8); }
    else if (bg === "peaks" || bg === "icecave") { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(0, -RH + 6, RW * 0.7, 6, 0, Math.PI, 0); ctx.fill(); }
    else if (bg === "jungle") { R("#8ce99a", -10, -16, 3, 3); R("#8ce99a", 6, -12, 3, 3); R("#ff6b6b", -2, -18, 3, 3); }
    else if (bg === "foundry") { R("#343a40", -14, -10, 2, 2); R("#343a40", 12, -10, 2, 2); R("#343a40", -2, -18, 2, 2); R("#ff922b", -RW + 6, -2, RW * 2 - 12, 1); }
    else if (bg === "mine") { R("#ffd43b", -8, -10, 2, 2); R("#ffd43b", 5, -14, 2, 2); }
    else if (bg === "storm") { R("#e5dbff", -4, -16, 2, 6); R("#e5dbff", 8, -10, 2, 5); }
    ctx.restore();
  }

  /* the surprise arrivals, all our own drawing */
  function drawArrival(ctx, s, ss) {
    const x = Math.round(s.x), fl = { flash: s.flash > 0 }, R = (c, a, b, w, h) => { ctx.fillStyle = c; ctx.fillRect(a, b, w, h); };
    if (s.state === "bike") { const y = Math.round(s.y), d = Math.sign(s.vx) || 1;
      if (!s.jumped) { const rx = Math.round(s.ramp), gy = LANES[0].base; ctx.fillStyle = K; ctx.beginPath(); ctx.moveTo(rx - d * 16, gy); ctx.lineTo(rx + d * 2, gy - 11); ctx.lineTo(rx + d * 2, gy); ctx.fill(); ctx.fillStyle = "#a0703c"; ctx.beginPath(); ctx.moveTo(rx - d * 13, gy - 1); ctx.lineTo(rx, gy - 9); ctx.lineTo(rx, gy - 1); ctx.fill(); }
      ctx.save(); ctx.translate(x, y); ctx.scale(d, 1); ctx.rotate(s.jumped ? Math.max(-0.5, Math.min(0.5, -s.vy * 0.08)) : 0);
      for (const wx of [-9, 9]) { ctx.fillStyle = K; ctx.beginPath(); ctx.arc(wx, -5, 5, 0, 7); ctx.fill(); ctx.fillStyle = "#868e96"; ctx.beginPath(); ctx.arc(wx, -5, 2, 0, 7); ctx.fill(); }
      R(K, -10, -12, 21, 5); R("#e8590c", -9, -11, 19, 3); R(K, 7, -17, 3, 7); R("#adb5bd", 8, -19, 5, 2);
      ctx.save(); ctx.translate(-1, -38); ctx.scale(0.8, 0.8); drawFigure(ctx, s.kind, "hands", fl); ctx.restore();
      if (S.t % 4 < 2) { ctx.fillStyle = "rgba(201,180,138,.6)"; ctx.beginPath(); ctx.arc(-16, -3, 3 + (S.t % 3), 0, 7); ctx.fill(); }
      ctx.restore(); return; }
    if (s.state === "ball") { const y = Math.round(s.y); ctx.save(); ctx.translate(x, y); ctx.rotate(s.spin);
      ctx.fillStyle = K; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.fill(); ctx.fillStyle = s.flash > 0 ? "#fff" : "#5c7a3a"; ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, 7); ctx.fill();
      ctx.fillStyle = (LOOK[s.kind] || LOOK.rifle).helm; ctx.beginPath(); ctx.arc(0, -3, 4.5, Math.PI, 0); ctx.fill(); ctx.fillStyle = "#f2c8a0"; ctx.fillRect(-2, -3, 4, 3); ctx.fillStyle = K; ctx.fillRect(-6, 2, 12, 2);
      ctx.restore(); for (let i = 1; i < 5; i++) { ctx.fillStyle = `rgba(200,200,200,${0.45 - i * 0.09})`; ctx.beginPath(); ctx.arc(x - s.vx * i * 5, y - s.vy * i * 5, 3 + i, 0, 7); ctx.fill(); } return; }
    if (s.state === "glide") { const y = Math.round(s.y), d = Math.sign(s.vx) || 1;
      ctx.fillStyle = K; ctx.beginPath(); ctx.moveTo(x - 24, y + 4); ctx.lineTo(x + d * 6, y - 6); ctx.lineTo(x + 24, y + 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ff922b"; ctx.beginPath(); ctx.moveTo(x - 21, y + 2); ctx.lineTo(x + d * 6, y - 4); ctx.lineTo(x, y + 2); ctx.fill(); ctx.fillStyle = "#fff3bf"; ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.lineTo(x + d * 6, y - 4); ctx.lineTo(x + 21, y + 2); ctx.fill();
      ctx.strokeStyle = "#495057"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 6, y + 3); ctx.lineTo(x, y + 12); ctx.lineTo(x + 6, y + 3); ctx.stroke();
      ctx.save(); ctx.translate(x, y + 6); ctx.scale(0.75, 0.75); drawFigure(ctx, s.kind, "hands", fl); ctx.restore(); return; }
    if (s.state === "balloon") { const y = Math.round(s.y);
      ctx.strokeStyle = "#5a3a22"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 12, y + 10); ctx.lineTo(x - 7, y + 30); ctx.moveTo(x + 12, y + 10); ctx.lineTo(x + 7, y + 30); ctx.stroke();
      ctx.fillStyle = K; ctx.beginPath(); ctx.arc(x, y, 19, 0, 7); ctx.fill();
      for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? "#ffd43b" : "#e03131"; ctx.beginPath(); ctx.ellipse(x, y, 18 - i * 3, 18, 0, 0, 7); ctx.fill(); }
      ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.arc(x - 6, y - 7, 5, 0, 7); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.rect(x - 20, 0, 40, y + 29); ctx.clip(); ctx.translate(x, y + 16); ctx.scale(0.7, 0.7); drawFigure(ctx, s.kind, "stand", fl); ctx.restore();
      R(K, x - 9, y + 28, 18, 10); R("#a0703c", x - 8, y + 29, 16, 8); R("#7a5230", x - 8, y + 32, 16, 1); return; }
    if (s.state === "drill") { const L = LANES[laneOf(ss, s.at)], gy = L.base, k = L.k;
      if (s.dt < 70) { const sh = (Math.random() - .5) * 2; ctx.strokeStyle = "#3b2f25"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 10 * k + sh, gy); ctx.lineTo(x - 3 * k, gy - 3); ctx.lineTo(x + 2 * k, gy + 1); ctx.lineTo(x + 9 * k + sh, gy - 2); ctx.stroke();
        if (S.t % 6 < 3) { ctx.fillStyle = "rgba(201,180,138,.7)"; ctx.beginPath(); ctx.arc(x + sh * 4, gy - 3, 3 + s.dt / 14, 0, 7); ctx.fill(); } return; }
      const up = Math.min(1, (s.dt - 70) / 30), top = gy - FH * k * up;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, VW, gy); ctx.clip();
      const dx = x + 13 * k, dtop = gy - 30 * k * up; ctx.fillStyle = K; ctx.beginPath(); ctx.moveTo(dx - 7 * k, gy); ctx.lineTo(dx, dtop - 6 * k); ctx.lineTo(dx + 7 * k, gy); ctx.fill();
      ctx.fillStyle = "#adb5bd"; ctx.beginPath(); ctx.moveTo(dx - 5 * k, gy); ctx.lineTo(dx, dtop - 3 * k); ctx.lineTo(dx + 5 * k, gy); ctx.fill(); ctx.fillStyle = "#495057"; for (let i = 0; i < 3; i++) ctx.fillRect(dx - 4 * k, gy - (6 + i * 8 + (S.t % 4) * 2) * k * up, 8 * k, 2);
      ctx.translate(x, top); ctx.scale(k, k); drawFigure(ctx, s.kind, "stand", fl); ctx.restore();
      ctx.fillStyle = "#5a4632"; ctx.beginPath(); ctx.ellipse(x + 4 * k, gy, 16 * k, 3 * k, 0, 0, 7); ctx.fill(); return; }
  }
  function drawFoe(ctx, s, B, ss) {
    const b = eBox(s), dark = B.dark || B.bg === "storm";
    if (s.state === "ko" && s.rag) {
      const r = s.rag, k = s.k || 1; ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.rot); ctx.scale(k, k); ctx.translate(0, -15); drawFigure(ctx, s.kind, "stand", { flash: false }); ctx.restore();
      if (r.land && s.koT < 110) for (let i = 0; i < 3; i++) { const an = s.koT / 8 + i * 2.1; ctx.fillStyle = "#ffd43b"; ctx.fillRect(r.x + Math.cos(an) * 10, r.ground - 14 + Math.sin(an) * 3, 2, 2); }
      if (s.healer) { ctx.fillStyle = S.t % 20 < 10 ? "#ff8787" : "#fff"; ctx.fillRect(r.x - 1, r.ground - 22, 2, 6); ctx.fillRect(r.x - 3, r.ground - 20, 6, 2); }
      return; }
    if (s.state === "chute") { const x = Math.round(s.x), y = Math.round(s.y);
      ctx.fillStyle = K; ctx.beginPath(); ctx.arc(x, y - 14, 12, Math.PI, 0); ctx.fill();
      for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? "#fff" : "#ff6b6b"; ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.arc(x, y - 14, 11, Math.PI + i * Math.PI / 4, Math.PI + (i + 1) * Math.PI / 4); ctx.fill(); }
      ctx.strokeStyle = "#ced4da"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 11, y - 14); ctx.lineTo(x - 5, y + 2); ctx.moveTo(x + 11, y - 14); ctx.lineTo(x + 5, y + 2); ctx.stroke();
      ctx.save(); ctx.translate(x, y - 1); ctx.scale(0.6, 0.6); drawFigure(ctx, s.kind, "chute", { flash: s.flash > 0 }); ctx.restore(); return; }
    if (s.state === "zip") { ctx.save(); ctx.translate(Math.round(s.x), Math.round(s.y) + 4); ctx.fillStyle = K; ctx.fillRect(-2, -6, 4, 5); drawFigure(ctx, s.kind, "hands", { flash: s.flash > 0 }); ctx.restore(); return; }
    if (s.state === "fly" || s.state === "hover") { ctx.save(); ctx.translate(Math.round(s.x), Math.round(s.y) - 15); drawFigure(ctx, "jet", s.state === "hover" ? "aim" : "fly", { flash: s.flash > 0 }); ctx.restore();
      if (s.state === "hover") glintAt(ctx, s.x - 2, s.y - 7, Math.max(0, 1 - s.ft / ((70 - 8 * S.G.world) + 25))); return; }
    if (s.state === "train") return;                                             /* drawn with the train */
    if (s.state === "leap") { ctx.save(); ctx.translate(Math.round(s.x), Math.round(s.y)); drawFigure(ctx, s.kind, "run1", { flash: s.flash > 0 }); ctx.restore(); return; }
    if (s.state === "bike" || s.state === "ball" || s.state === "glide" || s.state === "balloon" || s.state === "drill") return drawArrival(ctx, s, ss);
    if (!b.vis) return;
    const pose = s.state === "aim" ? "aim" : s.state === "run" ? (Math.floor(S.t / 6) % 2 ? "run1" : "run2") : s.state === "heal" ? "kneel" : s.state === "load" ? "load" : "stand";
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, VW, s.base); ctx.clip();
    const k = s.k || 1; ctx.translate(Math.round(s.x), Math.round(b.top)); ctx.scale(k, k); drawFigure(ctx, s.kind, pose, { flash: s.flash > 0, dark }); ctx.restore();
    if (s.kind === "mortar" && (s.state === "load" || s.state === "peek")) { ctx.save(); ctx.translate(s.x + 12 * k, s.base); ctx.scale(k, k); ctx.rotate(-0.4); ctx.fillStyle = K; ctx.fillRect(-3, -16, 7, 16); ctx.fillStyle = "#495057"; ctx.fillRect(-2, -15, 5, 14); ctx.restore(); }
    if (s.kind === "shield" && b.vis) { const sx = shieldUp(s) ? s.x : s.x + s.side * 12 * k, top = b.top - 2 * k, hw = 10 * k;
      ctx.fillStyle = K; ctx.fillRect(sx - hw - 1, top - 1, hw * 2 + 2, s.base - top + 1); ctx.fillStyle = "rgba(150,180,220,.82)"; ctx.fillRect(sx - hw, top, hw * 2, s.base - top);
      ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.fillRect(sx - 8 * k, top + 2, 3 * k, s.base - top - 4); ctx.fillStyle = K; ctx.fillRect(sx - 5 * k, top + 6 * k, 10 * k, 3 * k); }
    if (s.kind === "fox") { const bx = s.x, by = s.base; ctx.fillStyle = K; ctx.beginPath(); ctx.ellipse(bx, by, 17 * k, 11 * k, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = "#2f9e44"; ctx.beginPath(); ctx.ellipse(bx, by, 16 * k, 10 * k, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = "#51cf66"; ctx.fillRect(bx - 9, by - 8, 3, 3); ctx.fillRect(bx + 4, by - 6, 3, 3); }
    if (s.state === "aim") glintAt(ctx, s.x - 5 * k, b.top + 8 * k, Math.max(0, 1 - s.st / ((s.kind === "fox" ? 48 : 70) - 8 * S.G.world + (s.kind === "shield" ? 20 : 0) + 25)), s.tgt === "truck");
    if (s.state === "load") { const p = s.st / (80 - 4 * S.G.world); ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(s.x - 10, b.top - 10, 20, 4); ctx.fillStyle = "#ff922b"; ctx.fillRect(s.x - 9, b.top - 9, 18 * Math.min(1, p), 2); }
  }
  function glintAt(ctx, x, y, left, truck) {
    const f = 3 + 2 * Math.abs(Math.sin(S.t / 4));
    ctx.fillStyle = "#ff2b2b"; ctx.fillRect(x - f * 2, y, f * 4, 2); ctx.fillRect(x - 1, y - f * 2, 2, f * 4);
    ctx.strokeStyle = `rgba(255,59,59,${0.5 + 0.5 * (1 - left)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y + 1, 6 + 26 * left, 0, 7); ctx.stroke();
    if (truck && S.scope) { const T = S.scope.nest.sentries.truck; if (T) { ctx.strokeStyle = "rgba(255,40,40,.6)"; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(T.x, FAR + 22); ctx.stroke(); ctx.setLineDash([]); } }
  }
  function drawTrain(ctx, ss) {
    const T = ss.train; if (!T) return; const R = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }, top = T.y - 24;
    for (let i = 0; i < T.cars; i++) { const x = T.x + i * 56; R(K, x - 1, top - 1, 54, 26); R(i === 0 ? "#c92a2a" : "#1864ab", x, top, 52, 22); R("rgba(255,255,255,.2)", x, top, 52, 2);
      for (let wx = 6; wx < 48; wx += 16) R("#ffe8a8", x + wx, top + 4, 12, 10); R(K, x + 8, top + 22, 8, 4); R(K, x + 36, top + 22, 8, 4); if (i) R(K, x - 4, top + 14, 4, 2); }
    R(K, T.x + 3 * 56 - 2, top - 8, 14, 32); R("#495057", T.x + 3 * 56 - 1, top - 7, 12, 30); R("#ffd43b", T.x + 3 * 56 + 6, top + 4, 4, 4);
    for (let i = 0; i < 3; i++) { const yy = top - 10 - ((S.t / 2 + i * 10) % 30); ctx.fillStyle = `rgba(200,200,200,${0.6 - i * 0.15})`; ctx.beginPath(); ctx.arc(T.x + 3 * 56 + 5 - i * 6, yy, 4 + i * 2, 0, 7); ctx.fill(); }
    for (const s of ss.list) if (s.alive && s.state === "train") {
      ctx.save();
      if (!s.roof) { ctx.beginPath(); ctx.rect(s.x - 6, top + 4, 12, 10); ctx.clip(); ctx.translate(Math.round(s.x), Math.round(s.y)); drawFigure(ctx, s.kind, s.taim != null ? "aim" : "stand", { flash: s.flash > 0 }); }
      else { ctx.beginPath(); ctx.rect(0, 0, VW, top); ctx.clip(); ctx.translate(Math.round(s.x), Math.round(s.y) + 4); drawFigure(ctx, s.kind, s.taim != null ? "aim" : "kneel", { flash: s.flash > 0 }); }
      ctx.restore();
      if (s.taim != null) glintAt(ctx, s.x - 5, s.y + 8, Math.max(0, 1 - s.taim / ((70 - 8 * S.G.world) + 25)));
    }
  }
  function drawTruck(ctx, ss) {
    const T = ss.truck; if (!T) return; const x = Math.round(T.x), y = FAR + 34, f = T.flash > 0 && T.flash % 4 < 2, C = c => f ? "#fff" : c;
    ctx.fillStyle = K; ctx.fillRect(x - 25, y - 21, 50, 18); ctx.fillStyle = C(T.dead ? "#343a40" : "#5c940d"); ctx.fillRect(x - 24, y - 20, 32, 14); ctx.fillStyle = C(T.dead ? "#212529" : "#74b816"); ctx.fillRect(x + 8, y - 16, 16, 10);
    ctx.fillStyle = "#99e9f2"; ctx.fillRect(x + 14, y - 14, 7, 5); ctx.fillStyle = "#fff"; ctx.fillRect(x - 16, y - 16, 14, 7); ctx.fillStyle = "#e03131"; ctx.fillRect(x - 10, y - 15, 2, 5); ctx.fillRect(x - 12, y - 13, 6, 1);
    ctx.fillStyle = K; for (const wx of [-16, 0, 16]) { ctx.beginPath(); ctx.arc(x + wx, y - 3, 4, 0, 7); ctx.fill(); }
    if (!T.dead) for (let i = 0; i < T.hp; i++) { ctx.fillStyle = "#8ce99a"; ctx.fillRect(x - 10 + i * 8, y - 28, 6, 3); }
    if (T.dead || T.hp < 3) for (let i = 0; i < 3; i++) { const yy = y - 22 - ((S.t / 2 + i * 9) % 26); ctx.fillStyle = `rgba(60,60,60,${0.5 - i * 0.12})`; ctx.beginPath(); ctx.arc(x - 6 + Math.sin(yy / 6) * 3, yy, 4 + i * 2, 0, 7); ctx.fill(); }
  }
  function drawNpcs(ctx, ss, front, lane) {
    for (const n of ss.npcs) {
      if (n.gone) continue;
      if (n.k === "decoy" && !front && (lane === undefined || n.lane === lane)) { const up = n.hit ? 1 : n.up; if (up < 0.05) continue; const L = LANES[n.lane || 0], top = L.base - FH * L.k * up;
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, VW, L.base); ctx.clip();
        if (n.hit) { ctx.translate(n.x, L.base - 4); ctx.rotate(Math.min(1, n.ht / 14) * Math.PI / 2 * (n.side || 1)); ctx.scale(L.k, L.k); ctx.translate(0, -FH + 4); } else { ctx.translate(Math.round(n.x + Math.sin(S.t / 18) * 1), Math.round(top)); ctx.scale(L.k, L.k); }
        drawFigure(ctx, "decoy", "stand"); ctx.restore(); }
      if (n.k === "sci" && front) { const base = SCI_BASE, sk = SCI_K;
        ctx.save();
        if (n.down > 0) { ctx.translate(n.x, base - 4); ctx.rotate(Math.PI / 2 * n.dir); ctx.scale(sk, sk); ctx.translate(0, -FH + 4); drawFigure(ctx, "sci", "stand"); ctx.restore();
          for (let i = 0; i < 3; i++) { const an = S.t / 8 + i * 2.1; ctx.fillStyle = "#ffd43b"; ctx.fillRect(n.x + Math.cos(an) * 10, base - 14 + Math.sin(an) * 3, 2, 2); } continue; }
        ctx.translate(Math.round(n.x), base - FH * sk); ctx.scale(sk, sk); drawFigure(ctx, "sci", n.run ? "hands" : n.stop ? "stand" : (Math.floor(S.t / 10) % 2 ? "run1" : "run2")); ctx.restore(); }
    }
  }
  function drawBarrels(ctx, ss, lane) {
    for (const b of ss.barrels) if (b.alive && (lane === undefined || b.lane === lane)) { const L = LANES[b.lane || 0]; ctx.save(); ctx.translate(Math.round(b.x), L.base + 3 * L.k); ctx.scale(L.k, L.k);
      ctx.fillStyle = K; ctx.fillRect(-7, -18, 14, 18); ctx.fillStyle = "#e03131"; ctx.fillRect(-6, -17, 12, 16); ctx.fillStyle = "#ffa8a8"; ctx.fillRect(-5, -17, 2, 16);
      ctx.fillStyle = "#212529"; ctx.fillRect(-6, -13, 12, 1); ctx.fillRect(-6, -6, 12, 1); ctx.fillStyle = "#ffd43b"; ctx.fillRect(-2, -11, 4, 4); ctx.fillStyle = K; ctx.fillRect(-1, -10, 2, 2); ctx.restore(); }
  }

  function drawVeh(ctx, ss, layer) {
    for (const v of [ss.veh, ss.trans]) {
      if (!v) continue; const f = v.flash > 0 && v.flash % 4 < 2, C = c => f ? "#fff" : c;
      if (layer === "ground" && v.k === "tank") {
        ctx.save(); ctx.translate(Math.round(v.x), Math.round(v.y)); ctx.scale(v.dir, 1);
        ctx.fillStyle = K; ctx.fillRect(-23, -11, 46, 11); ctx.fillStyle = C("#3d4a2a"); ctx.fillRect(-22, -10, 44, 9);
        ctx.fillStyle = "#212529"; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(-17 + i * 7, -4, 3, 0, 7); ctx.fill(); }
        ctx.fillStyle = C("#5c6b3a"); ctx.fillRect(-20, -16, 40, 7); ctx.fillStyle = C("#6b7d44"); ctx.fillRect(-10, -22, 20, 7);
        ctx.fillStyle = C("#4b5a30"); ctx.fillRect(8, -20, 18, 3); ctx.fillStyle = C("#ffd43b"); ctx.fillRect(-4, -25, 8, 3);
        ctx.restore();
        if (v.aim) { ctx.fillStyle = S.t % 8 < 4 ? "#ff3b3b" : "#ffd43b"; ctx.fillRect(v.x + v.dir * 26 - 2, v.y - 21, 4, 4); }
        continue;
      }
      if (layer !== "sky" || v.k === "tank" || v.dead) continue;
      ctx.save(); ctx.translate(Math.round(v.x), Math.round(v.y)); ctx.scale(v.dir, 1);
      if (v.k === "plane") {
        ctx.fillStyle = K; ctx.fillRect(-25, -6, 50, 12); ctx.fillStyle = C("#7a8a96"); ctx.fillRect(-24, -5, 46, 10); ctx.fillStyle = C("#9aa9b5"); ctx.fillRect(-24, -5, 46, 3);
        ctx.fillStyle = C("#5b6b78"); ctx.fillRect(-6, -2, 18, 4); ctx.fillRect(-26, -14, 8, 10); ctx.fillStyle = C("#e03131"); ctx.fillRect(-25, -13, 6, 3);
        ctx.fillStyle = "#74c0fc"; ctx.fillRect(16, -3, 5, 3); ctx.fillStyle = "#adb5bd"; const p = S.t % 4 < 2; ctx.fillRect(24, p ? -9 : -2, 2, p ? 18 : 4);
        if (v.drops && v.drops.length) { ctx.fillStyle = "#ffd43b"; ctx.fillRect(-4, 5, 10, 2); }
      } else {
        ctx.fillStyle = K; ctx.fillRect(-16, -9, 30, 17); ctx.fillStyle = C("#3b5a3a"); ctx.fillRect(-15, -8, 28, 15); ctx.fillStyle = "#74c0fc"; ctx.fillRect(4, -6, 8, 7);
        ctx.fillStyle = C("#2f4a2f"); ctx.fillRect(-34, -5, 20, 4); ctx.fillStyle = "#adb5bd"; ctx.fillRect(-36, -9 + (S.t % 4 < 2 ? 0 : 3), 3, 9);
        ctx.fillStyle = "#495057"; ctx.fillRect(-12, 8, 22, 2); ctx.fillRect(-9, 6, 2, 3); ctx.fillRect(5, 6, 2, 3);
        ctx.fillStyle = K; ctx.fillRect(-1, -13, 3, 4); const rw = 14 + 12 * Math.abs(Math.sin(S.t / 2)); ctx.fillStyle = "#ced4da"; ctx.fillRect(-rw, -14, rw * 2, 2);
      }
      ctx.restore();
      if (v.aim) { const f2 = 2 + 2 * Math.abs(Math.sin(S.t / 3)); ctx.fillStyle = "#ff2b2b"; ctx.fillRect(v.x + v.dir * 14 - f2 * 2, v.y, f2 * 4, 2); ctx.fillRect(v.x + v.dir * 14 - 1, v.y + 1 - f2 * 2, 2, f2 * 4); }
      if (S.rockets > 0 && S.scope) { const [ax, ay] = sway(), b = vehBox(v); if (ax > b[0] && ax < b[2] && ay > b[1] && ay < b[3]) { ctx.strokeStyle = S.t % 10 < 5 ? "#ff922b" : "#ffd43b"; ctx.lineWidth = 2; ctx.strokeRect(b[0] - 3, b[1] - 3, b[2] - b[0] + 6, b[3] - b[1] + 6); txt(ctx, "ROCKET LOCK: FIRE!", v.x, b[1] - 6, 8, "#ffa94d"); } }
    }
  }
  /* the darkness of the mine and the storm: lights cut holes in it */
  let darkCv = null;
  function drawDark(ctx, ss, alpha, lights) {
    if (alpha <= 0.01) return;
    if (!darkCv) { darkCv = document.createElement("canvas"); darkCv.width = VW; darkCv.height = VH; }
    const d = darkCv.getContext("2d"); d.globalCompositeOperation = "source-over"; d.clearRect(0, 0, VW, VH); d.fillStyle = `rgba(4,4,12,${alpha})`; d.fillRect(0, 0, VW, VH);
    d.globalCompositeOperation = "destination-out";
    for (const [x, y, r, a] of lights) { const g = d.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, "rgba(0,0,0,0)"); d.fillStyle = g; d.fillRect(x - r, y - r, r * 2, r * 2); }
    d.globalCompositeOperation = "source-over"; ctx.drawImage(darkCv, 0, 0);
  }
  function drawScope() {
    const { ctx } = S, sc = S.scope, ss = sc.nest.sentries, B = S.G.biome, bg = B.bg;
    ctx.save(); if (S.shake > 0) ctx.translate(Math.round((Math.random() - .5) * S.shake), Math.round((Math.random() - .5) * S.shake));
    drawNestBG(ctx, B, ss);
    drawTrain(ctx, ss);
    for (const s of ss.list) if (s.kind === "fox" && (s.alive || (s.rag && s.rag.land))) drawFoe(ctx, s, B, ss);
    for (const lane of [2, 1, 0]) {                                            /* back row first, so near things cover far ones */
      if (lane === 1) drawVeh(ctx, ss, "ground");
      drawNpcs(ctx, ss, false, lane);
      for (const s of ss.list) if (s.kind !== "fox" && s.lane === lane && ((s.alive && !AIR[s.state]) || (s.rag && s.rag.land))) drawFoe(ctx, s, B, ss);
      ss.rocks.forEach((r, i) => { if (ss.rockLane[i] === lane) drawCover(ctx, r, B, lane); });
      drawBarrels(ctx, ss, lane);
      if (lane === 2) haze(ctx, B, LANES[1].base - 4, 0.12); if (lane === 1) haze(ctx, B, LANES[0].base - 8, 0.05);
    }
    for (const s of ss.list) if (s.rag && !s.rag.land) drawFoe(ctx, s, B, ss);
    drawTruck(ctx, ss); drawNpcs(ctx, ss, true);
    for (const z of ss.zips) { ctx.strokeStyle = K; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(z.x0, z.y0); ctx.lineTo(z.x1, z.y1); ctx.stroke(); ctx.strokeStyle = "#adb5bd"; ctx.lineWidth = 1; ctx.stroke(); }
    for (const s of ss.list) if (s.alive && AIR[s.state] && s.state !== "train") drawFoe(ctx, s, B, ss);
    drawVeh(ctx, ss, "sky");
    if (ss.box) drawBox(ctx, ss.box);
    ctx.fillStyle = "#3b2f25"; ctx.fillRect(0, 244, VW, VH - 244); ctx.fillStyle = "#4e3d2e"; for (let x = 0; x < VW; x += 40) ctx.fillRect(x + 2, 246, 36, 8);
    S.parts.forEach(p => { ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); });
    /* each place's weather and light */
    if (bg === "foundry") { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); for (let y = 90; y < FAR + 20; y += 3) ctx.drawImage(S.cv, 0, y, VW, 3, Math.round(Math.sin(S.t / 9 + y / 7) * 1.6), y, VW, 3); ctx.restore();
      for (let i = 0; i < 6; i++) { const x = (i * 83 + S.t * 1.3) % VW, y = FAR - ((S.t * 0.7 + i * 40) % 120); ctx.fillStyle = i % 2 ? "#ffd43b" : "#ff922b"; ctx.fillRect(x, y, 2, 2); } }
    if (B.rain || bg === "storm") { ctx.strokeStyle = "rgba(180,200,255,.35)"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 16; i++) { const x = (i * 131 + S.t * 3) % (VW + 40) - 20, y = (i * 37 + S.t * 9) % VH; ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 9); } ctx.stroke(); }
    if (bg === "peaks" || bg === "icecave") { ctx.fillStyle = "rgba(255,255,255,.8)"; for (let i = 0; i < 14; i++) { const x = (i * 149 + S.t * (bg === "peaks" ? 2.2 : 0.4)) % VW, y = (i * 43 + S.t * 0.8 + Math.sin(S.t / 30 + i) * 6) % VH; ctx.fillRect(x, y, 2, 2); } }
    if (bg === "mesa" && S.t % 900 < 300) { const x = (S.t % 900) * 1.8 - 30; ctx.strokeStyle = "#a0703c"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, FAR - 6, 6, S.t / 4, S.t / 4 + 5); ctx.stroke(); ctx.beginPath(); ctx.arc(x, FAR - 6, 3, S.t / 3, S.t / 3 + 4); ctx.stroke(); }
    const lights = []; S.hfx.forEach(f => { if (f.k === "muzzle" && f.t < 8) lights.push([f.x, f.y, 50, 1]); if (f.k === "boom" && f.t < 40) lights.push([f.x, f.y, 160, 1]); if (f.k === "flashpt") lights.push([f.x, f.y, 40, 0.8]);
      if (f.k === "flare") { const fy = Math.max(40, f.y - f.t * 2), a = f.t < 150 ? 1 : 1 - (f.t - 150) / 50; lights.push([f.x + Math.sin(f.t / 20) * 10, fy, 280, a]); } });
    if (ss.box) lights.push([ss.box.x, ss.box.y - 8, 60, 1]);
    if (B.dark) { for (const x of LANTERNS) lights.push([x, 45, 90, 0.9], [x, FAR - 14, 70, 0.55]); drawDark(ctx, ss, 0.84, lights); }
    if (bg === "storm") drawDark(ctx, ss, ss.lightT > 0 ? 0.45 * (1 - ss.lightT / 40) ** 2 : 0.45, lights);
    if (bg === "skyline") drawDark(ctx, ss, 0.32, lights.concat([[327, 96, 70, 0.8]]));
    S.hfx.forEach(f => { if (f.k === "flare") { const fy = Math.max(40, f.y - f.t * 2); ctx.fillStyle = f.t % 4 < 2 ? "#fff3bf" : "#ff922b"; ctx.fillRect(f.x + Math.sin(f.t / 20) * 10 - 2, fy - 2, 4, 4); }
      if (f.k === "bolt" && f.t < 12) { ctx.strokeStyle = "#f3f0ff"; ctx.lineWidth = 3; ctx.beginPath(); let x = f.x, y = 0; ctx.moveTo(x, y); while (y < FAR - 40) { x += (Math.random() - .5) * 24; y += 18; ctx.lineTo(x, y); } ctx.stroke(); } });
    /* visors glow in the dark */
    if (B.dark || bg === "storm" || bg === "skyline") for (const s of ss.list) if (s.alive && !AIR[s.state]) { const b = eBox(s); const k = s.k || 1; if (b.vis && b.top + 7 * k < s.base) { ctx.fillStyle = "#ff2b2b"; ctx.fillRect(s.x - 4 * k, b.top + 7 * k, 3 * k, 1); ctx.fillRect(s.x + 1 * k, b.top + 7 * k, 3 * k, 1); } }
    /* jungle leaves sway across the view */
    if (bg === "jungle") for (const [lx, ly, len, ph] of [[30, -14, 100, 0], [452, -10, 105, 3]]) { const a = Math.sin(S.t / 55 + ph) * 0.45;
      ctx.save(); ctx.translate(lx, ly); ctx.rotate(a + (len < 0 ? Math.PI : 0)); const L2 = Math.abs(len); ctx.fillStyle = K; ctx.beginPath(); ctx.ellipse(0, L2 / 2, 23, L2 / 2 + 1, 0, 0, 7); ctx.fill(); ctx.fillStyle = "#237a35"; ctx.beginPath(); ctx.ellipse(0, L2 / 2, 22, L2 / 2, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = "#51cf66"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, L2); for (let k = 12; k < L2; k += 14) { ctx.moveTo(0, k); ctx.lineTo(-14, k + 8); ctx.moveTo(0, k); ctx.lineTo(14, k + 8); } ctx.stroke(); ctx.restore(); }
    /* thermal scope: everyone glows hot, even through cover, darkness, fog and leaves; decoys show cold */
    if (ss.thermal) { ctx.fillStyle = "rgba(10,20,60,.35)"; ctx.fillRect(0, 0, VW, VH);
      for (const s of ss.list) if (s.alive && s.state !== "train") { const b = eBox(s), hid = !b.vis; ctx.save(); ctx.globalAlpha = hid ? 0.45 : 0.9; ctx.translate(Math.round(s.x), Math.round(hid ? s.base - FH * (s.k || 1) * 0.6 : b.top)); if (!AIR[s.state]) ctx.scale(s.k || 1, s.k || 1); drawFigure(ctx, s.kind, "stand", { heat: S.t % 30 < 15 ? "#ffa94d" : "#ff922b" }); ctx.restore(); }
      for (const n of ss.npcs) if (!n.gone && !n.hit && n.k === "decoy" && n.up > 0.2) { ctx.save(); ctx.globalAlpha = 0.8; const L = LANES[n.lane || 0]; ctx.translate(n.x, L.base - FH * L.k * n.up); ctx.scale(L.k, L.k); drawFigure(ctx, "decoy", "stand", { heat: "#4dabf7" }); ctx.restore(); } }
    if (ss.fog > 0) { ctx.fillStyle = `rgba(235,246,255,${0.7 * ss.fog})`; ctx.fillRect(0, 0, VW, VH); ctx.fillStyle = `rgba(255,255,255,${0.5 * ss.fog})`; for (let i = 0; i < 26; i++) { const x = (i * 97) % VW, y = (i * 61) % VH; ctx.beginPath(); ctx.arc(x, y, 3 + (i % 4), 0, 7); ctx.fill(); }
      if (ss.fog > 0.45) txt(ctx, "LENS FOGGED: HOLD K TO WIPE", VW / 2, 228, 10, "#1864ab"); }
    if (sc.wipe > 0) { ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fillRect(((12 - sc.wipe) / 12) * VW - 30, 0, 30, VH); }
    hitFxBehind(ctx);
    drawIncoming(ctx, sc.duck);
    if (sc.duck) {
      ctx.fillStyle = "rgba(5,8,20,.35)"; ctx.fillRect(0, 0, VW, VH);
      for (let i = 0; i < 9; i++) { const x = i * 56 - 10; ctx.fillStyle = K; ctx.fillRect(x - 1, 149, 60, 34); ctx.fillStyle = i % 2 ? "#a68a5b" : "#b89a68"; ctx.fillRect(x, 150, 58, 16); ctx.fillStyle = i % 2 ? "#b89a68" : "#a68a5b"; ctx.fillRect(x, 166, 58, 16); }
      ctx.fillStyle = "#6b5a3a"; ctx.fillRect(0, 182, VW, VH - 182);
      txt(ctx, ss.fog > 0 ? "WIPING THE LENS… (let go of K to aim)" : "DUCKING behind the sandbags (let go of K to aim)", VW / 2, 215, 10, "#fff3bf");
    }
    else {
      const [x, y0] = sway(), y = y0 - (sc.kick || 0), R = 64;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, VW, VH); ctx.arc(x, y, R, 0, Math.PI * 2, true); ctx.fillStyle = "rgba(5,8,20,.82)"; ctx.fill("evenodd"); ctx.restore();
      ctx.strokeStyle = "#0d1330"; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
      ctx.fillStyle = ss.thermal ? "#ffa94d" : "#e9f7ff"; ctx.fillRect(x - R + 4, y, R - 10, 1); ctx.fillRect(x + 6, y, R - 10, 1); ctx.fillRect(x, y - R + 4, 1, R - 10); ctx.fillRect(x, y + 6, 1, R - 10);
      if (S.G.world >= 2) for (let d = 1; d <= 3; d++) { ctx.fillStyle = "#ffd43b"; ctx.fillRect(x - 1, y + d * 8 - 1, 3, 3); }     /* drop dots below the centre */
      ctx.fillStyle = S.boomRounds ? "#ff922b" : "#ff3b3b"; ctx.fillRect(x - 1, y - 1, 2, 2);
      if (S.boomRounds) { ctx.strokeStyle = "rgba(255,146,43,.7)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.stroke(); }
      /* the rangefinder reads the closest visible enemy on the ground */
      const near = ss.list.filter(s => s.alive && !AIR[s.state] && eBox(s).vis).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
      if (S.G.world >= 2 && near && Math.abs(near.x - x) < 50) { const d = near.range / 100 - 1; txt(ctx, `RANGE ${near.range} m: ${d ? `aim ${d} dot${d > 1 ? "s" : ""} HIGH` : "aim dead on"}`, x, y - R - 6, 8, d ? "#ffd43b" : "#8ce99a"); }
      if (sc.cd > 0) txt(ctx, "RELOADING", x, y + R + 12, 9, "#ffd43b");
    }
    hitFx(ctx);
    ctx.restore();
    /* the rifle's own bits at the bottom: casings and smoke fly out of the frame */
    if (ss.tank) drawTankFrame(ctx);
    drawSplats(ctx); drawHealth(ctx); if (!cardUp(sc)) drawPipBox(ctx);
    if (sc.lost) { ctx.fillStyle = "rgba(120,0,0,.55)"; ctx.fillRect(0, 0, VW, VH); txt(ctx, "ROUND LOST", VW / 2, VH / 2 - 6, 30, "#ffffff"); txt(ctx, "The enemies got you down to zero hearts", VW / 2, VH / 2 + 18, 10, "#ffc9c9"); txt(ctx, "Try this ridge again from the nest (no points this time)", VW / 2, VH / 2 + 36, 10, "#ffe066"); }
    if (sc.splash) return drawSplash(ctx, sc);
    if (cardUp(sc)) return dimOnly(ctx, (sc.wheel || sc.intro || ss.card).t || 20, 10);
    scopeHud(ctx, ss);
  }
  function dimOnly(ctx, t, n) { ctx.fillStyle = `rgba(5,8,20,${0.6 * Math.min(1, t / n)})`; ctx.fillRect(0, 0, VW, VH); if (!S.opts.onCard) txt(ctx, "Press SPACE", VW / 2, VH / 2, 14, "#fff"); }
  /* the bar across the top: rounds, rockets, the enemies still to beat (the round), and the mission */
  function scopeHud(ctx, ss) {
    ctx.fillStyle = "rgba(10,12,30,.78)"; ctx.fillRect(0, 0, VW, 31);
    let x = 8; txt(ctx, `SNIPER ${S.rounds}`, x, 12, 9, "#ffd43b", "left"); x += 66;
    if (S.rockets) { txt(ctx, `ROCKETS ${S.rockets}`, x, 12, 9, "#ffa94d", "left"); x += 70; }
    if (S.mg) { txt(ctx, `MG ${S.mg} (hold J)`, x, 12, 9, "#ffe066", "left"); x += 90; }
    if (ss.tank) { txt(ctx, "TANK", x, 12, 9, "#c0eb75", "left"); x += 40; }
    if (S.boomRounds) { txt(ctx, `BOOM x${S.boomRounds}`, x, 12, 9, "#ff922b", "left"); x += 56; }
    if (ss.x2) { txt(ctx, "x2 POINTS", x, 12, 9, "#ffec99", "left"); x += 64; }
    if (S.shield) txt(ctx, "◆ SHIELD", x, 12, 9, "#9fe7ff", "left");
    txt(ctx, `SCORE ${ss.stat.score}`, VW - 8, 12, 9, "#fff", "right");
    /* the round: one figure per enemy: red = on the ridge, grey outline = still coming, green tick = knocked out */
    const alive = ss.list.filter(q => q.alive).length, coming = ss.queue.length + (ss.trans ? ss.trans.drops.length : 0), down = Math.max(0, ss.plan.total - alive - coming + ss.stat.revives - ss.stat.revives);
    txt(ctx, "ENEMIES", 8, 26, 8, "#ffc9c9", "left");
    let ix = 52; const icon = (c, o) => { ctx.fillStyle = K; ctx.fillRect(ix - 1, 17, 8, 11); ctx.fillStyle = c; ctx.fillRect(ix, 18, 6, 4); ctx.fillRect(ix - 0, 22, 6, 5); if (o) { ctx.fillStyle = "rgba(10,12,30,.9)"; ctx.fillRect(ix + 1, 19, 4, 2); ctx.fillRect(ix + 1, 23, 4, 3); } ix += 9; };
    for (let i = 0; i < alive; i++) icon("#ff6b6b"); for (let i = 0; i < coming; i++) icon("#adb5bd", true);
    const koShown = ss.list.filter(q => !q.alive).length; for (let i = 0; i < Math.min(koShown, 9); i++) { ctx.fillStyle = "#8ce99a"; ctx.fillRect(ix, 24, 2, 2); ctx.fillRect(ix + 2, 25, 2, 2); ctx.fillRect(ix + 4, 21, 2, 4); ix += 8; }
    txt(ctx, ss.gate ? "ROUND WON!" : `${alive + coming} LEFT${coming ? ` (${coming} coming)` : ""}`, ix + 6, 26, 8, ss.gate ? "#9be15d" : "#fff", "left");
    const M = MISSIONS[ss.mis.k], ms = ss.mis.done ? "✓" : ss.mis.failed ? "✗" : "";
    txt(ctx, `${M.name.toUpperCase()} ${ms}`, VW - 8, 26, 8, ss.mis.done ? "#9be15d" : ss.mis.failed ? "#ff8787" : "#ffe066", "right");
    if (ss.truck && !ss.truck.dead) txt(ctx, `TRUCK ${"■".repeat(ss.truck.hp)}`, VW - 8, 40, 8, "#8ce99a", "right");
  }
  function drawPipBox(ctx) {
    const p = S.pip, x = VW - 40, y = VH - 64;
    drawPip(ctx, x, y, S.t);
    if (!p || p.t > 170) return;
    const a = p.t < 6 ? p.t / 6 : p.t > 150 ? 1 - (p.t - 150) / 20 : 1;
    ctx.save(); ctx.globalAlpha = a; ctx.font = 'bold 8px "Courier New", monospace';
    const words = p.text.split(" "), lines = []; let line = ""; for (const wd of words) { const t2 = line ? line + " " + wd : wd; if (ctx.measureText(t2).width > 170 && line) { lines.push(line); line = wd; } else line = t2; } lines.push(line);
    const bw = 182, bh = 8 + lines.length * 10, bx = x - bw - 4, by = y - bh + 14;
    ctx.fillStyle = K; ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2); ctx.fillStyle = "#fff"; ctx.fillRect(bx, by, bw, bh); ctx.fillRect(bx + bw, by + bh - 10, 4, 4);
    ctx.fillStyle = "#1b1440"; ctx.textAlign = "left"; lines.forEach((l, i) => ctx.fillText(l, bx + 6, by + 11 + i * 10));
    ctx.restore();
  }
  /* cartoon blood splats across the scope when a sniper hits you: blobs and droplets that drip down and fade */
  function splat() {
    for (let i = 0; i < 3; i++) {
      const x = 60 + Math.random() * (VW - 120), y = 40 + Math.random() * (VH - 120), r = 14 + Math.random() * 16, drops = [];
      for (let k = 0; k < 7; k++) { const a = Math.random() * 7, d = r * (0.9 + Math.random() * 0.9); drops.push([Math.cos(a) * d, Math.sin(a) * d, 2 + Math.random() * 5]); }
      S.splats.push({ x, y, r, drops, drip: [[-r * 0.4, 0], [r * 0.1, 0], [r * 0.5, 0]].map(([dx]) => ({ dx, len: 0, sp: 0.3 + Math.random() * 0.5 })), t: 0 });
    }
  }
  function drawSplats(ctx) {
    for (const p of S.splats) {
      p.t++; const a = p.t < 90 ? 0.85 : Math.max(0, 0.85 - (p.t - 90) / 70); if (a <= 0) continue;
      ctx.fillStyle = `rgba(150,0,10,${a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
      ctx.fillStyle = `rgba(190,10,20,${a})`; ctx.beginPath(); ctx.arc(p.x - p.r * 0.2, p.y - p.r * 0.2, p.r * 0.6, 0, 7); ctx.fill();
      for (const [dx, dy, rr] of p.drops) { ctx.fillStyle = `rgba(150,0,10,${a})`; ctx.beginPath(); ctx.arc(p.x + dx, p.y + dy, rr, 0, 7); ctx.fill(); }
      for (const d of p.drip) { d.len = Math.min(60, d.len + d.sp); ctx.fillStyle = `rgba(150,0,10,${a})`; ctx.fillRect(p.x + d.dx - 2, p.y, 4, p.r * 0.6 + d.len); ctx.beginPath(); ctx.arc(p.x + d.dx, p.y + p.r * 0.6 + d.len, 3, 0, 7); ctx.fill(); }
    }
    S.splats = S.splats.filter(p => p.t < 160);
  }
  /* a clear health bar along the bottom of the scope: big hearts, the lost one shatters, low health pulses */
  function drawHealth(ctx) {
    const n = S.hearts, max = Math.max(Math.ceil(n), S.kit.hearts || 0), x0 = 12, y0 = VH - 34, ouch = S.hfx.find(f => f.k === "ouch" && f.lost);
    ctx.fillStyle = "rgba(10,12,30,.8)"; ctx.fillRect(x0 - 6, y0 - 6, 28 + max * 20, 30);
    txt(ctx, "HEALTH", x0, y0 + 13, 8, "#ff8787", "left");
    const heart = (x, y, c) => { ctx.fillStyle = K; ctx.fillRect(x, y + 2, 16, 9); ctx.fillRect(x + 2, y, 5, 13); ctx.fillRect(x + 9, y, 5, 13); ctx.fillRect(x + 4, y + 12, 8, 3); ctx.fillStyle = c; ctx.fillRect(x + 1, y + 3, 14, 7); ctx.fillRect(x + 3, y + 1, 3, 11); ctx.fillRect(x + 10, y + 1, 3, 11); ctx.fillRect(x + 5, y + 10, 6, 3); };
    for (let i = 0; i < max; i++) { const f = Math.max(0, Math.min(1, n - i)), x = x0 + 44 + i * 20; heart(x, y0, "#495057");   /* quarter hearts: the red part shrinks */
      if (f > 0) { ctx.save(); ctx.beginPath(); ctx.rect(x, y0 - 2, Math.round(16 * f), 20); ctx.clip(); heart(x, y0, "#ff4d4d"); ctx.restore(); } }
    if (ouch && ouch.t < 40) { const t = ouch.t, x = x0 + 44 + Math.floor(n) * 20; ctx.fillStyle = `rgba(255,77,77,${1 - t / 40})`; ctx.fillRect(x - t * 0.6, y0 + t * 0.9, 7, 7); ctx.fillRect(x + 9 + t * 0.6, y0 + t * 0.7, 7, 7); }
    if (n <= 1) { const p = 0.35 + 0.25 * Math.sin(S.t / 6); ctx.strokeStyle = `rgba(255,0,0,${p})`; ctx.lineWidth = 10; ctx.strokeRect(5, 5, VW - 10, VH - 10); txt(ctx, "LOW HEALTH!", x0 + 64 + max * 20, y0 + 13, 10, S.t % 20 < 12 ? "#ff4d4d" : "#fff", "left"); }
  }
  /* a bullet coming at you: a bright tracer that grows as it gets closer; over your head if you duck.
     A mortar shell whistles down from the top with a shadow growing where it will land. */
  function drawIncoming(ctx, duck) {
    for (const b of S.incoming) {
      const p = b.t / b.dur;
      if (b.mortar) { const tx = VW / 2, ty = duck ? 120 : VH / 2 + 40, x = b.x0 + (tx - b.x0) * p, y = -20 + (ty + 20) * p * p;
        ctx.fillStyle = `rgba(0,0,0,${0.2 + 0.4 * p})`; ctx.beginPath(); ctx.ellipse(tx, ty + 30, 10 + 30 * p, 4 + 10 * p, 0, 0, 7); ctx.fill();
        ctx.fillStyle = K; ctx.beginPath(); ctx.arc(x, y, 3 + 9 * p, 0, 7); ctx.fill(); ctx.fillStyle = "#495057"; ctx.beginPath(); ctx.arc(x, y, 2 + 7 * p, 0, 7); ctx.fill();
        if (!duck && p > 0.25) txt(ctx, "SHELL INCOMING! HOLD K", VW / 2, 60, 13, S.t % 10 < 5 ? "#ffa94d" : "#fff"); if (b.t % 8 === 0) beep(1800 - p * 1200, .05, "sine", .02); continue; }
      const tx = VW / 2, ty = duck ? 110 : VH / 2 + 30, x = b.x0 + (tx - b.x0) * p, y = b.y0 + (ty - b.y0) * p, r = 2 + 10 * p * p, q = Math.max(0, p - 0.25);
      ctx.strokeStyle = `rgba(255,170,60,${0.3 + 0.5 * p})`; ctx.lineWidth = Math.max(1, r * 0.6); ctx.beginPath(); ctx.moveTo(b.x0 + (tx - b.x0) * q, b.y0 + (ty - b.y0) * q); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = "#fff3bf"; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.fillStyle = "#ff922b"; ctx.beginPath(); ctx.arc(x, y, r * 0.6, 0, 7); ctx.fill();
      if (!duck && p > 0.3) txt(ctx, "INCOMING! HOLD K TO DUCK", VW / 2, 60, 13, S.t % 10 < 5 ? "#ff6b6b" : "#fff");
    }
  }
  /* things drawn behind the scope's mask (in the world): a mortar shell going up, the Fox's smoke puff, a rocket's trail */
  function hitFxBehind(ctx) {
    for (const f of S.hfx) {
      if (f.k === "cannon") { const a = f.t < 60 ? 1 : Math.max(0, 1 - (f.t - 60) / 30); ctx.save(); ctx.globalAlpha = a; ctx.translate(f.x, f.y); ctx.scale(f.dir, 1);
        ctx.fillStyle = K; ctx.beginPath(); ctx.arc(0, -6, 8, 0, 7); ctx.fill(); ctx.fillStyle = "#6b4a2a"; ctx.beginPath(); ctx.arc(0, -6, 6, 0, 7); ctx.fill();
        ctx.save(); ctx.translate(0, -10); ctx.rotate(-0.75); ctx.fillStyle = K; ctx.fillRect(-2, -6, 26, 12); ctx.fillStyle = "#495057"; ctx.fillRect(-1, -5, 24, 10); ctx.fillStyle = "#ffd43b"; ctx.fillRect(18, -5, 2, 10); ctx.restore();
        if (f.t < 24) { ctx.fillStyle = `rgba(230,230,230,${0.8 - f.t / 30})`; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(18 + f.t * 0.8 + i * 4, -26 - f.t * 0.6 - i * 3, 4 + f.t * 0.3, 0, 7); ctx.fill(); } if (f.t < 5) { ctx.fillStyle = "#ffd43b"; ctx.beginPath(); ctx.arc(20, -24, 8 - f.t, 0, 7); ctx.fill(); } }
        ctx.restore(); continue; }
      if (f.k === "bikeoff") { const x = f.x + f.vx * f.t * (1 - f.t / 120), a = Math.max(0, 1 - f.t / 60); ctx.globalAlpha = a; ctx.fillStyle = K; ctx.beginPath(); ctx.arc(x - 8, f.y - 5, 5, 0, 7); ctx.arc(x + 8, f.y - 5, 5, 0, 7); ctx.fill(); ctx.fillStyle = "#e8590c"; ctx.fillRect(x - 9, f.y - 11, 18, 3); ctx.globalAlpha = 1; continue; }
      if (f.k === "balloonaway") { const x = f.x + f.vx * f.t, y = f.y - f.t * 0.4; ctx.fillStyle = K; ctx.beginPath(); ctx.arc(x, y, 18, 0, 7); ctx.fill(); ctx.fillStyle = "#e03131"; ctx.beginPath(); ctx.arc(x, y, 16, 0, 7); ctx.fill(); ctx.fillStyle = "#ffd43b"; ctx.beginPath(); ctx.ellipse(x, y, 7, 16, 0, 0, 7); ctx.fill(); ctx.fillStyle = "#a0703c"; ctx.fillRect(x - 7, y + 28, 14, 8); continue; }
      if (f.k === "mortarUp") { ctx.fillStyle = K; ctx.fillRect(f.x - 2, f.y - f.t * 6, 4, 6); ctx.fillStyle = "rgba(200,200,200,.5)"; ctx.beginPath(); ctx.arc(f.x, f.y + 4, 4 + f.t * 0.4, 0, 7); ctx.fill(); }
      if (f.k === "puff") { const a = 1 - f.t / 40; ctx.fillStyle = `rgba(230,230,230,${a})`; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(f.x + Math.cos(i * 1.3) * f.t * 0.5, f.y + Math.sin(i * 1.3) * f.t * 0.3, 6 + f.t * 0.3, 0, 7); ctx.fill(); } }
      if (f.k === "missile") { const p = Math.min(1, f.t / 6), x = f.x0 + (f.x - f.x0) * p, y = f.y0 + (f.y - f.y0) * p; ctx.strokeStyle = `rgba(220,220,220,${0.6 - f.t / 30})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(f.x0, f.y0); ctx.lineTo(x, y); ctx.stroke(); if (f.t < 7) { ctx.fillStyle = "#ffa94d"; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill(); } }
      if (f.k === "rocket") { const p = f.t / 10, x = f.x0 + (f.x - f.x0) * p, y = f.y0 + (f.y - f.y0) * p; ctx.strokeStyle = "rgba(200,200,200,.6)"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(f.x0, f.y0); ctx.lineTo(x, y); ctx.stroke();
        ctx.fillStyle = "#ff922b"; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); ctx.fillStyle = "#fff3bf"; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 7); ctx.fill(); }
    }
  }
  /* the hit effects: a hit marker (an X of four strokes round the impact), a burst ring on a headshot,
     a flying helmet, a puff for a miss, a clang on a shield, shell casings and muzzle smoke, and big pop-up words */
  function hitFx(ctx) {
    for (const f of S.hfx) {
      if (f.k === "mush") { const t = f.t, a = t < 100 ? 1 : 1 - (t - 100) / 50, h = Math.min(90, t * 2.2), cy = CRASH_GROUND - h;      /* a mushroom cloud */
        ctx.globalAlpha = Math.max(0, a); ctx.fillStyle = "#495057"; ctx.fillRect(f.x - 6 - t * 0.05, cy, 12 + t * 0.1, h);
        for (let i = 0; i < 7; i++) { const an = i / 7 * Math.PI * 2 + t * 0.03, rr = 14 + Math.min(26, t * 0.5); ctx.fillStyle = t < 18 ? "#ffa94d" : i % 2 ? "#5c5f66" : "#3d4045"; ctx.beginPath(); ctx.arc(f.x + Math.cos(an) * rr * 0.9, cy + Math.sin(an) * rr * 0.45, rr * 0.7, 0, 7); ctx.fill(); }
        if (t < 30) { ctx.fillStyle = `rgba(255,146,43,${1 - t / 30})`; ctx.beginPath(); ctx.arc(f.x, cy, 18 + t, 0, 7); ctx.fill(); }
        ctx.globalAlpha = 1; continue; }
      if (f.k === "quake") { const a = 1 - f.t / 40; ctx.strokeStyle = `rgba(255,220,160,${a})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(f.x, CRASH_GROUND + 2, 10 + f.t * 7, 3 + f.t * 0.9, 0, 0, 7); ctx.stroke();
        ctx.fillStyle = `rgba(201,180,138,${a * 0.7})`; for (let i = 0; i < 10; i++) { const dx = (i - 4.5) * (6 + f.t * 1.6); ctx.beginPath(); ctx.arc(f.x + dx, CRASH_GROUND - Math.abs(Math.sin(i + f.t / 6)) * 10, 4 + f.t * 0.2, 0, 7); ctx.fill(); } continue; }
      if (f.k === "crash") { for (const q of f.pieces) drawCrashPiece(ctx, q, f.vk); continue; }
      if (f.k === "muzzle") { const a = 1 - f.t / 26; ctx.fillStyle = `rgba(255,212,59,${a})`; ctx.beginPath(); ctx.arc(f.x - 18, f.y + 3, Math.max(1, 6 - f.t * 0.15), 0, 7); ctx.fill(); continue; }
      if (f.k === "whoosh") { const a = 1 - f.t / 26; ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(VW / 2 - 60 + f.t * 6, 100 + i * 8); ctx.lineTo(VW / 2 - 20 + f.t * 6, 100 + i * 8); ctx.stroke(); } continue; }
      if (f.k === "casing") { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.t * 0.5); ctx.fillStyle = K; ctx.fillRect(-2, -5, 5, 10); ctx.fillStyle = "#fab005"; ctx.fillRect(-1, -4, 3, 8); ctx.fillStyle = "#ffe066"; ctx.fillRect(-1, -4, 1, 8); ctx.restore(); continue; }
      if (f.k === "smoke" && f.t >= 0) { const a = Math.max(0, 0.3 - f.t / 150); ctx.fillStyle = `rgba(210,210,215,${a})`; for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.arc(f.x + Math.sin(f.t / 9 + i) * 6 + i * 6 - 6, f.y - f.t * 0.7 - i * 5, 4 + f.t * 0.12 + i * 2, 0, 7); ctx.fill(); } continue; }
      if (f.k === "clang") { const a = 1 - f.t / 26; ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 2; for (let i = 0; i < 6; i++) { const an = i * 1.05; ctx.beginPath(); ctx.moveTo(f.x + Math.cos(an) * 4, f.y + Math.sin(an) * 4); ctx.lineTo(f.x + Math.cos(an) * (8 + f.t), f.y + Math.sin(an) * (8 + f.t)); ctx.stroke(); } txt(ctx, "CLANG!", f.x, f.y - 14 - f.t * 0.5, 12, "#e9ecef"); continue; }
      if (f.k === "ouch") {
        const a = 1 - f.t / 50; ctx.fillStyle = f.lost ? `rgba(255,0,0,${0.45 * a})` : `rgba(80,180,255,${0.35 * a})`; ctx.fillRect(0, 0, VW, VH);
        ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 2; const cx = VW / 2 + 30, cy = VH / 2 + 20;
        for (const [dx, dy] of [[40, -30], [-50, -10], [20, 45], [-30, 35], [55, 15]]) { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + dx * 0.5, cy + dy * 0.6); ctx.lineTo(cx + dx, cy + dy); ctx.stroke(); }
        if (f.lost) { const g = f.t < 6 ? 1.6 - f.t * 0.1 : 1; txt(ctx, f.amt && f.amt < 1 ? "-¼ HEART" : "-1 HEART", VW / 2, VH / 2 - 10 - Math.min(f.t, 30) * 0.6, Math.round(20 * g), "#ff6b6b"); }
        else txt(ctx, "SHIELD BLOCKED IT", VW / 2, VH / 2 - 10, 14, "#9fe7ff");
        continue;
      }
      if (f.k === "mark") {
        const p = Math.min(1, f.t / 4), g = 4 + 8 * p, L = 7, a = f.t < 14 ? 1 : 1 - (f.t - 14) / 12;
        ctx.strokeStyle = `rgba(${f.head ? "255,59,59" : "255,255,255"},${a})`; ctx.lineWidth = f.head ? 3 : 2;
        for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { ctx.beginPath(); ctx.moveTo(f.x + dx * g, f.y + dy * g); ctx.lineTo(f.x + dx * (g + L), f.y + dy * (g + L)); ctx.stroke(); }
      } else if (f.k === "boom") {
        const t = f.t;
        if (t < 5) { ctx.fillStyle = `rgba(255,250,220,${0.75 - t * 0.14})`; ctx.fillRect(0, 0, VW, VH); }
        const ra = Math.max(0, 1 - t / 22); ctx.strokeStyle = `rgba(255,236,170,${ra})`; ctx.lineWidth = 4 - 3 * (t / 22); ctx.beginPath(); ctx.arc(f.x, f.y, 10 + t * 5, 0, 7); ctx.stroke();
        const grow = Math.min(1, t / 6), fade = t < 16 ? 1 : Math.max(0, 1 - (t - 16) / 40);
        for (const [dx, dy, r] of f.blobs) { const rr = r * grow * (1 + t * 0.02), yy = f.y + dy - Math.max(0, t - 16) * 0.6;
          if (t > 14) { ctx.fillStyle = `rgba(60,60,70,${0.6 * fade})`; ctx.beginPath(); ctx.arc(f.x + dx, yy, rr * 1.2, 0, 7); ctx.fill(); }
          if (t < 26) { ctx.fillStyle = t < 8 ? "#fff3bf" : t < 14 ? "#ffd43b" : "#ff922b"; ctx.globalAlpha = Math.max(0, 1 - t / 26); ctx.beginPath(); ctx.arc(f.x + dx, f.y + dy, rr, 0, 7); ctx.fill();
            ctx.fillStyle = "#e8590c"; ctx.beginPath(); ctx.arc(f.x + dx, f.y + dy, rr * 0.55, 0, 7); ctx.fill(); ctx.globalAlpha = 1; } }
        for (const q of f.parts) { if (f.t !== q.lt) { q.lt = f.t; q.x += q.vx; q.y += q.vy; q.vy += 0.2; q.r += 0.3; }
          ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.r); ctx.fillStyle = K; ctx.fillRect(-q.s / 2 - 1, -q.s / 2 - 1, q.s + 2, q.s + 2); ctx.fillStyle = t < 20 ? "#ffa94d" : "#495057"; ctx.fillRect(-q.s / 2, -q.s / 2, q.s, q.s); ctx.restore(); }
      } else if (f.k === "ring") {
        const r = 6 + f.t * 2.2, a = 1 - f.t / 26; ctx.strokeStyle = `rgba(255,212,59,${a})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, 7); ctx.stroke();
      } else if (f.k === "helmet") {
        const L = LOOK[f.kind] || LOOK.rifle; ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.t * 0.35); ctx.fillStyle = K; ctx.fillRect(-8, -5, 16, 10); ctx.fillStyle = L.helm; ctx.fillRect(-7, -4, 14, 8); ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(-5, -3, 6, 2); ctx.restore();
      } else if (f.k === "miss") {
        const a = 1 - f.t / 26; ctx.fillStyle = `rgba(201,180,138,${a})`; for (let i = 0; i < 5; i++) ctx.fillRect(f.x - 6 + i * 3, f.y - f.t * 0.4 - (i % 2) * 3, 3, 3);
      } else if (f.k === "pop" && f.t >= 0) {
        const grow = f.t < 6 ? 1.8 - f.t * 0.13 : 1, a = f.t < 50 ? 1 : 1 - (f.t - 50) / 20, y = f.y - Math.min(f.t, 40) * 0.5;
        ctx.globalAlpha = Math.max(0, a); txt(ctx, f.text, Math.max(70, Math.min(VW - 70, f.x)), Math.max(46, y), Math.round((f.big ? 26 : 15) * grow), f.c); if (f.sub) txt(ctx, f.sub, Math.max(70, Math.min(VW - 70, f.x)), Math.max(46, y) + 14, 9, "#ffd43b"); ctx.globalAlpha = 1;
      }
    }
    for (const f of S.hfx) {             /* the giant word goes on top of everything */
      if (f.k === "kaboom" && f.t >= 0) {                     /* the giant comic word, with a starburst behind it */
        const g = f.t < 8 ? 2.4 - f.t * 0.17 : 1 + 0.06 * Math.sin(f.t / 3), a = f.t < 80 ? 1 : 1 - (f.t - 80) / 30, cx = f.x + (f.t < 30 ? (Math.random() - .5) * 6 : 0), cy = f.y;
        ctx.globalAlpha = Math.max(0, a); ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.08 + 0.03 * Math.sin(f.t / 5));
        ctx.fillStyle = "#ffd43b"; ctx.strokeStyle = K; ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i < 24; i++) { const an = i / 24 * Math.PI * 2, rr = (i % 2 ? 34 : 58) * g; ctx.lineTo(Math.cos(an) * rr * 1.6, Math.sin(an) * rr * 0.7); } ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ff6b6b"; ctx.beginPath(); for (let i = 0; i < 24; i++) { const an = i / 24 * Math.PI * 2 + 0.13, rr = (i % 2 ? 22 : 40) * g; ctx.lineTo(Math.cos(an) * rr * 1.5, Math.sin(an) * rr * 0.6); } ctx.closePath(); ctx.fill();
        const sz = Math.round(28 * g); ctx.font = `900 italic ${sz}px Impact, "Arial Black", sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
        ctx.lineWidth = 7; ctx.strokeStyle = K; ctx.strokeText(f.word, 0, 0); ctx.fillStyle = "#fff3bf"; ctx.fillText(f.word, 0, 0); ctx.fillStyle = "#ff922b"; ctx.save(); ctx.beginPath(); ctx.rect(-200, 2, 400, 40); ctx.clip(); ctx.fillText(f.word, 0, 0); ctx.restore();
        ctx.textBaseline = "alphabetic"; ctx.restore(); ctx.globalAlpha = 1;
        if (f.t < 6) { ctx.fillStyle = `rgba(255,255,255,${0.9 - f.t * 0.15})`; ctx.fillRect(0, 0, VW, VH); }
        }
    }
  }

  /* ---------- test hooks for the nests (tools/check_game4.js) ---------- */
  const curSS = () => S && S.scope && S.scope.nest.sentries;
  const aimHere = (x, y) => { const a = S.kit.steady ? 2.5 : 5.5; S.stop = 0; S.scope.x = x - a * Math.sin((S.t + 1) / 23); S.scope.y = y - a * 0.8 * Math.sin((S.t + 1) / 31 + 1); S.scope.cd = 0; return true; };
  const snipeHook = {
    nests: () => S ? S.ents.filter(e => e.t === "nest").map(e => ({ x: e.x, id: e.id, alive: e.sentries.list.filter(s => s.alive).length, left: foesLeft(e.sentries), total: e.sentries.plan.total, ko: e.sentries.stat.ko, score: e.sentries.stat.score, noPoints: !!e.sentries.noPoints, retries: e.retries || 0, gate: e.sentries.gate, won: e.sentries.gate, card: !!e.sentries.card, mission: e.sentries.mis.k, mis: Object.assign({}, e.sentries.mis), queue: e.sentries.queue.length, kinds: e.sentries.list.filter(s => s.alive).map(s => s.kind) })) : [],
    snipe: () => S && snipeTotals(),
    foes: () => { const ss = curSS(); return ss ? ss.list.filter(s => s.alive).map(s => ({ id: s.id, kind: s.kind, state: s.state, x: s.x, y: s.y, hp: s.hp, revived: !!s.revived, lane: s.lane })) : []; },
    bodies: () => { const ss = curSS(); return ss ? ss.list.filter(s => !s.alive).map(s => ({ id: s.id, kind: s.kind, healer: s.healer, land: !!(s.rag && s.rag.land) })) : []; },
    /* hold everyone still except the one given (so only that one can act) */
    quiet: keep => { const ss = curSS(); if (!ss) return; S.incoming = []; ss.qt = 1e9; ss.vehOff = true; ss.veh = null; ss.trans = null; ss.train = null; ss.list.forEach(q => { if (q.alive && q.id !== keep && q !== S.scope.forced) { if (!AIR[q.state]) { q.state = "hide"; q.x = q.kind === "fox" ? q.x : q.at; } q.st = 0; q.hold = 99999; q.freeze = AIR[q.state] ? true : q.freeze; } }); },
    /* the arrivals all come at once, standing beside a rock (quick tests) */
    rush: () => { const ss = curSS(); if (!ss) return; while (ss.queue.length) { const a = ss.queue.shift(), [at, side] = freeSlot(ss); newFoe(ss, a.kind === "jet" ? "rifle" : a.kind, at, side, { state: "peek", x: slotX(ss, at, side), st: 0, hold: 9999 }); } if (ss.trans) { ss.trans.drops.forEach(d => { const [at, side] = freeSlot(ss); newFoe(ss, d.kind, at, side, { state: "peek", x: slotX(ss, at, side), hold: 9999 }); }); ss.trans = null; }
      ss.list.forEach(q => { if (q.alive && AIR[q.state]) { q.state = "peek"; q.base = LANES[laneOf(ss, q.at)].base; q.k = LANES[laneOf(ss, q.at)].k; q.lane = laneOf(ss, q.at); q.x = slotX(ss, q.at, q.side); q.y = undefined; q.hold = 9999; } }); ss.train = null; },
    exitScope: () => { if (S && S.scope) { S.scope.nest.sentries.card = null; S.scope = null; cardOut(null); } },
    fx: () => S ? S.hfx.map(f => f.k + (f.head ? "-head" : "")) : [],
    incoming: () => S ? S.incoming.length : 0,
    forceAim: tgt => { const ss = curSS(); if (!ss) return -1; const al = ss.list.filter(q => q.alive), i = al.findIndex(q => ["rifle", "shield", "fox"].includes(q.kind) && !AIR[q.state]); if (i < 0) return -1; const s = al[i]; s.freeze = false; if (s.kind !== "fox") s.x = slotX(ss, s.at, s.side); s.state = "aim"; s.st = 0; s.hold = 9999; s.tgt = tgt || null; S.scope.forced = s; return i; },
    forceState: (i, st, hold) => { const ss = curSS(); const s = ss && ss.list.filter(q => q.alive)[i]; if (!s) return; s.freeze = false; s.x = slotX(ss, s.at, s.side); s.state = st; s.st = 0; s.hold = hold || 9999; S.scope.forced = s; },
    expose: (i, on) => { const ss = curSS(); const s = ss && ss.list.filter(q => q.alive)[i]; if (s) s.expose = on ? 9999 : 0; },
    moveFoe: (i, rock, side) => { const ss = curSS(); const s = ss && ss.list.filter(q => q.alive)[i]; if (!s) return; s.at = ss.rocks[rock]; s.side = side; s.tx = s.x = slotX(ss, s.at, side); s.range = rangeAt(ss, s.at); s.lane = laneOf(ss, s.at); s.base = LANES[s.lane].base; s.k = LANES[s.lane].k; },
    aimNpc: (k, i) => { const ss = curSS(); const n = ss && ss.npcs.filter(q => q.k === k)[i || 0]; if (!n) return false; const L = LANES[n.lane || 0];
      const y = k === "sci" ? SCI_BASE - 14 : L.base - FH * L.k * n.up + 14 * L.k - laneDrop(n.lane || 0); return aimHere(n.x, y); },
    /* aim at a barrel, or at a rock low down (allowing for the row's drop) */
    aimBarrel: i => { const ss = curSS(), b = ss && ss.barrels[i || 0]; if (!b) return false; return aimHere(b.x, LANES[b.lane].base - 8 * LANES[b.lane].k - laneDrop(b.lane)); },
    aimRock: x => { const ss = curSS(); if (!ss) return false; const i = ss.rocks.indexOf(x), lane = ss.rockLane[i]; return aimHere(x, LANES[lane].base - 10 * LANES[lane].k - laneDrop(lane)); },
    setRockets: n => { if (S) S.rockets = n; },
    /* friendly scientists walk in front of the enemies (a rescue mission): tests that aim at an enemy take them away first */
    clearSci: () => { const ss = curSS(); if (ss) ss.npcs = ss.npcs.filter(n => n.k !== "sci"); },
    /* send the medic to a knocked-out enemy once the body has landed (his own choice is random, so tests use this) */
    medicTo: () => { const ss = curSS(); if (!ss) return false; const m = ss.list.find(q => q.alive && q.kind === "medic"), body = ss.list.find(q => !q.alive && q.canRevive && q.rag && q.rag.land && !q.healer);
      if (!m || !body) return false; m.freeze = false; body.healer = m.id; m.body = body.id; m.tx = body.rag.x + (body.rag.x > m.x ? -12 : 12); m.bodyLane = body.lane; m.state = "run"; m.st = 0; return true; },
    rocks: () => { const ss = curSS(); return ss ? ss.rocks.slice() : []; },
    aimAt: (i, part = "body") => { const ss = curSS(); if (!ss) return false; const s = ss.list.filter(q => q.alive)[i || 0]; if (!s) return false;
      if (!AIR[s.state]) { if (s.state !== "aim") { s.state = s.kind === "fox" ? "aim" : "peek"; s.st = 0; s.hold = 9999; } s.hideIn = 0; if (s.kind !== "fox") s.x = slotX(ss, s.at, s.side); if (s.kind === "shield") s.expose = 9999; } else s.freeze = true;
      S.stop = 0; const b = eBox(s), drop = dropOf(s), a = S.kit.steady ? 2.5 : 5.5; const tx = s.x, ty = (part === "head" ? (b.top + b.head) / 2 : (b.head + b.bot) / 2) - drop;
      S.scope.x = tx - a * Math.sin((S.t + 1) / 23); S.scope.y = ty - a * 0.8 * Math.sin((S.t + 1) / 31 + 1); S.scope.cd = 0; return true; },
    aimPoint: (x, y) => { if (!S || !S.scope) return; const a = S.kit.steady ? 2.5 : 5.5; S.stop = 0; S.scope.x = x - a * Math.sin((S.t + 1) / 23); S.scope.y = y - a * 0.8 * Math.sin((S.t + 1) / 31 + 1); S.scope.cd = 0; },
    intro: () => !!(S && S.scope && S.scope.intro),
    splash: () => S && S.scope && S.scope.splash && { n: S.scope.splash.foes.length, up: S.scope.splash.up, coming: S.scope.splash.coming, left: foesLeft(S.scope.nest.sentries) },
    wheel: () => S && S.scope && S.scope.wheel && { spun: S.scope.wheel.spun, done: S.scope.wheel.done, idx: S.scope.wheel.idx, prize: S.scope.wheel.idx >= 0 ? WHEEL[S.scope.wheel.idx].k : null },
    givePrize: k => { const ss = curSS(); if (ss) givePrize(ss, k); },
    setShield: n => { if (S) S.shield = n; },
    gear: () => S && { rockets: S.rockets, boomRounds: S.boomRounds, rounds: S.rounds, hearts: S.hearts, shield: S.shield, thermal: !!(curSS() && curSS().thermal), x2: !!(curSS() && curSS().x2) },
    spawnVeh: k => { const ss = curSS(); if (!ss) return; if (k === "plane") { launchTransport(ss, [{ kind: "rifle" }]); ss.trans.drops = [{ x: VW / 2, kind: "rifle" }]; } else spawnVeh(ss, k); },
    vehicles: () => { const ss = curSS(); if (!ss) return null; const v = ss.veh || ss.trans; return { veh: v && { k: v.k, hp: v.hp, dead: !!v.dead, x: v.x, y: v.y, state: v.state }, chutes: ss.list.filter(s => s.alive && s.state === "chute").map(c => ({ x: c.x, y: c.y })), stat: Object.assign({}, ss.stat) }; },
    vehOff: on => { const ss = curSS(); if (ss) ss.vehOff = on; },
    /* rebuild the open nest for a test: a mission and the enemies to start with and to come */
    nestTest: cfg => { const sc = S && S.scope; if (!sc) return; const p = Object.assign(nestPlan(S.opts.level, sc.nest.id), cfg); p.total = p.start.length + p.arrive.length; p.need = p.start.concat(p.arrive.map(a => a[1])).reduce((a, k) => a + FOE[k].hp, 0);
      sc.nest.sentries = makeSentries(sc.nest, p); sc.nest.sentries.vehOff = true; S.incoming = []; S.boomRounds = 0; S.rockets = 0; return foesLeft(sc.nest.sentries); },
    arrive: () => { const ss = curSS(); if (ss) ss.qt = 1; },
    spawnArrival: how => { const ss = curSS(); if (!ss) return; const k = how === "jet" ? "jet" : "rifle"; if (how === "chute") launchTransport(ss, [{ kind: k }]); else if (how === "train") launchTrain(ss, [{ kind: k }, { kind: k }]); else spawnArrival(ss, { how, kind: k }); },
    sci: () => { const ss = curSS(); return ss ? ss.npcs.filter(n => n.k === "sci").map(n => ({ x: n.x, down: n.down || 0, gone: !!n.gone })) : []; },
    decoys: () => { const ss = curSS(); return ss ? ss.npcs.filter(n => n.k === "decoy").map(n => ({ x: n.x, at: n.at, up: n.up, hit: !!n.hit })) : []; },
    holdNpcs: () => { const ss = curSS(); if (ss) ss.npcs.forEach(n => { if (n.k === "decoy") { n.raise = true; n.up = 1; n.hold = 1e9; n.st = 0; } if (n.k === "sci") { n.stop = 1e9; } }); },
    barrels: () => { const ss = curSS(); return ss ? ss.barrels.map(b => ({ x: b.x, alive: b.alive })) : []; },
    truck: () => { const ss = curSS(); return ss && ss.truck && { x: ss.truck.x, hp: ss.truck.hp, dead: !!ss.truck.dead }; },
    trainOn: () => { const ss = curSS(); return !!(ss && ss.train); },
    look: () => { const ss = curSS(); return ss && { bg: S.G.biome.bg, fog: ss.fog, dark: !!S.G.biome.dark, thermal: ss.thermal }; },
    setFog: v => { const ss = curSS(); if (ss) ss.fog = v; },
    setBiome: k => { if (S) S.G.biome = BIOMES[k]; },
    pip: () => S && S.pip && S.pip.text,
    god: on => { if (S) S.invincible = !!on; },
    wheelSlices: () => WHEEL.map(p => p.k),
    ease: n => { if (n !== undefined) EASE = n; return EASE; },
    box: () => { const ss = curSS(); return ss && ss.box && { kind: ss.box.kind, x: ss.box.x, y: ss.box.y, landed: !!ss.box.landed }; },
    spawnBox: k => { const ss = curSS(); if (ss) { ss.forceBox = true; spawnBox(ss, k); } },
    mg: () => S ? S.mg || 0 : 0,
    tank: () => !!(curSS() && curSS().tank),
    arriveAs: how => { const ss = curSS(); if (!ss) return; spawnArrival(ss, { how, kind: "rifle" }); return ss.list[ss.list.length - 1].id; },
    foeState: id => { const ss = curSS(); const s = ss && ss.list.find(q => q.id === id); return s && { state: s.state, alive: s.alive, x: s.x, y: s.y, box: eBox(s) }; },
    incomingNow: () => { if (!S || !S.scope) return; S.incoming.push({ x0: 200, y0: 150, t: 0, dur: 20 }); },
    plan: (L, id) => nestPlan(L, id), FOE, MISSIONS, WHEEL };
