#!/usr/bin/env node
/* Checks the platform game (prac4/index.html, built by tools/build_game4.py).
   1. Content: 15 skill tracks with 4 steps each, every step has questions; sample references only by number;
      hand-written questions have unique ids, 4 options, a trap named for every wrong option, a why-not paragraph,
      the correct option never the single longest, and the answers in each step spread evenly over the letters
      (at most twice each in a step of 8).
   2. Templates: 300 seeds each; every answer is worked out again HERE by a separate method from `data`
      (or from the picture itself for the spatial ones); options are all different; every wrong option names a trap.
   3. In a real browser: all 52 stages and boss runs can be finished (the hero's own physics, no double jump); a level is played
      from the map through the briefing, kit, platform, nest and scope (body shot, headshot, ducking a glint), clearing
      it unlocks the next and survives a reload; losing offers one retry then a new briefing; a boss is beaten;
      practice mode (admin) unlocks everything, shows the coach sidebar with sample references and saves nothing;
      every hand-written question fits a phone screen.
   Usage: node tools/check_game4.js [screenshot-dir] */
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const PAGE = path.join(ROOT, "prac4", "index.html");
const shots = process.argv[2];
let fail = 0;
const bad = m => { fail++; if (fail < 80) console.log("FAIL " + m); };
const text = h => String(h).replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();

/* ---- load the content as the page does ---- */
const dir = path.join(ROOT, "game4", "content");
const src = fs.readdirSync(dir).filter(f => f.endsWith(".js")).sort().map(f => fs.readFileSync(path.join(dir, f), "utf8")).join("\n");
const C = {};
vm.runInNewContext(`const INK = "#1b2a41"; const GENS = [], HAND = [];\n${src}\n;Object.assign(OUT, { GENS, HAND, TRACKS });`, { OUT: C, Math, Array, Number, String, Set, Object, Map, console });
const { GENS, HAND, TRACKS } = C;

/* ---- 1. tracks and hand-written questions ---- */
const build = fs.readFileSync(path.join(ROOT, "tools", "build.py"), "utf8");
const cats = sec => JSON.parse(build.match(new RegExp(`"${sec}": (\\[[^\\]]*\\])`, "s"))[1].replace(/\s+/g, " "));
const CATS = { reading: cats("reading"), thinking: cats("thinking"), maths: cats("maths") };
if (TRACKS.length !== 12) bad(`expected 12 tracks, found ${TRACKS.length}`);
for (const t of TRACKS) {
  if (t.rungs.length !== 4) bad(`${t.id}: needs 4 steps`);
  if (!CATS[t.subject] || !CATS[t.subject].includes(t.cat)) bad(`${t.id}: unknown question type "${t.cat}"`);
  if (!t.samples.length) bad(`${t.id}: no sample-paper references`);
  for (const s of t.samples) { if (!/^PT[1-3]/.test(s.ref) && !/^Last question/.test(s.ref)) bad(`${t.id}: sample reference "${s.ref}" must cite a paper by number`); if (!s.rungs.every(r => r >= 1 && r <= 4)) bad(`${t.id}: bad step in ${s.ref}`); }
  for (let r = 1; r <= 4; r++) {
    const g = GENS.filter(x => x.track === t.id && x.rung === r).length, h = HAND.filter(x => x.track === t.id && x.rung === r).length;
    if (!g && h < 4) bad(`${t.id} step ${r}: needs a template or at least 4 hand-written questions (has ${h})`);
    if (!t.samples.some(s => s.rungs.includes(r))) bad(`${t.id} step ${r}: no sample question is linked to this step`);
  }
}
const ids = new Set();
for (const q of HAND) {
  const w = q.id;
  if (ids.has(q.id)) bad(`duplicate id ${q.id}`); ids.add(q.id);
  if (q.options.length !== 4) bad(`${w}: thinking and reading questions need 4 options`);
  if (new Set(q.options).size !== q.options.length) bad(`${w}: two options are the same`);
  if (!(q.answer >= 0 && q.answer < 4)) bad(`${w}: needs exactly one correct option`);
  if (q.options.some((o, i) => i !== q.answer && !q.traps[i])) bad(`${w}: every wrong option needs its trap`);
  if (!/why-not/.test(q.explain)) bad(`${w}: the explanation must say why the traps are wrong`);
  if (TRACKS.find(t => t.id === q.track).cat === "Spot the mistake" && !q.options.every(o => /\bmay\b/.test(o))) bad(`${w}: every spot-the-mistake option needs "may"`);
  const len = q.options.map(o => text(o).length), top = Math.max(...len);
  if (!/^(Extract|Both|Neither|\w+ only$)/.test(q.options[0]) && len[q.answer] === top && len.filter(l => l === top).length === 1 && top > 12) bad(`${w}: the correct option is the single longest`);
  if (/football/i.test(q.passage + q.stem)) bad(`${w}: no football`);
}
for (const t of TRACKS) for (let r = 1; r <= 4; r++) {
  const qs = HAND.filter(q => q.track === t.id && q.rung === r); if (!qs.length) continue;
  const n = {}; qs.forEach(q => n[q.answer] = (n[q.answer] || 0) + 1);
  /* spread evenly: no letter more than ceil(n / 4) times, so at most twice in a step of 8 */
  if (Math.max(...Object.values(n)) > Math.ceil(qs.length / 4)) bad(`${t.id} step ${r}: answer letters not spread ${JSON.stringify(n)}`);
}
const page = fs.existsSync(PAGE) ? fs.readFileSync(PAGE, "utf8") : "";
{ const menu = fs.readFileSync(path.join(ROOT, "index.html"), "utf8"), adm = fs.readFileSync(path.join(ROOT, "pracadmin", "index.html"), "utf8");
  if (!/href="prac4\/index\.html"/.test(menu)) bad("the student menu should link to Ridge Runner");
  for (const id of ["rr-reset-seen", "rr-reset-all", "game4-practice", "game4-play"]) if (!adm.includes(`id="${id}"`)) bad(`the admin page's Ridge Runner card needs #${id}`); }
if (!page) bad("prac4/index.html is missing: run python3 tools/build_game4.py");
if (/\bOC\b/.test(page)) bad('the page must never mention "OC"');
if (/setInterval/.test(page)) bad("no clocks: the game runs on animation frames");
/* nothing copied from the other games' questions */
{
  const old = new Set();
  const WORLDS = []; for (const f of ["reading", "thinking", "maths"]) vm.runInNewContext(fs.readFileSync(path.join(ROOT, "game", "content", f + ".js"), "utf8"), { INK: "#000", WORLDS, Math, Array });
  for (const wd of WORLDS) for (const lv of wd.levels) for (const q of lv.questions) old.add(text(q.stem).toLowerCase());
  for (const q of HAND) if (old.has(text(q.stem).toLowerCase()) && text(q.stem).length > 60) bad(`${q.id}: copied from Crown Quest`);
}

/* ---- 2. templates, re-solved independently ---- */
const num = o => { const t = text(o).replace(/[$,]/g, ""); const m = t.match(/-?\d+(\.\d+)?/); return m ? +m[0] : NaN; };
const fracVal = o => { const m = String(o).match(/<sup>(\d+)<\/sup>⁄<sub>(\d+)<\/sub>/); return m ? +m[1] / +m[2] : NaN; };
const clockS = m => { m = ((m % 1440) + 1440) % 1440; const h = Math.floor(m / 60), mm = m % 60; return `${h % 12 === 0 ? 12 : h % 12}:${String(mm).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const sum = a => a.reduce((x, y) => x + y, 0);
const perms = a => a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(p => [x, ...p]));
/* clue sentences read back into rules (a different reading from the generator's own) */
function clueRule(s) {
  let m;
  const at = (p, x) => p.indexOf(x);
  if ((m = s.match(/^(\w+) is somewhere to the left of (\w+)\.$/))) return p => at(p, m[1]) < at(p, m[2]);
  if ((m = s.match(/^(\w+) is just to the left of (\w+)\.$/))) return p => at(p, m[2]) === at(p, m[1]) + 1;
  if ((m = s.match(/^(\w+) is next to (\w+)\.$/))) return p => Math.abs(at(p, m[1]) - at(p, m[2])) === 1;
  if ((m = s.match(/^(\w+) is not next to (\w+)\.$/))) return p => Math.abs(at(p, m[1]) - at(p, m[2])) > 1;
  if ((m = s.match(/^(\w+) is at one end\.$/))) return p => [0, p.length - 1].includes(at(p, m[1]));
  if ((m = s.match(/^(\w+) is not at either end\.$/))) return p => ![0, p.length - 1].includes(at(p, m[1]));
  if ((m = s.match(/^(\w+) finished ahead of (\w+)\.$/))) return p => at(p, m[1]) < at(p, m[2]);
  if ((m = s.match(/^(\w+) finished two places behind (\w+)\.$/))) return p => at(p, m[1]) === at(p, m[2]) + 2;
  if ((m = s.match(/^(\w+) finished just before (\w+)\.$/))) return p => at(p, m[2]) === at(p, m[1]) + 1;
  if ((m = s.match(/^(\w+) was not last\.$/))) return p => at(p, m[1]) !== p.length - 1;
  if ((m = s.match(/^(\w+) did not win\.$/))) return p => at(p, m[1]) !== 0;
  if ((m = s.match(/^(\w+) is in place (\d)\.$/))) return p => at(p, m[1]) === +m[2] - 1;
  throw new Error("unknown clue: " + s);
}
/* cube nets folded with 3D frames (not the generator's rolling method) */
function foldNormals(net) {
  const k = (r, c) => r + "," + c, has = new Set(net.map(x => k(...x))), F = {};
  const neg = v => v.map(x => -x);
  F[k(...net[0])] = { u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, -1] };
  const st = [net[0]];
  while (st.length) {
    const [r, c] = st.pop(), f = F[k(r, c)];
    const nb = [[r, c + 1, { n: f.u, u: neg(f.n), v: f.v }], [r, c - 1, { n: neg(f.u), u: f.n, v: f.v }], [r + 1, c, { n: f.v, u: f.u, v: neg(f.n) }], [r - 1, c, { n: neg(f.v), u: f.u, v: f.n }]];
    for (const [rr, cc, g] of nb) if (has.has(k(rr, cc)) && !F[k(rr, cc)]) { F[k(rr, cc)] = g; st.push([rr, cc]); }
  }
  return net.map(x => F[k(...x)].n.join(","));
}
const cellsOf = (svg, colour) => { const out = []; const re = new RegExp(`<rect x="([\\d.]+)" y="([\\d.]+)" width="20" height="20" fill="${colour}"`, "g"); let m; while ((m = re.exec(svg))) out.push([Math.round((+m[2] - 4) / 20), Math.round((+m[1] - 4) / 20)]); return out; };
const norm = cs => { const r0 = Math.min(...cs.map(c => c[0])), c0 = Math.min(...cs.map(c => c[1])); return cs.map(([r, c]) => [r - r0, c - c0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x.join(",")).join(";"); };
const rot = cs => cs.map(([r, c]) => [c, -r]);
const SOLVE = {
  /* David's Silver Cliffs skills (Nov 2026) */
  "m-shape-3b": d => (d.L - 2 * d.c) * (d.W - 2 * d.c) * d.c / (d.form === "half" ? 2 : 1),
  "m-back-4b": d => {   /* every assignment of whole numbers ≥ 1 that fits every clue; the target must score the same in all */
    const words = d.clues.map(c => c[0]).concat(d.target), ls = [...new Set(words.join(""))];
    if (ls.some(ch => !d.clues.some(c => c[0].includes(ch)))) return { error: "a letter of the target is in no clue" };
    const ub = Object.fromEntries(ls.map(ch => [ch, Math.min(...d.clues.filter(c => c[0].includes(ch)).map(([w, sc]) => { const n = [...w].filter(x => x === ch).length; return Math.floor((sc - (w.length - n)) / n); }))]));
    const totals = new Set(), v = {};
    const rec = i => { if (i === ls.length) { if (d.clues.every(([w, sc]) => [...w].reduce((a, ch) => a + v[ch], 0) === sc)) totals.add([...d.target].reduce((a, ch) => a + v[ch], 0)); return; } for (let x = 1; x <= ub[ls[i]]; x++) { v[ls[i]] = x; rec(i + 1); } };
    rec(0); return totals.size === 1 ? [...totals][0] : { error: `${totals.size} possible scores` }; },
  "t-space-3b": d => {
    const pos = { "north-west": [-1, 1], "north-east": [1, 1], "south-west": [-1, -1], "south-east": [1, -1] }, cn = Object.keys(pos);
    const way = (a, b) => { const dx = Math.sign(pos[b][0] - pos[a][0]), dy = Math.sign(pos[b][1] - pos[a][1]); return (dy > 0 ? "north" : dy < 0 ? "south" : "") + (dx && dy ? "-" : "") + (dx > 0 ? "east" : dx < 0 ? "west" : ""); };
    const res = new Set();
    for (const p of perms(cn)) { const at = Object.fromEntries(d.ppl.map((n, i) => [n, p[i]])); if (d.clues.every(([a, b, dir]) => way(at[a], at[b]) === dir)) res.add(d.form === "facing" ? way(at[d.z], at[d.w]) : at[d.z]); }
    return res.size === 1 ? { text: [...res][0] } : { error: `${res.size} possible answers` }; },
  "t-space-4b": (d, q) => {
    const drawn = [...q.stem.matchAll(/data-cells="([^"]*)"/g)].map(m => m[1]), mine = d.pieces.map(cs => cs.map(c => c.join(",")).join(";"));
    if (drawn.join("|") !== mine.join("|")) return { error: "the picture is not drawn from the same pieces" };
    const turn = cs => cs.map(([r, c]) => [c, 2 - r]), mir = cs => cs.map(([r, c]) => [r, 2 - c]);
    const fill = (a, b, over) => {   /* place both pieces in a 3 by 3 square, every way, and see if they fill it with no overlap */
      const ways = cs => { const out = []; let x = cs; for (let i = 0; i < 4; i++) { out.push(x); if (over) out.push(mir(x)); x = turn(x); } return out; };
      const shifts = cs => { const out = []; for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) { const m = cs.map(([r, c]) => [r + dr, c + dc]); if (m.every(([r, c]) => r >= 0 && r < 3 && c >= 0 && c < 3)) out.push(new Set(m.map(([r, c]) => r * 3 + c))); } return out; };
      if (a.length + b.length !== 9) return false;
      const A = ways(a).flatMap(shifts), Bs = ways(b).flatMap(shifts);
      return A.some(sa => Bs.some(sb => [...sb].every(i => !sa.has(i)))); };
    const pairs = []; const rec = (left, cur) => { if (!left.length) { pairs.push(cur); return; } const [x, ...rest] = left; rest.forEach((y, i) => rec(rest.filter((_, j) => j !== i), [...cur, [x, y]])); }; rec([0, 1, 2, 3, 4, 5], []);
    const ok = over => pairs.filter(m => m.every(([x, y]) => fill(d.pieces[x], d.pieces[y], over)));
    const a = ok(true), b = ok(false);
    if (a.length !== 1) return { error: `${a.length} pairings work if the pieces can be turned over` };
    if (b.length !== 1) return { error: "the pairing doesn't work with turning round only" };
    return { text: a[0].map(([x, y]) => `${x + 1} and ${y + 1}`).join("; ") }; },
  "m-frac-1": (d, q) => ({ value: d.k / d.n, by: "frac" }),
  "m-frac-2": d => d.total * d.n / d.d,
  "m-frac-3": d => Math.abs(d.n * d.a / d.b - d.s),
  "m-frac-4": d => d.form === "whole" ? d.k * d.b1 * d.a / d.b - d.k : d.form === "rest" ? d.T0 * (1 - 1 / d.p) * (1 - 1 / d.q) : (d.n + d.add) * d.a / d.b - d.s,
  "m-data-1": (d, q) => {   /* worked out from the picture itself: the bars' drawn values and heights, or the drawn rows of symbols */
    const bars = [...q.stem.matchAll(/<rect x="[\d.]+" y="([\d.]+)" width="36" height="([\d.]+)"[^>]*data-v="([^"]+)"/g)].map(m => ({ h: +m[2], v: m[3] }));
    if (d.form === "partial") { if (bars.map(b => b.v).join() !== d.vals.join()) return { error: "bars not drawn from the data" }; const v = bars.map(b => +b.v); return v[d.i] + v[d.j] - v[d.c]; }
    if (d.form === "noscale") { const per = d.vals[d.t] / bars[d.t].h; const v = Math.round(bars[d.a].h * per * 1000) / 1000; if (/>\d+</.test(q.stem.replace(/<text[^>]*>[^<]*(Red|Blue|Green|Gold|Pink|Mon|Tue|Wed|Thu|Fri|Ari|Bo|Cy|Di|Ed|Hawks|Owls|Kites|Crows|Wrens)<\/text>/g, "").replace(new RegExp(`>${d.vals[d.t]}<`), ""))) return { error: "the scale should have no numbers" }; return v; }
    if (d.form === "missing") { const seen = bars.filter(b => b.v !== "?").map(b => +b.v); if (bars.length !== 5 || bars.filter(b => b.v === "?").length !== 1) return { error: "one bar should be rubbed out" }; return d.total - seen.reduce((a, b) => a + b, 0); }
    const rows = [...q.stem.matchAll(/<g data-v="([\d.]+)">/g)].map(m => +m[1]); if (rows.join() !== d.rows.join()) return { error: "rows not drawn from the data" };
    return (rows[d.i] + rows[d.j] - rows[d.c]) * d.k; },
  "m-data-2": d => sum(d.v.map(r => r[d.asked])),
  "m-data-3": d => d.form === "chain" ? d.v[d.rA][d.cB] : d.syms[d.i] * d.total / sum(d.syms),
  "m-data-4": (d, q) => {   /* worked out from what is drawn: option graphs, the table and bars, the Venn numbers, the two graphs */
    const vs = h => [...h.matchAll(/data-v="([^"]+)"/g)].map(m => +m[1]);
    if (d.form === "match") { const ok = q.options.map((o, i) => [i, vs(o)]).filter(([, v]) => { const at = n => v[d.ord.indexOf(n)];
        return d.clues.every(c => c[0] === "most" ? v.every((x, k) => k === d.ord.indexOf(c[1]) || x < at(c[1])) : c[0] === "half" ? 2 * at(c[1]) === at(c[2]) : c[0] === "fewer" ? at(c[2]) - at(c[1]) === c[3] : at(c[1]) === at(c[2])); });
      return ok.length === 1 ? { opt: ok[0][0] } : { error: `${ok.length} graphs fit every clue` }; }
    if (d.form === "wrongbar") { const cells = [...q.stem.matchAll(/<td>(\d+)<\/td>/g)].map(m => +m[1]), bars = vs(q.stem); const off = d.labels.filter((n, k) => cells[k] !== bars[k]);
      return off.length === 1 ? { text: off[0] } : { error: `${off.length} bars differ from the table` }; }
    if (d.form === "venn") return d.ask === "neither" ? d.N - (d.a + d.b - d.c) : d.a - d.c;
    const all = vs(q.stem), L1 = all.slice(0, 5), L2 = all.slice(5, 10), imp = L2.map((v, k) => v - L1[k]), top = Math.max(...imp);
    return imp.filter(x => x === top).length === 1 ? { text: d.labels[imp.indexOf(top)] } : { error: "two improved the most" }; },
  "m-time-1": d => d.blocks ? (d.blocks[2][2] - d.blocks[2][1]) + (d.blocks[4][2] - d.blocks[4][1]) : d.b - d.a,
  "m-time-2": d => ({ text: clockS(d.start + d.M) }),
  "m-time-3": d => { const bus = d.buses.find(b => b[1] >= d.arr); return d.form === "arrive" ? { text: clockS(bus[3]) } : bus[1] - d.arr; },
  "m-time-4": d => { if (d.form === "day") return { text: DAYS[(d.d0 + d.n) % 7] }; const t = new Date(2025, d.m, d.d); t.setDate(t.getDate() - d.n); return { text: `${t.getDate()} ${MON[t.getMonth()]}` }; },
  "m-scale-1": d => d.v,
  "m-scale-2": d => d.form === "g" ? 500 - d.have : d.form === "mL" ? d.L * 1000 - d.have : d.m * 100 - d.cut,
  "m-scale-3": d => Math.abs(d.A[1] - d.B[1]),
  "m-scale-4": d => d.form === "ends" ? d.top * d.k / d.n : (d.b - d.a) * d.per,
  "m-back-1": d => d.form === "plus" ? d.b - d.c - d.a : d.form === "times" ? (d.b + d.c) / d.a : d.start + d.on - d.end,
  "m-back-2": d => d.plus ? (d.out - d.b) / d.a : (d.out + d.b) / d.a,
  "m-back-3": d => d.form === "sd" ? (d.askBig ? (d.S + d.D) / 2 : (d.S - d.D) / 2) : (d.p + d.q + d.r) / 2 - [d.q, d.r, d.p][d.ask],
  "m-back-4": d => d.E !== undefined ? (d.order ? 2 * d.E + d.a : 2 * (d.E + d.a)) : d.N - d.r + d.q + d.p,
  "m-shape-1": d => 2 * (d.W + d.H),
  "m-shape-2": d => d.W * d.H - d.w * d.h,
  "m-shape-3": d => d.form === "count" ? sum(d.hs) : d.hs.length * Math.max(...d.hs) - sum(d.hs),
  "m-shape-4": d => d.form === "posts" ? 2 * (d.L + d.W) / d.s : d.laps * 2 * (d.a + d.b) + [d.a, d.b, d.a, d.b].slice(0, d.extra).reduce((x, y) => x + y, 0),
  "t-order-1": d => { const rules = d.clues.map(clueRule), sols = perms(d.ppl).filter(p => rules.every(f => f(p))), mids = [...new Set(sols.map(p => p[1]))]; return mids.length === 1 ? { text: mids[0] } : { error: "middle not fixed" }; },
  "t-order-2": d => { const rules = d.clues.map(clueRule), sols = perms(d.ppl).filter(p => rules.every(f => f(p))), at = [...new Set(sols.map(p => p[d.ask]))]; return at.length === 1 ? { text: at[0] } : { error: "place not fixed" }; },
  "t-order-3": d => { const rules = d.clues.map(clueRule), sols = perms(d.ppl).filter(p => rules.every(f => f(p))), at = [...new Set(sols.map(p => p[d.ask]))]; return at.length === 1 ? { text: at[0] } : { error: "place not fixed" }; },
  "t-order-4": (d, q) => { const rules = d.clues.map(clueRule), sols = perms(d.ppl).filter(p => rules.every(f => f(p)));
    const good = q.options.filter(o => { const f = clueRule(text(o)); return d.askMust ? sols.every(f) : !sols.some(f); });
    if (good.length !== 1) return { error: `${good.length} options fit` };
    /* step 4: no single clue may settle the answer on its own (a restated clue is far too easy) */
    const f = clueRule(text(good[0])), one = rules.find(r => perms(d.ppl).filter(r).every(p => f(p) === !!d.askMust));
    return one ? { error: `one clue alone settles "${text(good[0])}"` } : { text: text(good[0]) }; },
  "t-space-1": (d, q) => { const want = norm(rot(d.cells));   /* rot: (r, c) → (c, −r) is a clockwise quarter turn on screen */
    /* the shape and the dot: check the dot too */
    const dotOf = o => { const m = o.match(/<circle cx="([\d.]+)" cy="([\d.]+)"/); return m ? [Math.round((+m[2] - 14) / 20), Math.round((+m[1] - 14) / 20)] : null; };
    const target = rot([...d.cells, d.dot]), tn = target.slice(0, -1), td = target[target.length - 1];
    const r0 = Math.min(...tn.map(c => c[0])), c0 = Math.min(...tn.map(c => c[1])), want2 = [td[0] - r0, td[1] - c0].join(",");
    const ok = q.options.filter(o => norm(cellsOf(o, "#5c8dd6")) === want && (dotOf(o) || []).join(",") === want2);
    return ok.length === 1 ? { opt: q.options.indexOf(ok[0]) } : { error: `${ok.length} options match a clockwise quarter turn` }; },
  "t-space-2": (d, q) => { const rs = [d.cells]; for (let i = 0; i < 3; i++) rs.push(rot(rs[i])); const keys = new Set(rs.map(norm));
    const odd = q.options.map((o, i) => [i, norm(cellsOf(o, "#2f9e44"))]).filter(x => !keys.has(x[1])); return odd.length === 1 ? { opt: odd[0][0] } : { error: `${odd.length} tiles are not turned copies` }; },
  "t-space-3": (d, q) => { const n = foldNormals(d.net), opp = n.map(x => x.split(",").map(v => -v).join(",")), i = n.indexOf(opp[d.ask]); return { text: d.letters[i] }; },
  "t-space-4": (d, q) => { const at = (r, c) => d.h[r * 3 + c], front = [0, 1, 2].map(c => Math.max(at(0, c), at(1, c), at(2, c)));
    const sky = o => { const cols = [0, 0, 0]; const re = /<rect x="([\d.]+)" y="[\d.]+" width="18"/g; let m; while ((m = re.exec(o))) cols[Math.round((+m[1] - 6) / 18)]++; return cols.join(","); };
    const ok = q.options.map((o, i) => [i, sky(o)]).filter(x => x[1] === front.join(",")); return ok.length === 1 ? { opt: ok[0][0] } : { error: `${ok.length} views match the front` }; }
};
for (const g of GENS) {
  if (!SOLVE[g.id]) { bad(`${g.id}: no separate working in SOLVE`); continue; }
  let made = 0; const letters = {};
  for (let seed = 1; seed <= 300; seed++) {
    let q; try { q = g.make(seed); } catch (e) { bad(`${g.id} seed ${seed}: ${e.message}`); break; }
    if (!q) continue; made++;
    const w = `${g.id} seed ${seed}`, want = g.track === "order" || g.track === "space" ? 4 : 5;
    if (q.options.length !== want) { bad(`${w}: needs ${want} options`); continue; }
    if (new Set(q.options).size !== want) bad(`${w}: two options are the same`);
    if (q.options.some((o, i) => i !== q.answer && !q.traps[i])) bad(`${w}: a wrong option has no trap`);
    if (/NaN|undefined|Infinity/.test(q.stem + q.options.join("") + q.explain)) bad(`${w}: NaN or undefined in the text`);
    if (!/why-not/.test(q.explain)) bad(`${w}: no why-not paragraph`);
    if (JSON.stringify(g.make(seed).options) !== JSON.stringify(q.options)) bad(`${w}: not the same question for the same seed`);
    letters[q.answer] = (letters[q.answer] || 0) + 1;
    let s; try { s = SOLVE[g.id](q.data, q); } catch (e) { bad(`${w}: SOLVE failed: ${e.message}`); continue; }
    if (s && s.error) { bad(`${w}: ${s.error}`); continue; }
    let idx;
    if (s && s.opt !== undefined) idx = [s.opt];
    else if (s && s.text !== undefined) idx = q.options.map((o, i) => text(o) === s.text ? i : -1).filter(i => i >= 0);
    else if (s && s.by === "frac") idx = q.options.map((o, i) => Math.abs(fracVal(o) - s.value) < 1e-9 ? i : -1).filter(i => i >= 0);
    else idx = q.options.map((o, i) => Math.abs(num(o) - s) < 1e-9 ? i : -1).filter(i => i >= 0);
    if (idx.length !== 1) bad(`${w}: ${idx.length} options match the separate working (${JSON.stringify(s)}) ${JSON.stringify(q.options.map(text))}`);
    else if (idx[0] !== q.answer) bad(`${w}: the separate working gives ${"ABCDE"[idx[0]]} but the answer is ${"ABCDE"[q.answer]}`);
  }
  if (made < 60) bad(`${g.id}: only ${made} of 300 seeds make a question`);
  if (Object.keys(letters).length < 3) bad(`${g.id}: the answer is always on the same one or two letters ${JSON.stringify(letters)}`);
}
console.log(`content: ${TRACKS.length} tracks, ${HAND.length} hand-written questions, ${GENS.length} templates`);

/* ---- 3. in a browser ---- */
(async () => {
  let chromium; try { ({ chromium } = require("playwright")); } catch (e) { bad("playwright is not installed"); return finish(); }
  const browser = await chromium.launch();
  const url = "file://" + PAGE;
  const errs = [];
  const open = async (vp, q = "", splash = false) => { const p = await browser.newPage({ viewport: vp }); if (!splash) await p.addInitScript(() => { window.__noSplash = true; window.__noIntro = true; window.__noVeh = true; window.__noCritter = true; window.__noAir = true; window.__noBox = true; window.__noChance = true; }); p.on("pageerror", e => errs.push(e.message)); p.on("console", m => { if (m.type() === "error" && !/ERR_FAILED|fonts\.g/.test(m.text())) errs.push(m.text()); }); await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort()); await p.goto(url + q); return p; };
  /* the title screen: it animates, a key press flashes into the map */
  { const ps = await open({ width: 1280, height: 800 }, "", true);
    if (!(await ps.isVisible("#splash"))) bad("the game should open on its title screen");
    await ps.waitForTimeout(2200); if (shots) await ps.screenshot({ path: path.join(shots, "rr-title.png") });
    const t0 = await ps.evaluate(() => __rr.PF.titleState()); if (!t0 || t0.t < 60) bad("the title screen should be animating");
    await ps.keyboard.press("KeyJ"); await ps.waitForTimeout(400);
    if (!(await ps.isVisible("#splash"))) bad("only SPACE (or a tap) should leave the title screen");
    await ps.keyboard.press("Space"); await ps.waitForTimeout(1300);
    if (await ps.isVisible("#splash")) bad("SPACE should leave the title screen"); if (!(await ps.isVisible("#scr-map"))) bad("after the title screen comes the map");
    const ps2 = await open({ width: 390, height: 800 }, "", true); await ps2.waitForTimeout(400); await ps2.click("#splash"); await ps2.waitForTimeout(1300);
    if (await ps2.isVisible("#splash")) bad("a tap should leave the title screen");
    await ps.close(); await ps2.close(); }
  const p = await open({ width: 1280, height: 800 });
  /* every level can be finished */
  /* every stage of every big level, and every boss run, as the game builds them */
  await p.evaluate(() => { window.__stages = __rr.LEVELS.flatMap(L => (L.boss ? [0] : [0, 1, 2]).map(st => Object.assign({ id: `${L.id}#${st + 1}` }, __rr.levelFor(L, st)))); });
  const nStages = await p.evaluate(() => __stages.length); if (nStages !== 52) bad(`expected 48 stages and 4 boss runs (got ${nStages})`);
  const stuck = await p.evaluate(() => __stages.filter(L => !__rr.PF.reach(L).ok).map(L => L.id));
  if (stuck.length) bad(`stages that can't be finished: ${stuck.join(", ")}`);
  /* cloze (David: "proper passages with several gaps"): a cloze stage's briefing is one passage, gaps 1 to 4 in order; the next briefing is a new passage */
  { const cz = await p.evaluate(() => { const runs = []; for (let k = 0; k < 3; k++) { __rr.startBrief("1-L1", 2); runs.push(__rr.B().qs.map(q => [q.grp, q.rung])); } return { runs, passages: new Set(HAND.filter(q => q.track === "word").map(q => q.grp)).size, gaps: HAND.filter(q => q.track === "word").length }; });
    if (cz.passages < 8 || cz.gaps !== cz.passages * 4) bad(`the cloze skill should be passages of 4 gaps (${cz.passages} passages, ${cz.gaps} gaps)`);
    for (const r of cz.runs) if (new Set(r.map(x => x[0])).size !== 1 || !r[0][0] || r.map(x => x[1]).join() !== "1,2,3,4") bad(`a cloze briefing should be one passage, gaps 1 to 4 (${JSON.stringify(r)})`);
    if (new Set(cz.runs.map(r => r[0][0])).size !== 3) bad("each new cloze briefing should bring a passage not seen yet");
    await p.click("#btn-map"); }
  /* every big level is its own place (David: "the levels all look too samey"): 4 different places in each world, each stage with its own hazard */
  { const places = await p.evaluate(() => [1, 2, 3, 4].map(w => __rr.LEVELS.filter(L => L.world === w && !L.boss).map(L => L.name)));
    for (const [i, ps] of places.entries()) if (new Set(ps).size !== 4) bad(`world ${i + 1} should have 4 different places (${ps.join(", ")})`);
    const missing = await p.evaluate(() => __stages.filter(L => !L.boss).filter(L => { const G = __rr.PF.gen(L), B = G.biome, has = t => G.map.some(row => row.includes(t)), ent = k => G.ents.some(e => e.t === k);
      return !({ "Dusty Canyon": ent("boulder"), "Frozen Caves": has(7), "Vine Jungle": has(5), "Lava Foundry": ent("jet"), "Neon Rooftops": has(8) || has(9), "Gale Peaks": B.wind, "Lantern Mine": ent("lantern") && ent("icicle"), "Thunder Ridge": B.bolts }[B.name]); }).map(L => L.id));
    if (missing.length) bad(`stages missing their place's own hazard: ${missing.join(", ")}`);
    /* ice slides further than rock; a belt carries you */
    const phys = await p.evaluate(() => { const mk = t => { const map = [...Array(17)].map((_, r) => Array(40).fill(r === 12 ? t : r > 12 ? 1 : 0)); return { map, cols: 40 }; };
      const slide = t => { const G = mk(t), b = { x: 50, y: 12 * 16 - 14, vx: 2, vy: 0, ground: true, under: t }; for (let f = 0; f < 120; f++) __rr.PF.step(G, b, { dir: 0, jump: false, jumpPressed: false }); return b.x - 50; };
      return { rock: slide(1), ice: slide(7), belt: slide(9) - slide(1) }; });
    if (!(phys.ice > phys.rock * 3)) bad(`ice should be slippery (slid ${Math.round(phys.ice)} px, rock ${Math.round(phys.rock)} px)`);
    if (!(phys.belt > 60)) bad(`a conveyor belt should carry you (${Math.round(phys.belt)} px)`); }
  const seeds = await p.evaluate(() => new Set(__stages.map(L => L.seed)).size); if (seeds !== 52) bad("every stage should have its own map");
  /* every level has its sniper nests (2 in worlds 1–2, 3 in worlds 3–4), each with a laser gate after it */
  const nestBad = await p.evaluate(() => __stages.filter(L => !L.boss).filter(L => { const G = __rr.PF.gen(L), n = G.ents.filter(e => e.t === "nest").length, g = G.ents.filter(e => e.t === "gate").length; return n !== (L.world <= 2 ? 2 : 3) || g !== n; }).map(L => L.id));
  if (nestBad.length) bad(`stages without the right number of nests and gates: ${nestBad.join(", ")}`);
  /* the trickier pieces: every stage opens with a moving platform and a crumbling bridge; world 1 already has springs */
  { const bad2 = await p.evaluate(() => __stages.filter(L => { const G = __rr.PF.gen(L), m = G.ents.find(e => e.t === "mover"); let cr = 0; for (let c = 0; c < 40; c++) for (let r = 0; r < 17; r++) if (G.map[r][c] === 6) cr++; return !m || m.x > 30 * 16 || cr < 4; }).map(L => L.id));
    if (bad2.length) bad(`stages that don't open with a moving platform and a crumbling bridge: ${bad2.slice(0, 6).join(", ")}`);
    const w1 = await p.evaluate(() => { let springs = 0, movers = 0; for (const L of __stages.filter(L => L.world === 1)) { const G = __rr.PF.gen(L); movers += G.ents.filter(e => e.t === "mover").length; for (let r = 0; r < 17; r++) for (let c = 0; c < G.cols; c++) if (G.map[r][c] === 5) springs++; } return { springs, movers }; });
    if (w1.springs < 3 || w1.movers < 18) bad(`world 1 should already have springs and plenty of moving platforms (${JSON.stringify(w1)})`); }
  /* every boss run ends in an arena with ledges to hide on */
  const arenaBad = await p.evaluate(() => __stages.filter(L => L.boss).filter(L => { const G = __rr.PF.gen(L), a = G.ents.find(e => e.t === "arena"); if (!a) return true; let ledges = 0; for (let c = a.col; c < a.col + 30; c++) if (G.map[9][c] === 2) ledges++; return ledges < 8 || G.ents.some(e => e.t === "nest"); }).map(L => L.id));
  if (arenaBad.length) bad(`boss runs without a proper arena: ${arenaBad.join(", ")}`);
  const nodes = await p.$$eval(".node", n => n.length), locked = await p.$$eval(".node.lock", n => n.length);
  if (nodes !== 5 || locked !== 4) bad(`world 1 should show 4 big levels and the boss, with only the first open (shows ${nodes}, ${locked} locked)`);
  /* play level 1 from the map */
  await p.click('.node[data-l="1-L1"]'); await p.click("#btn-go");
  const n1 = await p.evaluate(() => __rr.B().qs.length); if (n1 !== 4) bad(`a briefing should have 4 questions (has ${n1})`);
  const climb = await p.evaluate(() => __rr.B().qs.map(q => q.track + ":" + q.rung).join(","));
  if (climb !== "frac:1,frac:2,frac:3,frac:4") bad(`a briefing should climb through one skill's steps 1 to 4 (got ${climb})`);
  /* no repeats while unseen questions are left, even when a briefing is left early */
  const pr = await open({ width: 1280, height: 800 });
  const rep = await pr.evaluate(() => { const got = []; for (let k = 0; k < 4; k++) { __rr.startBrief("1-L1", 1); got.push(...__rr.B().qs.map(q => q.id)); } return got.length - new Set(got).size; });
  await pr.evaluate(() => localStorage.clear()); await pr.close();
  if (rep) bad(`four briefings of the same skill (each left after the first question) repeated ${rep} question(s) while unseen ones were left`);
  /* every level of every world climbs easy to hard, on its own skill */
  const climbs = await p.evaluate(() => { const out = []; for (const L of __rr.LEVELS) for (const st of L.boss ? [0] : [0, 1, 2]) { const qs = __rr.briefing(L, st), steps = qs.map(q => q.rung); if (steps.some((r, i) => i && r < steps[i - 1]) || (!L.boss && (qs.length !== 4 || qs.some(q => q.track !== L.tracks[st])))) out.push(`${L.id} stage ${st + 1}`); } return out; });
  if (climbs.length) bad(`briefings that don't climb easy to hard: ${climbs.join(", ")}`);
  for (let i = 0; i < 4; i++) { await p.evaluate(i => { const B = __rr.B(), q = B.qs[B.i]; __rr.answer(i < 2 ? q.answer : (q.answer + 1) % q.options.length); }, i); if (!(await p.isVisible("#explain"))) bad("the explanation should show after answering"); await p.click("#btn-next"); }
  const kit = await p.evaluate(() => __rr.B().kit), want = await p.evaluate(() => __rr.kitFor(2, 4, false));
  if (JSON.stringify(kit) !== JSON.stringify(want)) bad("the kit should follow the briefing score");
  if (shots) await p.screenshot({ path: path.join(shots, "rr-kit.png") });
  await p.click("#btn-play"); await p.waitForTimeout(400);
  const st0 = await p.evaluate(() => __rr.PF.hook.state());
  if (!st0 || st0.hearts !== kit.hearts || st0.ammo !== kit.ammo || st0.rounds !== kit.rounds) bad("the level should start with the kit from the briefing");
  /* a moving platform carries the hero; a crumbling block falls if you stand on it; a spring bounces higher than a jump */
  { const pc = await p.evaluate(() => __rr.PF.hook.pieces()), m = pc.movers.find(m => !m.vert);
    await p.evaluate(m => __rr.PF.hook.place(m.x + 16, m.y - 20), m); await p.waitForTimeout(300);
    const a0 = await p.evaluate(() => __rr.PF.hook.state()); await p.waitForTimeout(500); const a1 = await p.evaluate(() => __rr.PF.hook.state());
    if (Math.abs(a1.x - a0.x) < 10 || Math.abs(a1.y - (m.y - 14)) > 2) bad(`standing on a moving platform should carry the hero (${a0.x} → ${a1.x}, y ${a1.y})`);
    const cb = pc.crumbles[1]; await p.evaluate(c => __rr.PF.hook.place(c[0] * 16 + 3, c[1] * 16 - 20), cb); await p.waitForTimeout(900);
    const pc2 = await p.evaluate(() => __rr.PF.hook.pieces()); if (!pc2.crumbles.some(c => c[2])) bad("standing on a crumbling block should make it fall away");
    if (shots) await p.screenshot({ path: path.join(shots, "rr-crumble.png") });
    await p.evaluate(() => { __rr.PF.hook.teleport(3); }); await p.waitForTimeout(300);
    const hts = await p.evaluate(() => { const map = [...Array(17)].map(() => Array(20).fill(0)); for (let c = 0; c < 20; c++) map[12][c] = 1; map[12][10] = 5;
      const G = { map, cols: 20, open: true }, top = (x0, jump) => { const b = { x: x0, y: 12 * 16 - 14, vx: 0, vy: 0, ground: true }; let min = b.y; for (let f = 0; f < 90; f++) { __rr.PF.step(G, b, { dir: 0, jump, jumpPressed: jump && f === 0 }); min = Math.min(min, b.y); } return 12 * 16 - 14 - min; };
      return { jump: top(48, true), spring: (() => { const b = { x: 10 * 16 + 3, y: 12 * 16 - 40, vx: 0, vy: 1, ground: false }; let min = 999, max = 0; for (let f = 0; f < 90; f++) { __rr.PF.step(G, b, { dir: 0, jump: false, jumpPressed: false }); min = Math.min(min, b.y); } return 12 * 16 - 14 - min; })() }; });
    if (!(hts.spring > hts.jump + 40)) bad(`a spring pad should bounce far higher than a normal jump (jump ${Math.round(hts.jump)} px, spring ${Math.round(hts.spring)} px)`); }
  /* real keys move the hero */
  await p.keyboard.down("ArrowRight"); await p.waitForTimeout(500); await p.keyboard.up("ArrowRight"); await p.waitForTimeout(500);   /* let the hero land (a stage may start with a step down) */
  const st1 = await p.evaluate(() => __rr.PF.hook.state()); if (!(st1.x > st0.x + 20)) bad("the right arrow should move the hero");
  await p.keyboard.press("Space"); await p.waitForTimeout(120); const st2 = await p.evaluate(() => __rr.PF.hook.state()); if (!(st2.y < st1.y - 4)) bad("space should jump");
  /* the nest and the scope */
  await p.evaluate(() => { const n = __rr.PF.hook.nests()[0]; __rr.PF.hook.teleport(Math.floor(n.x / 16)); }); await p.waitForTimeout(200);
  await p.keyboard.press("KeyE"); await p.waitForTimeout(150);
  if (!(await p.evaluate(() => __rr.PF.hook.state().scope))) bad("E at a nest should open the scope");
  const before = await p.evaluate(() => __rr.PF.hook.nests()[0].alive);
  await p.evaluate(() => __rr.PF.hook.aimAt(0, "head")); await p.evaluate(() => __rr.PF.hook.fire()); await p.waitForTimeout(100);
  const fx = await p.evaluate(() => __rr.PF.hook.fx());
  if (!fx.includes("mark-head") || !fx.includes("pop") || !fx.includes("helmet")) bad(`a headshot should show a red hit marker, pop-up words and a flying helmet (${fx.join(", ")})`);
  if (shots) { await p.waitForTimeout(150); await p.screenshot({ path: path.join(shots, "rr-hit.png") }); }
  const after = await p.evaluate(() => __rr.PF.hook.nests()[0].alive); if (after !== before - 1) bad(`a shot on a sentry should knock it out (${before} → ${after})`);
  if (shots) await p.screenshot({ path: path.join(shots, "rr-scope.png") });
  /* gold bullets: every level has more than enough for its sentries, and grabbing one adds a sniper round */
  const short = await p.evaluate(() => __stages.filter(L => !L.boss).filter(L => { const G = __rr.PF.gen(L); const need = G.ents.filter(e => e.t === "nest").reduce((a, n) => a + __rr.PF.nestPlan(L, n.id).need, 0); return G.ents.filter(e => e.t === "ammo").length < need + 3; }).map(L => L.id));
  if (short.length) bad(`stages without enough gold bullets for every enemy at their nests: ${short.join(", ")}`);
  /* the plan of every nest: a mission the world allows, enemies to start with and more arriving; every mission and every enemy appears somewhere */
  { const pl = await p.evaluate(() => { const out = { bad: [], missions: new Set(), kinds: new Set(), how: new Set() }; for (const L of __stages.filter(L => !L.boss)) { const G = __rr.PF.gen(L); for (const n of G.ents.filter(e => e.t === "nest")) { const P = __rr.PF.nestPlan(L, n.id);
      out.missions.add(P.mission); P.start.forEach(k => out.kinds.add(k)); P.arrive.forEach(a => { out.kinds.add(a[1]); out.how.add(a[0]); });
      if (!P.arrive.length || P.total !== P.start.length + P.arrive.length || P.start.length < 2) out.bad.push(`${L.id}#${n.id}`); if (L.world === 1 && (P.mission === "duel" || P.mission === "convoy" || P.mission === "train")) out.bad.push(`${L.id}#${n.id} ${P.mission} in world 1`); } } return { bad: out.bad, missions: [...out.missions], kinds: [...out.kinds], how: [...out.how] }; });
    if (pl.bad.length) bad(`nests without a proper round (enemies to start with and more arriving): ${pl.bad.slice(0, 8).join(", ")}`);
    for (const m of ["assault", "demo", "rescue", "convoy", "train", "duel"]) if (!pl.missions.includes(m)) bad(`no nest has the ${m} mission`);
    for (const k of ["rifle", "medic", "jet", "mortar", "fox"]) if (!pl.kinds.includes(k)) bad(`no nest has a ${k}`);
    if (pl.kinds.includes("shield")) bad("riot-shield troopers were dropped (David, Nov 2026: too hard): no nest should have one");
    for (const h of ["run", "chute", "zip", "jet", "train", "bike", "balloon", "cannon", "drill", "glide"]) if (!pl.how.includes(h)) bad(`no enemy ever arrives ${h}`); }
  { await p.evaluate(() => __rr.PF.hook.exitScope()); const r0 = await p.evaluate(() => __rr.PF.hook.state().rounds);
    await p.evaluate(() => __rr.PF.hook.grab()); await p.waitForTimeout(150);
    const r1 = await p.evaluate(() => __rr.PF.hook.state().rounds); if (r1 !== r0 + 1) bad(`grabbing a gold bullet should add a sniper round (${r0} → ${r1})`);
    await p.evaluate(() => { const n = __rr.PF.hook.nests()[0]; __rr.PF.hook.teleport(Math.floor(n.x / 16)); }); await p.waitForTimeout(150); await p.keyboard.press("KeyE"); await p.waitForTimeout(100); }
  /* moving enemies of several kinds from world 1, and two treasure chests in every normal level */
  const kinds = await p.evaluate(() => { const k = new Set(); for (const L of __stages.filter(L => L.world === 1 && !L.boss)) __rr.PF.gen(L).ents.forEach(e => k.add(e.t)); return [...k]; });
  for (const t of ["walker", "hopper", "roller", "drone"]) if (!kinds.includes(t)) bad(`world 1 should have ${t} enemies`);
  const noChest = await p.evaluate(() => __stages.filter(L => !L.boss && __rr.PF.gen(L).ents.filter(e => e.t === "chest").length !== 2).map(L => L.id));
  if (noChest.length) bad(`stages without two treasure chests: ${noChest.join(", ")}`);
  /* a chest: the game pauses, a right answer opens it and gives loot, the level carries on */
  { await p.evaluate(() => __rr.PF.hook.exitScope());
    const kitR = () => p.evaluate(() => Object.assign(__rr.PF.hook.kit(), { rockets: __rr.PF.hook.gear().rockets }));
    const k0 = await kitR();
    await p.evaluate(() => { window.__chestIdx = 0; __rr.PF.hook.toChest(); }); await p.waitForTimeout(250);
    if (!(await p.isVisible("#chest")) || !(await p.evaluate(() => __rr.PF.hook.paused()))) bad("touching a chest should pause the level and ask a question");
    if (shots) await p.screenshot({ path: path.join(shots, "rr-chest.png") });
    await p.evaluate(() => __rr.chestAnswer(__rr.chest().answer)); await p.waitForTimeout(100);
    /* a right answer spins the loot wheel (David: "a chance of earning a bazooka"); Enter doesn't skip it */
    if (!(await p.isVisible("#chwheel")) || (await p.isVisible("#chest .loot"))) bad("a right answer should show the loot wheel, not the loot straight away");
    await p.keyboard.press("Enter"); await p.waitForTimeout(150); if (!(await p.isVisible("#chest"))) bad("Enter should spin the wheel, not close the chest before the loot");
    for (let k = 0; k < 40 && !(await p.isVisible("#chest .loot")); k++) await p.waitForTimeout(100);
    if (!(await p.isVisible("#chest .loot"))) bad("the wheel should stop and reveal the loot");
    if (!/Bazooka/.test(await p.textContent("#chest .loot"))) bad("a spin that stops on the bazooka should give the bazooka");
    if (shots) await p.screenshot({ path: path.join(shots, "rr-loot.png") });
    await p.keyboard.press("Enter"); await p.waitForTimeout(150);
    const k1 = await kitR(); if (k1.rockets !== k0.rockets + 2) bad(`the chest's bazooka should add 2 rockets for the nests (${k0.rockets} → ${k1.rockets})`);
    await p.evaluate(() => { window.__chestIdx = null; });
    if (await p.isVisible("#chest")) bad("Enter should close the chest"); if (await p.evaluate(() => __rr.PF.hook.paused())) bad("the level should carry on after the chest");
    if (JSON.stringify(k0) === JSON.stringify(k1)) bad("the loot should change the kit");
    if ((await p.evaluate(() => __rr.PF.hook.chests()))[0] !== "open") bad("the chest should stay open");
    await p.evaluate(() => __rr.PF.hook.toChest()); await p.waitForTimeout(250);
    await p.evaluate(() => __rr.chestAnswer((__rr.chest().answer + 1) % 4)); await p.waitForTimeout(80);
    if (await p.isVisible("#chest .loot")) bad("a wrong answer should leave the chest locked");
    await p.evaluate(() => __rr.closeChest()); await p.waitForTimeout(80);
    if ((await p.evaluate(() => __rr.PF.hook.chests()))[1] !== "locked") bad("a wrongly answered chest should stay locked");
    await p.evaluate(() => { const n = __rr.PF.hook.nests()[0]; __rr.PF.hook.teleport(Math.floor(n.x / 16)); }); await p.waitForTimeout(150); await p.keyboard.press("KeyE"); await p.waitForTimeout(100); }
  /* the gate after the nest stays shut (it blocks the hero) until the round is won; E leaves the nest (a report says how many are left) */
  if ((await p.evaluate(() => __rr.PF.hook.gates()[0].open))) bad("the laser gate should start shut");
  await p.keyboard.press("KeyE"); await p.waitForTimeout(150);
  if (!(await p.evaluate(() => __rr.PF.hook.nests()[0].card))) bad("E should show the report");
  if (!/You left the nest/.test(await p.textContent("#ov"))) bad("leaving mid-round, the report should say enemies are still at the nest");
  if (shots) await p.screenshot({ path: path.join(shots, "rr-report.png") });
  await p.waitForTimeout(500); await p.keyboard.press("Space"); await p.waitForTimeout(100);
  if (await p.evaluate(() => __rr.PF.hook.state().scope)) bad("SPACE on the report should leave the scope");
  await p.evaluate(() => __rr.PF.hook.teleport(__rr.PF.hook.gates()[0].col - 3)); await p.keyboard.down("ArrowRight"); await p.waitForTimeout(900); await p.keyboard.up("ArrowRight");
  const gx = await p.evaluate(() => __rr.PF.hook.state().x), gcol = await p.evaluate(() => __rr.PF.hook.gates()[0].col);
  if (gx > gcol * 16) bad("a shut laser gate should block the way");
  await p.evaluate(() => { const n = __rr.PF.hook.nests()[0]; __rr.PF.hook.teleport(Math.floor(n.x / 16)); }); await p.waitForTimeout(150); await p.keyboard.press("KeyE"); await p.waitForTimeout(100);
  await p.evaluate(() => __rr.PF.hook.god(true));
  /* out of rounds: a supply drop comes (never stuck) */
  await p.evaluate(() => __rr.PF.hook.setRounds(0)); for (let k = 0; k < 80 && !((await p.evaluate(() => __rr.PF.hook.state().rounds)) > 0); k++) await p.waitForTimeout(200);
  if (!((await p.evaluate(() => __rr.PF.hook.state().rounds)) > 0)) bad("running out of sniper rounds at a nest should bring a supply drop");
  /* the round: more enemies arrive during it; knocking out every one wins it, opens the gate and shows "round won" */
  { const n0 = await p.evaluate(() => __rr.PF.hook.nests()[0]); if (!(n0.left > n0.alive)) bad(`more enemies should arrive during the round (${JSON.stringify(n0)})`);
    await p.evaluate(() => { __rr.PF.hook.setRounds(30); __rr.PF.hook.rush(); });
    for (let k = 0; k < 30 && !(await p.evaluate(() => __rr.PF.hook.nests()[0].won)); k++) { await p.evaluate(() => { __rr.PF.hook.aimAt(0, "head"); __rr.PF.hook.fire(); }); await p.waitForTimeout(260); }
    if (!(await p.evaluate(() => __rr.PF.hook.nests()[0].won))) bad("knocking out every enemy should win the round");
    if (!(await p.evaluate(() => __rr.PF.hook.gates()[0].open))) bad("winning the round should open the laser gate");
    const fx = await p.evaluate(() => __rr.PF.hook.fx()); if (!fx.includes("casing") && !fx.includes("smoke")) bad("a shot should throw out a shell casing and muzzle smoke");
    await p.waitForTimeout(1900);
    if (!(await p.evaluate(() => __rr.PF.hook.nests()[0].card)) || !/Round won/i.test(await p.textContent("#ov"))) bad("winning the round should show the round report");
    if (!/Pip says/.test(await p.textContent("#ov"))) bad("Pip the parrot should roast the round in the report"); }
  /* the report has the commentator's roast; J doesn't close it, SPACE does; a won nest can't be entered again */
  { const r = await p.evaluate(() => __rr.PF.roast({ shots: 5, hits: 0, acc: 0, ko: 0, head: 0 })); if (!/./.test(r)) bad("the commentator should have something to say"); }
  if (shots) await p.screenshot({ path: path.join(shots, "rr-roast.png") });
  await p.keyboard.press("KeyJ"); await p.waitForTimeout(150);
  if (!(await p.evaluate(() => __rr.PF.hook.state().scope))) bad("J should not close the report (only SPACE)");
  await p.keyboard.press("Space"); await p.waitForTimeout(150);
  if (await p.evaluate(() => __rr.PF.hook.state().scope)) bad("SPACE should close the report");
  await p.keyboard.press("KeyE"); await p.waitForTimeout(150);
  if (await p.evaluate(() => __rr.PF.hook.state().scope)) bad("a won nest shouldn't open again");
  await p.evaluate(() => __rr.PF.hook.god(false));
  await p.waitForTimeout(800);
  /* reach the flag */
  await p.evaluate(() => __rr.PF.hook.exitScope());
  await p.evaluate(() => __rr.PF.hook.teleport(__rr.PF.hook.state().cols - 5)); await p.waitForTimeout(1600);
  if (!(await p.isVisible("#scr-result"))) bad("reaching the flag should finish the stage");
  if (!/STAGE 1 OF 3 CLEAR/.test(await p.textContent("#scr-result"))) bad("the first flag of a big level should say stage 1 of 3 is clear");
  { const r1 = await p.evaluate(() => __rr.S().levels["1-L1"]); if (!r1 || r1.cleared || r1.at !== 1) bad("after stage 1 the level is not cleared yet, and the place (stage 2) is saved"); }
  /* the place is kept: back on the map (and after a reload) the level carries on from stage 2 */
  await p.reload(); await p.click('.node[data-l="1-L1"]');
  if (!/Carry on: stage 2/.test(await p.textContent("#lvcard"))) bad("the level card should offer to carry on from stage 2");
  await p.click("#btn-go");
  if ((await p.evaluate(() => __rr.B().qs.map(q => q.track).join())) !== "flaw,flaw,flaw,flaw") bad("stage 2 of level 1 is the second skill (spot the mistake)");
  for (const st of [2, 3]) {
    for (let i = 0; i < 4; i++) { await p.evaluate(() => { const B = __rr.B(); __rr.answer(B.qs[B.i].answer); }); await p.click("#btn-next"); }
    await p.click("#btn-play"); await p.waitForTimeout(300); await p.evaluate(() => __rr.PF.hook.win()); await p.waitForTimeout(1300);
    if (st === 2) { if (!/STAGE 2 OF 3 CLEAR/.test(await p.textContent("#scr-result"))) bad("stage 2 should end with its own clear screen"); await p.click("#btn-nextst"); }
  }
  if (!/LEVEL CLEAR/.test(await p.textContent("#scr-result"))) bad("the third stage should clear the whole level");
  const rec = await p.evaluate(() => __rr.S().levels["1-L1"]); if (!rec || !rec.cleared || rec.stars !== 2 || rec.at) bad(`10 of 12 right over the three stages should clear the level with 2 stars (${JSON.stringify(rec)})`);
  await p.reload(); const open2 = await p.$$eval(".node.lock", n => n.length); if (open2 !== 3) bad("after a reload level 2 should be open");
  /* ducking a glint and the shells */
  await p.evaluate(() => __rr.startBrief("2-L1", 1));
  for (let i = 0; i < 4; i++) { await p.evaluate(() => { const B = __rr.B(); __rr.answer(B.qs[B.i].answer); }); await p.click("#btn-next"); }
  await p.click("#btn-play"); await p.waitForTimeout(300);
  await p.evaluate(() => { const n = __rr.PF.hook.nests()[0]; __rr.PF.hook.teleport(Math.floor(n.x / 16)); }); await p.waitForTimeout(150); await p.keyboard.press("KeyE"); await p.waitForTimeout(100);
  await p.evaluate(() => __rr.PF.hook.clearSci());          /* this nest is a rescue: a scientist walking past could take the test's shot */
  const hp0 = await p.evaluate(() => __rr.PF.hook.state().hearts);
  await p.keyboard.down("KeyK"); await p.waitForTimeout(3500); await p.keyboard.up("KeyK");
  const hp1 = await p.evaluate(() => __rr.PF.hook.state().hearts); if (hp1 !== hp0) bad("holding K (duck) should dodge every sniper shot");
  /* a sentry that aims fires a bullet you can see; standing up costs a heart, shooting it first stops the shot */
  { await p.evaluate(() => { __rr.PF.hook.forceAim(); __rr.PF.hook.quiet(); });
    let seen = 0; for (let k = 0; k < 40 && !seen; k++) { await p.waitForTimeout(80); seen = await p.evaluate(() => __rr.PF.hook.incoming()); }
    if (!seen) bad("an aiming sentry should fire a bullet you can see coming");
    const h0 = await p.evaluate(() => __rr.PF.hook.state().hearts + __rr.PF.hook.state().shield);
    const hearts0 = await p.evaluate(() => __rr.PF.hook.state().hearts);
    for (let k = 0; k < 30 && (await p.evaluate(() => __rr.PF.hook.incoming())); k++) await p.waitForTimeout(60);
    const h1 = await p.evaluate(() => __rr.PF.hook.state().hearts + __rr.PF.hook.state().shield);
    if (!(h0 - h1 === 0.25 || h0 - h1 === 1)) bad(`a bullet that arrives while standing should cost a quarter heart, or the shield (${h0} → ${h1})`);
    if ((await p.evaluate(() => __rr.PF.hook.state().hearts)) < hearts0 && !(await p.evaluate(() => __rr.PF.hook.splats()))) bad("losing a heart to a sniper should splat the screen");
    if (shots) await p.screenshot({ path: path.join(shots, "rr-ouch.png") });
    /* the other sentries are held still for this one, so only the sentry we shoot could fire */
    /* aim and shoot in the same step as the forced aim, so no game time passes in between (CI's round trips are slow) */
    const al0 = await p.evaluate(() => __rr.PF.hook.foes().length);
    await p.evaluate(() => { const i = __rr.PF.hook.forceAim(); __rr.PF.hook.quiet(); __rr.PF.hook.aimAt(i, "body"); __rr.PF.hook.fire(); }); await p.waitForTimeout(1500);
    if ((await p.evaluate(() => __rr.PF.hook.foes().length)) !== al0 - 1) bad("a body shot on an aiming sentry should knock it out");
    if (await p.evaluate(() => __rr.PF.hook.incoming())) bad("shooting an aiming sentry first should stop its shot"); }
  await p.evaluate(() => __rr.PF.hook.aimAt(0, "body")); await p.evaluate(() => __rr.PF.hook.fire()); await p.waitForTimeout(80);
  /* surprise visitors: a warning, then a dog, a dinosaur or an old man on a bike charges along the level; touching one knocks you out */
  { const pc = await open({ width: 1280, height: 800 });
    const toLevel = async (wrong = 0) => { await pc.evaluate(() => { __rr.startBrief("1-L1", 0); }); for (let i = 0; i < 4; i++) { await pc.evaluate(w => { const B = __rr.B(), q = B.qs[B.i]; __rr.answer(B.i < w ? (q.answer + 1) % q.options.length : q.answer); }, wrong); await pc.click("#btn-next"); } await pc.click("#btn-play"); await pc.waitForTimeout(300); };
    await toLevel();
    for (const k of ["dog", "dino", "bike"]) {
      const w = await pc.evaluate(k => __rr.PF.hook.critter(k, -1), k);
      if (!w || w.warn !== k) bad(`a ${k} should be announced with a warning first`);
      if (shots && k === "dino") await pc.screenshot({ path: path.join(shots, "rr-critter-warn.png") });
      await pc.waitForTimeout(1500); const c0 = await pc.evaluate(() => __rr.PF.hook.critter());
      if (!c0 || c0.k !== k) { bad(`after the warning a ${k} should charge in (${JSON.stringify(c0)})`); continue; }
      await pc.waitForTimeout(500); const c1 = await pc.evaluate(() => __rr.PF.hook.critter());
      if (!c1 || !(c1.x < c0.x)) bad(`the ${k} should run along the level (${JSON.stringify([c0, c1])})`);
      if (c1 && !(c1.y > 0 && c1.y < 272)) bad(`the ${k} should be on the ground (y ${c1 && c1.y})`);
      if (shots && k === "dino") await pc.screenshot({ path: path.join(shots, "rr-critter.png") });
      await pc.evaluate(() => __rr.PF.stop()); await toLevel();
    }
    /* touching one knocks you out, even with hearts to spare (no shield: one briefing answer wrong) */
    await pc.evaluate(() => __rr.PF.stop()); await toLevel(1);
    await pc.evaluate(() => __rr.PF.hook.critter("dog", -1)); await pc.waitForTimeout(1300);
    const hit = await pc.evaluate(() => { const c = __rr.PF.hook.critter(); if (c) __rr.PF.hook.critter("onHero"); return !!c; });
    for (let i = 0; i < 20 && !(await pc.isVisible("#scr-result")); i++) await pc.waitForTimeout(150);
    if (!hit || !/OUT OF HEARTS/.test(await pc.textContent("#scr-result"))) bad("touching a runaway visitor should knock you out");
    await pc.evaluate(() => localStorage.clear()); await pc.close(); }
  /* the wheels land on a shield or a bazooka far more often (David, Nov 2026) */
  { const odds = await p.evaluate(() => ({ nest: __rr.PF.hook.wheelSlices(), chest: CHEST_WHEEL }));
    for (const [nm, sl] of Object.entries(odds)) { const f = k => sl.filter(x => x === k).length / sl.length; if (!(f("bazooka") >= 0.25 && f("shield") >= 0.25 && f("bazooka") + f("shield") >= 0.5)) bad(`the ${nm} wheel should give a bazooka or a shield far more often (${sl.join(",")})`); } }
  /* David, Nov 2026 ("the sniper round is too hard to beat"): first-aid and shield boxes that ask a question, a rare tank and a machine gun on the wheel,
     and rounds that get quietly easier after a loss */
  { const pb = await open({ width: 1280, height: 800 }); const H = (f, a) => pb.evaluate(f, a), W = ms => pb.waitForTimeout(ms);
    await H(() => __rr.startBrief("2-L1", 0)); for (let i = 0; i < 4; i++) { await H(() => { const B = __rr.B(); __rr.answer(B.qs[B.i].answer); }); await pb.click("#btn-next"); }
    await pb.click("#btn-play"); await W(300);
    await H(() => { const n = __rr.PF.hook.nests()[0]; __rr.PF.hook.teleport(Math.floor(n.x / 16)); }); await W(150); await pb.keyboard.down("ArrowDown"); await W(300); await pb.keyboard.up("ArrowDown");
    await H(() => { __rr.PF.hook.god(true); __rr.PF.hook.quiet && __rr.PF.hook.quiet(); __rr.PF.hook.setRounds(20); });
    const sl = await H(() => __rr.PF.hook.wheelSlices()); if (!sl.includes("tank") || sl.filter(k => k === "tank").length > 1 || sl.filter(k => k === "mgun").length < 1) bad(`the wheel should have one (rare) tank slice and a machine gun (${sl.join(",")})`);
    /* a first-aid box floats down: shoot it, answer right, +2 hearts */
    await H(() => __rr.PF.hook.spawnBox("med")); await W(400); const bx = await H(() => __rr.PF.hook.box());
    if (!bx || bx.kind !== "med") bad("a first-aid box should float down during the round");
    const h0 = await H(() => __rr.PF.hook.state().hearts), r0 = await H(() => __rr.PF.hook.state().rounds);
    await H(() => { const b = __rr.PF.hook.box(); __rr.PF.hook.aimPoint(b.x, b.y - 2); __rr.PF.hook.fire(); }); await W(250);
    if (!(await pb.isVisible("#chest")) || !/FIRST-AID/.test(await pb.textContent("#chest .chesthead")) || !(await H(() => __rr.PF.hook.paused()))) bad("shooting a first-aid box should pause the round and ask a question");
    if (shots) await pb.screenshot({ path: path.join(shots, "rr-firstaid.png") });
    await H(() => __rr.chestAnswer(__rr.chest().answer)); await W(150); await pb.click("#ch-back"); await W(150);
    { const st = await H(() => __rr.PF.hook.state()); if (st.hearts !== Math.min(8, h0 + 2) || st.rounds !== r0 || (await H(() => __rr.PF.hook.paused())) || (await H(() => __rr.PF.hook.box()))) bad(`a right answer at a first-aid box should give 2 hearts, cost no round, and the round should carry on (${h0} → ${st.hearts}, rounds ${r0} → ${st.rounds})`); }
    /* a shield box: a wrong answer keeps it shut */
    await H(() => { __rr.PF.hook.setShield && __rr.PF.hook.setShield(0); __rr.PF.hook.spawnBox("shield"); }); await W(300);
    await H(() => { const b = __rr.PF.hook.box(); __rr.PF.hook.aimPoint(b.x, b.y - 2); __rr.PF.hook.fire(); }); await W(250);
    const sh0 = await H(() => __rr.PF.hook.state().shield);
    await H(() => __rr.chestAnswer(__rr.chest().answer === 0 ? 1 : 0)); await W(150); await pb.click("#ch-back"); await W(150);
    if ((await H(() => __rr.PF.hook.state().shield)) !== sh0) bad("a wrong answer at a shield box should keep it shut");
    await H(() => __rr.PF.hook.spawnBox("shield")); await W(300); await H(() => { const b = __rr.PF.hook.box(); __rr.PF.hook.aimPoint(b.x, b.y - 2); __rr.PF.hook.fire(); }); await W(250);
    await H(() => __rr.chestAnswer(__rr.chest().answer)); await W(150); await pb.click("#ch-back"); await W(150);
    if (!(await H(() => __rr.PF.hook.state().shield)) && !((await H(() => __rr.PF.hook.state().hearts)) > 0)) bad("a right answer at a shield box should give a shield");
    /* the machine gun: hold J for a stream; it doesn't use sniper rounds */
    await H(() => { __rr.PF.hook.givePrize("mgun"); __rr.PF.hook.aimPoint(240, 60); }); const m0 = await H(() => [__rr.PF.hook.mg(), __rr.PF.hook.state().rounds]);
    await pb.keyboard.down("KeyJ"); await W(700); await pb.keyboard.up("KeyJ");
    const m1 = await H(() => [__rr.PF.hook.mg(), __rr.PF.hook.state().rounds]);
    if (!(m0[0] - m1[0] >= 5) || m1[1] !== m0[1]) bad(`holding J with the machine gun should fire a stream without using sniper rounds (${m0} → ${m1})`);
    /* the surprise arrivals (David, Nov 2026: "more fun surprising enemy types"): each one can be knocked out on its way in; a popped balloon's pilot bails out */
    await H(() => { __rr.PF.hook.quiet(); __rr.PF.hook.setRounds(40); });
    for (const [how, wait] of [["bike", 700], ["cannon", 700], ["glide", 900], ["drill", 1500], ["balloon", 1400]]) {
      const id = await H(h => __rr.PF.hook.arriveAs(h), how); await W(wait);
      const f = await H(i => __rr.PF.hook.foeState(i), id);
      if (!f || !f.alive) { bad(`${how}: the arrival should still be on its way in (${JSON.stringify(f)})`); continue; }
      if (how === "balloon") { await H(f => { __rr.PF.hook.aimPoint(f.x, f.y); __rr.PF.hook.fire(); }, f); await W(150);
        const g = await H(i => __rr.PF.hook.foeState(i), id); if (!g || g.state !== "chute") bad(`popping the balloon should make the pilot bail out by parachute (${JSON.stringify(g)})`);
        if (shots) await pb.locator("#cv").screenshot({ path: path.join(shots, "rr-balloon.png") }); continue; }
      const b = f.box; await H(b => { __rr.PF.hook.aimPoint((b.l + b.r) / 2, (b.top + b.bot) / 2 + 2); __rr.PF.hook.fire(); }, b); await W(150);
      const g = await H(i => __rr.PF.hook.foeState(i), id); if (!g || g.alive) bad(`${how}: a shot on the way in should knock him out (${JSON.stringify([f.state, g && g.state])})`);
      if (shots && how === "bike") await pb.locator("#cv").screenshot({ path: path.join(shots, "rr-bike.png") }); }
    await H(() => __rr.PF.hook.quiet());
    /* a hit at a nest costs a quarter heart (David, Nov 2026: "being hit only takes away a quarter heart") */
    { await H(() => { __rr.PF.hook.setShield(0); __rr.PF.hook.god(false); }); await W(600); const a = await H(() => __rr.PF.hook.state().hearts);
      await H(() => __rr.PF.hook.incomingNow()); await W(700); const b = await H(() => __rr.PF.hook.state().hearts);
      if (b !== a - 0.25) bad(`a hit at a nest should take a quarter heart (${a} → ${b})`);
      if (shots) await pb.locator("#cv").screenshot({ path: path.join(shots, "rr-quarter.png") }); }
    /* the tank: bullets bounce off, shots are free missiles */
    await H(() => { __rr.PF.hook.god(false); __rr.PF.hook.givePrize("tank"); }); const t0 = await H(() => { const s = __rr.PF.hook.state(); return [s.hearts, s.shield, s.rounds]; });
    await H(() => __rr.PF.hook.incomingNow()); await W(700);
    const t1 = await H(() => { const s = __rr.PF.hook.state(); return [s.hearts, s.shield, s.rounds]; }); if (t1[0] !== t0[0] || t1[1] !== t0[1]) bad(`in the tank, bullets should bounce off (${t0} → ${t1})`);
    await H(() => { __rr.PF.hook.aimPoint(240, 120); __rr.PF.hook.fire(); }); await W(150);
    if (!(await H(() => __rr.PF.hook.fx())).includes("missile") || (await H(() => __rr.PF.hook.state().rounds)) !== t0[2]) bad("in the tank, every shot should be a free missile");
    if (shots) await pb.locator("#cv").screenshot({ path: path.join(shots, "rr-tank.png") });
    /* out of hearts: a LAST CHANCE question first (David, Nov 2026); right = 3 hearts and back in, wrong = the round is lost */
    await H(() => { window.__noChance = false; __rr.PF.hook.lose(); }); await W(250);
    if (!(await pb.isVisible("#chest")) || !/LAST CHANCE/.test(await pb.textContent("#chest .chesthead"))) bad("running out of hearts at a nest should first ask a last-chance question");
    if (shots) await pb.screenshot({ path: path.join(shots, "rr-lastchance.png") });
    await H(() => __rr.chestAnswer(__rr.chest().answer)); await W(150); await pb.click("#ch-back"); await W(200);
    { const st = await H(() => __rr.PF.hook.state()); if (st.hearts !== 3 || !st.scope || (await H(() => __rr.PF.hook.paused()))) bad(`a right last-chance answer should give 3 hearts and carry on with the round (${JSON.stringify([st.hearts, st.scope])})`); }
    const rt0 = await H(() => __rr.PF.hook.nests()[0].retries || 0);
    await H(() => __rr.PF.hook.lose()); await W(250); await H(() => __rr.chestAnswer(__rr.chest().answer === 0 ? 1 : 0)); await W(150); await pb.click("#ch-back");
    for (let k = 0; k < 30 && (await H(() => __rr.PF.hook.nests()[0].retries || 0)) === rt0; k++) await W(100);
    if ((await H(() => __rr.PF.hook.nests()[0].retries || 0)) !== rt0 + 1) bad("a wrong last-chance answer should lose the round (and restart it from the nest)");
    await H(() => { window.__noChance = true; __rr.PF.hook.ease(0); });
    /* losing a round makes the next ones quietly easier */
    await H(() => __rr.PF.hook.ease(0)); await H(() => { __rr.PF.hook.exitScope(); });
    const n2 = await H(() => __rr.PF.hook.nests()[1]); await H(n => __rr.PF.hook.teleport(Math.floor(n.x / 16)), n2); await W(150); await pb.keyboard.down("ArrowDown"); await W(300); await pb.keyboard.up("ArrowDown");
    await H(() => __rr.PF.hook.lose()); for (let k = 0; k < 30 && (await H(() => __rr.PF.hook.ease())) < 1; k++) await W(100);
    if ((await H(() => __rr.PF.hook.ease())) !== 1) bad("losing a round should make the next rounds a little easier");
    await H(() => __rr.PF.hook.ease(0)); await pb.close(); }
  /* the prize wheel, then the gear card before the round, then the vehicles and the bazooka (with all switched back on) */
  { const pv = await open({ width: 1280, height: 800 });
    await pv.evaluate(() => { window.__noIntro = false; window.__noVeh = false; window.__wheelIdx = 0; __rr.startBrief("3-L1", 0); });
    for (let i = 0; i < 4; i++) { await pv.evaluate(() => { const B = __rr.B(); __rr.answer(B.qs[B.i].answer); }); await pv.click("#btn-next"); }
    await pv.click("#btn-play"); await pv.waitForTimeout(300);
    await pv.evaluate(() => { __rr.PF.hook.god(true); const n = __rr.PF.hook.nests()[0]; __rr.PF.hook.teleport(Math.floor(n.x / 16)); }); await pv.waitForTimeout(150); await pv.keyboard.down("ArrowDown"); await pv.waitForTimeout(500);
    const w0 = await pv.evaluate(() => __rr.PF.hook.wheel());
    if (!w0 || w0.spun || !(await pv.isVisible("#wheel"))) bad("entering a nest should first show the prize wheel");
    if (shots) await pv.screenshot({ path: path.join(shots, "rr-wheel.png") });
    /* the bug David found: ▼ held to open the nest and let go while a card is up must not stay "held" */
    await pv.keyboard.down("ArrowDown"); await pv.waitForTimeout(200); await pv.keyboard.up("ArrowDown"); await pv.waitForTimeout(100);
    await pv.keyboard.press("KeyJ"); await pv.waitForTimeout(100); if ((await pv.evaluate(() => __rr.PF.hook.wheel())).spun) bad("only SPACE should spin the wheel");
    const r0 = await pv.evaluate(() => __rr.PF.hook.gear());
    await pv.keyboard.press("Space"); await pv.waitForTimeout(1000);
    if (!(await pv.evaluate(() => __rr.PF.hook.wheel())).spun) bad("SPACE should spin the wheel");
    if (shots) await pv.screenshot({ path: path.join(shots, "rr-wheel-spin.png") });
    for (let k = 0; k < 30 && !(await pv.evaluate(() => __rr.PF.hook.wheel().done)); k++) await pv.waitForTimeout(150);
    const w1 = await pv.evaluate(() => __rr.PF.hook.wheel()), g1 = await pv.evaluate(() => __rr.PF.hook.gear());
    if (!w1.done || w1.prize !== "bazooka" || g1.rockets !== r0.rockets + 2) bad(`the wheel should give its prize (the bazooka: 2 rockets) (${JSON.stringify([w1, g1])})`);
    { const tf = await pv.$eval("#wheel", e => e.style.transform), nS = await pv.evaluate(() => __rr.PF.hook.wheelSlices().length), want = 1800 - 0.5 * 360 / nS;
      if (!(Math.abs(parseFloat((tf.match(/rotate\(([-\d.]+)deg\)/) || [])[1]) - want) < 0.05)) bad(`the wheel should stop with the prize under the pointer (${tf}, want ${want})`); }
    if (!/You won: Bazooka/.test(await pv.textContent("#ov"))) bad("the wheel should say what was won");
    await pv.waitForTimeout(400); if (shots) await pv.screenshot({ path: path.join(shots, "rr-wheel-won.png") });
    await pv.keyboard.press("Space"); await pv.waitForTimeout(200);
    if (!(await pv.evaluate(() => __rr.PF.hook.intro()))) bad("after the wheel, the gear card should show");
    { const t = await pv.textContent("#ov"); for (const w of ["Win the round", "Lose the round", "Who's on the ridge", "Your gear", "Bazooka"]) if (!t.includes(w)) bad(`the gear card should show "${w}"`); }
    if (shots) await pv.screenshot({ path: path.join(shots, "rr-gear.png") });
    await pv.keyboard.press("KeyJ"); await pv.waitForTimeout(100); if (!(await pv.evaluate(() => __rr.PF.hook.intro()))) bad("only SPACE should close the gear card");
    await pv.keyboard.press("Space"); await pv.waitForTimeout(150); if (await pv.evaluate(() => __rr.PF.hook.intro())) bad("SPACE should close the gear card");
    /* then the splash (David, Nov 2026): how many enemies there are, all of which must be knocked out */
    { const sp = await pv.evaluate(() => __rr.PF.hook.splash()); if (!sp || sp.n !== sp.left || sp.n !== sp.up + sp.coming || sp.n < 2) bad(`the round should start with a splash showing how many enemies there are (${JSON.stringify(sp)})`);
      await pv.waitForTimeout(1500); if (shots) await pv.locator("#cv").screenshot({ path: path.join(shots, "rr-splash.png") });
      await pv.keyboard.press("Space"); await pv.waitForTimeout(150); if (await pv.evaluate(() => __rr.PF.hook.splash())) bad("SPACE should close the enemies splash and start the round"); }
    if (!(await pv.evaluate(() => __rr.PF.hook.pip()))) bad("Pip the spotter should say something when the round starts");
    { const y0 = await pv.evaluate(() => __rr.PF.hook.state().sy); await pv.waitForTimeout(600); const y1 = await pv.evaluate(() => __rr.PF.hook.state().sy);
      if (Math.abs(y1 - y0) > 1) bad(`the crosshair should stay still when no key is held (it drifted ${y0} → ${y1})`);
      await pv.keyboard.down("ArrowUp"); await pv.waitForTimeout(300); await pv.keyboard.up("ArrowUp"); const y2 = await pv.evaluate(() => __rr.PF.hook.state().sy);
      if (!(y2 < y1 - 10)) bad(`↑ should move the crosshair up (${y1} → ${y2})`); }
    await pv.evaluate(() => { __rr.PF.hook.vehOff(true); __rr.PF.hook.setRockets(0); __rr.PF.hook.setRounds(30); });
    /* a plane drops a paratrooper: a sky shot knocks it out */
    await pv.evaluate(() => __rr.PF.hook.spawnVeh("plane"));
    let ch = null; for (let k = 0; k < 40 && !ch; k++) { await pv.waitForTimeout(100); ch = (await pv.evaluate(() => __rr.PF.hook.vehicles())).chutes[0]; }
    if (!ch) bad("a plane should drop a paratrooper");
    else { await pv.waitForTimeout(300); const c = (await pv.evaluate(() => __rr.PF.hook.vehicles())).chutes[0]; const ko0 = (await pv.evaluate(() => __rr.PF.hook.vehicles())).stat.ko;
      await pv.evaluate(c => { __rr.PF.hook.aimPoint(c.x, c.y + 4); __rr.PF.hook.fire(); }, c); await pv.waitForTimeout(150);
      const v1 = await pv.evaluate(() => __rr.PF.hook.vehicles()); if (v1.stat.ko !== ko0 + 1 || v1.chutes.length) bad(`a shot on a paratrooper should knock it out (${JSON.stringify(v1.stat)})`); }
    if (shots) await pv.screenshot({ path: path.join(shots, "rr-plane.png") });
    /* a helicopter takes 3 hits; a tank's hatch counts double; with rockets, one bazooka shot does it */
    for (const [k, hits, rockets] of [["heli", 3, 0], ["tank", 2, 0], ["heli", 1, 2]]) {
      await pv.waitForTimeout(2500); await pv.evaluate(n => __rr.PF.hook.setRockets(n), rockets); await pv.evaluate(k => __rr.PF.hook.spawnVeh(k), k);
      for (let t = 0; t < 60; t++) { await pv.waitForTimeout(100); const v = (await pv.evaluate(() => __rr.PF.hook.vehicles())).veh; if (v && v.x > 60 && v.x < 420 && v.state !== "in") break; }
      if (shots) await pv.screenshot({ path: path.join(shots, `rr-${k}${rockets ? "-rocket" : ""}.png`) });
      const sc0 = (await pv.evaluate(() => __rr.PF.hook.vehicles())).stat.score, rd0 = await pv.evaluate(() => __rr.PF.hook.state().rounds); let boomSeen = false;
      if (rockets) {                       /* J off the vehicle fires a sniper round and keeps the rocket; B off it wastes nothing */
        const rd = await pv.evaluate(() => { const v = __rr.PF.hook.vehicles().veh; __rr.PF.hook.aimPoint(v.x, v.y + 60); return __rr.PF.hook.state().rounds; }); await pv.keyboard.press("b"); await pv.waitForTimeout(150);
        if ((await pv.evaluate(() => __rr.PF.hook.gear().rockets)) !== rockets) bad("B with the crosshair off the vehicle should not waste a rocket");
        await pv.evaluate(() => __rr.PF.hook.fire()); await pv.waitForTimeout(150); const g0 = await pv.evaluate(() => __rr.PF.hook.gear());
        if (g0.rockets !== rockets || g0.rounds !== rd - 1) bad(`J off a vehicle should fire a sniper round, not a rocket (${JSON.stringify(g0)})`);
      }
      const rd0b = await pv.evaluate(() => __rr.PF.hook.state().rounds);
      /* J (the fire key) on the vehicle with a rocket fires the bazooka (David, Nov 2026) */
      for (let h = 0; h < hits; h++) { await pv.evaluate(k => { const v = __rr.PF.hook.vehicles().veh; if (v) { __rr.PF.hook.aimPoint(v.x, k === "tank" ? v.y - 23 : v.y); __rr.PF.hook.fire(); } }, k); await pv.waitForTimeout(h === hits - 1 ? (rockets ? 260 : 150) : 700); }
      boomSeen = (await pv.evaluate(() => __rr.PF.hook.fx())).includes("boom");
      if (rockets) { const fx = await pv.evaluate(() => __rr.PF.hook.fx()); if (!fx.includes("crash") || !fx.includes("kaboom")) bad(`a rocket kill should set off the big crash (${fx.join(",")})`);
        await pv.waitForTimeout(1600); if (shots) await pv.screenshot({ path: path.join(shots, "rr-rocket-crash.png") }); const fx2 = await pv.evaluate(() => __rr.PF.hook.fx()); if (!fx2.includes("mush")) bad(`the wreck should smash into the ground with a mushroom cloud (${fx2.join(",")})`); }
      if (shots && k === "heli") await pv.screenshot({ path: path.join(shots, rockets ? "rr-rocket-boom.png" : "rr-boom.png") });
      await pv.waitForTimeout(550);
      const vs = await pv.evaluate(() => __rr.PF.hook.vehicles()), v = vs.veh;
      if (v && !v.dead) bad(`${k}: ${rockets ? "one rocket" : `${hits} ${k === "tank" ? "hatch hits" : "hits"}`} should bring it down (${JSON.stringify(v)})`);
      if (!boomSeen) bad(`${k}: the last hit should blow it up (an explosion)`);
      if (!(vs.stat.score - sc0 >= 1500)) bad(`${k}: blowing it up should score mega points (got ${vs.stat.score - sc0})`);
      if (rockets) { const g = await pv.evaluate(() => __rr.PF.hook.gear()); if (g.rockets !== rockets - 1 || g.rounds !== rd0b) bad(`J on a vehicle with a rocket should fire the bazooka, not a sniper round (${JSON.stringify(g)}, rounds before ${rd0b})`); }
    }
    if (!((await pv.evaluate(() => __rr.PF.hook.vehicles())).stat.veh >= 4)) bad("vehicles and sky shots should be counted for the report");
    await pv.evaluate(() => localStorage.clear()); await pv.close(); }
  /* the enemies, the missions and the places, one at a time in a world 4 nest (nothing else moving) */
  { const pe = await open({ width: 1280, height: 800 }); const H = (f, a) => pe.evaluate(f, a); const W = ms => pe.waitForTimeout(ms);
    await H(() => __rr.startBrief("4-L1", 0)); for (let i = 0; i < 4; i++) { await H(() => { const B = __rr.B(); __rr.answer(B.qs[B.i].answer); }); await pe.click("#btn-next"); }
    await pe.click("#btn-play"); await W(300);
    await H(() => { __rr.PF.hook.god(true); const n = __rr.PF.hook.nests()[0]; __rr.PF.hook.teleport(Math.floor(n.x / 16)); }); await W(150); await pe.keyboard.press("KeyE"); await W(150);
    const nest = cfg => H(c => { __rr.PF.hook.setRounds(40); const n = __rr.PF.hook.nestTest(c); __rr.PF.hook.quiet(); return n; }, cfg);
    const shoot = async (i, part = "body") => { await H(([i, part]) => { __rr.PF.hook.aimAt(i, part); __rr.PF.hook.fire(); }, [i, part]); await W(220); };
    const foes = () => H(() => __rr.PF.hook.foes());
    /* knock out one chosen enemy (aim again if a moving one slips the first shot) */
    const ko = async (pred, part = "head") => { const f0 = await foes(), t = f0.find(pred); if (!t) return false; for (let k = 0; k < 4 && (await foes()).some(q => q.id === t.id); k++) await shoot((await foes()).findIndex(q => q.id === t.id), part); return !(await foes()).some(q => q.id === t.id); };
    /* combos: knock-outs in a row */
    await nest({ mission: "assault", start: ["rifle", "rifle"], arrive: [], decoys: 0 });
    await shoot(0, "head"); await shoot(0, "head"); if (!((await H(() => __rr.PF.hook.vehicles())).stat.combo >= 2)) bad("two knock-outs in a row should make a combo");
    /* medic: wakes up a knocked-out enemy (once each) unless he is stopped */
    await nest({ mission: "assault", start: ["rifle", "rifle", "medic"], arrive: [], decoys: 0 });
    /* wait (on the game, not the clock: CI runs slower) for the body to land, then send the medic to it */
    const medicGo = async () => { for (let k = 0; k < 100 && !(await H(() => __rr.PF.hook.medicTo())); k++) await W(100); };
    await shoot(0, "head"); await medicGo();
    let revived = false; for (let k = 0; k < 150 && !revived; k++) { await W(150); revived = (await foes()).some(f => f.revived); }
    if (!revived) bad("a medic should wake up a knocked-out enemy");
    if (shots) await pe.screenshot({ path: path.join(shots, "rr-medic.png") });
    if (!(await ko(f => f.kind === "rifle" && !f.revived))) bad("a headshot should knock out the second rifleman"); await medicGo();
    let healing = false; for (let k = 0; k < 150 && !healing; k++) { await W(100); healing = (await foes()).some(f => f.kind === "medic" && f.state === "heal"); }
    if (!healing) bad("the medic should run to the knocked-out enemy and kneel to heal him");
    await ko(f => f.kind === "medic", "body"); await W(3500);
    { const f = await foes(); if (f.length !== 1 || !f[0].revived) bad(`knocking out the medic while he heals should stop the wake-up (${JSON.stringify(f)})`); }
    await ko(() => true); await W(300);
    if (!(await H(() => __rr.PF.hook.nests()[0].won))) bad("with everyone knocked out (and the medic down) the round should be won");
    await H(() => { __rr.PF.hook.exitScope(); const n = __rr.PF.hook.nests()[1]; __rr.PF.hook.teleport(Math.floor(n.x / 16)); }); await W(150); await pe.keyboard.press("KeyE"); await W(150);
    /* decoys waste a round; scientists are friends (rescue fails if one is hit) */
    await nest({ mission: "rescue", start: ["rifle", "rifle"], arrive: [], decoys: 1, scientists: 1 }); await H(() => __rr.PF.hook.holdNpcs()); await W(400);
    await H(() => { __rr.PF.hook.aimNpc("decoy", 0); __rr.PF.hook.fire(); }); await W(200);
    if (!(await H(() => __rr.PF.hook.decoys()[0].hit)) || (await foes()).length !== 2) bad("a shot on a decoy should hit the dummy and knock out nobody");
    await H(() => { __rr.PF.hook.aimNpc("sci", 0); __rr.PF.hook.fire(); }); await W(200);
    if (!(await H(() => __rr.PF.hook.sci()[0].down)) || !(await H(() => __rr.PF.hook.nests()[1].mis.failed))) bad("hitting a scientist should knock them over and fail the rescue");
    /* a fuel barrel knocks out the enemies close to it, even hiding behind cover; two at once completes demolition */
    await nest({ mission: "demo", start: ["rifle", "rifle", "rifle"], arrive: [], decoys: 0, barrels: 1 });
    await H(() => { const rk = __rr.PF.hook.rocks(), b = __rr.PF.hook.barrels()[0], r = rk.indexOf(rk.slice().sort((p, q) => Math.abs(p - b.x) - Math.abs(q - b.x))[0]), side = b.x > rk[r] ? 1 : -1; __rr.PF.hook.moveFoe(0, r, side); __rr.PF.hook.moveFoe(1, r, side); __rr.PF.hook.quiet(); });
    await H(() => { __rr.PF.hook.aimBarrel(0); __rr.PF.hook.fire(); }); await W(700);
    { const left = (await foes()).length, m = await H(() => __rr.PF.hook.nests()[1].mis); if (left !== 1 || !m.done) bad(`a barrel blast should knock out the two enemies hiding near it and complete demolition (left ${left}, ${JSON.stringify(m)})`); }
    if (shots) await pe.screenshot({ path: path.join(shots, "rr-barrel.png") });
    /* explosive rounds (a wheel prize): a shot at the rock knocks out the enemy hiding behind it */
    await nest({ mission: "assault", start: ["rifle", "rifle"], arrive: [], decoys: 0, barrels: 0 }); await H(() => __rr.PF.hook.givePrize("boom"));
    await H(() => { const f = __rr.PF.hook.foes()[0], rk = __rr.PF.hook.rocks(), at = rk.slice().sort((p, q) => Math.abs(p - f.x) - Math.abs(q - f.x))[0]; __rr.PF.hook.aimRock(at); __rr.PF.hook.fire(); }); await W(500);
    if ((await foes()).length !== 1 || (await H(() => __rr.PF.hook.gear().boomRounds)) !== 2) bad("an explosive round should knock out an enemy hiding behind the rock it hits");
    /* the Fox: moves after every hit, 3 hits (a headshot counts 2), completes the duel */
    await nest({ mission: "duel", start: ["fox"], arrive: [], decoys: 0 });
    const fx0 = (await foes())[0]; await shoot(0); const fx1 = (await foes())[0];
    if (!fx1 || fx1.hp !== 2 || fx1.x === fx0.x) bad(`a hit on the Fox should cost him one of 3 and make him move (${JSON.stringify([fx0, fx1])})`);
    await shoot(0, "head"); if ((await foes()).length) bad("a headshot counts 2: the Fox should be down");
    if (!(await H(() => __rr.PF.hook.nests()[1].mis.done))) bad("taking down the Fox should complete the sniper duel");
    /* arrivals: running in, a zipline, a jetpack (hit in the air), a train (riders knocked out on board complete the train run) */
    await nest({ mission: "assault", start: ["rifle"], arrive: [], decoys: 0 });
    await H(() => { __rr.PF.hook.spawnArrival("run"); __rr.PF.hook.spawnArrival("zip"); __rr.PF.hook.spawnArrival("jet"); }); await W(300);
    { const f = await foes(); for (const st of ["run", "zip", "fly"]) if (!f.some(q => q.state === st)) bad(`an enemy should arrive by ${st} (${JSON.stringify(f.map(q => q.state))})`); }
    if (shots) await pe.screenshot({ path: path.join(shots, "rr-arrivals.png") });
    for (let k = 0; k < 75 && (await foes()).some(q => q.state === "zip" || q.x < 10 || q.x > 470); k++) await W(200);
    { const f = await foes(); if (f.some(q => q.state === "zip" || q.x < 10 || q.x > 470)) bad(`runners and zipliners should reach the ridge (${JSON.stringify(f.map(q => [q.state, Math.round(q.x)]))})`); }
    await shoot((await foes()).findIndex(q => q.kind === "jet")); if ((await foes()).some(q => q.kind === "jet")) bad("a shot should knock a jetpack trooper out of the sky");
    await nest({ mission: "train", start: ["rifle"], arrive: [["train", "rifle"], ["train", "rifle"]], decoys: 0 }); await H(() => __rr.PF.hook.arrive());
    for (let k = 0; k < 30 && !(await H(() => __rr.PF.hook.foes().filter(q => q.state === "train").length === 2 && __rr.PF.hook.foes().every(q => q.state !== "train" || q.x > 20))); k++) await W(150);
    if (shots) await pe.screenshot({ path: path.join(shots, "rr-train.png") });
    for (let k = 0; k < 2; k++) await shoot((await foes()).findIndex(q => q.state === "train"), "head");
    { const f = await foes(), m = await H(() => __rr.PF.hook.nests()[1].mis); if (f.some(q => q.state === "train") || !m.done) bad(`knocking out every train rider on board should complete the train run (${JSON.stringify([f, m])})`); }
    /* convoy: an enemy aiming at the truck damages it, not you */
    await nest({ mission: "convoy", start: ["rifle"], arrive: [], decoys: 0 }); await W(300);
    { const h0 = await H(() => __rr.PF.hook.state().hearts); await H(() => __rr.PF.hook.forceAim("truck")); for (let k = 0; k < 50 && ((await H(() => __rr.PF.hook.truck())) || {}).hp === 3; k++) await W(200);
      const t = await H(() => __rr.PF.hook.truck()); if (!t || t.hp !== 2 || (await H(() => __rr.PF.hook.state().hearts)) !== h0) bad(`a shot at the truck should damage the truck (${JSON.stringify(t)})`); }
    if (shots) await pe.screenshot({ path: path.join(shots, "rr-convoy.png") });
    /* a mortar shell: ducking dodges it, standing up costs a heart (or the shield) */
    await H(() => __rr.PF.hook.god(false));
    await nest({ mission: "assault", start: ["mortar"], arrive: [], decoys: 0 });
    { const hs = () => H(() => __rr.PF.hook.state().hearts + __rr.PF.hook.state().shield), h0 = await hs();
      await H(() => __rr.PF.hook.forceState(0, "load")); await pe.keyboard.down("KeyK");
      { let seen = false; for (let k = 0; k < 100; k++) { await W(100); const n = await H(() => __rr.PF.hook.incoming()); if (n) seen = true; else if (seen) break; } } await W(200); await pe.keyboard.up("KeyK");
      if ((await hs()) !== h0) bad("ducking should dodge a mortar shell");
      await H(() => __rr.PF.hook.forceState(0, "load")); let seen = false; for (let k = 0; k < 40 && (await hs()) === h0; k++) { await W(100); seen = seen || (await H(() => __rr.PF.hook.incoming())) > 0; }
      { const d = h0 - (await hs()); if (!seen || !(d === 0.25 || d === 1)) bad(`a mortar shell you can see coming should cost a quarter heart (or the shield) if you stand (${d})`); } }
    /* every place has its own look at the nest; the fogged lens is wiped by ducking; the thermal scope works everywhere */
    await H(() => { __rr.PF.hook.god(true); __rr.PF.hook.givePrize("thermal"); });
    for (const k of ["canyon", "ice", "jungle", "foundry", "roofs", "peaks", "mine", "storm"]) { await H(k => __rr.PF.hook.setBiome(k), k); await W(250); if (shots && (k === "mine" || k === "jungle")) await pe.screenshot({ path: path.join(shots, `rr-nest-${k}.png`) }); }
    await H(() => { __rr.PF.hook.setBiome("ice"); __rr.PF.hook.setFog(0.9); }); await pe.keyboard.down("KeyK"); await W(700); await pe.keyboard.up("KeyK");
    if (!((await H(() => __rr.PF.hook.look().fog)) < 0.5)) bad("holding K should wipe a fogged lens");
    /* losing the round: zero hearts at the nest */
    /* losing the round (David, Nov 2026): ROUND LOST, then the same round again from the nest, hearts back, no points; never back to the start of the stage */
    const nb = await H(() => { const s = __rr.PF.hook.state(); return { x: s.x, n: __rr.PF.hook.nests().find(n => !n.won) }; });
    await H(() => __rr.PF.hook.god(false)); await H(() => __rr.PF.hook.lose()); await W(300);
    if (!(await H(() => __rr.PF.hook.state().scope)) || (await pe.isVisible("#scr-result"))) bad("losing all your hearts at a nest should not end the stage");
    for (let k = 0; k < 30 && (await H(id => (__rr.PF.hook.nests().find(n => n.id === id) || {}).retries, nb.n.id)) < 1; k++) await W(150);
    { const st = await H(() => __rr.PF.hook.state()), n = await H(id => __rr.PF.hook.nests().find(n => n.id === id), nb.n.id);
      if (!st.scope || st.over || !(st.hearts >= 3) || !n || n.retries !== 1 || !n.noPoints || n.left !== n.total || n.score !== 0 || Math.abs(st.x - nb.x) > 2) bad(`losing at a nest should restart that round from the nest with hearts back and no points (${JSON.stringify([st.hearts, st.scope, n])})`);
      if (shots) await pe.locator("#cv").screenshot({ path: path.join(shots, "rr-nest-retry.png") });
      await H(() => { __rr.PF.hook.setRounds(30); __rr.PF.hook.quiet && __rr.PF.hook.quiet(); }); }
    await pe.evaluate(() => localStorage.clear()); await pe.close(); }
  /* from Silver Cliffs (world 2) on (David, Nov 2026): moving platforms above the ground, more moving enemies, and air raids */
  { const lay = await p.evaluate(() => { const __stages = __rr.LEVELS.flatMap(L => (L.boss ? [0] : [0, 1, 2]).map(st => Object.assign({ id: `${L.id}#${st + 1}` }, __rr.levelFor(L, st)))); const out = {}; for (const w of [1, 2, 3, 4]) { let high = 0, movers = 0, fliers = 0; for (const L of __stages.filter(L => L.world === w && !L.boss)) { const G = __rr.PF.gen(L);
        for (const e of G.ents) { if (e.t === "mover") { movers++; const c = Math.floor(e.x0 / 16) - 1; let row = 0; while (row < 17 && G.map[row][c] !== 1) row++; if (e.y / 16 < row - 0.5) high++; } if (e.t === "drone" || e.t === "swooper") fliers++; } } out[w] = { high, movers, fliers }; } return out; });
    for (const w of [2, 3, 4]) { if (!(lay[w].high >= 12)) bad(`world ${w} should have moving platforms up above the ground (${JSON.stringify(lay[w])})`); if (!(lay[w].fliers > lay[1].fliers)) bad(`world ${w} should have more flying enemies than world 1 (${JSON.stringify(lay)})`); } }
  /* terrain zones (David, Nov 2026: the platforming "seems always the same terrain to navigate"): every stage has two or three different
     stretches of caves, cliff climbs and sky islands, in its own order; a lift carries the hero up; a stalactite hurts a full jump but not a small one;
     a crusher squashes whoever waits under it */
  { const z = await p.evaluate(() => { const st = __rr.LEVELS.flatMap(L => (L.boss ? [0] : [0, 1, 2]).map(s => Object.assign({ id: `${L.id}#${s + 1}` }, __rr.levelFor(L, s))));
      const out = { few: [], per: {}, orders: new Set(), lifts: [], crush: [], opens: new Set(), lv: {} };
      for (const L of st.filter(L => !L.boss)) { const G = __rr.PF.gen(L), k = G.zones; if (k.length < (L.world <= 2 ? 2 : 3) || new Set(k).size !== k.length) out.few.push(L.id);
        out.per[L.world] = out.per[L.world] || {}; for (const x of k) out.per[L.world][x] = (out.per[L.world][x] || 0) + 1; out.orders.add(k.join());
        if (G.ents.some(e => e.t === "mover" && e.vert) && !out.lifts.length) out.lifts.push(L.id); if (G.ents.some(e => e.t === "crusher") && !out.crush.length) out.crush.push(L.id);
        const o = G.map.map(r => r.slice(0, 24).join("")).join("|"); out.opens.add(o); const lv = L.id.split("#")[0]; (out.lv[lv] = out.lv[lv] || new Set()).add(o); }
      return { few: out.few, per: out.per, orders: out.orders.size, lift: out.lifts[0], crush: out.crush[0], opens: out.opens.size, n: st.filter(L => !L.boss).length, same: Object.keys(out.lv).filter(k => out.lv[k].size < 3) }; });
    if (z.few.length) bad(`stages without two (three from world 3) different terrain zones: ${z.few.slice(0, 6).join(", ")}`);
    for (const w of [1, 2, 3, 4]) for (const k of ["cave", "climb", "sky"]) if (!((z.per[w] || {})[k] >= 3)) bad(`world ${w} should have plenty of ${k} zones (${JSON.stringify(z.per[w])})`);
    if (z.orders < 12) bad(`the stages should mix their zones in many different orders (${z.orders})`);
    if (z.opens < z.n - 4 || z.same.length) bad(`stages should start on different ground (${z.opens} different of ${z.n}; the same within ${z.same.join(", ")})`);
    if (!z.lift || !z.crush) bad(`some stages should have a lift and some a crusher (${z.lift}, ${z.crush})`);
    const hd = await p.evaluate(() => { const map = [...Array(17)].map(() => Array(20).fill(0)); for (let c = 0; c < 20; c++) { map[12][c] = 1; for (let r = 0; r <= 6; r++) map[r][c] = 11; map[7][c] = 10; }
      const G = { map, cols: 20 }, run = hold => { const b = { x: 80, y: 12 * 16 - 14, vx: 0, vy: 0, ground: true }; let hit = false; for (let f = 0; f < 60; f++) { __rr.PF.step(G, b, { dir: 0, jump: f < hold, jumpPressed: f === 0 }); hit = hit || b.onSpike; } return hit; };
      return { full: run(30), small: run(3), roof: (() => { const b = { x: 80, y: 9 * 16, vx: 0, vy: -6, ground: false }; for (let f = 0; f < 10; f++) __rr.PF.step(Object.assign({}, G, { map: map.map((r, i) => i === 7 ? r.map(() => 0) : r) }), b, { dir: 0, jump: true, jumpPressed: false }); return b.y >= 7 * 16; })() }; });
    if (!hd.full || hd.small || !hd.roof) bad(`stalactites should hurt a full jump but not a small hop, and a cave roof should stop a jump (${JSON.stringify(hd)})`);
    const pz = await open({ width: 1280, height: 800 }); const H = (f, a) => pz.evaluate(f, a);
    const play = async id => { const [lv, s] = id.split("#"); await H(([lv, s]) => __rr.startBrief(lv, s - 1), [lv, +s]); for (let i = 0; i < 4; i++) { await H(() => { const B = __rr.B(); __rr.answer(B.qs[B.i].answer); }); await pz.click("#btn-next"); } await pz.click("#btn-play"); await pz.waitForTimeout(300); };
    await play(z.lift);
    const lf = await H(() => __rr.PF.hook.pieces().movers.find(m => m.vert)); await H(m => __rr.PF.hook.place(m.x + 16, m.y - 16), lf); await pz.waitForTimeout(1600);
    const ly = await H(() => __rr.PF.hook.state().y); if (!(ly < lf.y - 14 - 30)) bad(`a lift should carry the hero up (${lf.y - 14} → ${Math.round(ly)})`);
    if (shots) await pz.locator("#cv").screenshot({ path: path.join(shots, "rr-lift.png") });
    await H(() => __rr.PF.stop()); await play(z.crush);
    const cr = await H(() => __rr.PF.hook.pieces().crushers[0]); const h0 = await H(() => { const s = __rr.PF.hook.state(); return s.hearts + s.shield; });
    for (let k = 0; k < 40; k++) { await H(c => __rr.PF.hook.place(c.x + 10, c.y1 + 14 - 14 + 0), cr); await pz.waitForTimeout(100); }
    const h1 = await H(() => { const s = __rr.PF.hook.state(); return s.hearts + s.shield; }); if (!(h1 < h0)) bad(`waiting under a crusher should cost a heart (${h0} → ${h1})`);
    if (shots) await pz.locator("#cv").screenshot({ path: path.join(shots, "rr-cave.png") });
    await H(() => __rr.PF.stop()); await pz.close(); }
  { const pa = await open({ width: 1280, height: 800 }); const H = (f, a) => pa.evaluate(f, a); const W = ms => pa.waitForTimeout(ms);
    await H(() => { window.__noAir = false; __rr.startBrief("1-L2", 0); }); for (let i = 0; i < 4; i++) { await H(() => { const B = __rr.B(); __rr.answer(B.qs[B.i].answer); }); await pa.click("#btn-next"); } await pa.click("#btn-play"); await W(300);
    if ((await H(() => __rr.PF.hook.airTimer())) !== undefined) bad("world 1 should have no air raids");
    await H(() => __rr.PF.stop());
    /* a bomber: a warning, then bombs with red marks; one landing on you costs a heart (or the shield) */
    await H(() => { __rr.startBrief("2-L2", 0); }); for (let i = 0; i < 4; i++) { await H(w => { const B = __rr.B(), q = B.qs[B.i]; __rr.answer(B.i < 1 ? (q.answer + 1) % q.options.length : q.answer); }); await pa.click("#btn-next"); } await pa.click("#btn-play"); await W(300);
    if (!((await H(() => __rr.PF.hook.airTimer())) > 0)) bad("Silver Cliffs should have air raids coming");
    await H(() => __rr.PF.hook.teleport(30)); await W(300);
    const hs = () => H(() => __rr.PF.hook.state().hearts + __rr.PF.hook.state().shield), h0 = await hs();
    await H(() => __rr.PF.hook.air("plane")); let bombs = 0; for (let k = 0; k < 40 && !bombs; k++) { await W(100); bombs = (await H(() => __rr.PF.hook.bombs())).length; }
    if (!bombs) bad("a bomber should drop bombs");
    if (shots) await pa.screenshot({ path: path.join(shots, "rr-bomber.png") });
    await H(() => { const b = __rr.PF.hook.bombs()[0]; const s = __rr.PF.hook.state(); __rr.PF.hook.place(b.x - 5, s.y); }); await W(1400);
    if (!((await hs()) < h0)) bad("a bomb landing on you should cost a heart (or the shield)");
    for (let k = 0; k < 40 && (await H(() => __rr.PF.hook.air())); k++) await W(150);
    /* a chopper: aims, then strafes a line of bullets along the ground; standing in it costs a heart */
    const h1 = await hs(); await H(() => __rr.PF.hook.teleport(60)); await W(200);
    await H(() => __rr.PF.hook.air("heli")); let fired = false; for (let k = 0; k < 60 && !fired; k++) { await W(100); fired = ((await H(() => __rr.PF.hook.air())) || {}).state === "fire"; }
    if (!fired) bad("a chopper should hover, aim and then strafe");
    if (shots) await pa.screenshot({ path: path.join(shots, "rr-chopper.png") });
    for (let k = 0; k < 40 && (await hs()) === h1; k++) await W(100);
    if (!((await hs()) < h1)) bad("standing in the chopper's line of bullets should cost a heart (or the shield)");
    await pa.evaluate(() => localStorage.clear()); await pa.close(); }
  /* the skills David picked for Silver Cliffs come up there most of the time */
  { const f = await p.evaluate(() => { const out = { "m-shape-3b": 0, "t-space-3b": 0, "t-space-4b": 0, "m-back-4b": 0 }; const L3 = __rr.LEVELS.find(L => L.id === "2-L3"), L4 = __rr.LEVELS.find(L => L.id === "2-L4");
      for (let i = 0; i < 12; i++) { for (const q of __rr.briefing(L4, 1).concat(__rr.briefing(L4, 2), __rr.briefing(L3, 2))) if (out[q.gen] !== undefined) out[q.gen]++; } return out; });
    for (const [k, n] of Object.entries(f)) if (n < 6) bad(`${k} should come up most of the time in Silver Cliffs (${n} of 12)`); }
  /* losing: one retry with the same kit, then a new briefing */
  /* (losing at a nest shows ROUND LOST first, so wait for the screen rather than a fixed time) */
  /* (out on the platforms: losing inside a nest now just restarts that round) */
  await p.evaluate(() => __rr.PF.hook.exitScope()); await p.evaluate(() => __rr.PF.hook.lose()); for (let k = 0; k < 30 && !(await p.isVisible("#btn-retry")); k++) await p.waitForTimeout(150);
  if (!(await p.isVisible("#btn-retry"))) bad("losing should offer a retry with the same kit");
  await p.click("#btn-retry"); await p.waitForTimeout(300); await p.evaluate(() => { __rr.PF.hook.exitScope(); __rr.PF.hook.lose(); }); for (let k = 0; k < 30 && !(await p.isVisible("#scr-result")); k++) await p.waitForTimeout(150);
  if (await p.isVisible("#btn-retry")) bad("only one retry per briefing"); if (!(await p.isVisible("#btn-rebrief"))) bad("a new briefing should be offered");
  /* a boss */
  await p.evaluate(() => __rr.startBrief("1-boss"));
  if ((await p.evaluate(() => __rr.B().qs.length)) !== 6) bad("a boss briefing has 6 questions");
  const subs = await p.evaluate(() => __rr.B().qs.map(q => __rr.TRACKS.find(t => t.id === q.track).subject).sort().join(","));
  if (subs !== "maths,maths,maths,reading,thinking,thinking") bad(`a boss briefing mixes 3 maths, 2 thinking and 1 cloze (${subs})`);
  const bossSteps = await p.evaluate(() => __rr.B().qs.map(q => q.rung).join(","));
  if (bossSteps !== "1,2,3,3,4,4") bad(`a boss briefing should climb 1, 2, 3, 3, 4, 4 (got ${bossSteps})`);
  for (let i = 0; i < 6; i++) { await p.evaluate(() => { const B = __rr.B(); __rr.answer(B.qs[B.i].answer); }); await p.click("#btn-next"); }
  await p.click("#btn-play"); await p.waitForTimeout(300);
  /* the boss fight: the arena closes, the boss drops in, and it can be beaten the classic way */
  if (await p.evaluate(() => __rr.PF.hook.nests().some(n => n.boss))) bad("the boss is a giant arena fight now, not a sniper duel");
  await p.evaluate(() => __rr.PF.hook.toArena()); await p.waitForTimeout(2600);
  const b0 = await p.evaluate(() => __rr.PF.hook.boss());
  if (!b0 || b0.name !== "RUSTJAW" || b0.state === "intro" || b0.hp !== b0.max) bad(`entering the arena should bring in the world 1 boss at full health (${JSON.stringify(b0)})`);
  if (shots) await p.screenshot({ path: path.join(shots, "rr-boss.png") });
  /* a shot while the core is shut only clangs; after a stomp the core glows and a shot hurts it */
  await p.evaluate(() => __rr.PF.hook.shootCore()); await p.waitForTimeout(200);
  if ((await p.evaluate(() => __rr.PF.hook.boss().hp)) !== b0.max) bad("a blaster shot on the shut core should do nothing");
  await p.evaluate(() => __rr.PF.hook.bossDo("stomp")); await p.waitForTimeout(1050);
  { const b = await p.evaluate(() => __rr.PF.hook.boss()); if (!b.core || b.waves < 1) bad(`a stomp should send shockwaves and open the core (${JSON.stringify(b)})`); }
  if (shots) await p.screenshot({ path: path.join(shots, "rr-boss-stomp.png") });
  await p.evaluate(() => __rr.PF.hook.shootCore()); await p.waitForTimeout(200);
  if ((await p.evaluate(() => __rr.PF.hook.boss().hp)) !== b0.max - 1) bad("a blaster shot on the glowing core should do 1 damage");
  /* rolling into the wall dazes it: a stomp on its head does 3 */
  await p.evaluate(() => __rr.PF.hook.bossDo("roll"));
  for (let k = 0; k < 40 && (await p.evaluate(() => __rr.PF.hook.boss().state)) !== "stun"; k++) await p.waitForTimeout(100);
  if ((await p.evaluate(() => __rr.PF.hook.boss().state)) !== "stun") bad("rolling into the wall should daze the boss");
  if (shots) await p.screenshot({ path: path.join(shots, "rr-boss-dazed.png") });
  const hpS = await p.evaluate(() => __rr.PF.hook.boss().hp);
  await p.evaluate(() => __rr.PF.hook.stompBoss()); await p.waitForTimeout(400);
  { const b = await p.evaluate(() => __rr.PF.hook.boss()); if (b.hp !== hpS - 3) bad(`a stomp on the dazed boss's head should do 3 damage (${hpS} → ${b.hp})`); if (b.phase !== 2) bad(`losing a third of its health should start phase 2 (phase ${b.phase}, hp ${b.hp}/${b.max})`); }
  /* the phase change drops a power crate: a bonus question for loot */
  await p.waitForTimeout(1000);
  if (!(await p.evaluate(() => __rr.PF.hook.toChest()))) bad("a power crate should fall when the boss loses a third of its health");
  await p.waitForTimeout(250);
  if (!(await p.isVisible("#chest")) || !/POWER CRATE/.test(await p.textContent("#chest"))) bad("touching the power crate should ask its question");
  if (await p.evaluate(() => !!__rr.chest())) { await p.evaluate(() => __rr.chestAnswer(__rr.chest().answer)); await p.waitForTimeout(100); await p.evaluate(() => __rr.closeChest()); await p.waitForTimeout(100); }
  /* finish it */
  await p.evaluate(() => { __rr.PF.hook.bossDo("idle"); __rr.PF.hook.bossHp(1); __rr.PF.hook.bossDo("vent"); }); await p.waitForTimeout(100);
  await p.evaluate(() => __rr.PF.hook.shootCore()); await p.waitForTimeout(300);
  if ((await p.evaluate(() => __rr.PF.hook.boss().state)) !== "dying") bad("the last hit should knock the boss out");
  for (let k = 0; k < 40 && !(await p.isVisible("#scr-result")); k++) await p.waitForTimeout(150);
  if (!(await p.evaluate(() => (__rr.S().levels["1-boss"] || {}).cleared))) bad("beating the boss should clear the world 1 boss level");
  if (!/RUSTJAW IS DEFEATED/.test(await p.textContent("#scr-result"))) bad("the result should name the beaten boss");
  /* every world has its own boss */
  { const names = []; for (const w of [2, 3, 4]) { await p.evaluate(w => { __rr.startBrief(w + "-boss"); }, w); for (let i = 0; i < 6; i++) { await p.evaluate(() => { const B = __rr.B(); __rr.answer(B.qs[B.i].answer); }); await p.click("#btn-next"); }
      await p.click("#btn-play"); await p.waitForTimeout(200); await p.evaluate(() => __rr.PF.hook.toArena()); await p.waitForTimeout(400); names.push(await p.evaluate(() => (__rr.PF.hook.boss() || {}).name));
      if (shots && w === 4) { await p.waitForTimeout(2200); await p.screenshot({ path: path.join(shots, "rr-boss4.png") }); } await p.evaluate(() => __rr.PF.stop()); }
    if (names.join() !== "FROSTGEAR,THORNBARK,THE STORM WARDEN") bad(`worlds 2–4 should each have their own boss (${names.join()})`); }
  /* progress from the first layout (one level per skill) carries over */
  { const pm = await open({ width: 1280, height: 800 });
    await pm.evaluate(() => localStorage.setItem("prac4.v1", JSON.stringify({ v: 1, levels: { "1-frac": { cleared: true, stars: 3, best: 4 }, "1-flaw": { cleared: true, stars: 2, best: 3 }, "1-word": { cleared: true, stars: 3, best: 4 }, "1-data": { cleared: true, stars: 1, best: 2 }, "1-L2": { cleared: true, stars: 3 } }, seen: {}, seed: 5, coins: 9, sound: true, world: 1, log: [] })));
    await pm.reload();
    const r = await pm.evaluate(() => __rr.S().levels["1-L1"]), lk = await pm.$$eval(".node.lock", n => n.length);
    if (!r || !r.cleared || r.stars !== 2 || lk !== 3) bad(`old progress should carry over: level 1 cleared (all its skills were) with the lowest stars, level 2 open (${JSON.stringify(r)}, ${lk} locked)`);
    /* a big-level record from the five-level layout held other skills: it is dropped (level 2 now needs data, claim and time) */
    if (await pm.evaluate(() => __rr.S().levels["1-L2"])) bad("a level record from the old five-level layout should be dropped");
    await pm.evaluate(() => localStorage.clear()); await pm.close(); }
  /* practice mode: everything open, coach notes, nothing saved */
  const saved = await p.evaluate(() => localStorage.getItem("prac4.v1"));
  await p.evaluate(() => sessionStorage.setItem("prac.admin", "1"));
  await p.goto(url + "?admin=1");
  if ((await p.$$eval(".node.lock", n => n.length)) !== 0) bad("practice mode should open every level");
  if (!(await p.isVisible("#coach"))) bad("practice mode should show the coach sidebar");
  await p.click('.tab[data-w="3"]'); await p.click('.node[data-l="3-L1"]');
  if (!/PT1 Maths Q4/.test(await p.textContent("#coach-body"))) bad("the coach notes should list the sample questions");
  await p.click("#btn-go");
  const coach = await p.textContent("#coach-body");
  for (const w of ["Sample questions it builds toward", "The underlying skill", "How this step builds it", "Traps in this question"]) if (!coach.includes(w)) bad(`coach notes should include "${w}"`);
  if (shots) await p.screenshot({ path: path.join(shots, "rr-coach.png"), fullPage: true });
  for (let i = 0; i < 4; i++) { await p.evaluate(() => { const B = __rr.B(); __rr.answer(B.qs[B.i].answer); }); await p.click("#btn-next"); }
  await p.click("#btn-play"); await p.waitForTimeout(200); await p.click("#adm-win"); await p.waitForTimeout(1300);
  if ((await p.evaluate(() => localStorage.getItem("prac4.v1"))) !== saved) bad("practice mode must not save progress");
  await p.goto(url + "?admin=1"); await p.evaluate(() => sessionStorage.removeItem("prac.admin")); await p.goto(url + "?admin=1");
  if (await p.isVisible("#coach")) bad("?admin=1 without the PIN should not show coach notes");
  /* on a monitor (laptop 1366 × 768, with and without the coach sidebar) the options and the Next button
     show without scrolling, for every hand-written question and some of every template */
  for (const [admin, vp] of [[false, { width: 1366, height: 768 }], [true, { width: 1366, height: 768 }], [false, { width: 1920, height: 1080 }]]) {
    const pg = await open(vp);
    if (admin) { await pg.evaluate(() => sessionStorage.setItem("prac.admin", "1")); await pg.goto(url + "?admin=1"); }
    const off = await pg.evaluate(() => {
      const out = [], qs = [...HAND, ...GENS.flatMap(g => [1, 2].map(s => g.make(s * 23)).filter(Boolean))];
      for (const q of qs) {
        __rr.preview(q); window.scrollTo(0, 0);
        const opts = [...document.querySelectorAll("#scr-brief .opt")], lastOpt = opts[opts.length - 1].getBoundingClientRect();
        __rr.answer(q.answer);
        const nx = document.querySelector("#btn-next").getBoundingClientRect();
        if (lastOpt.bottom > innerHeight || nx.bottom > innerHeight) out.push(`${q.id} (${Math.round(Math.max(lastOpt.bottom, nx.bottom))}px)`);
      }
      return out;
    });
    if (off.length) bad(`at ${vp.width}×${vp.height}${admin ? " with the coach sidebar" : ""} these need scrolling to reach the options or Next: ${off.slice(0, 6).join(", ")}${off.length > 6 ? ` … (${off.length})` : ""}`);
    if (shots && vp.width === 1366 && admin) { await pg.evaluate(() => { __rr.preview(HAND.find(q => q.id === "cz4-4")); __rr.answer(0); }); await pg.screenshot({ path: path.join(shots, "rr-monitor.png") }); }
    await pg.close();
  }
  /* the keyboard answers and moves on */
  { const pg = await open({ width: 1366, height: 768 });
    await pg.evaluate(() => __rr.startBrief("1-L1")); const i0 = await pg.evaluate(() => __rr.B().i);
    await pg.keyboard.press("b"); await pg.keyboard.press("Enter");
    if ((await pg.evaluate(() => __rr.B().i)) !== i0 + 1 || (await pg.evaluate(() => __rr.B().res[0])) === undefined) bad("keys A–E should answer and Enter should go to the next question");
    await pg.close(); }
  /* every hand-written question (and some of every template) fits a phone screen */
  const ph = await open({ width: 390, height: 800 });
  const wide = await ph.evaluate(() => {
    const out = [], qs = [...HAND, ...GENS.flatMap(g => [1, 2, 3].map(s => g.make(s * 17)).filter(Boolean))];
    for (const q of qs) {
      __rr.preview(q);
      const card = document.querySelector("#scr-brief .qcard");
      if (document.documentElement.scrollWidth > innerWidth + 1 || card.scrollWidth > card.clientWidth + 1) out.push(q.id);
    }
    return out;
  });
  if (wide.length) bad(`too wide for a phone: ${wide.slice(0, 8).join(", ")}${wide.length > 8 ? " …" : ""}`);
  if (shots) { await ph.evaluate(() => __rr.preview(HAND.find(q => q.id === "cz2-2"))); await ph.screenshot({ path: path.join(shots, "rr-phone.png"), fullPage: true }); }
  await browser.close();
  if (errs.length) bad("page errors: " + [...new Set(errs)].slice(0, 5).join(" | "));
  finish();
})();
function finish() { console.log(fail ? `${fail} problem(s)` : "Ridge Runner: all checks passed"); process.exit(fail ? 1 : 0); }
