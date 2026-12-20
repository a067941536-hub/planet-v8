/* 星座頁裝飾（可整段移除：刪掉 SEother.html 裡載入這支檔案的那一行即可）
   內容：背景星座連線圖、緩慢轉動的黃道星盤、流星、頁首標題。
   效能：低畫質只畫靜態圖；動畫關閉或系統偏好「減少動態」時也不播放。 */
(function () {
  'use strict';
  var low = window.QUALITY && QUALITY.level === 'low', med = window.QUALITY && QUALITY.level === 'medium';
  var css = '.cd-layer{position:fixed;inset:0;z-index:0;pointer-events:none;overflow:hidden}.cd-layer svg{position:absolute;inset:0;width:100%;height:100%}' +
    '.wrapper{position:relative;z-index:1}' +
    '.cd-wheel{position:absolute;left:50%;top:52%;width:min(96vh,92vw,1000px);aspect-ratio:1;transform:translate(-50%,-50%);opacity:.5}' +
    '.cd-wheel>div{position:absolute;inset:0;animation:cdSpin 360s linear infinite}.cd-wheel>div.rev{animation-duration:520s;animation-direction:reverse}' +
    '@keyframes cdSpin{to{transform:rotate(360deg)}}' +
    '.cd-tw{animation:cdTw 4.5s ease-in-out infinite}@keyframes cdTw{0%,100%{opacity:.35}50%{opacity:1}}' +
    '.cd-shoot{position:absolute;width:140px;height:1.5px;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.9));opacity:0;transform:rotate(28deg);animation:cdShoot 11s linear infinite}' +
    '@keyframes cdShoot{0%{opacity:0;transform:translate(0,0) rotate(28deg)}2%{opacity:1}12%{opacity:0;transform:translate(420px,225px) rotate(28deg)}100%{opacity:0;transform:translate(420px,225px) rotate(28deg)}}' +
    '.no-anim .cd-wheel>div,.no-anim .cd-tw,.no-anim .cd-shoot{animation:none!important}.no-anim .cd-shoot{display:none}' +
    '@media(prefers-reduced-motion:reduce){.cd-wheel>div,.cd-tw,.cd-shoot{animation:none!important}.cd-shoot{display:none}}' +
    '.cd-title{flex:1 1 100%;text-align:center;margin:0 auto 26px;position:relative;z-index:1}' +
    '.cd-title small{display:block;letter-spacing:.5em;font-size:.68rem;color:var(--teal);margin-bottom:8px}' +
    '.cd-title h1{margin:0;font-family:var(--font-display);font-size:clamp(1.6rem,3.6vw,2.5rem);letter-spacing:.14em;border:0!important;padding:0!important;background:linear-gradient(135deg,#fff,#c9c2ff 55%,#8fe9da);-webkit-background-clip:text;background-clip:text;color:transparent}' +
    '.cd-title p{margin:10px auto 0;color:var(--muted);font-size:.88rem;letter-spacing:.08em;max-width:560px;line-height:1.8}' +
    '.cd-orn{display:flex;align-items:center;justify-content:center;gap:14px;margin-top:12px;color:var(--gold);font-size:.8rem}.cd-orn:before,.cd-orn:after{content:"";height:1px;width:clamp(50px,12vw,150px);background:linear-gradient(90deg,transparent,rgba(253,231,165,.6))}.cd-orn:after{transform:scaleX(-1)}';
  var st = document.createElement('style'); st.id = 'const-deco-css'; st.textContent = css; document.head.appendChild(st);
  // 星座資料（相對座標）
  var C = [
    { n: '獵戶座', x: 80, y: 290, s: 1.05, st: [[65, -45, 3], [0, 0, 5], [130, 0, 4.5], [40, 100, 3.5], [65, 96, 4], [90, 92, 3.5], [10, 200, 3.5], [140, 200, 5.5]], l: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 5], [3, 4], [4, 5], [3, 6], [5, 7]], lx: 30, ly: 240 },
    { n: '天鵝座', x: 110, y: 70, s: .9, st: [[0, 0, 4.5], [0, 70, 3.5], [0, 150, 3.5], [-62, 62, 3], [66, 78, 3]], l: [[0, 1], [1, 2], [3, 1], [1, 4]], lx: -20, ly: 180 },
    { n: '天蠍座', x: 190, y: 540, s: .8, st: [[40, 0, 3], [62, 22, 3.5], [88, 70, 6], [112, 112, 3.5], [126, 160, 3.5], [138, 212, 3.5], [152, 252, 4], [188, 270, 3.5], [218, 248, 3.5], [222, 214, 3.5], [30, 40, 3]], l: [[10, 0], [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9]], lx: 40, ly: 300 },
    { n: '北斗七星', x: 1130, y: 90, s: .95, st: [[0, 0, 4], [-10, 60, 3.5], [60, 75, 3.5], [70, 30, 3.5], [130, 20, 3.5], [190, 5, 3.5], [250, -30, 4]], l: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]], lx: 70, ly: 120 },
    { n: '獅子座', x: 1230, y: 330, s: .9, st: [[0, 100, 6], [10, 62, 3.5], [2, 28, 4], [30, -5, 3.5], [62, -14, 3.5], [78, 12, 3], [140, 30, 4], [230, 62, 4], [165, 70, 3.5]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6], [6, 7], [7, 8], [8, 6], [8, 0]], lx: 90, ly: 150 },
    { n: '仙后座', x: 1190, y: 620, s: .95, st: [[0, 0, 4], [40, 50, 3.5], [90, 10, 4], [140, 55, 3.5], [190, 0, 3.5]], l: [[0, 1], [1, 2], [2, 3], [3, 4]], lx: 50, ly: 100 }
  ];
  var layer = document.createElement('div'); layer.className = 'cd-layer'; layer.setAttribute('aria-hidden', 'true');
  var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  var svg = '<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="cdG1"><stop offset="0" stop-color="#8b7cf6" stop-opacity=".22"/><stop offset="1" stop-color="#8b7cf6" stop-opacity="0"/></radialGradient><radialGradient id="cdG2"><stop offset="0" stop-color="#5eead4" stop-opacity=".14"/><stop offset="1" stop-color="#5eead4" stop-opacity="0"/></radialGradient></defs>' +
    '<circle cx="260" cy="420" r="340" fill="url(#cdG1)"/><circle cx="1360" cy="560" r="380" fill="url(#cdG2)"/>';
  var nStar = low ? 40 : (med ? 80 : 130);
  for (var i = 0; i < nStar; i++) { var tw = (!low && i % 4 === 0) ? ' class="cd-tw" style="animation-delay:-' + (rnd() * 4).toFixed(1) + 's"' : ''; svg += '<circle cx="' + (rnd() * 1600).toFixed(0) + '" cy="' + (rnd() * 900).toFixed(0) + '" r="' + (.5 + rnd() * 1.1).toFixed(1) + '" fill="#e6ecff" opacity="' + (.25 + rnd() * .5).toFixed(2) + '"' + tw + '/>'; }
  C.forEach(function (c) {
    svg += '<g transform="translate(' + c.x + ' ' + c.y + ') scale(' + c.s + ')" opacity=".6">';
    c.l.forEach(function (ln) { var a = c.st[ln[0]], b = c.st[ln[1]]; svg += '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" stroke="rgba(170,190,255,.45)" stroke-width="1.2"/>'; });
    c.st.forEach(function (p) { svg += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (p[2] * .9 + 6) + '" fill="url(#cdG1)"/><circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (p[2] * .55 + .6).toFixed(1) + '" fill="#fff"/>'; });
    svg += '<text x="' + c.lx + '" y="' + c.ly + '" fill="rgba(200,210,255,.55)" font-size="15" letter-spacing="4">' + c.n + '</text></g>';
  });
  svg += '</svg>';
  // 黃道星盤
  var glyphs = '♈♉♊♋♌♍♎♏♐♑♒♓', wheel = '<div class="cd-wheel"><div><svg viewBox="-500 -500 1000 1000"><circle r="470" fill="none" stroke="rgba(253,231,165,.28)" stroke-width="1.5"/><circle r="410" fill="none" stroke="rgba(253,231,165,.16)" stroke-dasharray="3 9"/>';
  for (var k = 0; k < 72; k++) { var a = k * 5 * Math.PI / 180, r1 = k % 6 ? 448 : 428; wheel += '<line x1="' + (Math.cos(a) * r1).toFixed(1) + '" y1="' + (Math.sin(a) * r1).toFixed(1) + '" x2="' + (Math.cos(a) * 470).toFixed(1) + '" y2="' + (Math.sin(a) * 470).toFixed(1) + '" stroke="rgba(253,231,165,' + (k % 6 ? .22 : .5) + ')"/>'; }
  for (var g = 0; g < 12; g++) { var ag = (g * 30 + 15 - 90) * Math.PI / 180; wheel += '<text x="' + (Math.cos(ag) * 382).toFixed(1) + '" y="' + (Math.sin(ag) * 382 + 16).toFixed(1) + '" text-anchor="middle" font-size="46" fill="rgba(253,231,165,.55)">' + glyphs[g] + '</text>'; }
  wheel += '</svg></div><div class="rev"><svg viewBox="-500 -500 1000 1000"><circle r="330" fill="none" stroke="rgba(165,178,255,.22)"/><circle r="250" fill="none" stroke="rgba(165,178,255,.14)" stroke-dasharray="2 8"/><polygon points="0,-330 286,165 -286,165" fill="none" stroke="rgba(165,178,255,.16)"/><polygon points="0,330 286,-165 -286,-165" fill="none" stroke="rgba(165,178,255,.16)"/></svg></div></div>';
  var shoot = low ? '' : '<div class="cd-shoot" style="left:8%;top:12%;animation-delay:2s"></div><div class="cd-shoot" style="left:55%;top:6%;animation-delay:6.5s"></div><div class="cd-shoot" style="left:30%;top:40%;animation-delay:9.5s;animation-duration:14s"></div>';
  layer.innerHTML = svg;
  layer.insertAdjacentHTML('afterbegin', wheel);
  layer.insertAdjacentHTML('beforeend', shoot);
  document.body.insertBefore(layer, document.body.firstChild);
  // 頁首標題
  var main = document.querySelector('.content-area');
  if (main) { var t = document.createElement('div'); t.className = 'cd-title'; t.innerHTML = '<small>CONSTELLATIONS</small><h1>星座與星空</h1><div class="cd-orn">✦ ✧ ✦</div><p>跟著黃道十二宮認識今天的運勢，或抬頭看看今晚的星空。</p>'; main.insertBefore(t, main.firstChild); }
})();
