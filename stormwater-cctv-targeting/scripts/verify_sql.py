"""Run the T-SQL in /sql against the demo CSVs (translated to SQLite) and check it returns
the same counts, the same risk matrix and the same CCTV list as the JavaScript engine.
Usage: python3 scripts/verify_sql.py   (needs pandas and Node.js 18+)"""
import json, re, sqlite3, subprocess, sys
from pathlib import Path
import pandas as pd

root = Path(__file__).resolve().parent.parent
con = sqlite3.connect(":memory:")
for t in ["gis_pipes", "resurvey_sheet", "pipepak", "t1_register", "cctv_results"]:
    pd.read_csv(root / "demo-data" / f"{t}.csv").to_sql(t, con, index=False)

params = {}
def to_sqlite(q):
    q = re.sub(r"--[^\n]*", "", q)
    for name, val in re.findall(r"DECLARE\s+@(\w+)\s+[\w(),\s]+?=\s*([\d.]+)\s*;", q):
        params[name] = val
    q = re.sub(r"DECLARE [^;]+;", "", q)
    q = re.sub(r"YEAR\(([^)]+)\)", r"CAST(substr(\1,1,4) AS INTEGER)", q)
    for name, val in params.items():
        q = q.replace("@" + name, val)
    return q

results = []
for f in sorted((root / "sql").glob("*.sql")):
    for st in [s.strip() for s in to_sqlite(f.read_text()).split(";") if s.strip()]:
        st = re.sub(r"^/\*.*?\*/\s*", "", st, flags=re.S)
        m = re.search(r"\bINTO\s+#(\w+)\s*\n", st)
        if m:
            con.execute(f"CREATE TABLE {m.group(1)} AS " + (st[:m.start()] + st[m.end():]).replace("#", ""))
        elif st.upper().startswith("DROP"):
            con.execute(st.replace("#", ""))
        else:
            results.append(con.execute(st.replace("#", "")).fetchall())

orphans, dupes, sel = results[0], results[1], results[-1]
mix, km = float(params["mix"]), float(params["km_per_year"])
one = lambda q: con.execute(q).fetchone()[0]
sql = {
    "matched": one("select count(*) from matched where match_status='Matched'"),
    "orphans": len(orphans), "dupes": len(dupes),
    "wrongScale": one("select sum(check_scale) from flagged"),
    "conflict": one("select sum(sources_disagree) from flagged"),
    "outOfStep": one("select sum(register_out_of_step) from flagged"),
    "matrix": [[one(f"select count(*) from scored where consequence_grade={c} and likelihood_grade={l}") for l in range(1, 6)] for c in range(1, 6)],
    "selected": len(sel), "selIds": sorted(r[0] for r in sel),
}
js = json.loads(subprocess.run(["node", "-e", f"""
const E=require({json.dumps(str(root / 'src' / 'engine.js'))});const p=E.prepare(E.generate());const rk=E.rank(p,{mix});const t=E.target(rk,{km});
const mx=Array.from({{length:5}},()=>[0,0,0,0,0]);for(const x of rk.sorted)mx[x.cg-1][x.lg-1]++;
console.log(JSON.stringify({{matched:p.match.matched,orphans:p.match.t1Only,dupes:p.match.t1Dupes,wrongScale:p.flags.wrongScale,
conflict:p.flags.conflict,outOfStep:p.flags.outOfStep,matrix:mx,selected:t.sel.length,selIds:t.sel.map(x=>x.id).sort()}}))"""],
    capture_output=True, text=True, check=True).stdout)
bad = [k for k in sql if sql[k] != js[k]]
for k in sql:
    if k not in ("selIds", "matrix"):
        print(f"{'PASS' if k not in bad else 'FAIL'}  {k:<11} sql={sql[k]}  js={js[k]}")
print(f"{'PASS' if 'matrix' not in bad else 'FAIL'}  5 x 5 risk matrix: all 25 cells")
print(f"{'PASS' if 'selIds' not in bad else 'FAIL'}  this year's list at {km:g} km: same {len(sel)} pipes")
sys.exit(1 if bad else 0)
