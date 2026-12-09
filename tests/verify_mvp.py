#!/usr/bin/env python3
"""BL-084 MVP verification: T01-T06 (via node calc.js), static checks, Playwright 390px smoke."""
import json, os, re, subprocess, sys, http.server, threading, functools

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
fails = []

def check(name, cond, detail=""):
    print(("PASS " if cond else "FAIL ") + name + (" " + detail if detail and not cond else ""))
    if not cond: fails.append(name)

BASE = dict(dealer_rate=6.2, annual_km=0, km_limit_per_month=1000, excess_fee_per_km=5,
            body_deduction_points=0, accident_penalty=0, nisa_return=0)
CASES = {
 "T01": (dict(vehicle_price=2000000, down_payment=200000, years=5, residual_amount=800000, bank_rate=2.95, zankure_rate=5.6, refinance_rate=5.9, refinance_months=24),
         dict(bank=2138240, mb=32304, ret=1572860, mz=22881, buy=2372860, refi=2422940)),
 "T02": (dict(vehicle_price=3500000, down_payment=0, years=5, residual_amount=1400000, bank_rate=2.95, zankure_rate=5.6, refinance_rate=5.9, refinance_months=24, annual_km=18000, excess_fee_per_km=7, body_deduction_points=140, accident_penalty=200000),
         dict(bank=3768780, mb=62813, ret=3254580, mz=46743, buy=4204580, refi=4292244, pen=450000)),
 "T03": (dict(vehicle_price=2800000, down_payment=300000, years=3, residual_amount=1400000, bank_rate=2.35, zankure_rate=4.9, refinance_rate=6.2, refinance_months=36),
         dict(bank=2891604, mb=71989, ret=1690860, mz=38635, buy=3090860, refi=3228708, brefi=3142164)),
 "T04": (dict(vehicle_price=4000000, down_payment=0, years=5, residual_amount=1800000, bank_rate=1.5, zankure_rate=2.9, refinance_rate=5.9, refinance_months=24, nisa_return=5),
         dict(bank=4154400, ret=2626980, mz=43783, buy=4426980, refi=4539684, brefi=4455228, nisa=1133435, net=979035)),
 "T05": (dict(vehicle_price=3000000, down_payment=500000, years=3, residual_amount=1350000, bank_rate=3.5, zankure_rate=2.9, refinance_rate=5.9, refinance_months=24),
         dict(bank=3137180, mb=73255, ret=1819580, mz=36655, buy=3169580, refi=3254108, brefi=3219356)),
 "T06": (dict(vehicle_price=1500000, down_payment=1000000, years=3, residual_amount=300000, bank_rate=0, zankure_rate=0, refinance_rate=0, refinance_months=12, annual_km=12000, body_deduction_points=100),
         dict(bank=1500004, mb=13889, ret=1200016, mz=5556, buy=1500016, refi=1500016, pen=0)),
}
js = """
const {calc}=require(process.argv[1]+'/calc.js');
const cases=JSON.parse(process.argv[2]);
const out={};
for(const k in cases){const r=calc(cases[k]);out[k]={bank:r.totals.bank,mb:r.monthly.bank,ret:r.totals.zankure_return,mz:r.monthly.zankure,buy:r.totals.zankure_buyout,refi:r.totals.zankure_refi,brefi:r.totals.zankure_bank_refi,pen:r.penalty.total,nisa:r.opportunity.nisa_gain,net:r.opportunity.net_vs_cash};}
console.log(JSON.stringify(out));
"""
inputs = {k: {**BASE, **v[0]} for k, v in CASES.items()}
out = json.loads(subprocess.check_output(["node", "-e", js, ROOT, json.dumps(inputs)]))
for k, (_, exp) in CASES.items():
    for f, want in exp.items():
        check(f"{k}.{f}", out[k][f] == want, f"got {out[k][f]} want {want}")

# static checks
files = ["index.html", "style.css", "app.js", "calc.js"]
blob = "".join(open(os.path.join(ROOT, f), encoding="utf-8").read() for f in files)
check("no a8", "a8sns" not in blob and "a8.net" not in blob)
check("no henachokoo personal url", not re.search(r"henachokoo(?!09-22)", blob))
check("no X/twitter", not re.search(r"twitter\.com|x\.com|twitter", blob, re.I))
check("no hatena", "hatena" not in blob.lower())
check("amazon tag present", "tag=henachokoo09-22" in blob)
check("note link present", "https://note.com/wotaby" in blob)
check("localStorage key", "car_loan_vs_zankure_checker_v1" in blob)
check("no external scripts", not re.search(r'<script[^>]+src="https?://', blob))
check("reference label", blob.count("参考目安(2026年12月時点)") >= 3)
amz = re.findall(r'href="([^"]+)"', blob)
check("amazon links all tagged", all("tag=henachokoo09-22" in u for u in amz if "amazon.co.jp" in u))

# Playwright 390px smoke (node playwright)
r = subprocess.run(["node", os.path.join(ROOT, "tests", "smoke_ui.js"), ROOT], capture_output=True, text=True)
print(r.stdout.strip()); 
if r.stderr.strip(): print(r.stderr.strip())
for line in r.stdout.splitlines():
    if line.startswith("FAIL"): fails.append(line)
if r.returncode != 0 and not any(l.startswith("FAIL") for l in r.stdout.splitlines()): fails.append("smoke_ui crashed")
print("ALL PASS" if not fails else f"FAILED: {fails}")
sys.exit(1 if fails else 0)
