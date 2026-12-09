(function () {
  'use strict';
  var KEY = 'car_loan_vs_zankure_checker_v1';
  var DEFAULTS = {
    vehicle_price: 2800000, down_payment: 300000, years: 5,
    bank_rate: 2.95, dealer_rate: 6.2, zankure_rate: 5.6, residual_amount: 1120000,
    refinance_rate: 5.9, refinance_months: 24,
    annual_km: 10000, km_limit_per_month: 1000, excess_fee_per_km: 6,
    body_deduction_points: 0, accident_penalty: 0, nisa_return: 0
  };
  var IDS = Object.keys(DEFAULTS);
  var PRESET_PRICE = { '200': { price: 2000000, fee: 5 }, '280': { price: 2800000, fee: 6 }, '350': { price: 3500000, fee: 7 } };
  var $ = function (id) { return document.getElementById(id); };
  function yen(n) { return Math.round(n).toLocaleString('ja-JP') + '円'; }
  function sgn(n) { return (n >= 0 ? '+' : '−') + Math.abs(Math.round(n)).toLocaleString('ja-JP') + '円'; }

  function read() {
    var v = {};
    IDS.forEach(function (id) {
      var x = parseFloat($(id).value);
      v[id] = isFinite(x) && x >= 0 ? x : 0;
    });
    v.years = parseInt($('years').value, 10) || 5;
    v.refinance_months = parseInt($('refinance_months').value, 10) || 12;
    return v;
  }
  function write(v) { IDS.forEach(function (id) { $(id).value = v[id]; }); }
  function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && typeof s === 'object') {
        var o = {}; IDS.forEach(function (id) { o[id] = (typeof s[id] === 'number' && isFinite(s[id])) ? s[id] : DEFAULTS[id]; });
        return o;
      }
    } catch (e) {}
    return Object.assign({}, DEFAULTS);
  }

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function render() {
    var v = read(); save(v);
    var r = window.CarLoanCalc.calc(v);
    var t = r.totals;

    var sum = $('summary'); sum.textContent = '';
    function card(label, val) { var c = el('div', 'sc'); c.appendChild(el('span', null, label)); c.appendChild(el('b', null, val)); sum.appendChild(c); }
    card('総支払が最少のプラン(車が手元に残る4案)', r.best.label + ' ' + yen(r.best.total));
    card('残クレ一括買取 − 銀行ローン', sgn(r.diff_buyout_vs_bank));
    card('残クレ返却時リスク加算額', yen(r.penalty.total));
    card('月々の支払額(銀行 / 残クレ)', yen(r.monthly.bank) + ' / ' + yen(r.monthly.zankure));
    if (r.opportunity.nisa_gain !== null) {
      card('手元資金を運用した場合の理論差益(運用益−銀行利息)', sgn(r.opportunity.net_vs_cash));
    }

    var rows = [
      ['cash', '現金一括', t.cash, 0, '—', '車が手元に残る'],
      ['bank', '銀行マイカーローン', t.bank, r.monthly.bank, '', ''],
      ['dealer', 'ディーラー通常ローン', t.dealer, r.monthly.dealer, '', ''],
      ['zankure_buyout', '残クレ→一括買取', t.zankure_buyout, r.monthly.zankure, '', ''],
      ['zankure_return', '残クレ→返却/乗換', t.zankure_return, r.monthly.zankure, '', '車は手元に残らない'],
      ['zankure_refi', '残クレ→再クレジット', t.zankure_refi, r.monthly.zankure, '', '最終回後も ' + yen(r.monthly.refi) + '×' + v.refinance_months + '回'],
      ['zankure_bank_refi', '残クレ→銀行借換', t.zankure_bank_refi, r.monthly.zankure, '', '最終回後 ' + yen(r.monthly.bank_refi) + '×' + v.refinance_months + '回']
    ];
    var tb = $('cmp'); tb.textContent = '';
    var thead = el('thead'), hr = el('tr');
    ['プラン', '総支払', '月額', '備考'].forEach(function (h) { hr.appendChild(el('th', null, h)); });
    thead.appendChild(hr); tb.appendChild(thead);
    var tbody = el('tbody');
    rows.forEach(function (x) {
      var tr = el('tr', x[0] === r.best.key ? 'best' : '');
      tr.appendChild(el('td', null, x[1]));
      tr.appendChild(el('td', null, yen(x[2])));
      tr.appendChild(el('td', null, x[3] ? yen(x[3]) : '—'));
      tr.appendChild(el('td', null, x[5]));
      tbody.appendChild(tr);
    });
    tb.appendChild(tbody);

    // chart
    var max = Math.max.apply(null, rows.map(function (x) { return x[2]; })) || 1;
    var ch = $('chart'); ch.textContent = '';
    rows.forEach(function (x) {
      var total = x[2], base = Math.min(total, v.vehicle_price), extra = Math.max(0, total - v.vehicle_price);
      var isRet = x[0] === 'zankure_return';
      var b = el('div', 'bar'); b.appendChild(el('div', 'lb', x[1]));
      var tr = el('div', 'tr');
      var s1 = el('i'); s1.style.width = (base / max * 100) + '%'; s1.style.background = '#2f7fd0';
      tr.appendChild(s1);
      if (extra > 0) { var s2 = el('i'); s2.style.width = (extra / max * 100) + '%'; s2.style.background = '#e08a1e'; tr.appendChild(s2); }
      b.appendChild(tr); ch.appendChild(b);
      if (isRet && r.penalty.total > 0) { /* penalty included in total; noted in warnings */ }
    });
    var leg = el('div', 'leg', '青: 車両価格相当(または支払済み元本) / 橙: 利息・追加負担(車両価格を超える分)');
    ch.appendChild(leg);

    var w = $('warns'); w.textContent = '';
    function warn(s) { w.appendChild(el('div', 'w', s)); }
    if (v.zankure_rate > 0 && r.residual > 0) {
      var resInt = Math.round(r.residual * v.zankure_rate / 100 / 12 * r.n);
      warn('据置残価 ' + yen(r.residual) + ' にも毎月金利がかかり、満期までの残価分利息は約 ' + yen(resInt) + ' です。');
    }
    if (v.zankure_rate < v.bank_rate && r.diff_buyout_vs_bank > 0) {
      warn('残クレの金利(' + v.zankure_rate + '%)は銀行(' + v.bank_rate + '%)より低いのに、一括買取の総支払は銀行ローンより ' + yen(r.diff_buyout_vs_bank) + ' 高くなります(残価据置課金の逆転現象)。');
    }
    if (r.penalty.total > 0) {
      warn('返却時の追加精算見込: 走行超過 ' + yen(r.penalty.excessKmFee) + '(超過 ' + Math.round(r.penalty.excessKm).toLocaleString('ja-JP') + 'km) + 減点超過 ' + yen(r.penalty.deductionFee) + ' + 修復歴等 ' + yen(r.penalty.accident) + ' = ' + yen(r.penalty.total));
    }
    var diffRefi = t.zankure_refi - t.zankure_bank_refi;
    if (diffRefi > 0) warn('最終回に再クレジットではなく銀行借換にすると、約 ' + yen(diffRefi) + ' 軽減できる試算です。再審査があるため通るとは限りません。');
    if (r.n > 0 && v.down_payment > v.vehicle_price) warn('頭金が支払対象総額を超えています。入力を確認してください。');
    if (r.opportunity.nisa_gain !== null) warn('運用益(理論値) ' + yen(r.opportunity.nisa_gain) + ' − 銀行ローン利息 ' + yen(r.interest.bank) + ' = ' + sgn(r.opportunity.net_vs_cash) + '。運用は元本割れの可能性があり、成果を保証しません。');
  }

  function checklist() {
    var v = read(), r = window.CarLoanCalc.calc(v), t = r.totals;
    return [
      '【残クレ・ローン 商談チェックリスト】',
      '■入力条件(2026年12月時点の参考目安を含む。数値は見積書で要確認)',
      '・支払対象総額 ' + yen(v.vehicle_price) + ' / 頭金 ' + yen(v.down_payment) + ' / ' + v.years + '年(' + r.n + '回)',
      '・銀行 ' + v.bank_rate + '% / ディーラー ' + v.dealer_rate + '% / 残クレ ' + v.zankure_rate + '% / 据置残価 ' + yen(r.residual),
      '■試算の総支払',
      '・現金一括 ' + yen(t.cash) + ' / 銀行ローン ' + yen(t.bank) + ' / ディーラー ' + yen(t.dealer),
      '・残クレ(一括買取) ' + yen(t.zankure_buyout) + ' / (返却) ' + yen(t.zankure_return) + ' / (再クレジット) ' + yen(t.zankure_refi),
      '■営業担当に確認する5項目',
      '1. 実質年率(据置残価部分にも同じ金利がかかるか)',
      '2. 繰上返済手数料の有無と金額',
      '3. 走行超過単価(円/km)と月間走行距離の上限',
      '4. 返却時の免責点数と超過1点あたりの金額、修復歴の扱い',
      '5. 最終回で再クレジットする場合の金利と再審査の有無',
      '※概算シミュレーションです。契約条件・審査結果を保証しません。'
    ].join('\n');
  }

  function setMsg(s) { $('copyMsg').textContent = s; setTimeout(function () { $('copyMsg').textContent = ''; }, 3000); }
  function copy() {
    var text = checklist();
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta); setMsg(ok ? 'コピーしました' : 'コピーに失敗しました');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { setMsg('コピーしました'); }, fallback);
    } else fallback();
  }

  function init() {
    write(load());
    IDS.forEach(function (id) { $(id).addEventListener('input', render); $(id).addEventListener('change', render); });
    document.querySelectorAll('[data-preset]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = PRESET_PRICE[b.getAttribute('data-preset')];
        $('vehicle_price').value = p.price; $('excess_fee_per_km').value = p.fee;
        $('residual_amount').value = Math.round(p.price * 0.4);
        render();
      });
    });
    document.querySelectorAll('[data-rv]').forEach(function (b) {
      b.addEventListener('click', function () {
        var price = parseFloat($('vehicle_price').value) || 0;
        $('residual_amount').value = Math.round(price * parseInt(b.getAttribute('data-rv'), 10) / 100);
        render();
      });
    });
    document.querySelectorAll('[data-nisa]').forEach(function (b) {
      b.addEventListener('click', function () { $('nisa_return').value = b.getAttribute('data-nisa'); render(); });
    });
    $('reset').addEventListener('click', function () { write(DEFAULTS); render(); });
    $('copy').addEventListener('click', copy);
    render();
  }
  init();
})();
