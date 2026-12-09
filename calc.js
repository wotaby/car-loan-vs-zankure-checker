(function (root) {
  'use strict';
  function rnd(x) { return Math.round(x); }
  function annuity(P, ratePct, n) {
    if (P <= 0 || n <= 0) return 0;
    var r = ratePct / 100 / 12;
    if (r === 0) return rnd(P / n);
    var f = Math.pow(1 + r, n);
    return rnd(P * r * f / (f - 1));
  }
  function zankureMonthly(P, R, ratePct, n) {
    var r = ratePct / 100 / 12;
    var base = Math.max(0, P - R);
    var core = (r === 0) ? base / n : base * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
    return rnd(core + R * r);
  }
  function calc(i) {
    var price = i.vehicle_price, down = i.down_payment;
    var n = i.years * 12;
    var P = Math.max(0, price - down);
    var R = Math.min(Math.max(0, i.residual_amount), P);
    var mb = annuity(P, i.bank_rate, n);
    var md = annuity(P, i.dealer_rate, n);
    var mz = zankureMonthly(P, R, i.zankure_rate, n);
    var nr = i.refinance_months;
    var mrefi = annuity(R, i.refinance_rate, nr);
    var mbrefi = annuity(R, i.bank_rate, nr);
    var totalKm = i.annual_km * i.years;
    var limitKm = i.km_limit_per_month * n;
    var excessKm = Math.max(0, totalKm - limitKm);
    var excessKmFee = rnd(excessKm * i.excess_fee_per_km);
    var deductionFee = rnd(Math.max(0, i.body_deduction_points - 100) * 1000);
    var accident = Math.max(0, i.accident_penalty);
    var penalty = excessKmFee + deductionFee + accident;
    var zBase = down + mz * n;
    var res = {
      principal: P, n: n, residual: R,
      monthly: { bank: mb, dealer: md, zankure: mz, refi: mrefi, bank_refi: mbrefi },
      penalty: { excessKm: excessKm, excessKmFee: excessKmFee, deductionFee: deductionFee, accident: accident, total: penalty },
      totals: {
        cash: price,
        bank: down + mb * n,
        dealer: down + md * n,
        zankure_return: zBase + penalty,
        zankure_buyout: zBase + R,
        zankure_refi: zBase + mrefi * nr,
        zankure_bank_refi: zBase + mbrefi * nr
      }
    };
    res.interest = {
      bank: res.totals.bank - price,
      dealer: res.totals.dealer - price,
      zankure_buyout: res.totals.zankure_buyout - price
    };
    // 機会費用: 現金一括で手元資金を失う代わりに、銀行ローンを選び price-down を年利で運用した場合の理論値
    var nisa = i.nisa_return || 0;
    var opp = null;
    if (nisa > 0) {
      var g = Math.pow(1 + nisa / 100 / 12, n);
      opp = rnd(P * (g - 1));
    }
    res.opportunity = { nisa_gain: opp, net_vs_cash: opp === null ? null : opp - res.interest.bank };
    var cands = [
      ['cash', '現金一括', res.totals.cash],
      ['bank', '銀行マイカーローン', res.totals.bank],
      ['dealer', 'ディーラー通常ローン', res.totals.dealer],
      ['zankure_buyout', '残クレ(一括買取)', res.totals.zankure_buyout]
    ];
    var best = cands[0];
    for (var k = 1; k < cands.length; k++) if (cands[k][2] < best[2]) best = cands[k];
    res.best = { key: best[0], label: best[1], total: best[2] };
    res.diff_buyout_vs_bank = res.totals.zankure_buyout - res.totals.bank;
    return res;
  }
  var api = { calc: calc, annuity: annuity, zankureMonthly: zankureMonthly };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CarLoanCalc = api;
})(typeof window !== 'undefined' ? window : this);
