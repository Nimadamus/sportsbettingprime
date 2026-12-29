/* Sports Betting Prime calculators. All arithmetic runs in the browser; nothing is fetched or stored. */
(function () {
'use strict';
var DASH = 'n/a';
function num(el){ if(!el) return NaN; var v = el.value; if(v===null||String(v).trim()==='') return NaN; var n = Number(v); return isFinite(n) ? n : NaN; }
function amValid(a){ return isFinite(a) && (a >= 100 || a <= -100); }
/* American -> decimal. |A| must be >= 100; anything strictly inside
   (-100, +100) is not a real American price. */
function amToDec(a){ if(!amValid(a)) return NaN; return a >= 100 ? 1 + a/100 : 1 + 100/(-a); }
/* decimal -> American. Decimal must be > 1. */
function decToAm(d){ if(!isFinite(d) || d <= 1) return NaN; return d >= 2 ? (d-1)*100 : -100/(d-1); }
function decToProb(d){ return (isFinite(d) && d > 1) ? 1/d : NaN; }
function probToDec(p){ return (isFinite(p) && p > 0 && p < 1) ? 1/p : NaN; }
function probToAm(p){ return decToAm(probToDec(p)); }
function fmtAm(a){
  if(!isFinite(a)) return DASH;
  var r = Math.round(a*10)/10;
  var s = (Math.abs(r - Math.round(r)) < 1e-9) ? String(Math.round(r)) : r.toFixed(1);
  return (r > 0 ? '+' : '') + s;
}
function fmtDec(d, p){ return isFinite(d) ? d.toFixed(p==null?4:p) : DASH; }
/* snap floating-point crumbs to exact zero so nothing renders as "-0.00%" */
function z(x){ return (isFinite(x) && Math.abs(x) < 1e-12) ? 0 : x; }
function sign(x){ return (isFinite(x) && z(x) >= 0) ? '+' : ''; }
function fmtPct(x, p){ x = z(x); return isFinite(x) ? (x*100).toFixed(p==null?2:p) + '%' : DASH; }
function fmtNum(x, p){ x = z(x); return isFinite(x) ? x.toFixed(p==null?2:p) : DASH; }
/* Smallest-denominator rational approximation of (decimal - 1). */
function decToFrac(d){
  if(!isFinite(d) || d <= 1) return DASH;
  var x = d - 1, bn = 1, bd = 1, be = Infinity;
  for(var den = 1; den <= 400; den++){
    var n = Math.round(x*den);
    if(n < 1) continue;
    var e = Math.abs(x - n/den);
    if(e < be - 1e-12){ be = e; bn = n; bd = den; if(e < 1e-10) break; }
  }
  return bn + '/' + bd;
}
function parseFrac(s){
  if(s===null) return NaN;
  s = String(s).trim();
  if(s === '') return NaN;
  var m = s.match(/^(\d+(?:\.\d+)?)\s*[\/\-:]\s*(\d+(?:\.\d+)?)$/);
  if(m){ var a = Number(m[1]), b = Number(m[2]); return (b > 0 && a > 0) ? a/b : NaN; }
  var n = Number(s);
  return (isFinite(n) && n > 0) ? n : NaN;
}
function set(id, txt){ var e = document.getElementById(id); if(e) e.textContent = txt; }
function warn(id, msg){
  var e = document.getElementById(id);
  if(!e) return;
  if(msg){ e.textContent = msg; e.hidden = false; } else { e.textContent = ''; e.hidden = true; }
}
function bind(ids, fn){
  ids.forEach(function(id){
    var e = document.getElementById(id);
    if(e){ e.addEventListener('input', fn); e.addEventListener('change', fn); }
  });
}

/* ---- ev-calculator ---- */
if (document.getElementById('ev-stake')) (function () {
function evCalc(){
  var s = num(document.getElementById('ev-stake'));
  var raw = (document.getElementById('ev-am').value || '').trim();
  var a = raw === '' ? NaN : Number(raw.replace(/^\+/, ''));
  var p = num(document.getElementById('ev-p'))/100;
  var n = num(document.getElementById('ev-n'));
  var msg = '';
  if(raw === '') msg = 'Enter an American price, for example +120.';
  else if(!isFinite(a)) msg = 'Price must be a number, for example -110 or +120.';
  else if(!amValid(a)) msg = 'American odds cannot fall between -100 and +100.';
  else if(!isFinite(s) || s <= 0) msg = 'Stake must be greater than zero.';
  else if(!isFinite(p) || p <= 0 || p >= 1) msg = 'Win probability must be above 0% and below 100%.';
  warn('ev-warn', msg);
  var outs = ['e-ev','e-pct','e-be','e-edge','e-win','e-lose','e-n','e-staked'];
  if(msg){ outs.forEach(function(i){ set(i, DASH); }); return; }

  var d = amToDec(a);
  var W = s*(d - 1);
  var ev = p*W - (1 - p)*s;
  var p0 = decToProb(d);
  set('e-ev', sign(ev) + fmtNum(ev, 4) + ' u');
  set('e-pct', sign(ev) + fmtPct(ev/s, 2));
  set('e-be', fmtPct(p0, 2));
  set('e-edge', sign(p - p0) + fmtPct(p - p0, 2));
  set('e-win', '+' + fmtNum(W, 4) + ' u');
  set('e-lose', '-' + fmtNum(s, 4) + ' u');
  if(isFinite(n) && n >= 1){
    var N = Math.floor(n);
    set('e-n', sign(N*ev) + fmtNum(N*ev, 2) + ' u over ' + N + ' bets');
    set('e-staked', fmtNum(N*s, 2) + ' u');
  } else { set('e-n', DASH); set('e-staked', DASH); }
}
bind(['ev-stake','ev-am','ev-p','ev-n'], evCalc);
evCalc();
})();

/* ---- odds-converter ---- */
if (document.getElementById('oc-am')) (function () {
var lastEdited = 'oc-am';
var ids = ['oc-am','oc-dec','oc-frac','oc-prob'];
function ocRender(d){
  if(!isFinite(d) || d <= 1){
    ['o-am','o-dec','o-frac','o-prob','o-hk','o-profit','o-ret'].forEach(function(i){ set(i, DASH); });
    return;
  }
  set('o-am', fmtAm(decToAm(d)));
  set('o-dec', fmtDec(d, 4));
  set('o-frac', decToFrac(d));
  set('o-prob', fmtPct(decToProb(d), 2));
  set('o-hk', fmtDec(d - 1, 4));
  set('o-profit', fmtNum(100*(d-1), 2));
  set('o-ret', fmtNum(100*d, 2));
}
function ocFill(d, src){
  if(src !== 'oc-am')   document.getElementById('oc-am').value   = isFinite(d) ? fmtAm(decToAm(d)) : '';
  if(src !== 'oc-dec')  document.getElementById('oc-dec').value  = isFinite(d) ? fmtDec(d, 4) : '';
  if(src !== 'oc-frac') document.getElementById('oc-frac').value = isFinite(d) ? decToFrac(d) : '';
  if(src !== 'oc-prob') document.getElementById('oc-prob').value = isFinite(d) ? (decToProb(d)*100).toFixed(2) : '';
}
function ocCalc(){
  var src = lastEdited, d = NaN, msg = '';
  var raw = (document.getElementById(src).value || '').trim();
  if(raw === ''){
    warn('oc-warn', ''); ocFill(NaN, src); ocRender(NaN); return;
  }
  if(src === 'oc-am'){
    var a = Number(raw.replace(/^\+/, ''));
    if(!isFinite(a)) msg = 'Enter a number, for example -110 or +145.';
    else if(!amValid(a)) msg = 'American odds cannot fall between -100 and +100. Even money is +100 or -100.';
    else d = amToDec(a);
  } else if(src === 'oc-dec'){
    var dv = Number(raw);
    if(!isFinite(dv)) msg = 'Enter a number, for example 1.91.';
    else if(dv <= 1) msg = 'Decimal odds must be greater than 1.00. A decimal of 1.00 returns only the stake.';
    else d = dv;
  } else if(src === 'oc-frac'){
    var f = parseFrac(raw);
    if(!isFinite(f) || f <= 0) msg = 'Enter fractional odds as n/d, for example 10/11 or 5/2.';
    else d = 1 + f;
  } else {
    var p = Number(raw)/100;
    if(!isFinite(p)) msg = 'Enter a percentage, for example 52.38.';
    else if(p <= 0 || p >= 100/100) msg = 'Probability must be greater than 0% and less than 100%.';
    else d = probToDec(p);
  }
  warn('oc-warn', msg);
  if(msg){ ocRender(NaN); return; }
  ocFill(d, src);
  ocRender(d);
}
ids.forEach(function(id){
  var e = document.getElementById(id);
  e.addEventListener('focus', function(){ lastEdited = id; });
  e.addEventListener('input', function(){ lastEdited = id; ocCalc(); });
});
ocCalc();
})();

/* ---- implied-probability ---- */
if (document.getElementById('ip-am')) (function () {
function ipCalc(){
  var raw = (document.getElementById('ip-am').value || '').trim();
  var a = raw === '' ? NaN : Number(raw.replace(/^\+/, ''));
  var msg = '';
  if(raw === '') msg = 'Enter an American price, for example -110.';
  else if(!isFinite(a)) msg = 'Enter a number, for example -110 or +145.';
  else if(!amValid(a)) msg = 'American odds cannot fall between -100 and +100.';
  var d = amToDec(a);
  var roi = num(document.getElementById('ip-roi'))/100;
  var pt  = num(document.getElementById('ip-true'))/100;
  if(!msg && isFinite(pt) && (pt <= 0 || pt >= 1)) msg = 'True win probability must be above 0% and below 100%.';
  warn('ip-warn', msg);
  if(msg || !isFinite(d)){
    ['i-be','i-dec','i-target','i-edge','i-roi','i-fair','i-rec'].forEach(function(i){ set(i, DASH); });
    return;
  }
  var p0 = decToProb(d);
  set('i-be', fmtPct(p0, 2));
  set('i-dec', fmtDec(d, 4));
  if(isFinite(roi)){
    var need = (1 + roi)/d;
    set('i-target', (need > 0 && need < 1) ? fmtPct(need, 2)
        : (need >= 1 ? 'Impossible at this price' : DASH));
    set('i-rec', (need > 0 && need < 1)
        ? (Math.ceil(need*100 - 1e-6) + '-' + (100 - Math.ceil(need*100 - 1e-6)) + ' or better') : DASH);
  } else { set('i-target', DASH); set('i-rec', DASH); }
  if(isFinite(pt) && pt > 0 && pt < 1){
    set('i-edge', fmtPct(pt - p0, 2) + (pt > p0 ? ' (positive)' : ' (negative)'));
    set('i-roi', fmtPct(pt*d - 1, 2));
    set('i-fair', fmtAm(probToAm(pt)) + '  (' + fmtDec(1/pt, 4) + ')');
  } else { set('i-edge', DASH); set('i-roi', DASH); set('i-fair', DASH); }
}
bind(['ip-am','ip-roi','ip-true'], ipCalc);
ipCalc();
})();

/* ---- vig-calculator ---- */
if (document.getElementById('vg-mode')) (function () {
function vgRead(id){
  var raw = (document.getElementById(id).value || '').trim();
  if(raw === '') return {ok:false, msg:'Every price in the market is needed.'};
  var a = Number(raw.replace(/^\+/, ''));
  if(!isFinite(a)) return {ok:false, msg:'Prices must be numbers, for example -110 or +240.'};
  if(!amValid(a)) return {ok:false, msg:'American odds cannot fall between -100 and +100.'};
  return {ok:true, d: amToDec(a)};
}
function vgCalc(){
  var three = document.getElementById('vg-mode').value === '3';
  document.getElementById('vg-cwrap').hidden = !three;
  ['v-lc','v-lc2','v-pc','v-fc'].forEach(function(i){ document.getElementById(i).hidden = !three; });

  var keys = three ? ['vg-a','vg-b','vg-c'] : ['vg-a','vg-b'];
  var ds = [], msg = '';
  for(var i = 0; i < keys.length; i++){
    var r = vgRead(keys[i]);
    if(!r.ok){ msg = r.msg; break; }
    ds.push(r.d);
  }
  warn('vg-warn', msg);
  var outs = ['v-hold','v-over','v-sum','v-pa','v-fa','v-pb','v-fb','v-pc','v-fc'];
  if(msg){ outs.forEach(function(i){ set(i, DASH); }); return; }

  var ps = ds.map(decToProb);
  var S = ps.reduce(function(a,b){ return a+b; }, 0);
  if(!isFinite(S) || S <= 0){ outs.forEach(function(i){ set(i, DASH); }); return; }

  set('v-sum', fmtPct(S, 2));
  set('v-over', fmtPct(S - 1, 2) + (S < 1 ? '  (negative: total under 100%)' : ''));
  set('v-hold', fmtPct((S - 1)/S, 2));

  var lbl = ['v-pa','v-pb','v-pc'], fl = ['v-fa','v-fb','v-fc'];
  for(var j = 0; j < 3; j++){
    if(j >= ps.length){ set(lbl[j], DASH); set(fl[j], DASH); continue; }
    var q = ps[j]/S;
    set(lbl[j], fmtPct(ps[j], 2) + '  →  ' + fmtPct(q, 2));
    set(fl[j], fmtAm(probToAm(q)) + '  (' + fmtDec(1/q, 4) + ')');
  }
}
bind(['vg-mode','vg-a','vg-b','vg-c'], vgCalc);
vgCalc();
})();

/* ---- parlay-calculator ---- */
if (document.getElementById('pl-n')) (function () {
function plCalc(){
  var n = Math.floor(num(document.getElementById('pl-n')));
  if(!isFinite(n)) n = 0;
  n = Math.max(0, Math.min(12, n));
  for(var i = 0; i < 12; i++){
    document.getElementById('pl-row-' + i).hidden = (i >= n);
  }
  var msg = '';
  if(!(n >= 2)) msg = 'A parlay needs at least 2 legs (maximum 12).';

  var stake = num(document.getElementById('pl-stake'));
  var h = num(document.getElementById('pl-hold'))/100;
  if(!msg && (!isFinite(stake) || stake <= 0)) msg = 'Stake must be greater than zero.';
  if(!msg && (!isFinite(h) || h < 0 || h >= 1)) msg = 'Assumed hold must be at least 0% and below 100%.';

  var Dbook = 1, Pfair = 1;
  if(!msg){
    for(var j = 0; j < n; j++){
      var raw = (document.getElementById('pl-' + j).value || '').trim();
      if(raw === ''){ msg = 'Leg ' + (j+1) + ' is empty.'; break; }
      var a = Number(raw.replace(/^\+/, ''));
      if(!isFinite(a)){ msg = 'Leg ' + (j+1) + ' must be a number, for example -110.'; break; }
      if(!amValid(a)){ msg = 'Leg ' + (j+1) + ': American odds cannot fall between -100 and +100.'; break; }
      var d = amToDec(a);
      Dbook *= d;
      Pfair *= decToProb(d)*(1 - h);
    }
  }
  warn('pl-warn', msg);
  var outs = ['p-book','p-bdec','p-bprob','p-fair','p-fprob','p-hold','p-ev','p-ret','p-single'];
  if(msg || !isFinite(Dbook) || !isFinite(Pfair) || Pfair <= 0){
    outs.forEach(function(i){ set(i, DASH); });
    return;
  }
  var Dfair = 1/Pfair;
  var Hpar = 1 - Pfair*Dbook;
  set('p-book', fmtAm(decToAm(Dbook)));
  set('p-bdec', fmtDec(Dbook, 4));
  set('p-bprob', fmtPct(1/Dbook, 2));
  set('p-fair', fmtAm(decToAm(Dfair)) + '  (' + fmtDec(Dfair, 4) + ')');
  set('p-fprob', fmtPct(Pfair, 2));
  set('p-hold', fmtPct(Hpar, 2) + '  vs ' + fmtPct(h, 2) + ' on one leg');
  set('p-ev', sign(-Hpar) + fmtPct(-Hpar, 2) + ' of stake');
  set('p-ret', fmtNum(stake*Dbook, 2) + ' u total (' + fmtNum(stake*(Dbook-1), 2) + ' u profit)');
  set('p-single', 'a single bet at this hold costs ' + fmtPct(h, 2));
}
bind(['pl-n','pl-stake','pl-hold'], plCalc);
for(var _i = 0; _i < 12; _i++) bind(['pl-' + _i], plCalc);
plCalc();
})();

/* ---- bankroll-kelly ---- */
if (document.getElementById('k-bank')) (function () {
function kGrowth(f, p, b){
  if(f <= 0) return 0;
  if(f >= 1) return -Infinity;
  var w = 1 + f*b, l = 1 - f;
  if(w <= 0 || l <= 0) return -Infinity;
  return p*Math.log(w) + (1 - p)*Math.log(l);
}
function fmtG(g){ g = z(g); return (isFinite(g)) ? (sign(g) + (g*100).toFixed(2) + '% / bet') : 'ruinous'; }
function kCalc(){
  var bank = num(document.getElementById('k-bank'));
  var raw = (document.getElementById('k-am').value || '').trim();
  var a = raw === '' ? NaN : Number(raw.replace(/^\+/, ''));
  var p = num(document.getElementById('k-p'))/100;
  var flat = num(document.getElementById('k-flat'))/100;
  var msg = '';
  if(raw === '') msg = 'Enter an American price, for example +120.';
  else if(!isFinite(a)) msg = 'Price must be a number, for example -110 or +120.';
  else if(!amValid(a)) msg = 'American odds cannot fall between -100 and +100.';
  else if(!isFinite(bank) || bank <= 0) msg = 'Bankroll must be greater than zero.';
  else if(!isFinite(p) || p <= 0 || p >= 1) msg = 'Win probability must be above 0% and below 100%.';
  warn('k-warn', msg);
  var outs = ['k-full','k-fullamt','k-half','k-quart','k-edge','k-ev','k-g1','k-g2','k-gf','k-flatamt','k-over'];
  if(msg){ outs.forEach(function(i){ set(i, DASH); }); return; }

  var d = amToDec(a), b = d - 1, p0 = 1/d;
  var f = (p*d - 1)/b;
  var noBet = !(f > 0);
  set('k-full', noBet ? '0.00%  (no bet)' : fmtPct(f, 2));
  set('k-fullamt', noBet ? 'stake nothing' : fmtNum(f*bank, 2));
  set('k-half', noBet ? 'stake nothing' : fmtPct(f/2, 2) + '  =  ' + fmtNum(f*bank/2, 2));
  set('k-quart', noBet ? 'stake nothing' : fmtPct(f/4, 2) + '  =  ' + fmtNum(f*bank/4, 2));
  set('k-edge', sign(p - p0) + fmtPct(p - p0, 2) + '  (break-even ' + fmtPct(p0, 2) + ')');
  set('k-ev', noBet ? DASH : (fmtPct(p*d - 1, 2) + ' of stake  =  ' + fmtNum((p*d - 1)*f*bank, 2)));
  set('k-g1', noBet ? DASH : fmtG(kGrowth(Math.min(f, 0.999999), p, b)));
  set('k-g2', noBet ? DASH : fmtG(kGrowth(Math.min(f/2, 0.999999), p, b)));
  set('k-over', noBet ? DASH
      : (2*f >= 1 ? fmtPct(2*f, 2) + '  (more than the whole bankroll: not stakeable)'
                  : fmtPct(2*f, 2) + '  =  ' + fmtNum(2*f*bank, 2)
                    + '  (growth ' + fmtG(kGrowth(2*f, p, b)) + ')'));
  if(isFinite(flat) && flat > 0 && flat < 1){
    set('k-gf', fmtG(kGrowth(flat, p, b)));
    set('k-flatamt', fmtPct(flat, 2) + '  =  ' + fmtNum(flat*bank, 2));
  } else if(isFinite(flat) && flat >= 1){
    set('k-gf', 'a stake of the whole bankroll risks ruin on one bet');
    set('k-flatamt', fmtNum(bank, 2));
  } else {
    set('k-gf', DASH); set('k-flatamt', DASH);
  }
}
bind(['k-bank','k-am','k-p','k-flat'], kCalc);
kCalc();
})();
})();
