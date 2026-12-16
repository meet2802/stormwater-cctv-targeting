/* Stormwater CCTV targeting engine: demo data generator + matching, scale and ranking logic.
   Demo data only: every pipe record is made up. */
const ENGINE = (() => {
  const NOW = 2026;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const pad = (n, w) => String(n).padStart(w, '0');
  const rng = seed => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /* ---------- demo data ---------- */
  function generate(seed = 20261216) {
    const r = rng(seed);
    const gauss = () => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    const pick = (items, w) => { const t = w.reduce((s, x) => s + x, 0); let x = r() * t; for (let i = 0; i < items.length; i++) { x -= w[i]; if (x <= 0) return items[i]; } return items[items.length - 1]; };
    const poisson = l => { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1; };
    const date = (y, m0, m1) => y + '-' + pad(m0 + Math.floor(r() * (m1 - m0 + 1)), 2) + '-' + pad(1 + Math.floor(r() * 28), 2);

    const subs = [];
    for (let i = 0; i < 40; i++) subs.push({ sc: 'SC' + pad(i + 1, 2), catchment: 'C' + pad(Math.floor(i * 12 / 40) + 1, 2), w: 0.5 + r() });
    const order = subs.map((s, i) => [r(), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    order.slice(0, 28).forEach((i, k) => { subs[i].resurvey = k === 0 ? 2015 : k === 1 ? 2005 : 2005 + Math.floor(r() * 11); });
    [27, 28, 29].forEach(k => { subs[order[k]].pilot = true; });

    const life = { 'Concrete': 100, 'Vitrified clay': 90, 'Brick': 120, 'Fibre cement': 70, 'PVC': 80 };
    const rate = { 225: 520, 300: 640, 375: 760, 450: 900, 525: 1050, 600: 1250, 750: 1600, 900: 2050, 1050: 2500, 1200: 3000, 1500: 3900, 1800: 4800 };
    const gis = [], sheet = [], pipepak = [], t1 = [], cctv = [];
    const N = 6000;
    for (let i = 0; i < N; i++) {
      const s = pick(subs, subs.map(x => x.w));
      const id = 'SWP' + (10001 + i);
      const era = pick([0, 1, 2, 3], [10, 35, 35, 20]);
      const install = [1925, 1950, 1975, 2000][era] + Math.floor(r() * 25);
      const material = era === 0 ? pick(['Brick', 'Vitrified clay', 'Concrete'], [25, 30, 45])
        : era === 1 ? pick(['Concrete', 'Vitrified clay', 'Fibre cement'], [70, 15, 15])
        : era === 2 ? pick(['Concrete', 'Fibre cement', 'PVC'], [80, 10, 10])
        : pick(['Concrete', 'PVC'], [75, 25]);
      const location = pick(['Road reserve', 'Private property', 'Park or reserve'], [64, 22, 14]);
      const culvert = material === 'Concrete' && r() < 0.025;
      let dia = culvert ? 1800 : pick([225, 300, 375, 450, 525, 600, 750, 900, 1050, 1200, 1500], [6, 22, 26, 16, 10, 8, 5, 3.5, 1.8, 1.1, 0.6]);
      if (material === 'PVC' && dia > 450) dia = pick([225, 300, 375], [3, 5, 2]);
      if (material === 'Brick' && dia < 600) dia = pick([600, 750, 900, 1050], [3, 3, 2, 1]);
      const length = clamp(Math.round(Math.exp(Math.log(45) + 0.55 * gauss())), 6, 180);
      const mainRoad = location === 'Road reserve' ? r() < 0.22 : r() < 0.03;
      const flood = r() < (dia >= 900 ? 0.22 : 0.07);
      const L = culvert ? 100 : life[material];
      const e = 0.3 * gauss() + (r() < 0.05 ? 1.3 : 0);
      const cont = y => { const age = y - install; return age < 0 ? null : 1.5 + 2.8 * Math.pow(age / L, 1.5) + e; };
      const obs = (y, bias, sd) => { const c = cont(y); if (c == null) return null; let f = clamp(Math.round(c - bias + sd * gauss()), 1, 5); if (f >= 4 && r() < 0.9) f = 3; if ((f === 1 || f === 3) && r() < 0.35) f = 2; return f; };
      const trueNow = clamp(Math.round(cont(NOW)), 1, 5);
      const unknownP = [0.25, 0.10, 0.04, 0.01][era];
      gis.push({
        asset_id: id, catchment: s.catchment, subcatchment: s.sc, asset_type: culvert ? 'Box culvert' : 'Pipe',
        material, diameter_mm: dia, length_m: length, location, install_year: r() < unknownP ? '' : install,
        main_road: mainRoad ? 'Y' : 'N', flood_route: flood ? 'Y' : 'N',
        requests_5yr: poisson(0.12 + (trueNow >= 4 ? 0.6 : 0) + (flood ? 0.25 : 0) + (mainRoad ? 0.1 : 0))
      });
      // PipePak: 1990s data collection, pit-level
      let pp = null;
      const ppYear = 1995 + Math.floor(r() * 5);
      if (install <= ppYear && !(location === 'Private property' && r() < 0.06) && r() >= 0.02) {
        const f = obs(ppYear, 0.2, 0.5);
        const v = f === 1 ? 8 + Math.floor(r() * 3) : f === 2 ? 5 + Math.floor(r() * 3) : f === 3 ? 3 + Math.floor(r() * 2) : f === 4 ? 2 : Math.floor(r() * 2);
        pp = { asset_id: id, inspection_year: ppYear, condition_0to10: v };
        pipepak.push(pp);
      }
      // Resurvey spreadsheet: resurveyed sub-catchments, road reserve only, periscope from the pit
      let sh = null;
      if (s.resurvey && location === 'Road reserve' && install <= s.resurvey) {
        const f = obs(s.resurvey, 0.3, 0.45);
        let v = f === 1 ? 5 : f === 2 ? 4 : f === 3 ? 3 : f === 4 ? 2 : (r() < 0.5 ? 1 : 0);
        if (f <= 2 && r() < 0.009) v = f; // entered on the financial scale by mistake
        sh = { asset_id: id, survey_date: date(s.resurvey, 1, 12), survey_method: 'Pit inspection (periscope)', condition_0to5: v };
        sheet.push(sh);
      }
      // CCTV pilot
      if (s.pilot && r() < 0.5) {
        const y = r() < 0.4 ? 2024 : 2025;
        const c = clamp(Math.round(cont(2025) + 0.25 * gauss()), 1, 5);
        const defect = c === 1 ? 'No defects' : c === 2 ? pick(['Minor cracking', 'No defects', 'Light deposits'], [4, 3, 3])
          : c === 3 ? pick(['Cracking', 'Displaced joint', 'Root intrusion', 'Deposits'], [3, 3, 2, 2])
          : c === 4 ? pick(['Displaced joint', 'Root intrusion', 'Broken pipe', 'Surface damage'], [3, 3, 2, 2])
          : pick(['Broken pipe', 'Collapse', 'Deformed pipe'], [5, 2, 3]);
        cctv.push({ asset_id: id, inspection_date: y === 2024 ? date(2024, 9, 12) : date(2025, 1, 11), condition_1to5: c, main_defect: defect });
      }
      // TechnologyOne register, last revalued 2022
      if (r() >= 0.012) {
        const toStd = sh ? sheetStd(sh.condition_0to5) : pp ? ppStd(pp.condition_0to10) : clamp(Math.round(1.5 + 2.8 * Math.pow(Math.max(0, 2022 - install) / L, 1.5)), 1, 5);
        let fin = toStd;
        if (r() < 0.05) fin = clamp(fin + (r() < 0.5 ? -1 : 1), 1, 5);
        let inst = install;
        if (r() < 0.02) inst = install + (r() < 0.5 ? -1 : 1) * (10 + Math.floor(r() * 31));
        t1.push({ asset_id: id, install_year: inst, useful_life_yrs: L, condition_1to5: fin, gross_replacement_cost: Math.round(rate[dia] * length / 10) * 10, last_revaluation: 2022 });
      }
    }
    for (let k = 0; k < 30; k++) {
      t1.push({ asset_id: 'SWP' + (90001 + k), install_year: 1950 + Math.floor(r() * 60), useful_life_yrs: 100, condition_1to5: pick([1, 2, 3], [2, 6, 2]), gross_replacement_cost: Math.round((20000 + r() * 90000) / 10) * 10, last_revaluation: 2022 });
    }
    const dupes = [];
    for (let k = 0; k < 10; k++) dupes.push(Object.assign({}, t1[Math.floor(r() * (t1.length - 30))]));
    t1.push(...dupes);
    return { gis, sheet, pipepak, t1, cctv };
  }

  /* ---------- scales (AMP Table 4.1) ---------- */
  const num = v => (v === '' || v == null || isNaN(+v)) ? null : +v;
  function sheetStd(v) { v = num(v); return v == null ? null : v >= 5 ? 1 : v === 4 ? 2 : v === 3 ? 3 : v === 2 ? 4 : 5; }
  function ppStd(v) { v = num(v); return v == null ? null : v >= 8 ? 1 : v >= 5 ? 2 : v >= 3 ? 3 : v === 2 ? 4 : 5; }
  const yearOf = d => num(String(d || '').slice(0, 4));

  /* ---------- step 1 + 2: match and standardise (independent of weights) ---------- */
  function prepare(src) {
    const group = rows => { const m = new Map(); for (const x of rows) { const k = String(x.asset_id).trim(); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; };
    const T1 = group(src.t1), SH = group(src.sheet), PP = group(src.pipepak), CC = group(src.cctv);
    const latest = (m, id, f) => { const a = m.get(id); if (!a) return null; return a.reduce((p, x) => (!p || String(f(x)) > String(f(p))) ? x : p, null); };
    const gisIds = new Set(src.gis.map(g => String(g.asset_id).trim()));
    const m = { gis: src.gis.length, t1Rows: src.t1.length, matched: 0, gisOnly: 0, t1Only: 0, t1Dupes: 0, sheet: 0, pipepak: 0, cctv: 0, none: 0, km: 0 };
    for (const [k, a] of T1) { if (!gisIds.has(k)) m.t1Only++; if (a.length > 1) m.t1Dupes++; }
    const f = { wrongScale: 0, conflict: 0, outOfStep: 0, noRegister: 0, installUnknown: 0, installMismatch: 0 };
    const pipes = src.gis.map((g, i) => {
      const id = String(g.asset_id).trim();
      const t = (T1.get(id) || [])[0] || null;
      const sh = latest(SH, id, x => x.survey_date), pp = latest(PP, id, x => x.inspection_year), cc = latest(CC, id, x => x.inspection_date);
      const s = sh ? sheetStd(sh.condition_0to5) : null, p = pp ? ppStd(pp.condition_0to10) : null, c = cc ? num(cc.condition_1to5) : null;
      const fin = t ? num(t.condition_1to5) : null;
      let ev = 'none', cond = fin, evYear = null;
      if (c != null) { ev = 'cctv'; cond = c; evYear = yearOf(cc.inspection_date); }
      else if (s != null) { ev = 'sheet'; cond = s; evYear = yearOf(sh.survey_date); }
      else if (p != null) { ev = 'pipepak'; cond = p; evYear = num(pp.inspection_year); }
      const wrongScale = c == null && s != null && p != null && s >= 4 && p <= 2;
      const conflict = !wrongScale && s != null && p != null && Math.abs(s - p) >= 2;
      const tech = c ?? s ?? p;
      const outOfStep = fin != null && tech != null && fin !== tech;
      const gi = num(g.install_year), ti = t ? num(t.install_year) : null;
      const installUnknown = gi == null;
      const installMismatch = gi != null && ti != null && Math.abs(gi - ti) > 10;
      if (t) m.matched++; else { m.gisOnly++; f.noRegister++; }
      m[ev]++;
      m.km += (num(g.length_m) || 0) / 1000;
      if (wrongScale) f.wrongScale++; if (conflict) f.conflict++; if (outOfStep) f.outOfStep++;
      if (installUnknown) f.installUnknown++; if (installMismatch) f.installMismatch++;
      return {
        i, id, sc: g.subcatchment, dia: num(g.diameter_mm) || 0, len: num(g.length_m) || 0, type: g.asset_type, material: g.material,
        loc: g.location, main: g.main_road === 'Y', flood: g.flood_route === 'Y', req: num(g.requests_5yr) || 0,
        inst: gi ?? ti, life: t ? num(t.useful_life_yrs) : null, tech, grc: t ? num(t.gross_replacement_cost) : null, s, p, c, fin, ev, cond, evYear, wrongScale, conflict, outOfStep, noRegister: !t, installUnknown, installMismatch,
        rawSheet: sh ? num(sh.condition_0to5) : null, rawPP: pp ? num(pp.condition_0to10) : null, defect: cc ? cc.main_defect : ''
      };
    });
    // weight-independent parts of the score
    for (const x of pipes) {
      const yrs = x.evYear == null ? null : NOW - x.evYear;
      let u = x.ev === 'cctv' ? 0.05 + yrs * 0.02 : (x.ev === 'sheet' || x.ev === 'pipepak') ? 0.25 + yrs / 35 : x.inst != null ? 0.2 + Math.max(0, NOW - x.inst) / 50 : 1;
      if (x.wrongScale) u += 0.25; if (x.conflict) u += 0.15; if (x.noRegister) u += 0.05; if (x.installUnknown) u += 0.05;
      x.unc = clamp(u, 0, 1);
      x.ageCond = (x.inst != null && x.life) ? 1 + 4 * Math.min(1, Math.max(0, NOW - x.inst) / x.life) : null;
      x.condUsed = x.ev === 'cctv' ? x.cond : x.cond == null ? x.ageCond : x.ageCond == null ? x.cond : (x.cond + x.ageCond) / 2;
      x.cs = x.condUsed == null ? 0.5 : (x.condUsed - 1) / 4;
      let q = x.dia <= 300 ? 0.15 : x.dia <= 450 ? 0.3 : x.dia <= 750 ? 0.5 : x.dia <= 1050 ? 0.7 : 0.9;
      if (x.main) q += 0.25; if (x.flood) q += 0.25; if (x.loc === 'Private property') q += 0.1; q += Math.min(x.req, 3) * 0.05;
      x.cons = clamp(q, 0, 1);
    }
    // calibration: older rating vs CCTV
    const cal = Array.from({ length: 5 }, () => [0, 0, 0, 0, 0]);
    let calN = 0, calGood = 0, calGoodWorse = 0;
    for (const x of pipes) {
      const old = x.s ?? x.p;
      if (x.c != null && old != null) { cal[old - 1][x.c - 1]++; calN++; if (old <= 2) { calGood++; if (x.c >= 3) calGoodWorse++; } }
    }
    return { pipes, match: m, flags: f, cal, calN, calGood, calGoodWorse };
  }

  /* ---------- step 3: rank ---------- */
  function rank(prep, mix) {
    const band = v => { v = Math.round(v * 1e6) / 1e6; return v >= 0.8 ? 5 : v >= 0.6 ? 4 : v >= 0.4 ? 3 : v >= 0.2 ? 2 : 1; };
    for (const x of prep.pipes) {
      x.lik = mix * x.cs + (1 - mix) * x.unc;
      x.pri = Math.round(1e6 * x.lik * x.cons) / 1e4;
      x.lg = band(x.lik); x.cg = band(x.cons);
    }
    const sorted = prep.pipes.slice().sort((a, b) => b.pri - a.pri || (a.id < b.id ? -1 : 1));
    let cum = 0;
    for (const x of sorted) { x.km0 = cum; cum += x.len / 1000; x.km1 = cum; }
    const base = prep.pipes.slice().sort((a, b) => (a.sc < b.sc ? -1 : a.sc > b.sc ? 1 : a.id < b.id ? -1 : 1));
    const totalRisk = sorted.reduce((s, x) => s + x.pri * x.len, 0);
    return { sorted, base, totalRisk, totalKm: cum };
  }

  /* ---------- step 4: target a yearly filming budget ---------- */
  function target(rk, kmPerYear, years = 10, horizon = 4) {
    const curve = list => {
      const out = [0]; let cum = 0, risk = 0, y = 1, cap = kmPerYear;
      for (const x of list) {
        cum += x.len / 1000;
        while (cum > cap + 1e-9 && y <= years) { out.push(risk / rk.totalRisk); y++; cap = kmPerYear * y; }
        if (y > years) break;
        risk += x.pri * x.len;
      }
      while (out.length <= years) out.push(risk / rk.totalRisk);
      return out;
    };
    const t = curve(rk.sorted), b = curve(rk.base);
    const sel = [];
    let cum = 0;
    for (const x of rk.sorted) { cum += x.len / 1000; if (cum > kmPerYear + 1e-9) break; sel.push(x); }
    const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
    const hiAll = sum(rk.sorted.filter(x => x.cons >= 0.6), x => x.len), hiSel = sum(sel.filter(x => x.cons >= 0.6), x => x.len);
    const unAll = sum(rk.sorted.filter(x => x.unc >= 0.95), x => x.len), unSel = sum(sel.filter(x => x.unc >= 0.95), x => x.len);
    // years to reach every pipe in the top fifth of scores
    const cut = rk.sorted[Math.floor(rk.sorted.length * 0.2)].pri;
    const topKmT = sum(rk.sorted.filter(x => x.pri >= cut), x => x.len) / 1000;
    let cb = 0, lastB = 0;
    for (const x of rk.base) { cb += x.len / 1000; if (x.pri >= cut) lastB = cb; }
    const topLen = sum(rk.sorted.filter(x => x.pri >= cut), x => x.len);
    const within = list => { let c = 0, got = 0; const cap = kmPerYear * horizon; for (const x of list) { c += x.len / 1000; if (c > cap + 1e-9) break; if (x.pri >= cut) got += x.len; } return topLen ? got / topLen : 0; };
    return {
      horizon, topH: within(rk.sorted), topHBase: within(rk.base),
      sel, km: sum(sel, x => x.len) / 1000, t, b, hiShare: hiAll ? hiSel / hiAll : 0, unShare: unAll ? unSel / unAll : 0,
      yrsTop: Math.ceil(topKmT / kmPerYear - 1e-9), yrsTopBase: Math.ceil(lastB / kmPerYear - 1e-9), fullCycle: Math.ceil(rk.totalKm / kmPerYear - 1e-9)
    };
  }

  function profile(prep) {
    const rows = [1, 2, 3, 4, 5].map(c => ({ c, cctv: 0, sheet: 0, pipepak: 0, none: 0 }));
    let unrated = 0, total = 0;
    for (const x of prep.pipes) { total += x.len; if (x.cond == null) { unrated += x.len; continue; } rows[x.cond - 1][x.ev] += x.len; }
    return { rows, unrated, total };
  }

  /* indicative register impact: GRC x change in AMP Table 4.1 approx. % life remaining */
  function registerImpact(prep) {
    const life = { 1: 1, 2: 0.8, 3: 0.6, 4: 0.4, 5: 0.2 };
    let n = 0, down = 0, up = 0, wn = 0, wup = 0;
    for (const x of prep.pipes) {
      if (x.grc == null || x.fin == null) continue;
      if (x.outOfStep && life[x.tech] != null) { n++; const d = x.grc * (life[x.tech] - life[x.fin]); if (d < 0) down += d; else up += d; }
      if (x.wrongScale && life[x.rawSheet] != null) { wn++; wup += x.grc * (life[x.rawSheet] - life[x.fin]); }
    }
    return { n, down, up, wn, wup };
  }

  return { generate, prepare, rank, target, profile, registerImpact, sheetStd, ppStd, NOW };
})();
if (typeof module === 'object') module.exports = ENGINE;
