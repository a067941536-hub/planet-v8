/* 固體天體第一人稱引擎（冥王星／泰坦／木衛二）：CPU 地形網格（分層、隨相機重建）＋ 陰影 ＋ 走路／跳躍／飛行。
   地形函式由各頁面的 cfg 提供，這裡提供雜訊、山脊、細胞（Voronoi）與撞擊坑工具：SURFACE.U */
(function (root) {
  'use strict';
  var D2R = Math.PI / 180, TAU = Math.PI * 2;
  function cl01(t) { return t < 0 ? 0 : (t > 1 ? 1 : t); }
  function sm(a, b, x) { var t = cl01((x - a) / (b - a)); return t * t * (3 - 2 * t); }
  function mixc(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  function rgb(c, a) { return 'rgba(' + Math.round(Math.min(1, c[0]) * 255) + ',' + Math.round(Math.min(1, c[1]) * 255) + ',' + Math.round(Math.min(1, c[2]) * 255) + ',' + (a == null ? 1 : a) + ')'; }
  /* ---------- 地形工具 ---------- */
  function hash2(ix, iy, s) { var h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(s | 0, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
  function noise(x, y, s) { var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); var a = hash2(ix, iy, s), b = hash2(ix + 1, iy, s), c = hash2(ix, iy + 1, s), d = hash2(ix + 1, iy + 1, s); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; }
  function fbm(x, y, o, s) { var v = 0, a = .5, i; for (i = 0; i < o; i++) { v += a * noise(x, y, s + i * 7); x = x * 2.03 + 17.3; y = y * 2.03 + 9.1; a *= .5; } return v; }
  function ridge(x, y, o, s) { var v = 0, a = .5, i; for (i = 0; i < o; i++) { var n = 1 - Math.abs(noise(x, y, s + i * 5) * 2 - 1); v += a * n * n; x = x * 2.07 + 3.1; y = y * 2.07 + 7.7; a *= .5; } return v; }
  function cell(x, y, s) { var ix = Math.floor(x), iy = Math.floor(y), f1 = 9, f2 = 9, id = 0, i, j; for (j = -1; j <= 1; j++) for (i = -1; i <= 1; i++) { var cx = ix + i + hash2(ix + i, iy + j, s), cy = iy + j + hash2(ix + i, iy + j, s + 11), d = Math.hypot(cx - x, cy - y); if (d < f1) { f2 = f1; f1 = d; id = hash2(ix + i, iy + j, s + 23); } else if (d < f2) f2 = d; } return [f1, f2, id]; }
  /* 撞擊坑：網格每格最多一個坑。cs＝格邊長（m）、dens＝出現機率、rMax＝最大半徑占格比例 */
  function craters(x, z, cs, s, dens, rMax, depthK) {
    var ix = Math.floor(x / cs), iz = Math.floor(z / cs), h = 0, i, j;
    for (j = -1; j <= 1; j++) for (i = -1; i <= 1; i++) { var a = ix + i, b = iz + j; if (hash2(a, b, s + 3) > dens) continue;
      var cx = (a + .2 + .6 * hash2(a, b, s + 5)) * cs, cz = (b + .2 + .6 * hash2(a, b, s + 7)) * cs, r = cs * rMax * (.25 + .75 * Math.pow(hash2(a, b, s + 9), 2)), d = Math.hypot(x - cx, z - cz) / r;
      if (d < 1.6) { var dep = r * (depthK || .2); h += d < 1 ? -dep * (1 - d * d) + dep * .1 * Math.exp(-Math.pow((d - 1) * 6, 2)) : dep * .12 * Math.exp(-Math.pow((d - 1) * 4.5, 2)); } }
    return h;
  }
  var U = { hash2: hash2, noise: noise, fbm: fbm, ridge: ridge, cell: cell, craters: craters, sm: sm, cl01: cl01, mixc: mixc };
  /* ---------- 著色器 ---------- */
  var VS = 'precision highp float;attribute vec3 aP;attribute vec3 aN;attribute vec4 aC;attribute float aS;uniform mat4 uP;uniform mat4 uV;uniform vec3 uOff;uniform float uR;varying vec3 vN;varying vec4 vC;varying float vS;varying vec3 vRel;varying vec2 vXZ;' +
    'void main(){vec3 p=aP+uOff;float d2=p.x*p.x+p.z*p.z;p.y-=d2/(2.*uR);vRel=p;vN=aN;vC=aC;vS=aS;vXZ=aP.xz;gl_Position=uP*uV*vec4(p,1.);}';
  var FS = 'precision highp float;varying vec3 vN;varying vec4 vC;varying float vS;varying vec3 vRel;varying vec2 vXZ;uniform vec3 uSun,uSunC,uAmb,uFog;uniform float uSunI,uFogD,uDet;' +
    'float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float nz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+vec2(1.,1.)),f.x),f.y);}' +
    'void main(){vec3 N=normalize(vN);float d=length(vRel);vec3 V=-vRel/max(d,.001);float dif=max(dot(N,uSun),0.)*(1.-vS)*uSunI;vec3 base=vC.rgb;' +
    'float dn=(nz(vXZ*uDet)*.6+nz(vXZ*uDet*3.7)*.4);float fade=1.-smoothstep(200.,2500.,d);base*=1.+(dn-.5)*.5*fade;' +
    'vec3 c=base*(dif*uSunC+uAmb);' +
    'if(vC.a>.5&&vC.a<1.5){float fr=pow(1.-clamp(V.y,0.,1.),3.);vec3 Rf=reflect(-uSun,vec3(0.,1.,0.));float sp=pow(max(dot(Rf,V),0.),90.);c=mix(base*(uAmb*.8+.04),uFog*.5,fr*.6)+uSunC*sp*uSunI*(1.-vS)*.6;}' +
    'if(vC.a>1.5)c+=vec3(1.,.42,.1)*(.9+.6*dn)*1.4;float f=1.-exp(-d/uFogD);c=mix(c,uFog,clamp(f,0.,.98));c=c/(1.+c*.22);c=pow(c,vec3(.94));gl_FragColor=vec4(c,1.);}';

  function start(cfg) {
    var sky = document.getElementById('sky'), sx = sky.getContext('2d'), glc = document.getElementById('gl');
    var gl = glc.getContext('webgl', { alpha: true, antialias: QUALITY.level !== 'low', premultipliedAlpha: false }) || glc.getContext('experimental-webgl');
    if (!gl) { document.getElementById('nogl').style.display = 'flex'; return; }
    var W, H, dpr, R = cfg.R, $ = function (id) { return document.getElementById(id); };
    function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; }
    var pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    var UL = {}; ['uP', 'uV', 'uOff', 'uR', 'uSun', 'uSunC', 'uAmb', 'uFog', 'uSunI', 'uFogD', 'uDet'].forEach(function (k) { UL[k] = gl.getUniformLocation(pr, k); });
    var A = { P: gl.getAttribLocation(pr, 'aP'), N: gl.getAttribLocation(pr, 'aN'), C: gl.getAttribLocation(pr, 'aC'), S: gl.getAttribLocation(pr, 'aS') };
    gl.enable(gl.DEPTH_TEST);
    /* ---------- 地形網格圖層 ---------- */
    var q = QUALITY.cfg, nq = Math.max(.55, q.mesh);
    var LAY = [{ ext: cfg.ext[3], n: Math.round(88 * nq), near: 60e3, far: 9e6, lod: cfg.ext[3] / 44 }, { ext: cfg.ext[2], n: Math.round(112 * nq), near: 4e3, far: 700e3, lod: cfg.ext[2] / 56 }, { ext: cfg.ext[1], n: Math.round(128 * nq), near: 250, far: 40e3, lod: cfg.ext[1] / 64 }, { ext: cfg.ext[0], n: Math.round(120 * nq), near: .15, far: 2200, lod: cfg.ext[0] / 60 }];
    LAY.forEach(function (L, i) { L.i = i; L.cell = 2 * L.ext / L.n; L.cx = 1e15; L.cz = 1e15; L.step = L.ext * .16; L.H = new Float32Array((L.n + 1) * (L.n + 1)); L.data = new Float32Array((L.n + 1) * (L.n + 1) * 11); L.buf = gl.createBuffer();
      var n = L.n, ix = new Uint16Array(n * n * 6), p = 0, a, b, c, d, ii, jj; for (jj = 0; jj < n; jj++) for (ii = 0; ii < n; ii++) { a = jj * (n + 1) + ii; b = a + 1; c = a + n + 1; d = c + 1; ix[p++] = a; ix[p++] = c; ix[p++] = b; ix[p++] = b; ix[p++] = c; ix[p++] = d; }
      L.idx = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, L.idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); L.idxN = ix.length; L.sunKey = null; });
    var liquid = cfg.liquid == null ? -1e9 : cfg.liquid;
    function build(L, cx, cz) {
      var n = L.n, ext = L.ext, c = L.cell, i, j, k, nxt = LAY[L.i - 1], coarseLod = nxt ? nxt.cell * 1.6 : 0;
      L.cx = cx; L.cz = cz;
      for (j = 0; j <= n; j++) for (i = 0; i <= n; i++) { var x = cx - ext + i * c, z = cz - ext + j * c, h = cfg.height(x, z, L.cell);
        if (nxt) { var r = Math.max(Math.abs(i - n / 2), Math.abs(j - n / 2)) / (n / 2), bl = sm(.72, 1, r); if (bl > 0) h += (cfg.height(x, z, coarseLod) - h) * bl; }
        L.H[j * (n + 1) + i] = h; }
      var D = L.data, o = 0;
      for (j = 0; j <= n; j++) for (i = 0; i <= n; i++) { k = j * (n + 1) + i; var hh = L.H[k], x2 = cx - ext + i * c, z2 = cz - ext + j * c, hl = L.H[j * (n + 1) + Math.max(i - 1, 0)], hr = L.H[j * (n + 1) + Math.min(i + 1, n)], hu = L.H[Math.max(j - 1, 0) * (n + 1) + i], hd = L.H[Math.min(j + 1, n) * (n + 1) + i];
        var nx = (hl - hr) / (2 * c), nz = (hu - hd) / (2 * c), nl = Math.hypot(nx, 1, nz), isL = hh < liquid, col = cfg.color(x2, z2, hh, Math.hypot(nx, nz), L.cell), yv = isL ? liquid : hh;
        if (isL) { nx = 0; nz = 0; nl = 1; col = cfg.liquidColor || [.03, .03, .03]; }
        D[o++] = x2 - cx; D[o++] = yv; D[o++] = z2 - cz; D[o++] = nx / nl; D[o++] = 1 / nl; D[o++] = nz / nl; D[o++] = col[0]; D[o++] = col[1]; D[o++] = col[2]; D[o++] = isL ? 1 : (col[3] || 0); D[o++] = 0; }
      L.sunKey = null; L.dirty = true;
    }
    function shade(L, sun) { // 沿太陽方向在本圖層的高度格上做陰影追蹤
      var n = L.n, c = L.cell, ext = L.ext, hx = sun[0], hz = sun[2], hl = Math.hypot(hx, hz) || 1, ty = sun[1] / hl; hx /= hl; hz /= hl; var D = L.data, i, j, s, st, v;
      for (j = 0; j <= n; j++) for (i = 0; i <= n; i++) { var k = j * (n + 1) + i, o = k * 11 + 10, h0 = Math.max(L.H[k], liquid), sdw = 0;
        if (sun[1] > .012 && L.i >= 2) { for (s = c * 1.3, st = 0; st < 14; st++, s *= 1.38) { var fx = i + hx * s / c, fz = j + hz * s / c; if (fx < 0 || fz < 0 || fx > n - 1 || fz > n - 1) break; var i0 = Math.floor(fx), j0 = Math.floor(fz), ax = fx - i0, az = fz - j0, hh = L.H[j0 * (n + 1) + i0] * (1 - ax) * (1 - az) + L.H[j0 * (n + 1) + i0 + 1] * ax * (1 - az) + L.H[(j0 + 1) * (n + 1) + i0] * (1 - ax) * az + L.H[(j0 + 1) * (n + 1) + i0 + 1] * ax * az; if (hh > h0 + s * ty + .4) { sdw = 1; break; } } }
        D[o] = sdw; }
      L.dirty = true; L.sunKey = sun[0].toFixed(2) + sun[1].toFixed(2) + sun[2].toFixed(2);
    }
    function upload(L) { gl.bindBuffer(gl.ARRAY_BUFFER, L.buf); gl.bufferData(gl.ARRAY_BUFFER, L.data, gl.DYNAMIC_DRAW); L.dirty = false; }
    function groundAt(x, z) { var L = LAY[3]; if (Math.abs(x - L.cx) < L.ext - L.cell * 2 && Math.abs(z - L.cz) < L.ext - L.cell * 2) { var fx = (x - (L.cx - L.ext)) / L.cell, fz = (z - (L.cz - L.ext)) / L.cell, i0 = Math.floor(fx), j0 = Math.floor(fz), ax = fx - i0, az = fz - j0, n1 = L.n + 1, hh = L.H[j0 * n1 + i0] * (1 - ax) * (1 - az) + L.H[j0 * n1 + i0 + 1] * ax * (1 - az) + L.H[(j0 + 1) * n1 + i0] * (1 - ax) * az + L.H[(j0 + 1) * n1 + i0 + 1] * ax * az; return Math.max(hh, liquid); } return Math.max(cfg.height(x, z, 3), liquid); }
    /* ---------- 狀態 ---------- */
    var S = { x: 0, z: 0, py: 1.7, vy: 0, yaw: 0, pitch: 0, fov: 64, tfov: 64, hours: cfg.hours0, decl: cfg.decl0, keys: {}, fly: false, lapse: false, t: 0, q: [0, 0, 0, 0], look: 0, vx: 0, vz: 0, lookTo: null, place: 0, travel: 0, jumpMax: 0, ground: 0, onGround: true, visited: {} };
    var eye = cfg.eye || 1.7;
    function dirHD(Hh, dl, lat) { var d = dl * D2R, E = -Math.cos(d) * Math.sin(Hh), N = Math.sin(d) * Math.cos(lat) - Math.cos(d) * Math.sin(lat) * Math.cos(Hh), Uu = Math.sin(d) * Math.sin(lat) + Math.cos(d) * Math.cos(lat) * Math.cos(Hh); return { el: Math.asin(Math.max(-1, Math.min(1, Uu))) / D2R, dir: [E, Uu, -N] }; }
    function latlon() { var lat = Math.max(-1.5, Math.min(1.5, -S.z / R)); return { lat: lat, lon: S.x / R }; }
    function sunNow() { var ll = latlon(), loc = ((S.hours % cfg.day) + cfg.day) % cfg.day; return dirHD(((loc - cfg.day / 2) / cfg.day) * TAU + ll.lon, S.decl, ll.lat); }
    function fixedBody(b) { var ll = latlon(), lat = ll.lat, lon = ll.lon - (b.lon0 || 0), D = b.dist, Ox = R * Math.cos(lat) * Math.cos(lon), Oy = R * Math.cos(lat) * Math.sin(lon), Oz = R * Math.sin(lat), Vx = D - Ox, Vy = -Oy, Vz = -Oz, dist = Math.hypot(Vx, Vy, Vz),
        e = -Math.sin(lon) * Vx + Math.cos(lon) * Vy, nn = -Math.sin(lat) * Math.cos(lon) * Vx - Math.sin(lat) * Math.sin(lon) * Vy + Math.cos(lat) * Vz, u = (Math.cos(lat) * Math.cos(lon) * Vx + Math.cos(lat) * Math.sin(lon) * Vy + Math.sin(lat) * Vz); return { dir: [e / dist, u / dist, -nn / dist], alt: Math.asin(u / dist) / D2R, dist: dist, ang: b.D / dist, b: b }; }
    function skyState(el) { var t = cl01((el + 6) / 18), c = cfg.sky; return { hor: mixc(c.night, c.hor, t), zen: mixc(c.night, c.zen, t), t: t, stars: cfg.stars * (1 - (cfg.starsDay ? 0 : t * .95)) }; }
    function persp(f, a, n, fr) { var t = 1 / Math.tan(f / 2), m = new Float32Array(16); m[0] = t / a; m[5] = t; m[10] = (fr + n) / (n - fr); m[11] = -1; m[14] = 2 * fr * n / (n - fr); return m; }
    function basisV() { var cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch), f = [sy * cp, sp, -cy * cp], r = [cy, 0, sy], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]; return { f: f, r: r, u: u }; }
    function viewR(B) { var m = new Float32Array(16); m[0] = B.r[0]; m[4] = B.r[1]; m[8] = B.r[2]; m[1] = B.u[0]; m[5] = B.u[1]; m[9] = B.u[2]; m[2] = -B.f[0]; m[6] = -B.f[1]; m[10] = -B.f[2]; m[15] = 1; return m; }
    function proj(v, B) { var cx = v[0] * B.r[0] + v[1] * B.r[1] + v[2] * B.r[2], cy = v[0] * B.u[0] + v[1] * B.u[1] + v[2] * B.u[2], cz = v[0] * B.f[0] + v[1] * B.f[1] + v[2] * B.f[2]; if (cz <= .02) return null; var f = (H / 2) / Math.tan(S.fov * D2R / 2); return [W / 2 + cx / cz * f, H / 2 - cy / cz * f, f, cz]; }
    var STARS = []; for (var si = 0, SN = Math.round(1800 * QUALITY.cfg.sky); si < SN; si++) { var u0 = Math.random() * 2 - 1, a0 = Math.random() * TAU, rr0 = Math.sqrt(1 - u0 * u0); STARS.push([rr0 * Math.cos(a0), u0, rr0 * Math.sin(a0), Math.pow(Math.random(), 3.2) * .85 + .1]); }
    /* ---------- 天空 ---------- */
    function drawSky(B, sun) {
      sx.setTransform(dpr, 0, 0, dpr, 0, 0); var f = (H / 2) / Math.tan(S.fov * D2R / 2), hy = H / 2 + Math.tan(S.pitch) * f;
      var g = sx.createLinearGradient(0, hy, 0, hy - f * 1.9); g.addColorStop(0, rgb(SK.hor)); g.addColorStop(1, rgb(SK.zen)); sx.fillStyle = rgb(SK.hor); sx.fillRect(0, 0, W, H); sx.fillStyle = g; sx.fillRect(0, 0, W, Math.max(0, hy));
      if (cfg.haze) { var hg = sx.createLinearGradient(0, hy - f * .09, 0, hy); hg.addColorStop(0, rgb(cfg.haze, 0)); hg.addColorStop(1, rgb(cfg.haze, .5 * (.3 + .7 * SK.t + (cfg.hazeNight || 0)))); sx.fillStyle = hg; sx.fillRect(0, hy - f * .09, W, f * .09); }
      var sa = SK.stars; if (sa > .02) { sx.globalCompositeOperation = 'lighter'; STARS.forEach(function (s) { var p = proj(s, B); if (!p || p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H) return; sx.fillStyle = 'rgba(225,232,255,' + (s[3] * sa) + ')'; var r = .5 + s[3] * 1.3; sx.fillRect(p[0] - r / 2, p[1] - r / 2, r, r); }); sx.globalCompositeOperation = 'source-over'; }
      S.bodyInfo = (cfg.bodies || []).map(function (b) { var fb = fixedBody(b); if (fb.alt < -2) return { fb: fb, p: null, r: 0 }; var p = proj(fb.dir, B), r = Math.max(1.5, fb.ang * f / 2); if (!p) return { fb: fb, p: null, r: r };
        var lx = sun.dir[0] * B.r[0] + sun.dir[1] * B.r[1] + sun.dir[2] * B.r[2], ly = sun.dir[0] * B.u[0] + sun.dir[1] * B.u[1] + sun.dir[2] * B.u[2], ll = Math.hypot(lx, ly) || 1, lit = cl01((1 - (sun.dir[0] * fb.dir[0] + sun.dir[1] * fb.dir[1] + sun.dir[2] * fb.dir[2])) / 2 * 1.15);
        sx.save(); sx.beginPath(); sx.arc(p[0], p[1], r, 0, TAU); sx.clip(); var c = b.col, gg = sx.createRadialGradient(p[0] + lx / ll * r * (1 - lit) * 1.4, p[1] - ly / ll * r * (1 - lit) * 1.4, r * .05, p[0], p[1], r * 1.15); gg.addColorStop(0, rgb(c, 1)); gg.addColorStop(.55, rgb(mixc(c, [0, 0, 0], .35), 1)); gg.addColorStop(1, rgb(mixc(c, [0, 0, 0], .8), 1)); sx.fillStyle = gg; sx.fillRect(p[0] - r, p[1] - r, 2 * r, 2 * r);
        if (b.bands) { var k; for (k = 0; k < b.bands.length; k++) { var bd = b.bands[k]; sx.fillStyle = rgb(bd.c, bd.a); sx.fillRect(p[0] - r, p[1] + (bd.y - .5) * 2 * r, 2 * r, bd.h * 2 * r); } if (b.spot) { sx.fillStyle = 'rgba(190,80,50,.75)'; sx.beginPath(); sx.ellipse(p[0] + r * .28, p[1] + r * .22, r * .13, r * .08, 0, 0, TAU); sx.fill(); } }
        sx.restore(); if (r > 5 || S.fov < 30) { sx.fillStyle = 'rgba(235,240,255,.85)'; sx.font = '12px ' + getComputedStyle(document.body).fontFamily; sx.textAlign = 'left'; sx.fillText(b.n, p[0] + r + 6, p[1] + 4); } return { fb: fb, p: p, r: r }; });
      if (cfg.skyExtra) cfg.skyExtra(sx, { S: S, B: B, W: W, H: H, f: f, R: R, sun: sun, SK: SK, proj: function (v) { return proj(v, B); }, pt: function (dx, h, dz) { return worldPt(B, dx, h, dz); }, bodies: S.bodyInfo });
      if (sun.el > -4) { var sp = proj(sun.dir, B); if (sp) { var sr = Math.max(1.6, Math.tan(cfg.sunAng * D2R) * f), glow = cfg.sunGlow || 14, gr = sx.createRadialGradient(sp[0], sp[1], 0, sp[0], sp[1], sr * glow); gr.addColorStop(0, 'rgba(255,250,235,1)'); gr.addColorStop(.1, 'rgba(255,236,200,' + (.7 * (cfg.sunBright || 1)) + ')'); gr.addColorStop(.4, 'rgba(255,215,170,' + (.16 * (cfg.sunBright || 1)) + ')'); gr.addColorStop(1, 'rgba(255,215,170,0)'); sx.fillStyle = gr; sx.beginPath(); sx.arc(sp[0], sp[1], sr * glow, 0, TAU); sx.fill(); if (!cfg.noSunDisc) { sx.fillStyle = '#fffbf0'; sx.beginPath(); sx.arc(sp[0], sp[1], sr, 0, TAU); sx.fill(); } } }
    }
    var SK = null;
    function worldPt(B, dx, h, dz) { var camY = S.camY || 0, dd = dx * dx + dz * dz, v = [dx, h - camY - dd / (2 * R), dz], l = Math.hypot(v[0], v[1], v[2]) || 1; return proj([v[0] / l, v[1] / l, v[2] / l], B); }
    /* ---------- 輸入 ---------- */
    var locked = false;
    function lookBy(dx, dy) { S.lookTo = null; var k = S.fov / 70 * .0026; S.yaw += dx * k; S.pitch = Math.max(-1.45, Math.min(1.45, S.pitch - dy * k)); }
    document.addEventListener('mousemove', function (e) { if (locked) lookBy(e.movementX, e.movementY); });
    document.addEventListener('pointerlockchange', function () { locked = document.pointerLockElement === glc; });
    var drag = null;
    glc.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') { drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; glc.setPointerCapture(e.pointerId); return; } if (!locked) { var p = glc.requestPointerLock && glc.requestPointerLock(); if (p && p.catch) p.catch(function () {}); drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; } });
    glc.addEventListener('pointermove', function (e) { if (drag && !locked && drag.id === e.pointerId) { lookBy(e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; } });
    glc.addEventListener('pointerup', function () { drag = null; });
    glc.addEventListener('wheel', function (e) { e.preventDefault(); S.tfov = Math.max(10, Math.min(100, S.tfov * (e.deltaY < 0 ? .9 : 1.1))); }, { passive: false });
    addEventListener('keydown', function (e) { var k = e.key.toLowerCase(); S.keys[k] = true; if (e.code === 'Space') { S.keys[' '] = true; e.preventDefault(); } if (k === 'z') S.tfov = 28; if (k === 'm') lookBody(); if (k === 'f') toggleFly(); });
    addEventListener('keyup', function (e) { var k = e.key.toLowerCase(); S.keys[k] = false; if (e.code === 'Space') S.keys[' '] = false; if (k === 'z') S.tfov = 64; });
    var stick = $('stick'), knob = stick.querySelector('i'), jv = { x: 0, y: 0 }, sid = null;
    stick.addEventListener('pointerdown', function (e) { sid = e.pointerId; stick.setPointerCapture(e.pointerId); });
    stick.addEventListener('pointermove', function (e) { if (e.pointerId !== sid) return; var r = stick.getBoundingClientRect(), x = (e.clientX - r.left - 60) / 50, y = (e.clientY - r.top - 60) / 50, l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } jv.x = x; jv.y = y; knob.style.transform = 'translate(' + x * 30 + 'px,' + y * 30 + 'px)'; });
    stick.addEventListener('pointerup', function () { sid = null; jv.x = jv.y = 0; knob.style.transform = ''; });
    var jumpBtn = $('jumpBtn'); if (jumpBtn) jumpBtn.addEventListener('pointerdown', function () { S.keys[' '] = true; setTimeout(function () { S.keys[' '] = false; }, 120); });
    var tt = 0; function toast(m) { var t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(function () { t.classList.remove('show'); }, 4600); }
    function qdone(i) { if (i == null || S.q[i]) return; S.q[i] = 1; $('q' + (i + 1)).classList.add('done'); toast('任務完成：' + $('q' + (i + 1)).textContent); if (S.q.every(Boolean)) setTimeout(function () { toast('全部完成！你已經走遍了' + cfg.name + ' 🌌'); }, 4300); }
    function lookBody() { var bs = (S.bodyInfo || []).filter(function (b) { return b.fb.alt > 1; }); if (!bs.length) { toast(cfg.noBodyMsg || '天上沒有可看的天體'); return; } var b = bs[0].fb; S.lookTo = { yaw: Math.atan2(b.dir[0], -b.dir[2]), pitch: Math.asin(b.dir[1]) }; S.tfov = 30; toast('看向' + b.b.n + '：視直徑約 ' + (b.ang / D2R).toFixed(2) + '°（我們看月亮約 0.52°）'); }
    function toggleFly() { S.fly = !S.fly; $('bFly').classList.toggle('on', S.fly); $('bFly').textContent = S.fly ? '🛩 飛行中' : '🛩 飛行模式 (F)'; if (S.fly && S.py < 20) S.py = 30; toast(S.fly ? '飛行模式：空白鍵上升、C 下降、Shift 高速' : '回到步行模式'); }
    $('bFly').onclick = toggleFly; $('bMoon').onclick = lookBody;
    $('tloc').oninput = function () { S.hours = +this.value; S.lapse = false; $('bLapse').classList.remove('on'); };
    $('decl').oninput = function () { S.decl = +this.value; declUI(); };
    function declUI() { var d = S.decl; $('declTxt').textContent = '太陽赤緯 ' + (d >= 0 ? '+' : '') + d.toFixed(1) + '°'; }
    $('bLapse').onclick = function () { S.lapse = !S.lapse; this.classList.toggle('on', S.lapse); this.textContent = S.lapse ? '⏸ 停止快轉' : '▶ 快轉時間'; };
    var FI = 0, factEl = $('fact'); function nextFact() { factEl.style.opacity = 0; setTimeout(function () { factEl.textContent = cfg.facts[FI++ % cfg.facts.length]; factEl.style.opacity = 1; }, 700); } nextFact(); setInterval(nextFact, 14000);
    function setupPlaces() { var box = $('spawns'); box.innerHTML = ''; cfg.places.forEach(function (p, i) { var b = document.createElement('button'); b.className = 'btn' + (i === S.place ? ' on' : ''); b.textContent = p.n; b.onclick = function () { goPlace(i); }; box.appendChild(b); }); }
    function goPlace(i) { var p = cfg.places[i]; S.place = i; S.x = p.x; S.z = p.z; S.yaw = p.yaw; S.pitch = p.pitch || 0; S.vy = 0; S.vx = S.vz = 0; S.lookTo = null; S.fly = false; $('bFly').classList.remove('on'); $('bFly').textContent = '🛩 飛行模式 (F)'; S.py = eye + (p.up || 0); if (p.H0 != null) { var lon0 = p.x / R, loc0 = ((cfg.day / 2 + ((p.H0 * D2R - lon0) / TAU) * cfg.day) % cfg.day + cfg.day) % cfg.day; S.hours = loc0; $('tloc').value = loc0; } else if (p.hours != null) { S.hours = p.hours; $('tloc').value = p.hours; } setupPlaces(); if (i > 0 || S.started) toast(p.n + (p.note ? '：' + p.note : '')); S.visited[i] = 1; S.travel = 0; if (Object.keys(S.visited).length >= cfg.places.length) qdone(0); LAY.forEach(function (L) { L.cx = 1e15; }); }
    var AU = { ac: null, on: false };
    function audio() { if (AU.on) { AU.on = false; AU.g.gain.setTargetAtTime(0, AU.ac.currentTime, .3); return; } var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      if (!AU.ac) { var a = AU.ac = new AC(), b = a.createBuffer(1, a.sampleRate * 4, a.sampleRate), d = b.getChannelData(0), lp = 0; for (var i = 0; i < d.length; i++) { lp += ((Math.random() * 2 - 1) - lp) * (cfg.audioLP || .02); d[i] = lp * 3; }
        var ns = a.createBufferSource(); ns.buffer = b; ns.loop = true; var f1 = a.createBiquadFilter(); f1.type = 'lowpass'; f1.frequency.value = cfg.audioF || 220; AU.g = a.createGain(); AU.g.gain.value = 0; ns.connect(f1); f1.connect(AU.g); AU.g.connect(a.destination); ns.start(); }
      AU.ac.resume(); AU.on = true; AU.g.gain.setTargetAtTime(cfg.audioG || .5, AU.ac.currentTime, .6); }
    var bS = $('bSound'); bS.onclick = function () { audio(); bS.textContent = AU.on ? '🔊 環境音' : '🔇 環境音'; bS.classList.toggle('on', AU.on); };
    $('goBtn').onclick = function () { $('intro').classList.add('hide'); S.started = true; var p = glc.requestPointerLock && glc.requestPointerLock(); if (p && p.catch) p.catch(function () {}); if (!AU.on && cfg.audioG) { audio(); bS.textContent = '🔊 環境音'; bS.classList.add('on'); } toast('WASD 移動、空白鍵跳躍、F 飛行；按 M 看天上的天體'); };
    function resize() { dpr = QUALITY.dpr(); W = innerWidth; H = innerHeight;[sky, glc, $('hud')].forEach(function (c) { c.width = W * dpr; c.height = H * dpr; }); gl.viewport(0, 0, W * dpr, H * dpr); }
    addEventListener('resize', resize); resize(); QUALITY.onChange(function () { toast('套用畫質中…'); setTimeout(function () { location.reload(); }, 400); });
    /* ---------- 迴圈 ---------- */
    var last = 0, statT = 0, qT = 0, rebuilds = 0;
    function frame(t) {
      var dt = Math.min(.05, (t - last) / 1000 || 0); last = t; S.t += dt; S.fov += (S.tfov - S.fov) * Math.min(1, dt * 8);
      if (S.lookTo) { var dy = S.lookTo.yaw - S.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); S.yaw += dy * Math.min(1, dt * 5); S.pitch += (S.lookTo.pitch - S.pitch) * Math.min(1, dt * 5); }
      var k = S.keys, mx = 0, mz = 0; if (k.w || k.arrowup) mz += 1; if (k.s || k.arrowdown) mz -= 1; if (k.a) mx -= 1; if (k.d) mx += 1; if (k.arrowleft) S.yaw -= dt * 1.6; if (k.arrowright) S.yaw += dt * 1.6; mx += jv.x; mz -= jv.y;
      var l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
      var spd = S.fly ? cfg.flySpeed * (k.shift ? 16 : 1) : cfg.walk * (k.shift ? 3.6 : 1), fx = Math.sin(S.yaw), fz = -Math.cos(S.yaw), rx = Math.cos(S.yaw), rz = Math.sin(S.yaw);
      var tvx = (fx * mz + rx * mx) * spd, tvz = (fz * mz + rz * mx) * spd; S.vx += (tvx - S.vx) * Math.min(1, dt * (S.onGround || S.fly ? 6 : 1.2)); S.vz += (tvz - S.vz) * Math.min(1, dt * (S.onGround || S.fly ? 6 : 1.2));
      S.x += S.vx * dt; S.z += S.vz * dt; S.travel += Math.hypot(S.vx, S.vz) * dt;
      var gh = groundAt(S.x, S.z); S.ground = gh;
      if (S.fly) { var vv = 0; if (k[' ']) vv += 1; if (k.c) vv -= 1; S.py = Math.max(eye, S.py + vv * dt * (k.shift ? 600 : 30) * (S.py > 300 ? 8 : 1)); S.vy = 0; S.onGround = false; }
      else { if (S.onGround && k[' ']) { S.vy = cfg.jumpV; S.onGround = false; } S.vy -= cfg.g * dt; S.py += S.vy * dt; if (S.py <= eye) { S.py = eye; if (S.vy < 0) S.vy = 0; S.onGround = true; } else S.onGround = false; }
      S.jumpMax = Math.max(S.jumpMax, S.py - eye);
      if (S.lapse) { S.hours += dt * cfg.day / 45; $('tloc').value = ((S.hours % cfg.day) + cfg.day) % cfg.day; }
      var camY = gh + S.py, sun = sunNow(); S.camY = camY; SK = skyState(sun.el);
      // 圖層更新（每幀最多重建一層，避免卡頓）
      var did = false, li; for (li = LAY.length - 1; li >= 0 && !did; li--) { var L = LAY[li]; if (Math.abs(S.x - L.cx) > L.step || Math.abs(S.z - L.cz) > L.step) { var sn = L.cell * 4; build(L, Math.round(S.x / sn) * sn, Math.round(S.z / sn) * sn); shade(L, sun.dir); upload(L); did = true; rebuilds++; } }
      if (!did) for (li = 0; li < LAY.length && !did; li++) { var L2 = LAY[li], key = sun.dir[0].toFixed(2) + sun.dir[1].toFixed(2) + sun.dir[2].toFixed(2); if (L2.sunKey !== key && L2.cx < 1e14 && Math.abs(sun.dir[0] - (L2.sx || 9)) + Math.abs(sun.dir[1] - (L2.sy || 9)) > .02) { shade(L2, sun.dir); L2.sx = sun.dir[0]; L2.sy = sun.dir[1]; upload(L2); did = true; } else if (L2.dirty) { upload(L2); did = true; } }
      var B = basisV(); drawSky(B, sun);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      var V = viewR(B), amb = mixc(cfg.ambN, cfg.ambD, SK.t), fog = mixc(SK.hor, cfg.fogCol || SK.hor, .5), asp = W / H, fovr = S.fov * D2R, sI = sun.el > 0 ? cfg.sunI * Math.min(1, .25 + Math.sin(sun.el * D2R) * 1.3) : cfg.sunI * Math.max(0, 1 + sun.el / 4) * .15;
      gl.uniform3fv(UL.uSun, sun.dir); gl.uniform3fv(UL.uSunC, cfg.sunC); gl.uniform3fv(UL.uAmb, amb); gl.uniform3fv(UL.uFog, fog); gl.uniform1f(UL.uSunI, sI); gl.uniform1f(UL.uFogD, cfg.fogD); gl.uniform1f(UL.uR, R); gl.uniform1f(UL.uDet, cfg.detail || .8); gl.uniformMatrix4fv(UL.uV, false, V);
      LAY.forEach(function (L, i) { if (L.cx > 1e14) return; gl.uniformMatrix4fv(UL.uP, false, persp(fovr, asp, L.near, L.far)); gl.uniform3f(UL.uOff, L.cx - S.x, -camY, L.cz - S.z);
        gl.bindBuffer(gl.ARRAY_BUFFER, L.buf); gl.enableVertexAttribArray(A.P); gl.enableVertexAttribArray(A.N); gl.enableVertexAttribArray(A.C); gl.enableVertexAttribArray(A.S);
        gl.vertexAttribPointer(A.P, 3, gl.FLOAT, false, 44, 0); gl.vertexAttribPointer(A.N, 3, gl.FLOAT, false, 44, 12); gl.vertexAttribPointer(A.C, 4, gl.FLOAT, false, 44, 24); gl.vertexAttribPointer(A.S, 1, gl.FLOAT, false, 44, 40);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, L.idx); gl.drawElements(gl.TRIANGLES, L.idxN, gl.UNSIGNED_SHORT, 0); if (i < LAY.length - 1) gl.clear(gl.DEPTH_BUFFER_BIT); });
      var hxc = $('hud').getContext('2d'); hxc.setTransform(dpr, 0, 0, dpr, 0, 0); hxc.clearRect(0, 0, W, H); if (cfg.hudExtra) cfg.hudExtra(hxc, { W: W, H: H, t: S.t, S: S, sun: sun });
      // 任務與遙測
      qT += dt; if (qT > .4) { qT = 0; cfg.quests.forEach(function (qq, i) { if (i > 0 && !S.q[i] && qq.f(S, { sun: sun, bodies: S.bodyInfo, ground: gh, camY: camY })) qdone(i); }); }
      var bi = S.bodyInfo && S.bodyInfo.filter(function (b) { return b.p && b.fb.alt > 1 && Math.hypot(b.p[0] - W / 2, b.p[1] - H / 2) < Math.min(W, H) * .25 && b.r > 8; }); if (bi && bi.length) S.look += dt; else S.look = 0;
      statT += dt; if (statT > .2) { statT = 0; var ll = latlon(), latD = ll.lat / D2R, lonD = (((ll.lon / D2R) % 360) + 540) % 360 - 180, loc = ((S.hours % cfg.day) + cfg.day) % cfg.day, hh = Math.floor(loc), mm = Math.floor((loc - hh) * 60);
        $('rLat').textContent = (latD >= 0 ? '北緯 ' : '南緯 ') + Math.abs(latD).toFixed(1) + '°'; $('rLon').textContent = (lonD >= 0 ? '東經 ' : '西經 ') + Math.abs(lonD).toFixed(1) + '°';
        $('rAlt').textContent = Math.round(gh) + ' m（離地 ' + (S.py - eye + eye).toFixed(1) + ' m）'; $('rP').textContent = cfg.pressure; $('rT').textContent = cfg.temp(sun.el); $('rLayer').textContent = cfg.terrainName(S.x, S.z);
        $('rWind').textContent = cfg.windText; $('rG').textContent = cfg.g.toFixed(2) + ' m/s²（地球的 ' + (cfg.g / 9.81).toFixed(3) + ' 倍）'; $('rSun').textContent = sun.el.toFixed(0) + '°' + (sun.el < 0 ? '（夜晚）' : ''); $('rTime').textContent = (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
        var vis = (S.bodyInfo || []).filter(function (b) { return b.fb.alt > 0; }).map(function (b) { return b.fb.b.n + '（' + (b.fb.ang / D2R).toFixed(1) + '°）'; }); $('rMoons').textContent = vis.length ? vis.join('、') : (cfg.noBodyText || '無'); }
      requestAnimationFrame(frame);
    }
    window.__S = { S: S, goPlace: goPlace, cfg: cfg, LAY: LAY };
    QUALITY.mount(document.querySelector('.panel'));
    $('tloc').max = cfg.day; $('tloc').value = S.hours; $('decl').min = -cfg.decMax; $('decl').max = cfg.decMax; $('decl').value = S.decl; declUI();
    goPlace(0); requestAnimationFrame(frame);
  }
  root.SURFACE = { start: start, U: U };
})(window);
