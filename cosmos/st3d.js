/* 輕量 3D 繪圖引擎（Canvas 2D 軟體投影）：高度場曲面、參數曲面、球、折線、標籤，附軌道相機。
   座標：x 右、y 上（高度）、z 朝向觀看者。 */
(function (root) {
  'use strict';
  function ST3D(cv, opt) {
    var o = Object.assign({ yaw: .6, pitch: .5, dist: 16, fov: 46, tx: 0, ty: 0, tz: 0, minD: 4, maxD: 60, auto: .12 }, opt || {});
    var ctx = cv.getContext('2d'), W = 0, H = 0, dpr = 1, C = { yaw: o.yaw, pitch: o.pitch, dist: o.dist }, cam = { x: 0, y: 0, z: 0 }, R, U, F, f = 1, idle = 0, drag = null, pin = null;
    var api = { cv: cv, ctx: ctx, C: C, opt: o };
    function resize() { dpr = (root.QUALITY ? QUALITY.dpr() : Math.min(devicePixelRatio || 1, 2)); W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.max(1, W * dpr); cv.height = Math.max(1, H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); api.W = W; api.H = H; }
    api.resize = resize; resize(); addEventListener('resize', resize);
    function basis() {
      var cp = Math.cos(C.pitch), sp = Math.sin(C.pitch), cy = Math.cos(C.yaw), sy = Math.sin(C.yaw);
      cam.x = o.tx + C.dist * cp * sy; cam.y = o.ty + C.dist * sp; cam.z = o.tz + C.dist * cp * cy;
      F = [-cp * sy, -sp, -cp * cy]; R = [cy, 0, -sy]; U = [-sp * sy, cp, -sp * cy]; f = (H / 2) / Math.tan(o.fov * Math.PI / 360);
    }
    function proj(x, y, z) {
      var dx = x - cam.x, dy = y - cam.y, dz = z - cam.z, vz = dx * F[0] + dy * F[1] + dz * F[2]; if (vz < .2) return null;
      return { x: W / 2 + (dx * R[0] + dy * R[1] + dz * R[2]) / vz * f, y: H / 2 - (dx * U[0] + dy * U[1] + dz * U[2]) / vz * f, z: vz, s: f / vz };
    }
    api.project = proj;
    api.begin = function (bg) { resize_check(); basis(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); } };
    function resize_check() { if (cv.clientWidth !== W || cv.clientHeight !== H) resize(); }
    /* 高度場曲面 y=fn(x,z)。opts: ext 半寬、n 每邊格數、fill 填色函式(h,shade)、line 線色、alpha */
    api.surface = function (fn, s) {
      s = s || {}; var ext = s.ext || 8, n = Math.max(8, Math.round((s.n || 48) * (root.QUALITY ? QUALITY.cfg.mesh : 1))), step = 2 * ext / n, V = [], i, j, hc = s.hc || 1;
      for (i = 0; i <= n; i++) { V[i] = []; for (j = 0; j <= n; j++) { var x = -ext + i * step, z = -ext + j * step, y = fn(x, z); V[i][j] = { x: x, y: y, z: z, p: proj(x, y, z) }; } }
      var ia = cam.x > 0 ? 0 : n - 1, ib = cam.x > 0 ? n : -1, di = cam.x > 0 ? 1 : -1, ja = cam.z > 0 ? 0 : n - 1, jb = cam.z > 0 ? n : -1, dj = cam.z > 0 ? 1 : -1;
      for (i = ia; i !== ib; i += di) for (j = ja; j !== jb; j += dj) {
        var a = V[i][j], b = V[i + 1][j], c = V[i + 1][j + 1], d = V[i][j + 1]; if (!a.p || !b.p || !c.p || !d.p) continue;
        var hy = (a.y + b.y + c.y + d.y) / 4, nx = (a.y - b.y) / step, nz = (a.y - d.y) / step, nl = Math.hypot(nx, 1, nz), sh = Math.max(0, (nx * .35 + .85 + nz * .3) / nl);
        ctx.beginPath(); ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y); ctx.lineTo(c.p.x, c.p.y); ctx.lineTo(d.p.x, d.p.y); ctx.closePath();
        ctx.fillStyle = s.fill ? s.fill(hy, sh, a.x, a.z) : 'rgba(' + Math.round(14 + 30 * sh) + ',' + Math.round(20 + 44 * sh) + ',' + Math.round(54 + 70 * sh) + ',.92)'; ctx.fill();
        ctx.strokeStyle = s.line ? (typeof s.line === 'function' ? s.line(hy, a.x, a.z) : s.line) : 'rgba(140,170,255,' + (.28 + .35 * Math.min(1, Math.abs(hy) / (hc * 2))) + ')'; ctx.lineWidth = s.lw || .8; ctx.stroke();
      }
    };
    /* 參數曲面 fn(u,v)->[x,y,z]，u,v∈[0,1]；以平均深度排序 */
    api.param = function (fn, s) {
      s = s || {}; var nu = Math.max(8, Math.round((s.nu || 40) * (root.QUALITY ? QUALITY.cfg.mesh : 1))), nv = Math.max(8, Math.round((s.nv || 40) * (root.QUALITY ? QUALITY.cfg.mesh : 1))), P = [], i, j, cells = [];
      for (i = 0; i <= nu; i++) { P[i] = []; for (j = 0; j <= nv; j++) { var q = fn(i / nu, j / nv); P[i][j] = { q: q, p: proj(q[0], q[1], q[2]) }; } }
      for (i = 0; i < nu; i++) for (j = 0; j < nv; j++) { var a = P[i][j], b = P[i + 1][j], c = P[i + 1][j + 1], d = P[i][j + 1]; if (!a.p || !b.p || !c.p || !d.p) continue; cells.push({ i: i, j: j, z: (a.p.z + b.p.z + c.p.z + d.p.z) / 4, a: a, b: b, c: c, d: d }); }
      cells.sort(function (m, n2) { return n2.z - m.z; });
      cells.forEach(function (k) { var ux = k.b.q[0] - k.a.q[0], uy = k.b.q[1] - k.a.q[1], uz = k.b.q[2] - k.a.q[2], vx = k.d.q[0] - k.a.q[0], vy = k.d.q[1] - k.a.q[1], vz = k.d.q[2] - k.a.q[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, nl = Math.hypot(nx, ny, nz) || 1, sh = Math.abs((nx * .3 + ny * .85 + nz * .4) / nl);
        ctx.beginPath(); ctx.moveTo(k.a.p.x, k.a.p.y); ctx.lineTo(k.b.p.x, k.b.p.y); ctx.lineTo(k.c.p.x, k.c.p.y); ctx.lineTo(k.d.p.x, k.d.p.y); ctx.closePath();
        ctx.fillStyle = s.fill ? s.fill(k.a.q, sh, k.i / nu, k.j / nv) : 'rgba(' + Math.round(20 + 40 * sh) + ',' + Math.round(28 + 56 * sh) + ',' + Math.round(70 + 80 * sh) + ',.9)'; ctx.fill();
        ctx.strokeStyle = s.line || 'rgba(140,170,255,.4)'; ctx.lineWidth = s.lw || .7; ctx.stroke(); });
    };
    api.ball = function (x, y, z, r, col, glow) { var p = proj(x, y, z); if (!p) return null; var rr = Math.max(1.5, r * p.s); if (glow) { var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr * glow); g.addColorStop(0, col.replace(/[\d.]+\)$/, '.55)')); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, rr * glow, 0, 6.2832); ctx.fill(); }
      var gg = ctx.createRadialGradient(p.x - rr * .3, p.y - rr * .3, rr * .1, p.x, p.y, rr); gg.addColorStop(0, '#fff'); gg.addColorStop(.35, col); gg.addColorStop(1, 'rgba(10,10,20,.9)'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, 6.2832); ctx.fill(); return p; };
    api.line = function (pts, col, w, dash) { ctx.strokeStyle = col; ctx.lineWidth = w || 1.5; ctx.setLineDash(dash || []); ctx.beginPath(); var st = false; pts.forEach(function (q) { var p = proj(q[0], q[1], q[2]); if (!p) { st = false; return; } if (!st) { ctx.moveTo(p.x, p.y); st = true; } else ctx.lineTo(p.x, p.y); }); ctx.stroke(); ctx.setLineDash([]); };
    api.label = function (x, y, z, text, col) { var p = proj(x, y, z); if (!p) return; ctx.font = '500 12px ' + getComputedStyle(document.body).fontFamily; ctx.textAlign = 'left'; ctx.fillStyle = col || 'rgba(230,236,255,.9)'; ctx.shadowColor = '#000'; ctx.shadowBlur = 5; ctx.fillText(text, p.x + 8, p.y - 6); ctx.shadowBlur = 0; };
    api.tick = function (dt) { idle += dt; if (!drag && !pin && idle > 3 && o.auto && (!root.COSMOS || COSMOS.anim)) C.yaw += dt * o.auto; };
    /* 互動 */
    cv.style.touchAction = 'none'; cv.style.cursor = 'grab';
    cv.addEventListener('pointerdown', function (e) { cv.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, m: 0 }; idle = 0; cv.style.cursor = 'grabbing'; });
    cv.addEventListener('pointermove', function (e) { if (!drag) return; var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.m += Math.abs(dx) + Math.abs(dy); C.yaw -= dx * .006; C.pitch = Math.max(.08, Math.min(1.5, C.pitch + dy * .005)); idle = 0; });
    cv.addEventListener('pointerup', function (e) { var m = drag && drag.m; drag = null; cv.style.cursor = 'grab'; if (m < 5 && api.onClick) api.onClick(e.offsetX, e.offsetY); });
    cv.addEventListener('wheel', function (e) { e.preventDefault(); C.dist = Math.max(o.minD, Math.min(o.maxD, C.dist * (e.deltaY > 0 ? 1.08 : .92))); idle = 0; }, { passive: false });
    /* 螢幕座標 → 與平面 y=h 的交點 */
    api.unproject = function (sx, sy, h) { basis(); var vx = (sx - W / 2) / f, vy = -(sy - H / 2) / f, d = [F[0] + vx * R[0] + vy * U[0], F[1] + vx * R[1] + vy * U[1], F[2] + vx * R[2] + vy * U[2]]; if (Math.abs(d[1]) < 1e-6) return null; var t = (h - cam.y) / d[1]; if (t < 0) return null; return [cam.x + d[0] * t, cam.z + d[2] * t]; };
    return api;
  }
  root.ST3D = ST3D;
})(window);
