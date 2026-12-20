/* 巨行星第一人稱引擎：漂浮在雲頂上方的飛行器，可下潛入雲層。木星與天王星共用，行星參數由 cfg 提供。 */
(function (root) {
  'use strict';
  var D2R = Math.PI / 180, TAU = Math.PI * 2;
  function cl01(t) { return t < 0 ? 0 : (t > 1 ? 1 : t); }
  function sm(a, b, x) { var t = cl01((x - a) / (b - a)); return t * t * (3 - 2 * t); }
  function mixc(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  function rgb(c, a) { return 'rgba(' + Math.round(Math.min(1, c[0]) * 255) + ',' + Math.round(Math.min(1, c[1]) * 255) + ',' + Math.round(Math.min(1, c[2]) * 255) + ',' + (a == null ? 1 : a) + ')'; }
  var COMMON = 'precision highp float;uniform float uType,uOct,uTime,uDecl,uR;uniform vec2 uCamLL;uniform vec3 uGRS;' +
    'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}' +
    'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}' +
    'float fbm(vec2 p,float oct){float v=0.,a=.5;for(int i=0;i<6;i++){if(float(i)>=oct)break;v+=a*noise(p);p=p*2.03+vec2(17.3,9.1);a*=.5;}return v;}' +
    'vec2 toLL(vec2 w){return vec2(uCamLL.x+w.x/(uR*max(cos(uCamLL.y),.05)),uCamLL.y-w.y/uR);}';
  var VS = COMMON + 'attribute vec2 aG;uniform mat4 uM;uniform float uExt;varying vec3 vP;varying vec3 vN;varying vec2 vLL;varying float vH;' +
    'float cloudH(vec2 ll){vec2 u=vec2(ll.x*uR*.8,ll.y*uR);if(uType<.5){float warp=fbm(u/vec2(500e3,120e3)+uTime*.004,3.);float zone=.5+.5*cos((ll.y+.05*(warp-.5))*20.27);float st=fbm(u/vec2(160e3,20e3),uOct);float ce=fbm(u/45e3,uOct);float h=(zone-.5)*3200.+(st-.5)*1800.+(ce-.5)*900.;' +
    'vec2 d=vec2((ll.x-uGRS.x)*uR*cos(uGRS.y),(ll.y-uGRS.y)*uR);float r=length(d/vec2(8.2e6,6.6e6));h+=7500.*smoothstep(1.05,.55,r);return h;}' +
    'if(uType<1.5)return (fbm(u/vec2(1.2e6,260e3)+uTime*.002,3.)-.5)*500.+(fbm(u/60e3,uOct)-.5)*200.;' +
    'if(uType<2.5){float wp=fbm(u/vec2(700e3,150e3)+uTime*.003,3.);float zn=.5+.5*cos((ll.y+.04*(wp-.5))*26.);return (zn-.5)*1500.+(fbm(u/vec2(220e3,30e3),uOct)-.5)*900.+(fbm(u/60e3,uOct)-.5)*450.;}' +
    'return (fbm(u/vec2(500e3,70e3)+uTime*.003,3.)-.5)*700.+(fbm(u/50e3,uOct)-.5)*300.;}' +
    'void main(){vec2 w=aG*uExt;vec2 ll=toLL(w);float h=cloudH(ll);float e=max(uExt*.004,40.);float hx=cloudH(toLL(w+vec2(e,0.)))-cloudH(toLL(w-vec2(e,0.)));float hz=cloudH(toLL(w+vec2(0.,e)))-cloudH(toLL(w-vec2(0.,e)));' +
    'vN=normalize(vec3(-hx,2.*e,-hz));float drop=dot(w,w)/(2.*uR);vP=vec3(w.x,h-drop,w.y);vLL=ll;vH=h;gl_Position=uM*vec4(vP,1.);}';
  var FS = COMMON + 'varying vec3 vP;varying vec3 vN;varying vec2 vLL;varying float vH;uniform vec3 uSun,uSunC,uAmb,uFog;uniform float uSunI,uFogD,uAlt,uInCloud,uFlash;' +
    'vec3 cloudCol(vec2 ll){vec2 u=vec2(ll.x*uR*.8,ll.y*uR);if(uType<.5){float warp=fbm(u/vec2(500e3,120e3)+uTime*.004,3.);float zone=.5+.5*cos((ll.y+.05*(warp-.5))*20.27);float st=fbm(u/vec2(60e3,8e3),uOct);float fine=fbm(u/vec2(9e3,1.6e3),uOct);' +
    'vec3 c=mix(vec3(.62,.38,.24),vec3(.93,.86,.74),smoothstep(.3,.7,zone));c*=.78+.5*st;c*=.9+.2*fine;float pl=smoothstep(.72,.82,fbm(u/vec2(28e3,14e3)+7.,uOct));c=mix(c,vec3(.98,.96,.93),pl*.55*(1.-zone*.4));' +
    'vec2 d=vec2((ll.x-uGRS.x)*uR*cos(uGRS.y),(ll.y-uGRS.y)*uR);vec2 q=d/vec2(8.2e6,6.6e6);float r=length(q);if(r<1.25){float ang=atan(q.y,q.x);float sp=.5+.5*sin(ang*2.+r*11.-warp*6.+fbm(u/30e3,2.)*3.);vec3 red=mix(vec3(.62,.24,.14),vec3(.86,.45,.3),sp);c=mix(c,red,smoothstep(1.25,.8,r)*.92);}' +
    'c=mix(c,vec3(.55,.6,.7)*(.8+.4*fine),smoothstep(.95,1.3,abs(ll.y))*.8);return c;}' +
    'if(uType>2.5){float st=fbm(u/vec2(260e3,28e3),uOct);float fine=fbm(u/vec2(25e3,5e3),uOct);vec3 c=vec3(.17,.34,.84)*(.92+.1*cos(ll.y*14.)+.16*(st-.5)+.08*(fine-.5));float br=smoothstep(.7,.8,fbm(u/vec2(120e3,9e3)+5.,uOct));c=mix(c,vec3(.93,.96,1.),br*.8);' +
    'vec2 d=vec2((ll.x-uGRS.x)*uR*cos(uGRS.y),(ll.y-uGRS.y)*uR);vec2 q=d/vec2(6.5e6,3.3e6);float r=length(q);c=mix(c,vec3(.05,.09,.3),smoothstep(1.15,.7,r)*.88);vec2 q2=(d-vec2(-1.2e6,-2.6e6))/vec2(2.2e6,.5e6);c=mix(c,vec3(.97,.98,1.),smoothstep(1.,.4,length(q2))*.85);return c;}' +
    'if(uType>1.5){float wp=fbm(u/vec2(700e3,150e3)+uTime*.003,3.);float zn=.5+.5*cos((ll.y+.04*(wp-.5))*26.);float st=fbm(u/vec2(90e3,10e3),uOct);float fine=fbm(u/vec2(12e3,2e3),uOct);vec3 c=mix(vec3(.74,.62,.42),vec3(.93,.84,.64),smoothstep(.3,.7,zn));c*=.86+.3*st;c*=.94+.12*fine;' +
    'float lat=ll.y;float t=smoothstep(1.1,1.3,lat);float pr=(1.5708-lat)*uR;float k=1.0472;float aa=mod(ll.x,k)-k*.5;float rh=14.5e6*cos(k*.5)/cos(aa);float rho=pr/rh;c=mix(c,vec3(.58,.7,.68)*(.8+.4*fine),t*.75);c=mix(c,vec3(.36,.34,.28),exp(-pow((rho-1.)/.06,2.))*.6*t);c=mix(c,vec3(.2,.25,.28),smoothstep(.16,.05,rho)*.8*t);return c;}' +
    'float st=fbm(u/vec2(300e3,35e3),uOct);float fine=fbm(u/vec2(20e3,5e3),uOct);vec3 c=vec3(.58,.82,.86)*(.95+.05*cos(ll.y*16.)+.12*(st-.5)+.06*(fine-.5));float sg=uDecl>=0.?1.:-1.;float pl=smoothstep(.95,1.25,ll.y*sg);float col=smoothstep(.8,1.0,ll.y*sg)*smoothstep(1.2,1.0,ll.y*sg);' +
    'c*=1.-.1*col;c=mix(c,vec3(.82,.95,.95),pl*.6);float br=smoothstep(.78,.86,fbm(u/vec2(60e3,18e3)+3.,uOct));c=mix(c,vec3(.95,1.,1.),br*.7);return c;}' +
    'void main(){vec3 N=normalize(vN);vec3 alb=cloudCol(vLL);float dif=max(dot(N,uSun),0.)*uSunI;vec3 c=alb*(dif*uSunC+uAmb+vec3(uFlash));float d=length(vP-vec3(0.,uAlt,0.));float f=1.-exp(-d/uFogD);c=mix(c,uFog,clamp(f,0.,.97));c=mix(c,uFog*.9,uInCloud);c=c/(1.+c*.25);c=pow(c,vec3(.92));gl_FragColor=vec4(c,1.);}';

  function start(cfg) {
    var sky = document.getElementById('sky'), sx = sky.getContext('2d'), glc = document.getElementById('gl'), hud = document.getElementById('hud'), hx = hud.getContext('2d');
    var gl = glc.getContext('webgl', { alpha: true, antialias: QUALITY.level !== 'low', premultipliedAlpha: false }) || glc.getContext('experimental-webgl');
    if (!gl) { document.getElementById('nogl').style.display = 'flex'; return; }
    var W, H, dpr, R = cfg.R, $ = function (id) { return document.getElementById(id); };
    function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; }
    var pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    var U = {}; ['uM', 'uExt', 'uType', 'uOct', 'uTime', 'uDecl', 'uR', 'uCamLL', 'uGRS', 'uSun', 'uSunC', 'uAmb', 'uFog', 'uSunI', 'uFogD', 'uAlt', 'uInCloud', 'uFlash'].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });
    var aG = gl.getAttribLocation(pr, 'aG'), gridBuf, idxBuf, idxN = 0;
    function buildGrid() { var n = Math.max(48, Math.round(150 * QUALITY.cfg.mesh)), v = new Float32Array((n + 1) * (n + 1) * 2), i, j, k = 0;
      for (j = 0; j <= n; j++) for (i = 0; i <= n; i++) { v[k++] = i / n * 2 - 1; v[k++] = j / n * 2 - 1; }
      var ix = new Uint16Array(n * n * 6), p = 0; for (j = 0; j < n; j++) for (i = 0; i < n; i++) { var a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; ix[p++] = a; ix[p++] = c; ix[p++] = b; ix[p++] = b; ix[p++] = c; ix[p++] = d; }
      gridBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, gridBuf); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
      idxBuf = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); idxN = ix.length; }
    buildGrid(); gl.enable(gl.DEPTH_TEST);
    var S = { lat: 0, lon: 0, alt: 20, yaw: Math.PI / 2, pitch: -.04, fov: 64, tfov: 64, hours: cfg.hours0, decl: cfg.decl0, keys: {}, lapse: false, cruise: false, flash: 0, nextFlash: 3, t: 0, q: [0, 0, 0, 0], look: 0, vE: 0, vN: 0, lookTo: null, place: 0 };
    var GRS = cfg.grs || { lon: 1, lat: -.384 };
    var SR = cfg.spotR || [8.2e6, 6.6e6];
    function minAlt() { var m = cfg.minAlt; if (cfg.grs && !cfg.spotR) { var dx = (S.lon - GRS.lon) * R * Math.cos(GRS.lat), dz = (S.lat - GRS.lat) * R, r = Math.hypot(dx / SR[0], dz / SR[1]); m += 8.5 * sm(1.1, .55, r); } return m; }
    function dirHD(Hh, dl, lat) { var d = dl * D2R, E = -Math.cos(d) * Math.sin(Hh), N = Math.sin(d) * Math.cos(lat) - Math.cos(d) * Math.sin(lat) * Math.cos(Hh), Uu = Math.sin(d) * Math.sin(lat) + Math.cos(d) * Math.cos(lat) * Math.cos(Hh); return { el: Math.asin(Math.max(-1, Math.min(1, Uu))) / D2R, dir: [E, Uu, -N] }; }
    function sunNow() { return dirHD(((((S.hours % cfg.day) + cfg.day) % cfg.day) - cfg.day / 2) * TAU / cfg.day, S.decl, S.lat); }
    function bodyDir(Hrad, r, lat, alt) { var Ox = (R + alt * 1000) * Math.cos(lat), Oz = (R + alt * 1000) * Math.sin(lat), psi = -Hrad, Px = r * Math.cos(psi), Py = r * Math.sin(psi), Dx = Px - Ox, Dy = Py, Dz = -Oz, dist = Math.hypot(Dx, Dy, Dz);
      var E = Dy, N = -Math.sin(lat) * Dx + Math.cos(lat) * Dz, Uu = Math.cos(lat) * Dx + Math.sin(lat) * Dz; return { dir: [E / dist, Uu / dist, -N / dist], alt: Math.asin(Uu / dist) / D2R, dist: dist }; }
    function moonsNow() { return cfg.moons.map(function (m) { var rate = TAU / cfg.day - TAU / (m.P * 24), b = bodyDir(rate * S.hours + m.ph, m.a * 1000, S.lat, S.alt); b.m = m; b.ang = m.D / (b.dist / 1000); return b; }); }
    var SK = null;
    function skyState(el) { var t = cl01((el + 8) / 20), c = cfg.sky, dark = cl01(S.alt / 100), hor = mixc(c.night, c.hor, t), zen = mixc(c.night, mixc(c.zen, [0.01, 0.01, 0.03], dark * .75), t); return { hor: hor, zen: zen, t: t, stars: Math.max(cl01((-el - 4) / 10), dark * .55 * t) }; }
    function persp(f, a, n, fr) { var t = 1 / Math.tan(f / 2), m = new Float32Array(16); m[0] = t / a; m[5] = t; m[10] = (fr + n) / (n - fr); m[11] = -1; m[14] = 2 * fr * n / (n - fr); return m; }
    function mul(a, b) { var o = new Float32Array(16); for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }
    function basisV() { var cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch), f = [sy * cp, sp, -cy * cp], r = [cy, 0, sy], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]; return { f: f, r: r, u: u }; }
    function viewM(B, c) { var m = new Float32Array(16); m[0] = B.r[0]; m[4] = B.r[1]; m[8] = B.r[2]; m[1] = B.u[0]; m[5] = B.u[1]; m[9] = B.u[2]; m[2] = -B.f[0]; m[6] = -B.f[1]; m[10] = -B.f[2]; m[15] = 1;
      m[12] = -(B.r[0] * c[0] + B.r[1] * c[1] + B.r[2] * c[2]); m[13] = -(B.u[0] * c[0] + B.u[1] * c[1] + B.u[2] * c[2]); m[14] = (B.f[0] * c[0] + B.f[1] * c[1] + B.f[2] * c[2]); return m; }
    function proj(v, B) { var cx = v[0] * B.r[0] + v[1] * B.r[1] + v[2] * B.r[2], cy = v[0] * B.u[0] + v[1] * B.u[1] + v[2] * B.u[2], cz = v[0] * B.f[0] + v[1] * B.f[1] + v[2] * B.f[2]; if (cz <= .02) return null; var f = (H / 2) / Math.tan(S.fov * D2R / 2); return [W / 2 + cx / cz * f, H / 2 - cy / cz * f, f, cz]; }
    var STARS = []; for (var si = 0, SN = Math.round(1500 * QUALITY.cfg.sky); si < SN; si++) { var u0 = Math.random() * 2 - 1, a0 = Math.random() * TAU, rr0 = Math.sqrt(1 - u0 * u0); STARS.push([rr0 * Math.cos(a0), u0, rr0 * Math.sin(a0), Math.pow(Math.random(), 3.2) * .85 + .1]); }
    var inCloudNow = 0;
    function drawSky(B, sun, moons) {
      sx.setTransform(dpr, 0, 0, dpr, 0, 0); var f = (H / 2) / Math.tan(S.fov * D2R / 2), hy = H / 2 + Math.tan(S.pitch) * f;
      if (inCloudNow > .999) { var dd = cl01((minAlt() - 4 - S.alt) / 150), c1 = mixc(cfg.deep[0], cfg.deep[1], cl01(dd * 2)), c2 = mixc(c1, cfg.deep[2], cl01(dd * 2 - 1)); var gg = sx.createLinearGradient(0, 0, 0, H); gg.addColorStop(0, rgb(mixc(c2, [1, 1, 1], .06))); gg.addColorStop(1, rgb(mixc(c2, [0, 0, 0], .25))); sx.fillStyle = gg; sx.fillRect(0, 0, W, H);
        for (var q = 0; q < 14; q++) { var bx = (Math.sin(S.t * .07 + q * 1.7) * .5 + .5) * W, by = ((q * .13 + S.t * .02) % 1) * H; var g2 = sx.createRadialGradient(bx, by, 0, bx, by, 170); g2.addColorStop(0, rgb(mixc(c2, [1, 1, 1], .12), .22)); g2.addColorStop(1, rgb(c2, 0)); sx.fillStyle = g2; sx.fillRect(bx - 170, by - 170, 340, 340); } return; }
      var g = sx.createLinearGradient(0, hy, 0, hy - f * 1.9); g.addColorStop(0, rgb(SK.hor)); g.addColorStop(1, rgb(SK.zen)); sx.fillStyle = rgb(SK.hor); sx.fillRect(0, 0, W, H); sx.fillStyle = g; sx.fillRect(0, 0, W, Math.max(0, hy));
      var sa = SK.stars; if (sa > .02) { sx.globalCompositeOperation = 'lighter'; STARS.forEach(function (s) { var p = proj(s, B); if (!p || p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H) return; sx.fillStyle = 'rgba(225,232,255,' + (s[3] * sa) + ')'; var r = .5 + s[3] * 1.3; sx.fillRect(p[0] - r / 2, p[1] - r / 2, r, r); }); sx.globalCompositeOperation = 'source-over'; }
      if (cfg.rings) cfg.rings.forEach(function (rg) { sx.strokeStyle = 'rgba(210,225,235,' + (rg.a * (.25 + .75 * (1 - SK.t * .5))) + ')'; sx.lineWidth = rg.w || 1; sx.beginPath(); var st = false, an;
        for (an = 0; an <= 360; an += 1.5) { var lam = an * D2R, b = bodyDir(-lam, rg.r * 1000, S.lat, S.alt); if (b.alt < -1) { st = false; continue; } var p = proj(b.dir, B); if (!p) { st = false; continue; } if (!st) { sx.moveTo(p[0], p[1]); st = true; } else sx.lineTo(p[0], p[1]); } sx.stroke(); });
      if (cfg.ringBands) cfg.ringBands.forEach(function (bd) { var N = 200, pI = null, pO = null, k; for (k = 0; k <= N; k++) { var lam = k / N * TAU, bi = bodyDir(-lam, bd.r0 * 1000, S.lat, S.alt), bo = bodyDir(-lam, bd.r1 * 1000, S.lat, S.alt), qi = bi.alt > -1 ? proj(bi.dir, B) : null, qo = bo.alt > -1 ? proj(bo.dir, B) : null; if (pI && pO && qi && qo) { sx.fillStyle = rgb(bd.c, bd.a * (.4 + .6 * (1 - SK.t * .55))); sx.beginPath(); sx.moveTo(pI[0], pI[1]); sx.lineTo(pO[0], pO[1]); sx.lineTo(qo[0], qo[1]); sx.lineTo(qi[0], qi[1]); sx.closePath(); sx.fill(); } pI = qi; pO = qo; } });
      S.moonInfo = moons.map(function (mb) { var p = mb.alt > -1 ? proj(mb.dir, B) : null, r = Math.max(1.5, mb.ang * f / 2); if (p) { var lx = sun.dir[0] * B.r[0] + sun.dir[1] * B.r[1] + sun.dir[2] * B.r[2], ly = sun.dir[0] * B.u[0] + sun.dir[1] * B.u[1] + sun.dir[2] * B.u[2], ll = Math.hypot(lx, ly) || 1, gg = sx.createRadialGradient(p[0] + lx / ll * r * .45, p[1] - ly / ll * r * .45, r * .1, p[0], p[1], r), c = mb.m.col; gg.addColorStop(0, rgb(c, .95)); gg.addColorStop(1, rgb(mixc(c, [0, 0, 0], .7), .95)); sx.fillStyle = gg; sx.beginPath(); sx.arc(p[0], p[1], r, 0, TAU); sx.fill();
          if (r > 3 || S.fov < 30) { sx.fillStyle = 'rgba(235,240,255,.8)'; sx.font = '11px ' + getComputedStyle(document.body).fontFamily; sx.textAlign = 'left'; sx.fillText(mb.m.n, p[0] + r + 5, p[1] + 3); } } return { mb: mb, p: p, r: r }; });
      if (sun.el > -5) { var sp = proj(sun.dir, B); if (sp) { var sr = Math.max(1.6, Math.tan(cfg.sunAng * D2R) * f), gr = sx.createRadialGradient(sp[0], sp[1], 0, sp[0], sp[1], sr * 14); gr.addColorStop(0, 'rgba(255,250,235,1)'); gr.addColorStop(.12, 'rgba(255,240,210,.7)'); gr.addColorStop(.4, 'rgba(255,225,185,.16)'); gr.addColorStop(1, 'rgba(255,215,170,0)'); sx.fillStyle = gr; sx.beginPath(); sx.arc(sp[0], sp[1], sr * 14, 0, TAU); sx.fill(); sx.fillStyle = '#fffbf0'; sx.beginPath(); sx.arc(sp[0], sp[1], sr, 0, TAU); sx.fill(); } }
      if (S.flash > .02) { var fx = W * (.2 + .6 * (S.flashX || .5)), fy = H * .5, fg = sx.createRadialGradient(fx, fy, 0, fx, fy, H * .8); fg.addColorStop(0, 'rgba(210,225,255,' + S.flash * .5 + ')'); fg.addColorStop(1, 'rgba(210,225,255,0)'); sx.fillStyle = fg; sx.fillRect(0, 0, W, H); }
    }
    var locked = false;
    function lookBy(dx, dy) { S.lookTo = null; var k = S.fov / 70 * .0026; S.yaw += dx * k; S.pitch = Math.max(-1.45, Math.min(1.45, S.pitch - dy * k)); }
    document.addEventListener('mousemove', function (e) { if (locked) lookBy(e.movementX, e.movementY); });
    document.addEventListener('pointerlockchange', function () { locked = document.pointerLockElement === glc; });
    var drag = null;
    glc.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') { drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; glc.setPointerCapture(e.pointerId); return; } if (!locked) { var p = glc.requestPointerLock && glc.requestPointerLock(); if (p && p.catch) p.catch(function () {}); drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; } });
    glc.addEventListener('pointermove', function (e) { if (drag && !locked && drag.id === e.pointerId) { lookBy(e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; } });
    glc.addEventListener('pointerup', function () { drag = null; });
    glc.addEventListener('wheel', function (e) { e.preventDefault(); S.tfov = Math.max(10, Math.min(100, S.tfov * (e.deltaY < 0 ? .9 : 1.1))); }, { passive: false });
    addEventListener('keydown', function (e) { var k = e.key.toLowerCase(); S.keys[k] = true; if (e.code === 'Space') { S.keys[' '] = true; e.preventDefault(); } if (k === 'z') S.tfov = 28; if (k === 'm') lookMoon(); });
    addEventListener('keyup', function (e) { var k = e.key.toLowerCase(); S.keys[k] = false; if (e.code === 'Space') S.keys[' '] = false; if (k === 'z') S.tfov = 64; });
    var stick = $('stick'), knob = stick.querySelector('i'), jv = { x: 0, y: 0 }, sid = null;
    stick.addEventListener('pointerdown', function (e) { sid = e.pointerId; stick.setPointerCapture(e.pointerId); });
    stick.addEventListener('pointermove', function (e) { if (e.pointerId !== sid) return; var r = stick.getBoundingClientRect(), x = (e.clientX - r.left - 60) / 50, y = (e.clientY - r.top - 60) / 50, l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } jv.x = x; jv.y = y; knob.style.transform = 'translate(' + x * 30 + 'px,' + y * 30 + 'px)'; });
    stick.addEventListener('pointerup', function () { sid = null; jv.x = jv.y = 0; knob.style.transform = ''; });
    var tt = 0; function toast(m) { var t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(function () { t.classList.remove('show'); }, 4400); }
    function qdone(i) { if (i == null || S.q[i]) return; S.q[i] = 1; $('q' + (i + 1)).classList.add('done'); toast('任務完成：' + $('q' + (i + 1)).textContent); if (S.q.every(Boolean)) setTimeout(function () { toast('全部完成！你已經在' + cfg.name + '的大氣裡完成了一趟探險 🪐'); }, 4200); }
    function lookMoon() { var ms = moonsNow().filter(function (m) { return m.alt > 2; }).sort(function (a, b) { return b.ang - a.ang; }); if (!ms.length) { toast('現在地平線上沒有衛星，請調整當地時間（衛星會隨行星自轉升落）'); return; } var m = ms[0]; S.lookTo = { yaw: Math.atan2(m.dir[0], -m.dir[2]), pitch: Math.asin(m.dir[1]) }; S.tfov = 14; toast('看向' + m.m.n + '：視直徑約 ' + (m.ang / D2R).toFixed(2) + '°（我們看月亮約 0.52°）'); }
    $('tloc').oninput = function () { S.hours = +this.value; S.lapse = false; $('bLapse').classList.remove('on'); };
    $('decl').oninput = function () { S.decl = +this.value; declUI(); };
    function declUI() { var d = S.decl; $('declTxt').textContent = '太陽赤緯 ' + (d >= 0 ? '+' : '') + d.toFixed(1) + '°' + (cfg.declNote ? '：' + cfg.declNote(d) : ''); }
    $('alt').oninput = function () { S.alt = +this.value; };
    $('bLapse').onclick = function () { S.lapse = !S.lapse; this.classList.toggle('on', S.lapse); this.textContent = S.lapse ? '⏸ 停止快轉' : '▶ 快轉一天'; };
    $('bCruise').onclick = function () { S.cruise = !S.cruise; this.classList.toggle('on', S.cruise); };
    $('bMoon').onclick = lookMoon;
    $('bDive').onclick = function () { S.alt = Math.max(cfg.diveMin, minAlt() - 60); toast('向下潛入雲層…壓力與溫度會隨深度上升'); };
    $('bUp').onclick = function () { S.alt = 70; };
    var FI = 0, factEl = $('fact'); function nextFact() { factEl.style.opacity = 0; setTimeout(function () { factEl.textContent = cfg.facts[FI++ % cfg.facts.length]; factEl.style.opacity = 1; }, 700); } nextFact(); setInterval(nextFact, 14000);
    function setupPlaces() { var box = $('spawns'); box.innerHTML = ''; cfg.places.forEach(function (p, i) { var b = document.createElement('button'); b.className = 'btn' + (i === S.place ? ' on' : ''); b.textContent = p.n; b.onclick = function () { goPlace(i); }; box.appendChild(b); }); }
    function goPlace(i) { var p = cfg.places[i]; S.place = i; S.lat = p.lat * D2R; S.lon = p.lon * D2R; S.alt = p.alt; S.yaw = p.yaw; S.pitch = p.pitch || -.04; S.lookTo = null; S.vE = S.vN = 0; setupPlaces(); if (i > 0 || S.started) toast(p.n + (p.note ? '：' + p.note : '')); S.visited = S.visited || {}; S.visited[i] = 1; }
    var AU = { ac: null, on: false };
    function audio() { if (AU.on) { AU.on = false; AU.g.gain.setTargetAtTime(0, AU.ac.currentTime, .3); return; } var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      if (!AU.ac) { var a = AU.ac = new AC(), b = a.createBuffer(1, a.sampleRate * 4, a.sampleRate), d = b.getChannelData(0), lp = 0; for (var i = 0; i < d.length; i++) { lp += ((Math.random() * 2 - 1) - lp) * .05; d[i] = lp * 3.4; }
        var ns = a.createBufferSource(); ns.buffer = b; ns.loop = true; var f1 = a.createBiquadFilter(); f1.type = 'lowpass'; f1.frequency.value = 420; var env = a.createGain(); env.gain.value = .5; var l1 = a.createOscillator(), lg = a.createGain(); l1.frequency.value = .09; lg.gain.value = .3; l1.connect(lg); lg.connect(env.gain); l1.start();
        AU.g = a.createGain(); AU.g.gain.value = 0; ns.connect(f1); f1.connect(env); env.connect(AU.g); AU.g.connect(a.destination); ns.start(); AU.buf = b; }
      AU.ac.resume(); AU.on = true; AU.g.gain.setTargetAtTime(.75, AU.ac.currentTime, .6); }
    function thunder() { if (!AU.on) return; var a = AU.ac, t = a.currentTime + .4, s = a.createBufferSource(); s.buffer = AU.buf; var f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160; var g = a.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.9, t + .3); g.gain.exponentialRampToValueAtTime(.001, t + 3); s.connect(f); f.connect(g); g.connect(a.destination); s.start(t); s.stop(t + 3.2); }
    var bS = $('bSound'); bS.onclick = function () { audio(); bS.textContent = AU.on ? '🔊 風聲' : '🔇 風聲'; bS.classList.toggle('on', AU.on); };
    $('goBtn').onclick = function () { $('intro').classList.add('hide'); S.started = true; var p = glc.requestPointerLock && glc.requestPointerLock(); if (p && p.catch) p.catch(function () {}); if (!AU.on) { audio(); bS.textContent = '🔊 風聲'; bS.classList.add('on'); } toast('WASD 飛行、空白鍵上升、C 下降；試試「潛入雲層」'); };
    function resize() { dpr = QUALITY.dpr(); W = innerWidth; H = innerHeight;[sky, glc, hud].forEach(function (c) { c.width = W * dpr; c.height = H * dpr; }); gl.viewport(0, 0, W * dpr, H * dpr); }
    addEventListener('resize', resize); resize(); QUALITY.onChange(function () { toast('套用畫質中…'); setTimeout(function () { location.reload(); }, 400); });
    var last = 0, statT = 0, EXT = cfg.ext;
    function frame(t) {
      var dt = Math.min(.05, (t - last) / 1000 || 0); last = t; S.t += dt; S.fov += (S.tfov - S.fov) * Math.min(1, dt * 8);
      if (S.lookTo) { var dy = S.lookTo.yaw - S.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); S.yaw += dy * Math.min(1, dt * 5); S.pitch += (S.lookTo.pitch - S.pitch) * Math.min(1, dt * 5); }
      var k = S.keys, B0 = basisV(), fx = B0.f[0], fz = -B0.f[2], fw = Math.hypot(fx, fz) || 1, mxv = 0, mzv = 0;
      if (k.w || k.arrowup) mzv += 1; if (k.s || k.arrowdown) mzv -= 1; if (k.a) mxv -= 1; if (k.d) mxv += 1; if (k.arrowleft) S.yaw -= dt * 1.6; if (k.arrowright) S.yaw += dt * 1.6; mxv += jv.x; mzv -= jv.y; if (S.cruise && !mzv) mzv = .6;
      var run = k.shift ? 10 : 1, spd = cfg.speed * run, l = Math.hypot(mxv, mzv); if (l > 1) { mxv /= l; mzv /= l; }
      var vE = (fx / fw * mzv + (-fz / fw) * mxv) * spd, vN = (fz / fw * mzv + (fx / fw) * mxv) * spd; S.vE += (vE - S.vE) * Math.min(1, dt * 3); S.vN += (vN - S.vN) * Math.min(1, dt * 3);
      S.lat = Math.max(-1.53, Math.min(1.53, S.lat + S.vN * dt / R)); S.lon += S.vE * dt / (R * Math.max(Math.cos(S.lat), .05));
      var vy = 0; if (k[' ']) vy += 1; if (k.c) vy -= 1; if (vy) S.alt += vy * dt * (k.shift ? 6 : 1.2) * (S.alt > 20 ? 4 : 1); S.alt = Math.max(cfg.diveMin, Math.min(140, S.alt)); $('alt').value = S.alt;
      if (S.lapse) { S.hours += dt * cfg.day / 40; $('tloc').value = ((S.hours % cfg.day) + cfg.day) % cfg.day; }
      var sun = sunNow(); SK = skyState(sun.el); var moons = moonsNow();
      if (cfg.lightning && sun.el < -2 && S.alt > -5) { S.nextFlash -= dt; if (S.nextFlash <= 0) { S.flash = 1; S.flashX = Math.random(); S.nextFlash = 3 + Math.random() * 7; thunder(); if (S.alt > -20) qdone(cfg.q.flash); } } S.flash = Math.max(0, S.flash - dt * 2.2);
      var mA = minAlt(); inCloudNow = cl01((mA - 1 - S.alt) / 3); var B = basisV(), asp = W / H, fovr = S.fov * D2R;
      drawSky(B, sun, moons);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (inCloudNow < .999) {
        var cam = [0, S.alt * 1000, 0], V = viewM(B, cam), altM = S.alt * 1000, oct = Math.max(3, Math.min(6, QUALITY.cfg.octave + 1)), amb = mixc(cfg.ambN, cfg.ambD, SK.t), sI = (sun.el > 0 ? Math.min(1, .3 + Math.sin(sun.el * D2R)) : 0) * cfg.sunI;
        var fog = mixc(SK.hor, cfg.deep[0], inCloudNow), fogD = cfg.fogD * (1 + Math.max(0, S.alt) / 25);
        gl.uniform1f(U.uType, cfg.type); gl.uniform1f(U.uOct, oct); gl.uniform1f(U.uTime, S.t); gl.uniform1f(U.uDecl, S.decl); gl.uniform1f(U.uR, R); gl.uniform2f(U.uCamLL, S.lon, S.lat); gl.uniform3f(U.uGRS, GRS.lon, GRS.lat, 1);
        gl.uniform3fv(U.uSun, sun.dir); gl.uniform3fv(U.uSunC, cfg.sunC); gl.uniform3fv(U.uAmb, amb.map(function (v) { return v * (.45 + .55 * SK.t); })); gl.uniform3fv(U.uFog, fog); gl.uniform1f(U.uSunI, sI); gl.uniform1f(U.uFogD, fogD); gl.uniform1f(U.uAlt, altM); gl.uniform1f(U.uInCloud, inCloudNow); gl.uniform1f(U.uFlash, S.flash * .5);
        gl.bindBuffer(gl.ARRAY_BUFFER, gridBuf); gl.enableVertexAttribArray(aG); gl.vertexAttribPointer(aG, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
        [[EXT[2], 3000, 9e6], [EXT[1], 150, 6e5], [EXT[0], 1, 1.6e5]].forEach(function (L, i) { gl.uniform1f(U.uExt, L[0]); gl.uniformMatrix4fv(U.uM, false, mul(persp(fovr, asp, L[1], L[2]), V)); gl.drawElements(gl.TRIANGLES, idxN, gl.UNSIGNED_SHORT, 0); if (i < 2) gl.clear(gl.DEPTH_BUFFER_BIT); });
      }
      hx.setTransform(dpr, 0, 0, dpr, 0, 0); hx.clearRect(0, 0, W, H);
      var big = S.moonInfo && S.moonInfo.filter(function (m) { return m.p && m.mb.alt > 1; }); if (big && big.length) { var hit = big.some(function (m) { return Math.hypot(m.p[0] - W / 2, m.p[1] - H / 2) < Math.min(W, H) * .22 && m.r > 6; }); if (hit) { S.look += dt; if (S.look > 1.5) qdone(cfg.q.moon); } else S.look = 0; } else S.look = 0;
      if (S.alt < mA - 3) qdone(cfg.q.dive); if (S.alt > 60) qdone(cfg.q.high); if (cfg.q.pole != null && Math.abs(S.lat) > 75 * D2R) qdone(cfg.q.pole);
      if (cfg.q.ring != null && cfg.rings && S.alt > 5) { var rv = false; for (var an = 0; an < 360; an += 20) { var rb = bodyDir(-an * D2R, cfg.rings[cfg.rings.length - 1].r * 1000, S.lat, S.alt); if (rb.alt > 2) { var pp = proj(rb.dir, B); if (pp && Math.hypot(pp[0] - W / 2, pp[1] - H / 2) < Math.min(W, H) * .3) { rv = true; break; } } } if (rv) { S.ringLook = (S.ringLook || 0) + dt; if (S.ringLook > 3) qdone(cfg.q.ring); } else S.ringLook = 0; }
      if (cfg.grs && Math.hypot((S.lon - GRS.lon) * R * Math.cos(GRS.lat) / SR[0], (S.lat - GRS.lat) * R / SR[1]) < 1) qdone(cfg.q.grs);
      statT += dt; if (statT > .2) { statT = 0; var a = cfg.atm(S.alt), latD = S.lat / D2R, lonD = (((S.lon / D2R) % 360) + 540) % 360 - 180, g = cfg.g * Math.pow(R / (R + S.alt * 1000), 2), w = cfg.wind(latD), ts = ((S.hours % cfg.day) + cfg.day) % cfg.day, hh = Math.floor(ts), mm = Math.floor((ts - hh) * 60);
        $('rLat').textContent = (latD >= 0 ? '北緯 ' : '南緯 ') + Math.abs(latD).toFixed(1) + '°'; $('rLon').textContent = (lonD >= 0 ? '東經 ' : '西經 ') + Math.abs(lonD).toFixed(1) + '°'; $('rAlt').textContent = (S.alt >= 0 ? '+' : '') + S.alt.toFixed(1) + ' km'; $('rP').textContent = a.P < .01 ? a.P.toExponential(1) + ' bar' : a.P.toFixed(a.P < 10 ? 2 : 1) + ' bar'; $('rT').textContent = Math.round(a.T) + ' K（' + Math.round(a.T - 273.15) + ' °C）'; $('rLayer').textContent = a.layer;
        $('rWind').textContent = (w >= 0 ? '向東 ' : '向西 ') + Math.abs(Math.round(w)) + ' m/s（約 ' + Math.abs(Math.round(w * 3.6)) + ' km/h）'; $('rG').textContent = g.toFixed(1) + ' m/s²（地球的 ' + (g / 9.81).toFixed(2) + ' 倍）'; $('rSun').textContent = sun.el.toFixed(0) + '°' + (sun.el < 0 ? '（夜晚）' : ''); $('rTime').textContent = (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
        var vis = moons.filter(function (m) { return m.alt > 0; }).map(function (m) { return m.m.n; }); $('rMoons').textContent = vis.length ? vis.join('、') : '無'; }
      requestAnimationFrame(frame);
    }
    window.__G = { S: S, goPlace: goPlace, cfg: cfg };
    QUALITY.mount(document.querySelector('.panel'));
    $('tloc').max = cfg.day; $('tloc').value = S.hours; $('decl').min = -cfg.decMax; $('decl').max = cfg.decMax; $('decl').value = S.decl; declUI(); $('alt').min = cfg.diveMin;
    goPlace(0); requestAnimationFrame(frame);
  }
  root.GIANT = { start: start };
})(window);
