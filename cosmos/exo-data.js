/* 系外行星資料與計算。數值取自發現論文與 NASA Exoplanet Archive 的近似值，會隨新觀測更新；僅供教學。
   單位：a(AU)、R(地球半徑)、P(天)、S(地球接受的恆星光量=1)、L(太陽光度=1)、dist(光年)、M(地球質量) */
(function (root) {
  'use strict';
  var AU_KM = 149597870.7, RSUN_KM = 695700, REARTH_KM = 6371, LY_KM = 9.4607e12;
  var SYS = [
    { id: 'sol', n: '太陽系（參考）', star: '太陽', type: 'G2V', teff: 5772, R: 1, L: 1, dist: 0, age: '約 46 億年', planets: [
      { id: 'mercury', n: '水星', a: .387, R: .383, P: 87.97, S: 6.67, look: 'mercury' }, { id: 'venus', n: '金星', a: .723, R: .949, P: 224.7, S: 1.91, look: 'venus' },
      { id: 'earth', n: '地球', a: 1, R: 1, P: 365.25, S: 1, look: 'earth' }, { id: 'mars', n: '火星', a: 1.524, R: .532, P: 687, S: .43, look: 'mars' }, { id: 'jupiter', n: '木星', a: 5.203, R: 11.2, P: 4333, S: .037, look: 'jupiter' }] },
    { id: 'k452', n: 'Kepler-452', star: 'Kepler-452', type: 'G2V', teff: 5757, R: 1.11, L: 1.2, dist: 1400, age: '約 60 億年', kepler: true, ra: 19.7336, dec: 44.2775, planets: [
      { id: 'k452b', n: 'Kepler-452b', a: 1.046, R: 1.63, P: 384.8, S: 1.1, cand: true, look: 'earth', lookNote: '假想的類地外觀',
        note: '2015 年公布，被稱為「地球的表親」：繞著和太陽幾乎一樣的恆星，一年約 385 天。但它比地球大 60%，不一定是岩石行星；2018 年也有研究質疑它的訊號可靠度。' }] },
    { id: 'k186', n: 'Kepler-186', star: 'Kepler-186', type: 'M1V', teff: 3788, R: .52, L: .06, dist: 580, age: '約 40 億年', kepler: true, ra: 19.9102, dec: 43.955, planets: [
      { id: 'k186b', n: 'Kepler-186b', a: .0343, R: 1.07, P: 3.89 }, { id: 'k186c', n: 'Kepler-186c', a: .0451, R: 1.25, P: 7.27 }, { id: 'k186d', n: 'Kepler-186d', a: .0781, R: 1.4, P: 13.34 }, { id: 'k186e', n: 'Kepler-186e', a: .11, R: 1.27, P: 22.41 },
      { id: 'k186f', n: 'Kepler-186f', a: .432, R: 1.17, P: 129.9, S: .32, cand: true, look: 'mars', lookNote: '假想：偏冷的類地行星',
        note: '2014 年發現，是第一顆在其他恆星宜居帶內、大小接近地球的行星。它的恆星是暗紅的紅矮星，這裡只接收到地球約三分之一的光。' }] },
    { id: 'k62', n: 'Kepler-62', star: 'Kepler-62', type: 'K2V', teff: 4925, R: .64, L: .21, dist: 1200, age: '約 70 億年', kepler: true, ra: 18.8808, dec: 45.3497, planets: [
      { id: 'k62b', n: 'Kepler-62b', a: .0553, R: 1.31, P: 5.71 }, { id: 'k62c', n: 'Kepler-62c', a: .095, R: .54, P: 12.44 }, { id: 'k62d', n: 'Kepler-62d', a: .12, R: 1.95, P: 18.16 },
      { id: 'k62e', n: 'Kepler-62e', a: .427, R: 1.61, P: 122.4, S: 1.2, cand: true, look: 'neptune', lookNote: '假想：可能是水世界',
        note: '2013 年發現的「超級地球」，接近宜居帶的內緣，可能很溫暖。半徑 1.6 倍，較可能含有大量水或氣體。' },
      { id: 'k62f', n: 'Kepler-62f', a: .718, R: 1.41, P: 267.3, S: .41, cand: true, look: 'earth', lookNote: '假想：可能的海洋世界',
        note: '和 62e 同系統，位於宜居帶偏外側，一年約 267 天，接收約 41% 的地球光量。若有足夠的溫室效應，表面可能有液態水。' }] },
    { id: 'k442', n: 'Kepler-442', star: 'Kepler-442', type: 'K 型', teff: 4402, R: .6, L: .117, dist: 1200, age: '約 29 億年', kepler: true, planets: [
      { id: 'k442b', n: 'Kepler-442b', a: .409, R: 1.34, P: 112.3, S: .7, cand: true, look: 'earth', lookNote: '假想的類地外觀',
        note: '2015 年發現，繞著穩定的橘色 K 型恆星，接收約 70% 的地球光量。大小約地球的 1.34 倍，是 Kepler 候選中「大小與光量都不錯」的一顆。' }] },
    { id: 'k22', n: 'Kepler-22', star: 'Kepler-22', type: 'G5V', teff: 5518, R: .98, L: .79, dist: 640, age: '約 40 億年', kepler: true, ra: 19.2811, dec: 47.8844, planets: [
      { id: 'k22b', n: 'Kepler-22b', a: .849, R: 2.38, P: 289.9, cand: true, look: 'neptune', lookNote: '假想：可能是海洋或氣體行星',
        note: '2011 年，Kepler 確認的第一顆位於宜居帶的行星。半徑約 2.4 倍地球，質量上限約 36 倍，可能比較像迷你海王星，而不是岩石行星。' }] },
    { id: 'k1649', n: 'Kepler-1649', star: 'Kepler-1649', type: 'M5V', teff: 3240, R: .23, L: .0032, dist: 300, age: '—', kepler: true, planets: [
      { id: 'k1649b', n: 'Kepler-1649b', a: .0489, R: 1, P: 8.69, S: 2.3 },
      { id: 'k1649c', n: 'Kepler-1649c', a: .0649, R: 1.06, P: 19.54, S: .75, cand: true, look: 'earth', lookNote: '假想的類地外觀',
        note: '2020 年才在舊的 Kepler 資料中被重新找出。大小約 1.06 倍地球、接收約 75% 的地球光量，在大小與光量上是目前最像地球的之一，但它的恆星是容易閃焰的紅矮星。' }] },
    { id: 't1', n: 'TRAPPIST-1', star: 'TRAPPIST-1', type: 'M8V', teff: 2566, R: .119, L: .000553, dist: 40.7, age: '約 76 億年', ra: 23.1081, dec: -5.0414, planets: [
      { id: 't1b', n: 'TRAPPIST-1b', a: .01154, R: 1.116, P: 1.51, S: 4.15 }, { id: 't1c', n: 'TRAPPIST-1c', a: .0158, R: 1.097, P: 2.42, S: 2.21 }, { id: 't1d', n: 'TRAPPIST-1d', a: .02227, R: .788, P: 4.05, S: 1.11 },
      { id: 't1e', n: 'TRAPPIST-1e', a: .02925, R: .92, P: 6.1, S: .65, cand: true, look: 'earth', lookNote: '假想的類地外觀',
        note: '2017 年公布的 7 顆地球大小行星之一，距離只有約 41 光年。大小、光量都與地球接近，是 JWST 最優先觀測的目標之一；目前還不確定它有沒有大氣。' },
      { id: 't1f', n: 'TRAPPIST-1f', a: .03849, R: 1.045, P: 9.21, S: .37, cand: true, look: 'earth', lookNote: '假想：偏冷的類地行星',
        note: '位於宜居帶外側，接收約 37% 的地球光量。若有足夠厚的大氣，表面可能有液態水。' },
      { id: 't1g', n: 'TRAPPIST-1g', a: .04683, R: 1.129, P: 12.35, S: .25, cand: true, look: 'mars', lookNote: '假想：偏冷的行星',
        note: '比 f 更遠、更冷，接收約 25% 的地球光量，需要強烈的溫室效應才可能維持液態水。' }, { id: 't1h', n: 'TRAPPIST-1h', a: .06189, R: .755, P: 18.77, S: .14 }] },
    { id: 'prox', n: '比鄰星', star: '比鄰星', type: 'M5.5Ve', teff: 3042, R: .154, L: .0017, dist: 4.24, age: '約 48 億年', ra: 14.4953, dec: -62.6794, planets: [
      { id: 'proxb', n: '比鄰星 b', a: .0485, R: 1.03, P: 11.19, S: .65, M: 1.07, minMass: true, estR: true, cand: true, look: 'mars', lookNote: '假想：半徑未知，外觀純屬想像',
        note: '離我們最近的系外行星（約 4.24 光年）。目前只知道質量下限約 1.07 倍地球，半徑未知（它不會從恆星前方經過）。但比鄰星常爆發強烈閃焰，可能剝除大氣。' }] },
    { id: 'toi700', n: 'TOI-700', star: 'TOI-700', type: 'M2V', teff: 3480, R: .42, L: .0233, dist: 101, age: '至少 15 億年', ra: 6.4731, dec: -65.5772, planets: [
      { id: 'toi700b', n: 'TOI-700b', a: .0637, R: 1.01, P: 9.98 }, { id: 'toi700c', n: 'TOI-700c', a: .0925, R: 2.63, P: 16.05 },
      { id: 'toi700d', n: 'TOI-700d', a: .163, R: 1.07, P: 37.42, S: .86, cand: true, look: 'earth', lookNote: '假想的類地外觀',
        note: '由 TESS（Kepler 的後繼者）在 2020 年發現，大小接近地球、位於宜居帶內，約 37 天繞一圈。2023 年同系統又發現 TOI-700e。' }, { id: 'toi700e', n: 'TOI-700e', a: .134, R: .95, P: 27.8 }] },
    { id: 'lhs1140', n: 'LHS 1140', star: 'LHS 1140', type: 'M4.5V', teff: 3216, R: .216, L: .0044, dist: 49, age: '至少 50 億年', ra: .7498, dec: -15.2714, planets: [
      { id: 'lhsc', n: 'LHS 1140c', a: .027, R: 1.27, P: 3.78 },
      { id: 'lhsb', n: 'LHS 1140b', a: .0936, R: 1.73, P: 24.74, S: .5, M: 5.6, cand: true, look: 'neptune', lookNote: '假想：可能是含大量水的世界',
        note: '半徑約 1.7 倍、質量約 5.6 倍地球，密度顯示可能含有大量水。JWST 正在觀測它，已有可能是「水世界」的初步線索，但仍在確認。' }] },
    { id: 'k218', n: 'K2-18', star: 'K2-18', type: 'M2.5V', teff: 3457, R: .445, L: .0204, dist: 124, age: '—', ra: 11.504, dec: 7.5883, planets: [
      { id: 'k218b', n: 'K2-18b', a: .143, R: 2.61, P: 32.94, S: 1, M: 8.6, cand: true, look: 'neptune', lookNote: '假想：富含氫氣或水的次海王星',
        note: 'JWST 在 2023 年偵測到甲烷與二氧化碳，「海洋氫行星（hycean）」假說因此受到討論；2025 年有人宣稱發現可能的生命訊號，但目前仍有爭議、尚未被證實。' }] }
  ];
  function teq(S) { return 254.8 * Math.pow(S, .25); }
  function sOf(p, st) { return p.S != null ? p.S : st.L / (p.a * p.a); }
  function hz(L) { var s = Math.sqrt(L); return { cin: .97 * s, cout: 1.7 * s, oin: .75 * s, oout: 1.77 * s }; }
  function starRGB(T) {
    var t = T / 100, r, g, b;
    r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -.1332047592);
    g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -.0755148492);
    b = t >= 66 ? 255 : (t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307);
    function c(v) { return Math.max(0, Math.min(255, Math.round(v))); } return [c(r), c(g), c(b)];
  }
  function angDiam(st, a) { return 2 * Math.atan(st.R * RSUN_KM / (a * AU_KM)) * 180 / Math.PI; }
  function sim(x) { return 1 - Math.abs(x - 1) / (x + 1); }
  function esi(R, S) { return Math.sqrt(sim(R) * sim(S)); }
  function score(p, st) {
    var S = sOf(p, st), hzS = (S >= .35 && S <= 1.06) ? 2 : ((S >= .32 && S <= 1.78) ? 1 : 0), sz = p.R <= 1.25 ? 2 : (p.R <= 1.6 ? 1 : 0), t = st.type, ty = t.charAt(0), mnum = parseFloat(t.slice(1)) || 0,
      stp = (ty === 'G' || ty === 'K') ? 2 : (ty === 'M' && mnum < 4 ? 1 : 0), ds = st.dist <= 50 ? 2 : (st.dist <= 500 ? 1 : 0);
    return { hz: hzS, size: sz, star: stp, dist: ds, total: hzS + sz + stp + ds, S: S, locked: ty === 'M' && hzS > 0 };
  }
  var SPEEDS = [['航海家 1 號（約 17 km/s）', 17], ['帕克太陽探測器峰值（約 192 km/s）', 192], ['光速的 1%（約 3,000 km/s）', 2997.9], ['光速的 10%', 29979.2], ['光速的 20%（突破星擊計畫的目標）', 59958.5], ['光速', 299792.458]];
  function travelYears(ly, kms) { return ly * LY_KM / kms / 31557600; }
  root.EXO = { SYS: SYS, teq: teq, sOf: sOf, hz: hz, starRGB: starRGB, angDiam: angDiam, esi: esi, score: score, SPEEDS: SPEEDS, travelYears: travelYears, AU_KM: AU_KM, RSUN_KM: RSUN_KM, REARTH_KM: REARTH_KM,
    flat: function () { var o = []; SYS.forEach(function (s) { s.planets.forEach(function (p) { o.push({ p: p, s: s }); }); }); return o; },
    cands: function () { return root.EXO.flat().filter(function (x) { return x.p.cand; }); } };
})(window);
