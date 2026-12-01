/* ---------------------------------------------------------------
   RIDGE RUNNER: maths templates (A–E). Each redraws itself with new numbers and a new context
   from a seed. gen(id, track, rung, fn). `data` holds the numbers so tools/check_game4.js can
   work the answer out again by its own method. Wrong options come from real mistakes, most tempting first.
   --------------------------------------------------------------- */
(() => {
const { GIRLS, BOYS } = LIB;
const { gen, opts, spread, shuffleOpts, frac, fracT, money, clock, gcd, whyNot, gridSvg, pieSvg, countersSvg, colGraph, pictGraph, scaleSvg, jugSvg, tbl, svg, T, NAMES } = LIB;
const M = (track) => TRACKS.find(t => t.id === track).method;
const ex = (track, body, o) => `<p class="method"><b>Method:</b> ${M(track)}</p>${body}${whyNot(o)}`;
const fr = v => { /* a value written as n/d (from a [n,d] pair stored on the value) */ return v; };

/* ---------- Fractions of a whole ---------- */
/* fraction options: items [[n, d, why]]; deduped by value, sorted small to large */
function fracOpts(R, cn, cd, wrongs) {
  const items = wrongs.filter(w => w[0] > 0 && w[1] > 0).map(([n, d, why]) => ({ v: n / d, t: frac(n, d), why }));
  for (const [n, d] of [[cn + 1, cd], [cn - 1, cd], [cn, cd + 1], [cn, cd - 1], [cn + 2, cd], [cn - 2, cd], [cn, cd + 2]]) if (n > 0 && d > 1 && n !== d) items.push({ v: n / d, t: frac(n, d), why: "miscounted the parts" });
  return spread(R, { v: cn / cd, t: frac(cn, cd) }, items, 5);
}
gen("m-frac-1", "frac", 1, R => {
  const form = R.pick(["grid", "pie", "set"]);
  let n, rows = 0, cols = 0;
  if (form === "grid") { [rows, cols] = R.pick([[2, 4], [2, 6], [3, 4], [2, 5], [3, 6], [4, 4], [2, 8], [3, 5]]); n = rows * cols; }
  else if (form === "pie") n = R.pick([6, 8, 10, 12]);
  else n = R.pick([6, 8, 9, 10, 12, 15, 16]);
  let k; do { k = R.int(2, n - 2); } while (gcd(k, n) < 2 || 2 * k === n);
  const g = gcd(k, n), sn = k / g, sd = n / g;
  const cells = R.shuffle([...Array(n).keys()]).slice(0, k);
  const pic = form === "grid" ? gridSvg(rows, cols, cells) : form === "pie" ? pieSvg(n, k) : countersSvg(n, k, n > 10 ? 8 : n);
  const what = form === "grid" ? "of the shape is shaded" : form === "pie" ? "of the circle is shaded" : "of the counters are shaded";
  const o = fracOpts(R, sn, sd, [[k, n - k, "compared the shaded part with the unshaded part instead of with the whole"], [n - k, n, "gave the unshaded part"], [sn, n, "simplified only the top number"], [k, sd, "simplified only the bottom number"]]);
  return { form, stem: `${form === "set" ? `Here are ${n} counters.` : `The ${form === "grid" ? "shape" : "circle"} below is cut into ${n} equal parts.`}${pic}<p>What fraction ${what}? Give the simplest name.</p>`,
    ...o, data: { n, k },
    explain: ex("frac", `<p>${k} of the ${n} equal parts are shaded, so the fraction is ${frac(k, n)}. Both numbers can be divided by ${g}: ${k} ÷ ${g} = ${sn} and ${n} ÷ ${g} = ${sd}, so the simplest name is <b>${frac(sn, sd)}</b>.</p>`, o) };
});
gen("m-frac-2", "frac", 2, R => {
  const d = R.pick([3, 4, 5, 6, 8, 10]); let n; do { n = R.int(2, d - 1); } while (gcd(n, d) !== 1);
  const ctx = R.pick(["marbles", "money", "minutes", "ribbon", "class"]);
  let total, unitTxt, say, fmt = String, q;
  if (ctx === "marbles") { total = d * R.int(3, 9); q = `A jar holds ${total} marbles. ${frac(n, d)} of them are blue. How many marbles are blue?`; }
  else if (ctx === "money") { total = d * R.int(2, 12) * 5; fmt = v => "$" + v; q = `${R.pick(GIRLS)} had $${total}. She spent ${frac(n, d)} of it on a new game. How much did the game cost?`; }
  else if (ctx === "minutes") { const opt = [60, 90, 120].filter(t => t % d === 0); total = R.pick(opt.length ? opt : [60 * d]); fmt = v => v + " minutes"; q = `A film lasts ${total} minutes. ${R.pick(BOYS)} has watched ${frac(n, d)} of it. How many minutes has he watched?`; }
  else if (ctx === "ribbon") { const opt = [100, 200, 300, 400].filter(t => t % d === 0); total = R.pick(opt.length ? opt : [100 * d]); fmt = v => v + " cm"; q = `A ribbon is ${total / 100} m long. ${frac(n, d)} of it is cut off. How many centimetres are cut off?`; }
  else { total = d * R.int(4, 8); q = `There are ${total} children in a class. ${frac(n, d)} of them walk to school. How many children walk to school?`; }
  const unit = total / d, correct = unit * n;
  const o = opts(R, correct, [[unit, `found one part (${total} ÷ ${d}) but forgot to multiply by ${n}`], [total - correct, "found the part that is NOT asked for (what is left)"], [total - unit, "took one part away from the whole"], [total / n, `divided by the top number ${n}`]], fmt, 5, Math.max(1, unit));
  return { form: ctx, stem: `<p>${q}</p>${ctx === "ribbon" ? "<p class=\"note\">1 m = 100 cm</p>" : ""}`, ...o, data: { total, n, d },
    explain: ex("frac", `<p>One part: ${total} ÷ ${d} = ${unit}. ${n} parts: ${unit} × ${n} = <b>${fmt(correct)}</b>.</p>`, o) };
});
gen("m-frac-3", "frac", 3, R => {
  const ctx = R.pick(["grid", "grid", "class", "tray"]);
  let n, rows, cols;
  const pickFrac = n => { const fs = []; for (const b of [2, 3, 4, 5, 6, 8]) if (n % b === 0) for (let a = 1; a < b; a++) if (gcd(a, b) === 1) fs.push([a, b]); return R.pick(fs); };
  if (ctx === "grid") { [rows, cols] = R.pick([[2, 6], [3, 4], [2, 8], [3, 6], [4, 4], [2, 10], [4, 5]]); n = rows * cols; }
  else n = ctx === "class" ? R.pick([24, 28, 30, 32]) : R.pick([12, 16, 20, 24]);
  let a, b, target; do { [a, b] = pickFrac(n); target = n / b * a; } while (target < 3 || target === n);
  const fewer = ctx === "grid" && R.chance(0.3);
  let sh = fewer ? R.int(target + 1, Math.min(n - 1, target + 6)) : R.int(1, Math.max(1, target - 2));
  if (sh === target) sh = Math.max(1, target - 1);
  const s = sh, real = fewer ? s - target : target - s;
  let stem;
  if (ctx === "grid") stem = `<p>The shape below is made of ${n} equal squares.</p>${gridSvg(rows, cols, [...Array(s).keys()], 30)}<p>How many ${fewer ? "shaded squares must be rubbed out (made white)" : "<b>more</b> squares must be shaded"} so that exactly ${frac(a, b)} of the shape is shaded?</p>`;
  else if (ctx === "class") stem = `<p>There are ${n} children in a class. ${s} of them ${s === 1 ? "has" : "have"} finished their project.</p><p>How many <b>more</b> children must finish so that ${frac(a, b)} of the class has finished?</p>`;
  else stem = `<p>A tray holds ${n} cupcakes. ${s} of them ${s === 1 ? "has" : "have"} been iced.</p><p>How many <b>more</b> cupcakes must be iced so that ${frac(a, b)} of the tray is iced?</p>`;
  const o = opts(R, real, [[target, `gave the target (${frac(a, b)} of ${n} = ${target}) and forgot those already ${ctx === "grid" ? "shaded" : "done"}`], [a, `used the top number ${a} as the answer`], [n - target, "found how many are NOT in the fraction"], [n / b, `found one part (${n} ÷ ${b}) only`], [fewer ? n - s : 0, "counted the white squares"]], String, 5);
  return { form: ctx + (fewer ? "-fewer" : ""), stem, ...o, data: { n, a, b, s, fewer },
    explain: ex("frac", `<p>Target: ${n} ÷ ${b} × ${a} = ${target}. ${s} ${s === 1 ? "is" : "are"} already ${ctx === "grid" ? "shaded" : "done"}, so ${fewer ? `${s} − ${target}` : `${target} − ${s}`} = <b>${real}</b>.</p>`, o) };
});
gen("m-frac-4", "frac", 4, R => {
  const form = R.pick(["whole", "rest", "grow"]);
  if (form === "whole") {
    const b1 = R.pick([2, 3, 4]), k = R.int(2, 6), whole = k * b1;
    const fs = []; for (const b of [2, 3, 4, 6]) if (whole % b === 0) for (let a = 1; a < b; a++) if (gcd(a, b) === 1 && whole / b * a > k) fs.push([a, b]);
    if (!fs.length) return null;
    const [a, b] = R.pick(fs), target = whole / b * a, correct = target - k, name = R.pick(NAMES);
    const o = opts(R, correct, [[target, "gave the target and forgot the squares already shaded"], [whole, "gave the whole shape"], [whole - target, "found how many stay white"], [k * a, `multiplied the shaded squares by ${a}`]]);
    return { form, stem: `<p>${name} has shaded ${k} squares of a shape made of equal squares. These ${k} squares are ${frac(1, b1)} of the shape.</p><p>How many <b>more</b> squares must ${name} shade so that ${frac(a, b)} of the shape is shaded?</p>`, ...o, data: { form, k, b1, a, b },
      explain: ex("frac", `<p>The whole is hidden. ${k} squares are ${frac(1, b1)}, so the whole shape is ${k} × ${b1} = ${whole} squares. Target: ${whole} ÷ ${b} × ${a} = ${target}. Already shaded: ${k}. ${target} − ${k} = <b>${correct}</b>.</p>`, o) };
  }
  if (form === "rest") {
    const p = R.pick([3, 4, 5]), q = R.pick([2, 3, 4]), T0 = p * q * R.int(2, 6) * (R.chance(.5) ? 1 : 2), name = R.pick(GIRLS);
    const first = T0 / p, rest = T0 - first, second = rest / q, left = rest - second;
    const o = opts(R, left, [[T0 - first - T0 / q, `took ${frac(1, q)} of the WHOLE amount, not of what was left`], [rest, "stopped after the first step"], [second, "gave the second amount spent, not what was left"], [first, "gave the first amount spent"]], v => "$" + v);
    return { form, stem: `<p>${name} had $${T0}. She spent ${frac(1, p)} of her money on a book. Then she spent ${frac(1, q)} of the money she had <b>left</b> on lunch.</p><p>How much money does she have now?</p>`, ...o, data: { form, T0, p, q },
      explain: ex("frac", `<p>Book: ${frac(1, p)} of $${T0} = $${first}. Left: $${T0} − $${first} = $${rest}. The second fraction is of what is LEFT: ${frac(1, q)} of $${rest} = $${second}. Now: $${rest} − $${second} = <b>$${left}</b>.</p>`, o) };
  }
  const [rows, cols] = R.pick([[2, 4], [2, 5], [3, 4], [2, 6]]), n = rows * cols;
  const add = R.pick([2, 4, 6]), nw = n + add, b = R.pick([2, 4].filter(x => nw % x === 0).concat(nw % 3 === 0 ? [3] : [])), a = b === 4 ? R.pick([1, 3]) : b === 3 ? R.pick([1, 2]) : 1;
  const target = nw / b * a, s = R.int(1, Math.max(1, Math.min(target - 1, n - 1)));
  if (target - s <= 0) return null;
  const correct = target - s, old = n / b * a;
  const o = opts(R, correct, [[Number.isInteger(old) ? old - s : 0, "used the old shape (before the squares were added)"], [target, "gave the target and forgot the squares already shaded"], [nw - target, "found how many stay white"], [add, "gave the number of squares added"]]);
  return { form, stem: `<p>This shape is made of ${n} equal squares. ${s} ${s === 1 ? "is" : "are"} shaded.</p>${gridSvg(rows, cols, [...Array(s).keys()], 30)}<p>${add} more white squares of the same size are added to the shape. How many <b>more</b> squares must now be shaded so that exactly ${frac(a, b)} of the new shape is shaded?</p>`, ...o, data: { form, n, add, s, a, b },
    explain: ex("frac", `<p>The whole changed: ${n} + ${add} = ${nw} squares. Target: ${nw} ÷ ${b} × ${a} = ${target}. Already shaded: ${s}. ${target} − ${s} = <b>${correct}</b>.</p>`, o) };
});

/* ---------- Graphs, tables and totals ---------- */
/* Step 1 of graphs (David, Nov 2026: the plain "how many more" column graph was "a bit too basic"): four kinds of graph that
   each make you work out the scale first, then take two steps. Every bar or row is drawn from `data` (data-v on each bar). */
function scaleGraph(labels, vals, o) {
  /* o: { max, line (value of one gridline), every (label every n-th line; 0 = no numbers), tag: [index, text], gone: index, target } */
  const gw = 64, W = 76 + labels.length * gw, H = 190, y = v => 205 - v * (H - 20) / o.max;
  let g = "";
  for (let k = 0, v = 0; v <= o.max + 1e-9; k++, v = k * o.line) {
    const lab = o.every && k % o.every === 0;
    g += `<line x1="50" x2="${W - 10}" y1="${y(v)}" y2="${y(v)}" stroke="${lab ? "#9aa5b8" : "#d3d9e3"}"${lab ? "" : ' stroke-dasharray="3 3"'}/>`;
    if (lab) g += T(42, y(v) + 5, Math.round(v), 'text-anchor="end"');
  }
  labels.forEach((n, i) => { const x0 = 66 + i * gw;
    if (i === o.gone) g += `<rect x="${x0}" y="${y(o.max)}" width="36" height="${205 - y(o.max)}" fill="#f1f3f5" stroke="${INK}" stroke-width="1.5" stroke-dasharray="5 4" data-v="?"/>` + T(x0 + 18, y(o.max / 2) + 8, "?", 'text-anchor="middle" font-size="22" font-weight="700"');
    else g += `<rect x="${x0}" y="${y(vals[i])}" width="36" height="${205 - y(vals[i])}" fill="#5c8dd6" stroke="${INK}" stroke-width="1.5" data-v="${vals[i]}"/>`;
    if (o.tag && o.tag[0] === i) g += `<rect x="${x0 - 6}" y="${y(vals[i]) - 26}" width="48" height="20" rx="5" fill="#fff3bf" stroke="${INK}"/>` + T(x0 + 18, y(vals[i]) - 11, o.tag[1], 'text-anchor="middle" font-size="13" font-weight="700"');
    g += T(x0 + 18, 224, n, 'text-anchor="middle"'); });
  g += `<line x1="50" x2="50" y1="${y(o.max)}" y2="205" stroke="${INK}" stroke-width="2"/><line x1="50" x2="${W - 10}" y1="205" y2="205" stroke="${INK}" stroke-width="2"/>`;
  g += `<text x="14" y="120" font-size="13" fill="${INK}" text-anchor="middle" transform="rotate(-90 14 120)">${o.ylabel}</text>`;
  return svg(W, 236, g, `a column graph of ${o.ylabel}${o.every ? "" : " with no numbers on its scale"}`);
}
/* a picture graph whose symbols can be cut into halves or quarters */
function partGraph(rows, key, keyText) {
  const wide = Math.max(...rows.map(r => Math.ceil(r[1]))), W = Math.max(270, 118 + wide * 32 + 10);
  const sym = (x, y, part) => { const cx = x + 13, cy = y + 15, r = 13; if (part >= 1) return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#e8a33d" stroke="${INK}" stroke-width="1.5"/>`;
    const a1 = -Math.PI / 2 + part * 2 * Math.PI, big = part > 0.5 ? 1 : 0;
    return `<path d="M${cx} ${cy} L${cx} ${cy - r} A${r} ${r} 0 ${big} 1 ${(cx + r * Math.cos(a1)).toFixed(1)} ${(cy + r * Math.sin(a1)).toFixed(1)} Z" fill="#e8a33d" stroke="${INK}" stroke-width="1.5"/>`; };
  let g = "";
  rows.forEach(([d, n], i) => { const y = 10 + i * 40;
    g += `<g data-v="${n}">` + T(98, y + 21, d, 'text-anchor="end"') + `<line x1="106" x2="106" y1="${y - 5}" y2="${y + 35}" stroke="${INK}" stroke-width="2"/>`;
    for (let k = 0; k < Math.floor(n); k++) g += sym(114 + k * 32, y, 1);
    if (n % 1) g += sym(114 + Math.floor(n) * 32, y, n % 1); g += `</g>`; });
  const ky = 14 + rows.length * 40;
  g += sym(10, ky, 1) + T(46, ky + 20, keyText);
  return svg(W, ky + 40, g, "a picture graph");
}
const MSG = `<p class="method"><b>Method:</b> Read the scale first: what is each gridline, symbol or half symbol worth? Then do one step at a time.</p>`;
gen("m-data-1", "data", 1, R => {
  const form = R.pick(["partial", "noscale", "missing", "picture"]);
  const thing = R.pick(["laps swum", "books borrowed", "cans collected", "tickets sold", "kites flown", "pancakes made"]);
  const labels = R.pick([["Red", "Blue", "Green", "Gold", "Pink"], ["Mon", "Tue", "Wed", "Thu", "Fri"], ["Ari", "Bo", "Cy", "Di", "Ed"], ["Hawks", "Owls", "Kites", "Crows", "Wrens"]]);
  if (form === "partial") {
    /* only some gridlines have numbers, and a bar can stop half-way between two lines */
    const [line, every, half] = R.pick([[10, 5, true], [4, 5, true], [5, 4, false], [2, 5, false]]), max = line * every * R.pick([3, 4]), unit = half ? line / 2 : line;
    const vals = labels.map(() => unit * R.int(Math.ceil(line / unit), Math.floor(max / unit)));
    const [i, j, c] = R.shuffle([0, 1, 2, 3, 4]).slice(0, 3);
    if (half && ![i, j, c].some(q => vals[q] % line)) { const q = R.pick([i, j]); vals[q] = Math.min(max - line, vals[q] - (vals[q] % line)) + line / 2; }
    const ans = vals[i] + vals[j] - vals[c];
    if (ans <= 0 || vals[i] === vals[c] || vals[j] === vals[c]) return null;
    const hb = [i, j, c].find(q => vals[q] % line);
    const wr = [[ans / line, "counted the lines between the bars instead of reading the numbers"],
      [vals[i] + vals[j], `added ${labels[i]} and ${labels[j]} but didn't take away ${labels[c]}`], [vals[i] - vals[c], `only compared ${labels[i]} with ${labels[c]}`],
      [ans + every * line, "read a bar one labelled line too high"]];
    if (hb !== undefined) wr.unshift([hb === c ? ans - line / 2 : ans + line / 2, `read the bar for ${labels[hb]} as reaching the next line, not half-way`]);
    const o = opts(R, ans, wr, String, 5, unit);
    if (!o) return null;
    return { form, stem: `<p>The graph shows the number of ${thing}. Only some of the lines have numbers.</p>${scaleGraph(labels, vals, { max, line, every, ylabel: thing })}<p>How many more ${thing} for <b>${labels[i]}</b> and <b>${labels[j]}</b> together than for <b>${labels[c]}</b>?</p>`, ...o,
      data: { form, vals, i, j, c, line, every },
      explain: `${MSG}<p>The numbers go up by ${line * every} every ${every} lines, so each line is worth ${line * every} ÷ ${every} = <b>${line}</b>${half ? `, and half-way between two lines is ${line / 2}` : ""}.</p><p>${labels[i]}: ${vals[i]}. ${labels[j]}: ${vals[j]}. Together: ${vals[i] + vals[j]}. ${labels[c]}: ${vals[c]}. ${vals[i] + vals[j]} − ${vals[c]} = <b>${ans}</b>.</p>${whyNot(o)}` };
  }
  if (form === "noscale") {
    /* no numbers on the scale at all: one bar is labelled, and the rest follows */
    const u = R.pick([3, 4, 6, 8, 12, 15, 25]), hs = labels.map(() => R.int(1, 9)), t = R.int(0, 4);
    let a = R.int(0, 4); if (a === t) a = (a + 1) % 5; if (hs[t] < 2) hs[t] = R.int(2, 6); if (hs[a] === hs[t]) hs[a] = hs[t] > 5 ? hs[t] - 2 : hs[t] + 2;
    const vals = hs.map(h => h * u), ans = vals[a];
    const o = opts(R, ans, [[hs[a], "counted the lines instead of working out what each line is worth"], [hs[a] * 5, "guessed each line was worth 5"], [hs[a] * 10, "guessed each line was worth 10"],
      [vals[t], `gave ${labels[t]}'s number, the one already written`], [vals[t] + (hs[a] - hs[t]), "added the difference in lines, not in " + thing]], String, 5, u);
    if (!o) return null;
    return { form, stem: `<p>This graph of ${thing} has lost the numbers on its scale. The bar for <b>${labels[t]}</b> is labelled.</p>${scaleGraph(labels, vals, { max: u * 10, line: u, every: 0, tag: [t, String(vals[t])], ylabel: thing })}<p>How many ${thing} for <b>${labels[a]}</b>?</p>`, ...o,
      data: { form, vals, t, a, u },
      explain: `${MSG}<p>${labels[t]}'s bar reaches ${hs[t]} lines and stands for ${vals[t]}, so each line is worth ${vals[t]} ÷ ${hs[t]} = <b>${u}</b>.</p><p>${labels[a]}'s bar reaches ${hs[a]} lines: ${hs[a]} × ${u} = <b>${ans}</b>.</p>${whyNot(o)}` };
  }
  if (form === "missing") {
    /* one bar has been rubbed out: the total gives it back */
    const line = R.pick([5, 10]), every = 2, max = line * R.pick([10, 12]), vals = labels.map(() => line * R.int(1, max / line)), m = R.int(0, 4);
    const others = vals.filter((_, q) => q !== m), sumO = others.reduce((x, y) => x + y, 0), total = sumO + vals[m], ans = vals[m];
    const big = Math.max(...others);
    const o = opts(R, ans, [[sumO, "added up the bars you can see, but didn't take them from the total"], [total, "gave the total"], [ans + big, "left one bar out when adding them up"],
      [ans + line, "read one bar a line too low"], [ans - line, "read one bar a line too high"]], String, 5, line);
    if (!o || ans <= 0) return null;
    return { form, stem: `<p>Altogether <b>${total}</b> ${thing}. The graph shows them, but the bar for <b>${labels[m]}</b> has been rubbed out.</p>${scaleGraph(labels, vals, { max, line, every, gone: m, ylabel: thing })}<p>How many ${thing} for <b>${labels[m]}</b>?</p>`, ...o,
      data: { form, vals, m, total, line },
      explain: `${MSG}<p>Each line is worth ${line}. The bars you can see: ${labels.map((n, q) => q === m ? null : `${n} ${vals[q]}`).filter(Boolean).join(", ")}. Together: ${others.join(" + ")} = ${sumO}.</p><p>The total is ${total}, so ${labels[m]} = ${total} − ${sumO} = <b>${ans}</b>. (The same method as a totals table: total − the numbers you know = the missing number.)</p>${whyNot(o)}` };
  }
  /* a picture graph whose key is 4, 6 or 8, with half and quarter symbols */
  const k = R.pick([4, 6, 8]), steps = k === 6 ? [0, 0.5] : [0, 0.25, 0.5, 0.75], names = R.pick([["Mon", "Tue", "Wed", "Thu"], ["Apples", "Pears", "Plums", "Figs"], ["Lions", "Bears", "Seals", "Owls"]]);
  const rows = names.map(nm => [nm, R.int(1, 7) + R.pick(steps)]);
  const [i, j, c] = R.shuffle([0, 1, 2, 3]).slice(0, 3), A = rows[i][1], Bv = rows[j][1], Cv = rows[c][1];
  if (![A, Bv, Cv].some(x => x % 1)) rows[i][1] = A + steps[steps.length - 1];
  const a = rows[i][1], b = rows[j][1], cc = rows[c][1], ans = (a + b - cc) * k;
  if (ans <= 0 || cc === a || cc === b) return null;
  const whole = x => Math.ceil(x), halfQ = x => x % 1 === 0.25 ? Math.floor(x) + 0.5 : x;
  const wr = [[a + b - cc, "counted the symbols instead of using the key"], [(whole(a) + whole(b) - whole(cc)) * k, "counted a part symbol as a whole one"], [(a + b) * k, `added ${names[i]} and ${names[j]} but didn't take away ${names[c]}`]];
  if (k !== 6) wr.splice(2, 0, [(halfQ(a) + halfQ(b) - halfQ(cc)) * k, "read a quarter symbol as a half"]);
  const o = opts(R, ans, wr, String, 5, k / (k === 6 ? 2 : 4));
  if (!o) return null;
  const sell = names[0] === "Mon" ? ["cakes sold each day", "cakes"] : names[0] === "Apples" ? ["fruit sold at a stall", "fruit"] : ["animals seen at the zoo", "animals"];
  return { form, stem: `<p>The picture graph shows ${sell[0]}.</p>${partGraph(rows, k, `= ${k} ${sell[1]}`)}<p>How many more for <b>${names[i]}</b> and <b>${names[j]}</b> together than for <b>${names[c]}</b>?</p>`, ...o,
    data: { form, k, rows: rows.map(r => r[1]), i, j, c },
    explain: `${MSG}<p>One symbol = ${k}${k === 6 ? `, half a symbol = 3` : `, half = ${k / 2}, a quarter = ${k / 4}`}. ${names[i]}: ${a} × ${k} = ${a * k}. ${names[j]}: ${b} × ${k} = ${b * k}. Together: ${(a + b) * k}. ${names[c]}: ${cc} × ${k} = ${cc * k}. ${(a + b) * k} − ${cc * k} = <b>${ans}</b>.</p>${whyNot(o)}` };
});
const CTX = [["books read", ["Mia", "Tom", "Lily"], ["Term 1", "Term 2", "Term 3"], 2, 14],
  ["dollars raised at a stall", ["Cakes", "Drinks", "Toys"], ["Fri", "Sat", "Sun"], 5, 40],
  ["pets in each class", ["4A", "4B", "4C"], ["Dogs", "Cats", "Fish"], 1, 12],
  ["fruit sold", ["Apples", "Bananas", "Kiwis"], ["Mon", "Tue", "Wed"], 3, 25],
  ["goals scored", ["Hawks", "Owls", "Kites"], ["Game 1", "Game 2", "Game 3"], 1, 9]];
const fillTable = (rows, cols, v, show) => rows.map((r, ri) => [r, ...cols.map((c, ci) => show(ri, ci) ? v[ri][ci] : ""), v[ri].reduce((a, b) => a + b, 0)]);
gen("m-data-2", "data", 2, R => {
  const [thing, rows, cols, lo, hi] = R.pick(CTX);
  const v = rows.map(() => cols.map(() => R.int(lo, hi)));
  const asked = R.int(0, 2), gaps = [R.int(0, 2), R.int(0, 2), R.int(0, 2)];
  const rStar = R.int(0, 2); gaps[rStar] = asked;
  for (let r = 0; r < 3; r++) if (r !== rStar && gaps[r] === asked) gaps[r] = (asked + 1 + R.int(0, 1)) % 3;
  const rowT = v.map(r => r.reduce((a, b) => a + b, 0)), colT = [0, 1, 2].map(c => v.reduce((a, r) => a + r[c], 0));
  const body = fillTable(rows, cols, v, (ri, ci) => gaps[ri] !== ci);
  body.push(["Total", ...colT.map((t, c) => c === asked ? "?" : t), rowT.reduce((a, b) => a + b, 0)]);
  const g = v[rStar][asked], knownC = colT[asked] - g, knownRow = rowT[rStar] - g;
  const other = [0, 1, 2].find(r => r !== rStar);
  const o = opts(R, colT[asked], [[knownC, "left the gap out and added only the numbers shown"], [knownC + rowT[rStar] + knownRow, "added the row total to the numbers instead of taking them away"], [g, "answered with the missing number, not the column total"], [knownC + v[other][gaps[other]], "took the missing number from the wrong row"]]);
  const done = rows.map((r, ri) => [r, ...cols.map((c, ci) => ri === rStar && ci === asked ? `<b>①&nbsp;${v[ri][ci]}</b>` : v[ri][ci]), rowT[ri]]);
  return { form: thing, stem: `<p>The table shows ${thing}. Some numbers are missing.</p>${tbl(["", ...cols, "Total"], body, { lastRow: true })}<p>What is the total for <b>${cols[asked]}</b>?</p>`, ...o, data: { v, gaps, asked },
    explain: ex("data", `<p>${cols[asked]} has one gap, in the ${rows[rStar]} row. That row has only one number missing: ${rowT[rStar]} − ${knownRow} = <b>① ${g}</b>.</p>${tbl(["", ...cols, "Total"], done)}<p>${cols[asked]}: ${v.map(r => r[asked]).join(" + ")} = <b>${colT[asked]}</b>. Check: the row totals (${rowT.join(" + ")}) and the column totals (${colT.join(" + ")}) both make the same grand total, ${rowT.reduce((a, b) => a + b, 0)}.</p>`, o) };
});
gen("m-data-3", "data", 3, R => {
  if (R.chance(0.6)) {
    const [thing, rows, cols, lo, hi] = R.pick(CTX);
    const v = rows.map(() => cols.map(() => R.int(lo, hi)));
    const rA = R.int(0, 2), cA = R.int(0, 2), cB = (cA + 1 + R.int(0, 1)) % 3;
    const rowT = v.map(r => r.reduce((a, b) => a + b, 0)), colT = [0, 1, 2].map(c => v.reduce((a, r) => a + r[c], 0));
    const hide = (ri, ci) => ri === rA && (ci === cA || ci === cB);
    const body = fillTable(rows, cols, v, (ri, ci) => !hide(ri, ci));
    body.push(["Total", ...colT.map((t, c) => c === cB ? "" : t), ""]);
    const A = v[rA][cA], B = v[rA][cB], restRow = rowT[rA] - A - B;
    const o = opts(R, B, [[A, "answered with the first number found (stopped one step early)"], [A + B, "found the two missing numbers together and stopped"], [rowT[rA] + restRow - A, "added the known number instead of taking it away"], [colT[cA] - A, "took the column total from the wrong column"]]);
    const done = rows.map((r, ri) => [r, ...cols.map((c, ci) => ri === rA && ci === cA ? `<b>①&nbsp;${v[ri][ci]}</b>` : ri === rA && ci === cB ? `<b>②&nbsp;${v[ri][ci]}</b>` : v[ri][ci]), rowT[ri]]);
    return { form: "chain " + thing, stem: `<p>The table shows ${thing}. Some numbers are missing.</p>${tbl(["", ...cols, "Total"], body, { lastRow: true })}<p>What number belongs in the <b>${rows[rA]}</b> row under <b>${cols[cB]}</b>?</p>`, ...o, data: { form: "chain", v, rA, cA, cB },
      explain: ex("data", `<p>The ${rows[rA]} row has two gaps, so start somewhere else. The ${cols[cA]} column has only one: ${colT[cA]} − ${colT[cA] - A} = <b>① ${A}</b>. Now the ${rows[rA]} row has only one gap: ${rowT[rA]} − ${A} − ${restRow} = <b>② ${B}</b>.</p>${tbl(["", ...cols, "Total"], done)}`, o) };
  }
  const k = R.pick([3, 4, 5, 6]), names = R.pick([["Kai", "Rosa", "Ned", "Jo"], ["Oak", "Pine", "Gum", "Elm"]]), what = names[0] === "Kai" ? "shells collected" : "trees planted";
  const rows = names.map(nm => [nm, R.int(2, 7)]);
  const total = rows.reduce((a, r) => a + r[1], 0) * k, i = R.int(0, 3);
  const o = opts(R, rows[i][1] * k, [[rows[i][1], "counted the symbols and forgot to find the key"], [total / rows.length, "shared the total out equally"], [k, "gave the key (one symbol) instead"], [rows[i][1] * (k + 1), "used the wrong key"]]);
  return { form: "missing key", stem: `<p>The picture graph shows ${what}. The key is missing. Altogether ${total} were ${what.split(" ")[1]}.</p>${pictGraph(rows, "= ?")}<p>${what.includes("shells") ? `How many shells did <b>${names[i]}</b> collect?` : `How many <b>${names[i]}</b> trees were planted?`}</p>`, ...o, data: { form: "key", syms: rows.map(r => r[1]), total, i },
    explain: `<p class="method"><b>Method:</b> Work out the key first: total ÷ number of symbols.</p><p>There are ${rows.reduce((a, r) => a + r[1], 0)} symbols for ${total}, so one symbol = ${total} ÷ ${rows.reduce((a, r) => a + r[1], 0)} = ${k}. ${names[i]}: ${rows[i][1]} × ${k} = <b>${rows[i][1] * k}</b>.</p>${whyNot(o)}` };
});
/* Step 4 of graphs (David, Nov 2026: "we are strong on" counting the true statements; "let's go left field"): four kinds of
   data thinking at test level: which graph fits every clue, spot the bar drawn wrongly, a Venn diagram with totals, and who
   improved the most across two graphs with different scales. Everything is drawn from `data`; the check reads it back. */
function miniGraph(labels, vals, max, line) {
  const W = 168, y = v => 104 - v * 92 / max; let g = "";
  for (let v = 0; v <= max + 1e-9; v += line) g += `<line x1="26" x2="${W - 4}" y1="${y(v)}" y2="${y(v)}" stroke="#d3d9e3"/>` + (Math.round(v / line) % 2 === 0 ? `<text x="22" y="${y(v) + 4}" font-size="10" fill="${INK}" text-anchor="end">${v}</text>` : "");
  labels.forEach((n, i) => { const x = 34 + i * 33; g += `<rect x="${x}" y="${y(vals[i])}" width="20" height="${104 - y(vals[i])}" fill="#5c8dd6" stroke="${INK}" stroke-width="1.2" data-v="${vals[i]}"/><text x="${x + 10}" y="118" font-size="11" fill="${INK}" text-anchor="middle">${n}</text>`; });
  g += `<line x1="26" x2="26" y1="${y(max)}" y2="104" stroke="${INK}" stroke-width="1.5"/><line x1="26" x2="${W - 4}" y1="104" y2="104" stroke="${INK}" stroke-width="1.5"/>`;
  return `<svg viewBox="0 0 ${W} 124" style="width:100%;max-width:${W}px;height:auto" role="img" aria-label="a small column graph">${g}</svg>`;
}
const MS4 = `<p class="method"><b>Method:</b> Read the scale first, then check one thing at a time: one clue, one bar, one region, one person.</p>`;
gen("m-data-4", "data", 4, R => {
  const form = R.pick(["match", "wrongbar", "venn", "improve"]);
  if (form === "match") {
    /* which graph fits every clue? */
    const ppl = R.shuffle(["Ana", "Ben", "Caz", "Dom"]), [X, Y, Z, Wn] = ppl, s = R.pick([5, 10]), max = 10 * s;
    const xv = s * 2 * R.int(3, 5), yv = xv / 2, d = s * R.int(1, 2), zv = yv - d;
    if (zv < s) return null;
    const ord = ["Ana", "Ben", "Caz", "Dom"], at = n => ord.indexOf(n);
    const mk = f => { const v = [0, 0, 0, 0]; v[at(X)] = xv; v[at(Y)] = yv; v[at(Z)] = zv; v[at(Wn)] = zv; f && f(v); return v; };
    const thing = R.pick(["points", "goals", "laps", "stickers"]);
    const clues = [["most", X], ["half", Y, X], ["fewer", Z, Y, d], ["same", Wn, Z]];
    const say = c => c[0] === "most" ? `${c[1]} scored the most ${thing}.` : c[0] === "half" ? `${c[1]} scored half as many as ${c[2]}.` : c[0] === "fewer" ? `${c[1]} scored ${c[3]} fewer than ${c[2]}.` : `${c[1]} scored the same as ${c[2]}.`;
    const good = mk(), wrong = [
      [mk(v => { v[at(Z)] = yv + d; v[at(Wn)] = yv + d; }), `${Z} has ${d} MORE than ${Y} there, not fewer`],
      [mk(v => { v[at(X)] = yv; v[at(Y)] = xv; }), `${Y} and ${X} are swapped there: ${Y} has the most`],
      [mk(v => { v[at(Wn)] = zv + s; }), `${Wn} is one line higher than ${Z} there, not the same`],
      [mk(v => { v[at(Y)] = yv + s; }), `${Y} is one line more than half of ${X} there`]];
    const keys = new Set([good.join()].concat(wrong.map(w => w[0].join())));
    if (keys.size !== 5 || wrong.some(w => w[0].some(x => x > max || x <= 0))) return null;
    const o = shuffleOpts(R, miniGraph(ord, good, max, s), wrong.map(([v, why]) => [miniGraph(ord, v, max, s), why]));
    return { form, visual: true, stem: `<p>Four friends played a game. Here is what we know about their ${thing}:</p><ol class="sts">${R.shuffle(clues).map(c => `<li>${say(c)}</li>`).join("")}</ol><p>Which graph shows their ${thing}?</p>`, ...o,
      data: { form, clues, ord },
      explain: `${MS4}<p>Check each graph against every clue, one at a time, and cross out a graph as soon as one clue fails. The graph that fits: ${X} ${xv} (the most), ${Y} ${yv} (half of ${xv}), ${Z} ${zv} (${d} fewer than ${yv}) and ${Wn} ${zv} (the same as ${Z}).</p><p class="why-not"><b>Why not the others?</b> ${Object.entries(o.traps).map(([i, t]) => `<b>${"ABCDE"[i]}</b>: in that graph ${t}.`).join(" ")}</p>` };
  }
  if (form === "wrongbar") {
    /* a table, and a graph drawn from it with one bar wrong */
    const labels = ["Ana", "Ben", "Caz", "Dom", "Eli"], [line, every] = R.pick([[4, 5], [10, 5], [2, 5]]), max = line * every * 2, unit = line / 2;
    const vals = labels.map(() => unit * R.int(2, max / unit - 1));
    const half = R.int(0, 4); vals[half] = line * R.int(1, max / line - 2) + unit;
    let bad = R.int(0, 4); if (bad === half) bad = (bad + 1) % 5;
    for (let k = 0; k < 5; k++) if (k !== half && vals[k] % line) vals[k] -= unit;
    if (vals.some(v => v <= 0)) return null;
    const drawn = vals.slice(); drawn[bad] = vals[bad] + (vals[bad] + line <= max - unit && R.chance(0.5) ? line : vals[bad] - line > 0 ? -line : line);
    const thing = R.pick(["books read", "pancakes eaten", "laps run", "shells found"]);
    const tall = drawn.indexOf(Math.max(...drawn));
    const items = labels.map((n, k) => k === bad ? null : [n, k === half ? `${n}'s bar stops half-way between two lines, which is right for ${vals[k]}` : k === tall ? `${n}'s bar is the tallest, but it does match the table (${vals[k]})` : `${n}'s bar matches the table (${vals[k]})`]).filter(Boolean);
    const o = shuffleOpts(R, labels[bad], items);
    return { form, stem: `<p>Jo wrote down the ${thing} by five friends, then drew a graph. She made <b>one</b> mistake in the graph.</p>${tbl(["Name", ...labels], [[thing, ...vals]])}${scaleGraph(labels, drawn, { max, line, every, ylabel: thing })}<p>Which friend's bar is wrong?</p>`, ...o,
      data: { form, vals, drawn, labels },
      explain: `${MS4}<p>Each line is worth ${line} (the numbers go up by ${line * every} every ${every} lines)${unit !== line ? `, so half-way between two lines is ${unit}` : ""}. Check each bar against the table: ${labels.map((n, k) => `${n} ${drawn[k]}${drawn[k] === vals[k] ? " ✓" : ` ✗ (should be ${vals[k]})`}`).join(", ")}. So <b>${labels[bad]}</b>'s bar is wrong.</p>${whyNot(o)}` };
  }
  if (form === "venn") {
    /* a Venn diagram with totals */
    const [A, Bn, who] = R.pick([["have a dog", "have a cat", "children in a class"], ["learn piano", "learn guitar", "children in a music club"], ["like apples", "like bananas", "people asked"], ["can swim", "can ride a bike", "children in Year 4"]]);
    const N = R.int(24, 36), a = R.int(8, 16), b = R.int(6, 14), c = R.int(2, Math.min(a, b) - 2), none = N - (a + b - c);
    if (none < 2) return null;
    const ask = R.pick(["neither", "only"]), ans = ask === "neither" ? none : a - c;
    const wr = ask === "neither" ? [[N - a - b, `took away ${a} and ${b} but the ${c} in the middle were taken away twice`], [a + b - c, "worked out how many are in at least one circle, not outside both"], [N - a - b - c, "took the middle away a third time"], [N - a, `took away only the ${A.replace(/^(\w+) /, "")} group`]]
      : [[a, `gave the whole left circle, including the ${c} in both`], [c, "gave the middle (both)"], [b - c, "gave the other circle's only part"], [a + c, "added the middle instead of taking it away"]];
    const o = opts(R, ans, wr);
    if (!o) return null;
    const L = A.charAt(0).toUpperCase() + A.slice(1), Rr = Bn.charAt(0).toUpperCase() + Bn.slice(1);
    let g = `<rect x="6" y="6" width="348" height="214" rx="10" fill="#f8f9fb" stroke="${INK}" stroke-width="2"/>` + T(16, 26, `${N} ${who}`, 'font-weight="700"');
    g += `<rect x="6" y="6" width="348" height="214" rx="10" fill="none"/><circle cx="140" cy="140" r="66" fill="rgba(92,141,214,.25)" stroke="${INK}" stroke-width="2"/><circle cx="220" cy="140" r="66" fill="rgba(232,163,61,.25)" stroke="${INK}" stroke-width="2"/>`;
    g += T(110, 62, L, 'text-anchor="middle" font-size="13"') + T(250, 62, Rr, 'text-anchor="middle" font-size="13"') + T(180, 146, String(c), 'text-anchor="middle" font-weight="700"');
    g += ask === "neither" ? T(322, 206, "?", 'text-anchor="middle" font-size="20" font-weight="700"') : T(112, 146, "?", 'text-anchor="middle" font-size="20" font-weight="700"');
    const pic = svg(360, 226, g, `a Venn diagram: ${N} ${who}, ${c} in both circles`);
    return { form, stem: `<p>There are ${N} ${who}. ${a} ${A}, ${b} ${Bn}, and ${c} of them do both (the middle of the diagram).</p>${pic}<p>${ask === "neither" ? `How many ${who.split(" ")[0]} are outside both circles (neither)?` : `How many ${A} but NOT ${Bn.replace(/^(have|learn|like|can) /, "")}?`}</p>`, ...o,
      data: { form, N, a, b, c, ask },
      explain: `${MS4}<p>The ${c} in the middle are counted in BOTH groups. ${L} only: ${a} − ${c} = ${a - c}. ${Rr} only: ${b} − ${c} = ${b - c}. In at least one circle: ${a - c} + ${c} + ${b - c} = ${a + b - c}.</p><p>${ask === "neither" ? `Neither: ${N} − ${a + b - c} = <b>${none}</b>.` : `So <b>${a - c}</b> ${A} but not the other.`}</p>${whyNot(o)}` };
  }
  /* who improved the most? two graphs, two scales */
  const labels = ["Ana", "Ben", "Caz", "Dom", "Eli"], thing = R.pick(["spelling score", "laps swum", "pages read", "push-ups"]);
  let L1, L2, imp, best, tallNow, tallThen, looksBest, found = false;
  for (let tries = 0; tries < 400 && !found; tries++) {
    L1 = labels.map(() => 2 * R.int(2, 9)); L2 = labels.map((_, k) => 5 * R.int(Math.ceil(L1[k] / 5), 10));
    imp = L2.map((v, k) => v - L1[k]); best = imp.indexOf(Math.max(...imp));
    tallNow = L2.indexOf(Math.max(...L2)); tallThen = L1.indexOf(Math.max(...L1));
    const looks = L2.map((v, k) => v / 50 - L1[k] / 20); looksBest = looks.indexOf(Math.max(...looks));
    found = imp.filter(x => x === imp[best]).length === 1 && L2.filter(x => x === L2[tallNow]).length === 1 && tallNow !== best && looksBest !== best;
  }
  if (!found) return null;
  const items = labels.map((n, k) => k === best ? null : [n, k === tallNow ? `${n} has the tallest bar this week, but improved by only ${imp[k]}` : k === looksBest ? `${n}'s bar looks like it grew the most, but the two graphs have different scales: only ${imp[k]} more` : k === tallThen ? `${n} was the best last week, and improved by ${imp[k]}` : `${n} improved by ${imp[k]}`]).filter(Boolean);
  const o = shuffleOpts(R, labels[best], items);
  return { form, stem: `<p>The graphs show each friend's ${thing} last week and this week. Look carefully at the scales.</p><div class="figrow">${scaleGraph(labels, L1, { max: 20, line: 2, every: 5, ylabel: "last week" })}${scaleGraph(labels, L2, { max: 50, line: 5, every: 2, ylabel: "this week" })}</div><p>Who improved by the most?</p>`, ...o,
    data: { form, L1, L2, labels },
    explain: `${MS4}<p>The two graphs have different scales: last week each line is 2, this week each line is 5. Read both numbers for each friend, then take away: ${labels.map((n, k) => `${n} ${L2[k]} − ${L1[k]} = ${imp[k]}`).join(", ")}. The biggest jump is <b>${labels[best]}</b>'s (${imp[best]}).</p>${whyNot(o)}` };
});

/* ---------- Time and timetables ---------- */
gen("m-time-1", "time", 1, R => {
  if (R.chance(0.55)) {
    const h1 = R.int(7, 10), m1 = R.pick([35, 40, 45, 50, 55]), h2 = h1 + R.int(1, 2), m2 = R.pick([5, 10, 15, 20, 25].filter(m => m < m1));
    const a = h1 * 60 + m1, b = h2 * 60 + m2, d = b - a;
    const what = R.pick(["The swimming carnival", "The bus trip", "The school play"]);
    const o = opts(R, d, [[(h2 * 100 + m2) - (h1 * 100 + m1), "treated an hour as 100 minutes (took the times away like ordinary numbers)"], [(h2 - h1) * 60 + (m1 - m2), "took the smaller minutes from the larger ones"], [(60 - m1) + m2, "forgot the whole hours in between"], [(h2 - h1) * 60, "counted only whole hours"]], v => v + " minutes", 5, 5);
    return { form: "two times", stem: `<p>${what} started at ${clock(a)} and finished at ${clock(b)}.</p><p>How long did it last?</p>`, ...o, data: { a, b },
      explain: ex("time", `<p>${clock(a)} → ${clock((h1 + 1) * 60)} is ${60 - m1} minutes. ${h2 - h1 - 1 ? `Then ${h2 - h1 - 1} whole hour = 60 minutes to ${clock(h2 * 60)}. ` : ""}Then ${m2} minutes to ${clock(b)}. ${60 - m1}${h2 - h1 - 1 ? " + 60" : ""} + ${m2} = <b>${d} minutes</b>.</p>`, o) };
  }
  let t = 8 * 60 + R.pick([30, 40, 45]); const subj = R.shuffle(["music", "maths", "art", "science", "sport", "library"]);
  const blocks = [];
  for (let i = 0; i < 5; i++) { const len = i === 2 ? R.pick([15, 20, 25]) : i === 4 ? R.pick([45, 50, 55]) : R.pick([40, 45, 50, 55, 65, 70]); blocks.push([i === 2 ? "break" : i === 4 ? "lunch" : subj[i], t, t + len]); t += len; }
  const d = (blocks[2][2] - blocks[2][1]) + (blocks[4][2] - blocks[4][1]);
  const hund = x => Math.floor(x / 60) * 100 + x % 60;
  const wrongHund = (hund(blocks[2][2]) - hund(blocks[2][1])) + (hund(blocks[4][2]) - hund(blocks[4][1]));
  const o = opts(R, d, [[wrongHund, "treated an hour as 100 minutes"], [blocks[4][2] - blocks[2][1], "counted from the start of break to the end of lunch, including the lesson between"], [blocks[4][2] - blocks[4][1], "counted lunch only"], [d + 10, "a slip counting on across the hour"]], v => v + " minutes", 5, 5);
  const W = 520, x = i => 20 + i * 96;
  let g = ""; blocks.forEach((b, i) => { g += `<rect x="${x(i)}" y="40" width="96" height="56" fill="${i === 2 || i === 4 ? "#c4cad6" : "#fff"}" stroke="${INK}" stroke-width="2"/>` + T(x(i) + 48, 73, b[0], 'text-anchor="middle"') + T(x(i), 30, clock(b[1]).replace(" ", ""), 'text-anchor="middle" font-size="12"'); });
  g += T(x(5), 30, clock(blocks[4][2]).replace(" ", ""), 'text-anchor="middle" font-size="12"');
  return { form: "timetable strip", stem: `<p>Here is part of a school day.</p>${svg(W, 104, g, "a timetable strip")}<p>How many minutes are spent on break and lunch altogether?</p>`, ...o, data: { blocks },
    explain: ex("time", `<p>Break: ${clock(blocks[2][1])} to ${clock(blocks[2][2])} = ${blocks[2][2] - blocks[2][1]} minutes. Lunch: ${clock(blocks[4][1])} to ${clock(blocks[4][2])} = ${blocks[4][2] - blocks[4][1]} minutes. Total <b>${d} minutes</b>.</p>`, o) };
});
gen("m-time-2", "time", 2, R => {
  const start = R.int(14, 46) * 15 + R.pick([0, 5]);
  let M; do { M = R.int(13, 59) * 10 + R.pick([0, 5]); } while (M % 60 === 0 || M % 100 >= 60 || Math.floor(M / 100) * 60 + M % 100 === M);
  const end = start + M, h = Math.floor(M / 60), mm = M % 60;
  const what = R.pick(["A long car trip", "A bushwalk", "A cooking class", "A sleepover movie marathon"]);
  const o = opts(R, end, [[start + Math.floor(M / 100) * 60 + M % 100, `read ${M} minutes as ${Math.floor(M / 100)} h ${M % 100} min`], [end >= 720 ? end - 720 : end + 720, "got am and pm mixed up"], [end - 60, "counted one hour too few"], [end + 60, "counted one hour too many"]], clock, 5, 5);
  return { form: "add minutes", stem: `<p>${what} starts at ${clock(start)} and lasts <b>${M} minutes</b>.</p><p>At what time does it finish?</p>`, ...o, data: { start, M },
    explain: ex("time", `<p>${M} minutes = ${h} hours and ${mm} minutes (${h} × 60 = ${h * 60}, ${M} − ${h * 60} = ${mm}). ${clock(start)} + ${h} h = ${clock(start + h * 60)}, then + ${mm} min = <b>${clock(end)}</b>.</p>`, o) };
});
gen("m-time-3", "time", 3, R => {
  const stops = ["Park Rd", "Mill St", "Town Hall", "Beach"], gap = [R.pick([8, 10, 12]), R.pick([12, 15, 18]), R.pick([9, 11, 14])];
  const first = 7 * 60 + R.pick([0, 5, 10, 15]), every = R.pick([20, 25, 30]);
  const buses = [0, 1, 2, 3].map(k => { let t = first + k * every; return stops.map((s, i) => i ? (t += gap[i - 1]) : t); });
  const body = stops.map((s, i) => [s, ...buses.map(b => clock(b[i]).replace(" am", ""))]);
  const arr = buses[1][1] + R.int(1, every - 2), name = R.pick(BOYS);
  const nb = buses.findIndex(b => b[1] >= arr), bus = buses[nb];
  const form = R.pick(["arrive", "wait"]);
  if (form === "arrive") {
    const o = opts(R, bus[3], [[buses[nb - 1][3], "chose the bus that had already left Mill St"], [bus[2], "read the Town Hall row instead of the Beach row"], [nb + 1 < 4 ? buses[nb + 1][3] : bus[3] + every, "waited for the bus after the next one"], [arr + gap[1] + gap[2], "added the travel time to the moment he reached the stop"]], clock, 5, 1);
    return { form, stem: `<p>The timetable shows morning buses (all times am).</p>${tbl(["Stop", "Bus 1", "Bus 2", "Bus 3", "Bus 4"], body)}<p>${name} reaches the Mill St stop at ${clock(arr)} and catches the next bus. When does he get to the Beach?</p>`, ...o, data: { buses, arr, form },
      explain: ex("time", `<p>Buses leave Mill St at ${buses.map(b => clock(b[1])).join(", ")}. The ${clock(buses[nb - 1][1])} bus has already gone at ${clock(arr)}, so he catches the ${clock(bus[1])} bus. Go down that column to the Beach row: <b>${clock(bus[3])}</b>.</p>`, o) };
  }
  const w = bus[1] - arr;
  const o = opts(R, w, [[bus[3] - arr, "measured to when the bus reaches the Beach, not when it comes"], [arr - buses[nb - 1][1], "measured back to the bus that had already gone"], [every, "gave the time between buses"], [bus[2] - arr, "used the Town Hall row"]], v => v + " minutes", 5, 1);
  return { form, stem: `<p>The timetable shows morning buses (all times am).</p>${tbl(["Stop", "Bus 1", "Bus 2", "Bus 3", "Bus 4"], body)}<p>${name} reaches the Mill St stop at ${clock(arr)}. How long must he wait for the next bus?</p>`, ...o, data: { buses, arr, form },
    explain: ex("time", `<p>Buses leave Mill St at ${buses.map(b => clock(b[1])).join(", ")}. After ${clock(arr)} the next one is at ${clock(bus[1])}. ${clock(arr)} → ${clock(bus[1])} = <b>${w} minutes</b>.</p>`, o) };
});
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MONTHS = [["January", 31], ["February", 28], ["March", 31], ["April", 30], ["May", 31], ["June", 30], ["July", 31], ["August", 31], ["September", 30], ["October", 31], ["November", 30], ["December", 31]];
gen("m-time-4", "time", 4, R => {
  if (R.chance(0.5)) {
    const d0 = R.int(0, 6); let n; do { n = R.int(18, 75); } while (n % 7 === 0);
    const ans = (d0 + n) % 7;
    const cand = [[(d0 + n - 1) % 7, "counted the starting day as day 1 (one day early)"], [(d0 + n + 1) % 7, "counted one day too many"], [(n) % 7, "counted from Monday instead of the starting day"], [(d0 + n % 7 + 7 - 2) % 7, "a slip in counting on"]];
    const list = [ans]; const traps = {};
    for (const [v, why] of cand) if (!list.includes(v) && list.length < 5) { list.push(v); traps[v] = why; }
    for (let k = 2; list.length < 5; k++) { const v = (ans + k) % 7; if (!list.includes(v)) { list.push(v); traps[v] = "a slip in counting on"; } }
    list.sort((a, b) => a - b);
    const o = { options: list.map(v => DAYS[v]), answer: list.indexOf(ans), traps: Object.fromEntries(list.map((v, i) => [i, traps[v]]).filter(x => x[1])) };
    return { form: "day of week", stem: `<p>Today is <b>${DAYS[d0]}</b>. A parcel will arrive in ${n} days.</p><p>On what day of the week will it arrive?</p>`, ...o, data: { form: "day", d0, n },
      explain: `<p class="method"><b>Method:</b> Jump in whole weeks first: every 7 days is the same day again.</p><p>${n} = ${Math.floor(n / 7)} × 7 + ${n % 7}. After ${Math.floor(n / 7) * 7} days it is ${DAYS[d0]} again; ${n % 7} more days is <b>${DAYS[ans]}</b>.</p>${whyNot(o)}` };
  }
  const m = R.int(2, 11), [mName] = MONTHS[m], [pName, pLen] = MONTHS[m - 1];
  const d = R.int(3, 15); let n; do { n = R.int(d + 3, d + 24); } while (n - d >= pLen);
  const ans = pLen - (n - d), wrongLen = pLen === 31 ? 30 : 31;
  if (ans < 3 || ans > pLen - 2) return null;
  const items = [[ans, null]];
  for (const [v, why] of [[wrongLen - (n - d), `gave ${pName} ${wrongLen} days instead of ${pLen}`], [ans + 1, "counted the starting day as one of the days (one day out)"], [ans - 1, "went back one day too many"], [ans + 2, "a slip counting back"], [ans - 2, "a slip counting back"]])
    if (v >= 1 && v <= 31 && !items.some(x => x[0] === v) && items.length < 5) items.push([v, why]);
  items.sort((a, b) => a[0] - b[0]);
  const o = { options: items.map(x => `${x[0]} ${pName}`), answer: items.findIndex(x => x[1] === null), traps: Object.fromEntries(items.map((x, i) => [i, x[1]]).filter(x => x[1])) };
  return { form: "date before", stem: `<p>A school concert is on <b>${d} ${mName}</b>. Tickets went on sale ${n} days before the concert.</p><p>On what date did tickets go on sale?</p>`, ...o, data: { form: "date", m, d, n },
    explain: `<p class="method"><b>Method:</b> Count back to the end of the month before, then use how many days that month has.</p><p>Going back ${d} days from ${d} ${mName} takes you to ${pLen} ${pName}, the last day of ${pName}. That leaves ${n} − ${d} = ${n - d} more days to go back: ${pLen} − ${n - d} = <b>${ans} ${pName}</b>.</p>${whyNot(o)}` };
});

/* ---------- Scales and measures ---------- */
gen("m-scale-1", "scale", 1, R => {
  if (R.chance(0.5)) {
    const step = R.pick([2, 5, 10, 25]), small = R.pick([2, 4, 5]), big = 4, label = step * small;
    const a = R.pick([0, label * R.int(1, 3)]), b = a + label * big;
    let i; do { i = R.int(1, big * small - 1); } while (i % small === 0);
    const v = a + i * step, lab = a + Math.floor(i / small) * label, extra = i % small;
    const o = opts(R, v, [[lab + extra, `counted each small mark as 1 instead of ${step}`], [Math.round(v / label) * label, "read the nearest label"], [lab + extra * step * 2, "counted each small mark as twice its value"], [lab + extra * 10, "counted each small mark as 10"]], String, 5, step);
    return { form: "number line", stem: `<p>What number is the arrow pointing to?</p>${scaleSvg(a, b, big, small, v)}`, ...o, data: { a, b, big, small, v },
      explain: ex("scale", `<p>Between two labels (${label} apart) there are ${small} spaces, so one small mark = ${label} ÷ ${small} = ${step}. The arrow is ${extra} marks past ${lab}: ${lab} + ${extra} × ${step} = <b>${v}</b>.</p>`, o) };
  }
  const top = R.pick([500, 1000, 2000]), big = top === 500 ? 5 : top === 1000 ? 5 : 4, small = R.pick([2, 4, 5].filter(s => (top / big) % s === 0));
  const per = top / big / small; let i; do { i = R.int(1, big * small - 1); } while (i % small === 0);
  const v = i * per, lab = Math.floor(i / small) * (top / big), extra = i % small;
  const o = opts(R, v, [[lab + extra, `counted each small mark as 1 mL instead of ${per} mL`], [Math.round(v / (top / big)) * (top / big), "read the nearest label"], [lab + extra * 10, "counted each small mark as 10 mL"], [top - v, "found the empty part"]], v => v + " mL", 5, per);
  return { form: "jug", stem: `<p>How much water is in the jug?</p>${jugSvg(top, big, small, v)}`, ...o, data: { top, big, small, v },
    explain: ex("scale", `<p>Labels are ${top / big} mL apart with ${small} spaces between, so one mark = ${top / big} ÷ ${small} = ${per} mL. The water is ${extra} marks above ${lab}: ${lab} + ${extra} × ${per} = <b>${v} mL</b>.</p>`, o) };
});
gen("m-scale-2", "scale", 2, R => {
  const form = R.pick(["g", "mL", "cm"]);
  if (form === "g") {
    const have = R.int(5, 45) * 10 - R.pick([0, 5]), want = 500, need = want - have;
    const o = opts(R, need, [[1000 - have, "used 1 kilogram (1000 g) instead of half a kilogram"], [want - Math.round(have / 10), "mixed up the units (treated the grams as tens)"], [have + want, "added instead of finding the difference"], [100 - have % 100, "only made it up to the next hundred"]], v => v + " g", 5, 5);
    return { form, stem: `<p>A bowl has <b>${have} g</b> of flour in it. A recipe needs <b>half a kilogram</b> of flour.</p><p>How many more grams are needed?</p><p class="note">1 kg = 1000 g</p>`, ...o, data: { form, have },
      explain: ex("scale", `<p>Half a kilogram = 1000 g ÷ 2 = 500 g. 500 − ${have} = <b>${need} g</b>.</p>`, o) };
  }
  if (form === "mL") {
    const L = R.pick([1.5, 2, 2.5]), have = R.int(3, 13) * 50 + R.pick([0, 25]), need = L * 1000 - have;
    const o = opts(R, need, [[1000 - have, "used 1 litre instead of " + L + " litres"], [L * 100 - have > 0 ? L * 100 - have : 0, "used 100 mL in a litre instead of 1000"], [have, "gave the amount already in the bottle"], [need + 500, "a slip changing litres to millilitres"]], v => v + " mL", 5, 25);
    return { form, stem: `<p>A bottle holds <b>${L} litres</b> when full. It has <b>${have} mL</b> of water in it.</p><p>How much more water will fill it?</p><p class="note">1 L = 1000 mL</p>`, ...o, data: { form, L, have },
      explain: ex("scale", `<p>${L} L = ${L * 1000} mL. ${L * 1000} − ${have} = <b>${need} mL</b>.</p>`, o) };
  }
  const m = R.pick([2, 3]), cut = R.int(31, 95), left = m * 100 - cut;
  const o = opts(R, left, [[100 - cut, `used 100 cm for ${m} m`], [m * 100 + cut, "added instead of taking away"], [m * 10 - cut > 0 ? m * 10 - cut : 0, "used 10 cm in a metre"], [cut, "gave the piece cut off"]], v => v + " cm", 5, 1);
  return { form, stem: `<p>A rope is <b>${m} m</b> long. ${R.pick(NAMES)} cuts off <b>${cut} cm</b>.</p><p>How long is the rope now, in centimetres?</p><p class="note">1 m = 100 cm</p>`, ...o, data: { form, m, cut },
    explain: ex("scale", `<p>${m} m = ${m * 100} cm. ${m * 100} − ${cut} = <b>${left} cm</b>.</p>`, o) };
});
gen("m-scale-3", "scale", 3, R => {
  const s1 = R.pick([2, 5]), s2 = s1 === 2 ? R.pick([5, 10]) : R.pick([2, 10]);
  const make = (s) => { const small = 5, label = s * small, a = 0, b = label * 4; let i; do { i = R.int(1, 19); } while (i % small === 0); return { a, b, small, v: i * s, s, label, i }; };
  let A, B; do { A = make(s1); B = make(s2); } while (A.v === B.v);
  const hi = A.v > B.v ? A : B, lo = A.v > B.v ? B : A, d = hi.v - lo.v;
  const wrongA = A.i * s2, wrongB = B.i * s1;
  const o = opts(R, d, [[Math.abs(A.v - wrongB), "read both scales as if they had the same marks"], [hi.v, "gave one reading, not the difference"], [Math.abs(A.i - B.i), "found the difference in marks, not in millilitres"], [hi.v + lo.v, "added the two readings"]], v => v + " mL", 5, 1);
  return { form: "two scales", stem: `<p>Two measuring jugs have been laid on their sides. Their scales are marked differently, in millilitres.</p><p><b>Jug P</b></p>${scaleSvg(A.a, A.b, 4, 5, A.v, "")}<p><b>Jug Q</b></p>${scaleSvg(B.a, B.b, 4, 5, B.v, "")}<p>How much more water is in one jug than in the other?</p>`, ...o, data: { A: [A.label, A.v], B: [B.label, B.v] },
    explain: ex("scale", `<p>P: labels ${A.label} mL apart with 5 spaces, so a mark is ${A.s} mL; it reads ${A.v} mL. Q: labels ${B.label} mL apart, so a mark is ${B.s} mL; it reads ${B.v} mL. ${hi.v} − ${lo.v} = <b>${d} mL</b>.</p>`, o) };
});
gen("m-scale-4", "scale", 4, R => {
  if (R.chance(0.5)) {
    const n = R.pick([4, 5, 6, 8, 10]), top = n * R.pick([50, 100, 150, 200, 250]), k = R.int(1, n - 1), v = top / n * k;
    if (v === top / 2 && R.chance(.5)) return null;
    const o = opts(R, v, [[k * 100, "counted each mark as 100 mL"], [top - v, "gave how much more would fill it"], [top / (n - 1) * k, `counted ${n - 1} spaces instead of ${n}`], [top / 2, "guessed half way"]], v => v + " mL", 5, top / n);
    return { form: "ends only", stem: `<p>This container is marked only at the bottom (0 mL) and the top (${top} mL). The marks between are equally spaced.</p>${jugSvg(top, 1, n, v, "mL", false)}<p>How much liquid is in the container?</p>`, ...o, data: { form: "ends", n, top, k },
      explain: ex("scale", `<p>There are ${n} equal spaces from 0 to ${top} mL, so each space is ${top} ÷ ${n} = ${top / n} mL. The liquid reaches ${k} spaces: ${k} × ${top / n} = <b>${v} mL</b>.</p>`, o) };
  }
  const per = R.pick([2, 5, 10, 20]), a = R.int(1, 4) + R.pick([0, 0.5]), b = a + R.int(3, 8) + R.pick([0, 0.5]), cm = b - a, km = cm * per;
  if (!Number.isInteger(km)) return null;
  let g = `<line x1="20" x2="460" y1="70" y2="70" stroke="${INK}" stroke-width="2"/>`;
  const px = t => 20 + t * 40;
  for (let i = 0; i <= 110; i++) { const t = i / 10; if (px(t) > 460) break; g += `<line x1="${px(t)}" x2="${px(t)}" y1="70" y2="${i % 10 === 0 ? 86 : i % 5 === 0 ? 81 : 76}" stroke="${INK}" stroke-width="${i % 10 === 0 ? 1.6 : 0.8}"/>`; if (i % 10 === 0) g += T(px(t), 102, t, 'text-anchor="middle" font-size="12"'); }
  g += `<circle cx="${px(a)}" cy="40" r="6" fill="#d9480f" stroke="${INK}"/>` + T(px(a), 28, "Camp", 'text-anchor="middle"') + `<circle cx="${px(b)}" cy="40" r="6" fill="#2b8a3e" stroke="${INK}"/>` + T(px(b), 28, "Lake", 'text-anchor="middle"') + `<line x1="${px(a)}" x2="${px(b)}" y1="40" y2="40" stroke="${INK}" stroke-dasharray="4 3"/>` + T(468, 84, "cm", 'font-size="12"');
  const o = opts(R, km, [[b * per, "read the Lake's position on the ruler and forgot the Camp is not at 0"], [cm, "found the distance on the map but forgot to use the scale"], [(cm * 10) * per / 10 + per, "a slip reading the millimetre marks"], [a * per + b * per, "added the two positions"]], v => v + " km", 5, per / 2);
  return { form: "map scale", stem: `<p>A ruler is laid on a map. On this map <b>1 cm stands for ${per} km</b>.</p>${svg(480, 112, g, "a ruler under two places on a map")}<p>How far is it, in real life, from the Camp to the Lake in a straight line?</p>`, ...o, data: { form: "map", a, b, per },
    explain: ex("scale", `<p>Camp is at ${a} cm and the Lake at ${b} cm, so on the map they are ${b} − ${a} = ${cm} cm apart. Each cm is ${per} km: ${cm} × ${per} = <b>${km} km</b>.</p>`, o) };
});

/* ---------- Working backwards ---------- */
gen("m-back-1", "back", 1, R => {
  const form = R.pick(["plus", "times", "bus"]);
  if (form === "plus") {
    const a = R.int(12, 48), x = R.int(5, 39), c = R.int(4, 19), b = a + x + c;
    const o = opts(R, x, [[b - c, "gave the answer to the right-hand side"], [b - a, `left out the − ${c}`], [b - c + a, `added ${a} instead of taking it away`], [x + 2 * c, "a slip balancing the two sides"]]);
    return { form, stem: `<p>What number goes in the box?</p><p class="big">${a} + ☐ = ${b} − ${c}</p>`, ...o, data: { form, a, b, c },
      explain: `<p class="method"><b>Method:</b> The = sign means both sides are the same. Work out the side you can, then undo.</p><p>${b} − ${c} = ${b - c}. So ${a} + ☐ = ${b - c}, and ☐ = ${b - c} − ${a} = <b>${x}</b>.</p>${whyNot(o)}` };
  }
  if (form === "times") {
    const a = R.int(3, 9), x = R.int(3, 12), c = R.int(3, 20), b = a * x - c;
    if (b <= 0) return null;
    const o = opts(R, x, [[b + c, "gave the answer to the right-hand side"], [b + c - a, `took ${a} away instead of dividing by it`], [(b + c) * a, `multiplied by ${a} instead of dividing`], [x + 1, "a slip in the times table"]]);
    return { form, stem: `<p>What number goes in the box?</p><p class="big">☐ × ${a} = ${b} + ${c}</p>`, ...o, data: { form, a, b, c },
      explain: `<p class="method"><b>Method:</b> The = sign means both sides are the same. Work out the side you can, then undo.</p><p>${b} + ${c} = ${b + c}. ☐ × ${a} = ${b + c}, so ☐ = ${b + c} ÷ ${a} = <b>${x}</b>.</p>${whyNot(o)}` };
  }
  const start = R.int(30, 80), on = R.int(6, 25), off = R.int(on + 3, on + 30), end = start - off + on;
  const what = R.pick([["people on a train", "got off", "got on", "station"], ["books in a book box", "were borrowed", "were returned", "lunchtime"], ["birds on a fence", "flew away", "landed", "noise"]]);
  const o = opts(R, off, [[start - end, `forgot the ${on} that ${what[2]}`], [start - end - on, `took the ${on} away instead of adding them back`], [on, `gave the number that ${what[2]}`], [end - on, "gave the number before the last change"]]);
  return { form, stem: `<p>There were ${start} ${what[0]}. Some ${what[1]} and ${on} ${what[2]}. Then there were ${end}.</p><p>How many ${what[1]}?</p>`, ...o, data: { form, start, on, end },
    explain: `<p class="method"><b>Method:</b> ${M("back")}</p><p>Undo the last step: before the ${on} ${what[2]} there were ${end} − ${on} = ${end - on}. So the number that ${what[1]} is ${start} − ${end - on} = <b>${off}</b>.</p>${whyNot(o)}` };
});
gen("m-back-2", "back", 2, R => {
  const x = R.int(4, 25), a = R.int(2, 6), plus = R.chance(.5), b = R.int(3, 20);
  const out = plus ? a * x + b : a * x - b;
  if (out <= 0) return null;
  const story = R.chance(.5);
  const wrongOrder = plus ? out / a - b : out / a + b;
  const o = opts(R, x, [[wrongOrder, "undid the steps in the wrong order"], [plus ? out - b : out + b, "undid only the last step"], [a * out + (plus ? b : -b), "went forwards through the machine instead of backwards"], [Math.round(out / a), "undid only the first step"]]);
  const steps = `× ${a}, then ${plus ? "+" : "−"} ${b}`;
  const stem = story ? `<p>${R.pick(GIRLS)} thinks of a number. She multiplies it by ${a}, then ${plus ? "adds" : "takes away"} ${b}. Her answer is ${out}.</p><p>What number did she think of?</p>`
    : `<p>A number goes into this machine.</p><p class="big">☐ → × ${a} → ${plus ? "+" : "−"} ${b} → ${out}</p><p>What number went in?</p>`;
  return { form: story ? "story" : "machine", stem, ...o, data: { x, a, b, plus, out },
    explain: ex("back", `<p>The machine did ${steps}. Undo from the end: ${out} ${plus ? "−" : "+"} ${b} = ${plus ? out - b : out + b}, then ÷ ${a} = <b>${x}</b>. Check: ${x} × ${a} = ${a * x}, ${plus ? "+" : "−"} ${b} = ${out}. ✓</p>`, o) };
});
gen("m-back-3", "back", 3, R => {
  if (R.chance(0.5)) {
    const small = R.int(8, 60), D = R.int(4, 30), big = small + D, S = small + big, askBig = R.chance(.6);
    const ans = askBig ? big : small;
    const o = opts(R, ans, [[S / 2, "just halved the total"], [askBig ? small : big, `gave the ${askBig ? "smaller" : "larger"} number`], [S - D, "took the difference away but forgot to halve"], [S + D, "added the difference but forgot to halve"]], String, 5, 1);
    const ctx = R.pick([["Two brothers have", "marbles"], ["Two classes collected", "cans"], ["Two jars hold", "jellybeans"]]);
    return { form: "sum and difference", stem: `<p>${ctx[0]} ${S} ${ctx[1]} altogether. One has ${D} more than the other.</p><p>How many does the one with <b>${askBig ? "more" : "fewer"}</b> have?</p>`, ...o, data: { form: "sd", S, D, askBig },
      explain: ex("back", `<p>Take the extra ${D} away: ${S} − ${D} = ${S - D}. Now both are equal: ${S - D} ÷ 2 = ${small} (the smaller). The larger is ${small} + ${D} = ${big}. So the answer is <b>${ans}</b>.</p>`, o) };
  }
  const A = R.int(3, 20), B = R.int(3, 20), C = R.int(3, 20);
  if (new Set([A, B, C]).size < 3) return null;
  const p = A + B, q = B + C, r = A + C, tot = A + B + C, items = R.pick([["box", "bag", "tin"], ["cat", "dog", "rabbit"]]);
  const ask = R.int(0, 2), ans = [A, B, C][ask];
  const o = opts(R, ans, [[p + q + r, "added the three weighings and stopped (each thing was counted twice)"], [tot, "gave all three together"], [[p, q, r][ask === 1 ? 0 : ask === 2 ? 1 : 0] / 2, "halved one weighing"], [tot - [A, B, C][ask], "gave the other two together"]], v => v + " kg", 5, 1);
  return { form: "weighed in pairs", stem: `<p>A ${items[0]} and a ${items[1]} together weigh ${p} kg. The ${items[1]} and a ${items[2]} together weigh ${q} kg. The ${items[0]} and the ${items[2]} together weigh ${r} kg.</p><p>How much does the <b>${items[ask]}</b> weigh?</p>`, ...o, data: { form: "pairs", p, q, r, ask },
    explain: ex("back", `<p>Add the three weighings: ${p} + ${q} + ${r} = ${p + q + r}. Each thing was weighed twice, so all three together weigh ${p + q + r} ÷ 2 = ${tot} kg. The ${items[ask]} = ${tot} − (the other two, ${tot - ans}) = <b>${ans} kg</b>.</p>`, o) };
});
gen("m-back-4", "back", 4, R => {
  if (R.chance(0.5)) {
    const order = R.chance(.5), name = R.pick(GIRLS), E = R.int(5, 30), a = R.int(3, 15);
    let X, stem, ow, why;
    if (order) { X = 2 * E + a; stem = `${name} had some money. She spent $${a} on a drink, then spent half of what was left on a book. She had $${E} left.`; ow = 2 * (E + a); }
    else { X = 2 * (E + a); stem = `${name} had some money. She spent half of it on a book, then spent $${a} on a drink. She had $${E} left.`; ow = 2 * E + a; }
    const o = opts(R, X, [[ow, "undid the steps in the wrong order"], [E + a, "forgot to undo the half"], [2 * E, `forgot the $${a}`], [E + a + 2 * E, "a slip undoing the steps"]], v => "$" + v);
    return { form: "spending story", stem: `<p>${stem}</p><p>How much money did she have at the start?</p>`, ...o, data: { order, E, a },
      explain: ex("back", order ? `<p>Last step: she spent half of what was left and had $${E}, so before the book she had $${E} × 2 = $${2 * E}. First step: before the drink she had $${2 * E} + $${a} = <b>$${X}</b>.</p>` : `<p>Last step: she spent $${a} and had $${E}, so before the drink she had $${E + a}. First step: that was half, so at the start she had $${E + a} × 2 = <b>$${X}</b>.</p>`, o) };
  }
  const names = R.shuffle(NAMES).slice(0, 4), p = R.int(2, 6), q = R.int(2, 6), r = R.int(2, 7), N = R.int(15, 40);
  const C = N - r, B = C + q, A = B + p;
  const o = opts(R, A, [[N + r + q + p, "added every difference, even where the person is younger"], [N - r - q + p, "went the wrong way at one step"], [N + r - q + p, "went the wrong way at one step"], [B, `gave ${names[1]}'s age, one step early`]], v => v + " years");
  return { form: "age chain", stem: `<p>${names[0]} is ${p} years older than ${names[1]}. ${names[2]} is ${q} years younger than ${names[1]}. ${names[3]} is ${r} years older than ${names[2]}. ${names[3]} is ${N}.</p><p>How old is ${names[0]}?</p>`, ...o, data: { p, q, r, N },
    explain: ex("back", `<p>Start with the age you know and walk along the chain. ${names[3]} is ${N}, and ${r} years older than ${names[2]}, so ${names[2]} is ${N} − ${r} = ${C}. ${names[2]} is ${q} years younger than ${names[1]}, so ${names[1]} is ${C} + ${q} = ${B}. ${names[0]} is ${p} older: ${B} + ${p} = <b>${A}</b>.</p>`, o) };
});

/* ---------- Shape, area and space ---------- */
const lShape = (W, H, w, h, labels, scale = 18) => {
  /* an L: a W × H rectangle with a w × h corner cut from the top right. labels: which sides to label */
  const s = scale, X = x => 40 + x * s, Y = y => 30 + y * s;
  const pts = [[0, 0], [W - w, 0], [W - w, h], [W, h], [W, H], [0, H]];
  let g = `<path d="M${pts.map(p => X(p[0]) + " " + Y(p[1])).join("L")}Z" fill="#e6eefb" stroke="${INK}" stroke-width="2.5"/>`;
  const L = { top: [(W - w) / 2, -0.6, W - w], step: [W - w + 0.3, h / 2 + 0.2, h, "start"], ledge: [W - w / 2, h - 0.6, w], right: [W + 0.3, (h + H) / 2 + 0.2, H - h, "start"], bottom: [W / 2, H + 1.1, W], left: [-0.3, H / 2 + 0.2, H, "end"] };
  for (const k of labels) { const [x, y, v, a] = L[k]; g += T(X(x), Y(y), v + " cm", `text-anchor="${a || "middle"}"`); }
  return svg(X(W) + 70, Y(H) + 34, g, "an L-shaped figure with some sides labelled") + `<p class="note">Not drawn to scale. All corners are right angles.</p>`;
};
gen("m-shape-1", "shape", 1, R => {
  const W = R.int(6, 14), H = R.int(5, 12), w = R.int(2, W - 3), h = R.int(2, H - 3);
  const labels = ["bottom", "left", "ledge", "step"];
  const per = 2 * (W + H), shown = W + H + w + h;
  const o = opts(R, per, [[shown, "added only the sides with numbers"], [W * H - w * h, "found the area, not the perimeter"], [per - (H - h), "missed one of the two unlabelled sides"], [W * H, "found the area of the whole rectangle"]], v => v + " cm");
  return { form: "L-shape", stem: `<p>What is the perimeter of this shape?</p>${lShape(W, H, w, h, labels)}`, ...o, data: { W, H, w, h },
    explain: ex("shape", `<p>The two missing sides: the top is ${W} − ${w} = ${W - w} cm, and the right side is ${H} − ${h} = ${H - h} cm. All the way round: ${W - w} + ${h} + ${w} + ${H - h} + ${W} + ${H} = <b>${per} cm</b>. (Shortcut: the horizontal sides make ${W} twice and the vertical sides ${H} twice.)</p>`, o) };
});
gen("m-shape-2", "shape", 2, R => {
  const W = R.int(6, 12), H = R.int(5, 10), w = R.int(2, W - 3), h = R.int(2, H - 3);
  const area = W * H - w * h;
  const o = opts(R, area, [[2 * (W + H), "found the perimeter"], [W * H, "forgot to take away the missing corner"], [W * H + w * h, "added the corner instead of taking it away"], [W * (H - h) + (W - w) * H, "split it into two rectangles that overlap and counted the overlap twice"]], v => v + " cm²");
  return { form: "L-shape area", stem: `<p>What is the area of this shape?</p>${lShape(W, H, w, h, ["bottom", "left", "ledge", "step", "top", "right"])}`, ...o, data: { W, H, w, h },
    explain: ex("shape", `<p>Think of the whole ${W} × ${H} rectangle (${W * H} cm²) with a ${w} × ${h} corner missing (${w * h} cm²). ${W * H} − ${w * h} = <b>${area} cm²</b>. Or split it: ${W - w} × ${h} + ${W} × ${H - h} = ${(W - w) * h} + ${W * (H - h)} = ${area}.</p>`, o) };
});
gen("m-shape-3", "shape", 3, R => {
  const [r, c] = R.pick([[2, 3], [3, 3], [2, 4], [3, 4]]), hs = [...Array(r * c)].map(() => R.int(1, 4));
  const mx = Math.max(...hs), tot = hs.reduce((a, b) => a + b, 0);
  if (tot === r * c * mx) return null;
  const form = R.pick(["more", "count"]);
  let g = ""; const s = 46;
  hs.forEach((v, i) => { const x = 10 + (i % c) * s, y = 10 + Math.floor(i / c) * s; g += `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="#eef3fb" stroke="${INK}" stroke-width="2"/>` + T(x + s / 2, y + s / 2 + 6, v, 'text-anchor="middle" font-size="20" font-weight="700"'); });
  const pic = svg(20 + c * s, 20 + r * s, g, "a plan of a cube model with the number of cubes in each stack");
  if (form === "count") {
    const o = opts(R, tot, [[r * c, "counted the squares on the plan, not the cubes"], [mx * r * c, "used the tallest stack for every square"], [hs.filter(x => x === mx).length * mx, "counted only the tallest stacks"], [tot - hs[0], "missed a stack"]]);
    return { form, stem: `<p>This plan shows a model made of cubes, seen from above. The number in each square is how many cubes are stacked there.</p>${pic}<p>How many cubes are in the model?</p>`, ...o, data: { hs, form },
      explain: ex("shape", `<p>Add the stacks row by row: ${hs.join(" + ")} = <b>${tot}</b>.</p>`, o) };
  }
  const need = r * c * mx - tot;
  const o = opts(R, need, [[r * c * mx, "gave the number of cubes in the finished box"], [tot, "gave the cubes already there"], [r * c * mx - r * c, "took away one cube for each square instead of the cubes there"], [hs.filter(x => x < mx).length, "counted the short stacks, not the cubes they need"]]);
  return { form, stem: `<p>This plan shows a model made of cubes, seen from above. The number in each square is how many cubes are stacked there.</p>${pic}<p>How many more cubes are needed to make it into a solid box ${mx} cubes tall, with the same base?</p>`, ...o, data: { hs, form },
    explain: ex("shape", `<p>The finished box: ${r} × ${c} squares, ${mx} tall = ${r * c * mx} cubes. Already there: ${hs.join(" + ")} = ${tot}. Needed: ${r * c * mx} − ${tot} = <b>${need}</b>.</p>`, o) };
});
gen("m-shape-4", "shape", 4, R => {
  if (R.chance(0.55)) {
    const s = R.pick([2, 3, 4, 5]), L = s * R.int(3, 8), W = s * R.int(2, 6), posts = 2 * (L + W) / s;
    const o = opts(R, posts, [[posts + 4, "added an extra post at each corner (the corners were already counted)"], [posts + 1, "added one, as if it were a straight line"], [L / s + W / s, "went only half way round"], [L / s + 1 + W / s + 1, "went half way round and added the ends"]]);
    return { form: "fence posts", stem: `<p>A rectangular garden is ${L} m long and ${W} m wide. A fence goes all the way round it with a post at every corner and a post every ${s} m.</p><p>How many posts are there?</p>`, ...o, data: { form: "posts", L, W, s },
      explain: ex("shape", `<p>Perimeter: 2 × (${L} + ${W}) = ${2 * (L + W)} m. Round a closed shape there are as many posts as gaps: ${2 * (L + W)} ÷ ${s} = <b>${posts}</b>.</p>`, o) };
  }
  const a = R.int(3, 9), b = R.int(2, 7), laps = R.int(2, 5), extra = R.int(1, 3), P = 2 * (a + b);
  const sides = [a, b, a, b].slice(0, extra).reduce((x, y) => x + y, 0), ans = laps * P + sides;
  const o = opts(R, ans, [[laps * P, "forgot the extra sides"], [(laps + 1) * P, "counted the extra sides as another full lap"], [laps * (a + b) + sides, "used only half the perimeter for each lap"], [laps * P + extra, "counted the extra sides as 1 m each"]], v => v + " m");
  return { form: "laps", stem: `<p>A path goes round a rectangle that is ${a} m long and ${b} m wide. ${R.pick(BOYS)} starts at a corner and walks along one of the ${a} m sides first. He walks right round the rectangle ${laps} times, then along ${extra} more side${extra > 1 ? "s" : ""}, always in the same direction.</p><p>How far does he walk?</p>`, ...o, data: { form: "laps", a, b, laps, extra },
    explain: ex("shape", `<p>One lap: ${a} + ${b} + ${a} + ${b} = ${P} m. ${laps} laps: ${laps} × ${P} = ${laps * P} m. Then ${extra} more side${extra > 1 ? "s" : ""} starting with a ${a} m side: ${[a, b, a, b].slice(0, extra).join(" + ")} = ${sides} m. Total <b>${ans} m</b>.</p>`, o) };
});

/* ---------- David, Nov 2026 (Silver Cliffs): skills from sample questions he shared, all new questions ---------- */
/* a box folded from a flat sheet with a square cut from each corner: how many centimetre cubes fill it (PT2 Maths Q34's skill) */
gen("m-shape-3b", "shape", 3, R => {
  const c = R.int(1, 4), L = R.int(2 * c + 3, 2 * c + 9), W = R.int(2 * c + 2, Math.min(L - 1, 2 * c + 6));
  if (L === 12 && W === 8 && c === 3) return null;
  const l = L - 2 * c, w = W - 2 * c, form = c % 2 === 0 && R.chance(0.35) ? "half" : "fill";
  const ctx = R.pick([["a sheet of card", "an open box"], ["a sheet of thin tin", "a tray with no lid"], ["a piece of cardboard", "a seed tray with no lid"], ["a stiff sheet of paper", "an open sweets box"]]), who = R.pick(NAMES);
  const vol = l * w * c, ans = form === "half" ? vol / 2 : vol;
  /* the picture: the sheet with dashed corner squares, an arrow, and the folded box (not to scale) */
  const sx = 150, sy = 96, cs = 22;
  let g = `<rect x="20" y="30" width="${sx}" height="${sy}" fill="#f3f0e6" stroke="${INK}" stroke-width="2"/>`;
  for (const [x, y] of [[20, 30], [20 + sx - cs, 30], [20, 30 + sy - cs], [20 + sx - cs, 30 + sy - cs]]) g += `<rect x="${x}" y="${y}" width="${cs}" height="${cs}" fill="#fff" stroke="${INK}" stroke-width="1.5" stroke-dasharray="4 3"/>`;
  g += T(20 + sx / 2, 22, `${L} cm`, 'text-anchor="middle"') + T(178, 30 + sy / 2 + 5, `${W} cm`) + T(20 + cs / 2, 30 + cs / 2 + 5, `${c}`, 'text-anchor="middle" font-size="12"');
  g += `<path d="M232 78 h40" stroke="${INK}" stroke-width="2"/><path d="M272 78 l-9 -5 v10z" fill="${INK}"/>`;
  g += `<path d="M300 60 l30 -22 h90 l-30 22 z" fill="#fff" stroke="${INK}" stroke-width="2"/><path d="M300 60 v50 h90 v-50" fill="#e6e1d3" stroke="${INK}" stroke-width="2"/><path d="M390 110 l30 -22 v-50" fill="#d6cfbd" stroke="${INK}" stroke-width="2"/>`;
  g += T(230, 146, "(not to scale)", 'font-size="12" fill="#666"');
  const pic = svg(440, 156, g, `${ctx[0]} ${L} cm by ${W} cm with a ${c} cm square cut from each corner, folded into ${ctx[1]}`);
  const o = opts(R, ans, [[(L - c) * (W - c) * c / (form === "half" ? 2 : 1), "took the corner square off each side only once; it is cut from BOTH ends"], [L * W * c / (form === "half" ? 2 : 1), "used the whole sheet for the bottom, without taking the corners off"],
    [l * w, "found the bottom of the box only (one layer); forgot how tall it is"], [form === "half" ? vol : L * W - 4 * c * c, form === "half" ? "filled the whole box, not half of it" : "found the card left after cutting: that is an area, not how much the box holds"], [L * W, "used the area of the sheet"]]);
  const stem = `<p>${who} has ${ctx[0]} ${L} cm long and ${W} cm wide. A ${c} cm by ${c} cm square is cut from each corner, and the sides are folded up to make ${ctx[1]}.</p>${pic}<p>${who} fills it with centimetre cubes (each 1 cm by 1 cm by 1 cm)${form === "half" ? ", but only up to <b>half</b> of its height" : ""}.</p><p>How many centimetre cubes ${form === "half" ? "are used" : "does it take to fill it completely"}?</p>`;
  return { form, stem, ...o, data: { L, W, c, form },
    explain: ex("shape", `<p>Cutting a ${c} cm square from both ends of each side: the bottom is ${L} − ${c} − ${c} = ${l} cm long and ${W} − ${c} − ${c} = ${w} cm wide. The sides fold up, so the box is ${c} cm tall.</p><p>One layer of cubes on the bottom: ${l} × ${w} = ${l * w}. There are ${c} layers: ${l * w} × ${c} = ${vol} cubes.${form === "half" ? ` Half the height is ${c / 2} layer${c / 2 > 1 ? "s" : ""}: ${l * w} × ${c / 2} = <b>${ans}</b>.` : ` So <b>${vol}</b> cubes fill it.`}</p>`, o) };
});
/* letter values from word scores: every letter is worth a whole number of at least 1 (PT3 Thinking Q13's skill).
   A puzzle is only used if it can be solved one word at a time, each step having just one possibility. */
const WORDSETS = [
  ["SEE", "TEE", "SEA", "TEA", "EAT", "SAT", "RAT", "ART", "STAR", "RATE", "SEAT", "EASE", "TREE", "TEASE", "STARE", "TEAR", "EAR", "TART", "TREAT", "TASTE", "STATE", "RARE"],
  ["POOL", "LOOP", "POLE", "SOLE", "LOSE", "SLOPE", "POSE", "PEEL", "SEEP", "LOOSE", "SPOOL", "SLEEP", "PEOPLE", "ELOPE", "POLO", "SOLO", "LESS", "LOSS", "SELL", "SPELL", "PEP", "POP"],
  ["MAN", "MEAN", "NAME", "MADE", "AMEN", "DEAN", "MANE", "NEED", "DEED", "ADD", "DAD", "MAD", "MEND", "MEN", "DEN", "END", "AND", "AMEND", "NAMED", "ADDED", "DEMAND", "NANNA"],
  ["BOAT", "BOOT", "BOOST", "OATS", "STAB", "BASS", "BOSS", "TOSS", "SOB", "BAT", "TAB", "SAT", "BATS", "BOATS", "BOOTS", "TOAST", "STOAT", "OBOE", "TOOT", "ABBOT"],
  ["RING", "SING", "GRIN", "RINGS", "GRINS", "SIGN", "SIGNS", "INN", "SIR", "RIGS", "IRIS"],
  ["LIME", "SLIME", "MILE", "SMILE", "MILES", "SEEM", "ISLE", "LIES", "MESS", "MILL", "SILL", "ILL", "SELL", "EEL", "SEE", "MISS", "SLIM", "SEEMS", "SMELL", "MISSILE"]];
const wordScore = (w, v) => [...w].reduce((a, ch) => a + v[ch], 0);
/* one step: a clue word whose unknown letters can only take one set of values (each at least 1) */
function wordStep(word, score, known) {
  const unk = [...new Set([...word].filter(ch => known[ch] === undefined))];
  if (!unk.length) return null;
  const rest = score - [...word].reduce((a, ch) => a + (known[ch] || 0), 0), cnt = unk.map(ch => [...word].filter(x => x === ch).length);
  const sols = []; const rec = (i, left, vals) => { if (sols.length > 1) return; if (i === unk.length) { if (left === 0) sols.push(vals.slice()); return; } for (let v = 1; v * cnt[i] <= left; v++) { vals.push(v); rec(i + 1, left - v * cnt[i], vals); vals.pop(); } };
  rec(0, rest, []);
  return sols.length === 1 ? { unk, vals: sols[0], rest } : null;
}
gen("m-back-4b", "back", 4, R => {
  let set, v, target, shown, steps;
  for (let tries = 0; tries < 120 && !shown; tries++) {
    set = R.pick(WORDSETS); const letters = [...new Set(set.join(""))]; v = {};
    letters.forEach(ch => { v[ch] = R.pick([1, 1, 2, 2, 3, 3, 4]); });
    target = R.pick(set.filter(w => w.length >= 4));
    const pool = R.shuffle(set.filter(w => w !== target && w.length <= 5));
    /* add clue words until the target can be worked out one word at a time */
    const clues = [], known = {}; steps = [];
    const solve = () => { let moved = true; while (moved && [...target].some(ch => known[ch] === undefined)) { moved = false; for (const [w, sc] of clues) { const st = wordStep(w, sc, known); if (st) { st.unk.forEach((ch, i) => { known[ch] = st.vals[i]; }); steps.push([w, sc, st]); moved = true; } } } };
    for (const w of pool) { if (clues.length >= 6 || [...target].every(ch => known[ch] !== undefined)) break; if (![...w].some(ch => target.includes(ch) || clues.some(c => c[0].includes(ch)))) continue; clues.push([w, wordScore(w, v)]); solve(); }
    if ([...target].some(ch => known[ch] === undefined) || steps.length < 3) continue;
    /* keep only the clue words the working uses, in the order given */
    const used = new Set(steps.map(s => s[0])), keep = clues.filter(c => used.has(c[0]));
    if (keep.length < 3 || keep.length > 5) continue;
    shown = keep;
  }
  if (!shown) return null;
  const ans = wordScore(target, v);
  /* traps: another word's score; a repeated letter counted once; letting a letter be 0 */
  const share = shown.slice().sort((a, b) => [...new Set(b[0])].filter(ch => target.includes(ch)).length - [...new Set(a[0])].filter(ch => target.includes(ch)).length)[0];
  const once = [...new Set(target)].reduce((a, ch) => a + v[ch], 0);
  const wrongs = [];
  if (once !== ans) wrongs.push([once, "counted the repeated letter only once"]);
  if (share[1] !== ans) wrongs.push([share[1], `gave the score of ${share[0]}, which only shares some letters`]);
  wrongs.push([ans + 1, "a slip when adding the letter values"], [ans - 1, "used a wrong value for one letter"]);
  const o = opts(R, ans, wrongs);
  const subst = (w, kn) => [...w].map(ch => kn[ch] !== undefined ? kn[ch] : ch).join(" + ");
  const kn = {}; let work = "";
  for (const [w, sc, st] of steps) { work += `<li>${w} scores ${sc}: ${subst(w, kn)} = ${sc}${st.unk.length > 1 || [...w].filter(ch => ch === st.unk[0]).length > 1 ? " and every letter is at least 1" : ""}, so ${st.unk.map((ch, i) => `${ch} = ${st.vals[i]}`).join(" and ")}.</li>`; st.unk.forEach((ch, i) => { kn[ch] = st.vals[i]; }); }
  const ctx = R.pick(["a word game", "a spelling game", "a board game with letter tiles", "a code club puzzle"]);
  return { form: "word scores", stem: `<p>In ${ctx}, every letter has a value. Each value is a whole number, and no letter is worth less than 1. A word scores the total of its letters' values.</p><div class="box">${shown.map(c => `${c[0]} scores ${c[1]}.`).join("<br>")}</div><p>What does <b>${target}</b> score?</p>`, ...o,
    data: { clues: shown, target },
    explain: `<p class="method"><b>Method:</b> Every letter is worth at least 1. Find the word that can only be made <b>one way</b>, then put each value you find into the next word.</p><ol>${work}</ol><p>${target} = ${[...target].map(ch => kn[ch]).join(" + ")} = <b>${ans}</b>.</p>${whyNot(o)}` };
});
})();
