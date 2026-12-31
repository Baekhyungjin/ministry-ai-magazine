(() => {
const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
const book = $('#book'), pages = $$('.page'), N = pages.length;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, fine = matchMedia('(pointer:fine)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let cur = 0;

/* 스프링: 용수철처럼 멈추는 값 하나 */
const spring = (k, d) => ({ x: 0, v: 0, t: 0, step(dt) { this.v += (-(this.x - this.t) * k - this.v * d) * dt; this.x += this.v * dt; return Math.abs(this.v) + Math.abs(this.x - this.t); } });

/* 쪽 넘기기 */
const W = () => book.clientWidth;
let turning = 0, lockTill = 0, landing = 0;
function go(i, v0 = 0) {
  i = clamp(i, 0, N - 1); cancelAnimationFrame(turning); clearTimeout(landing);
  const to = i * W();
  if (calm) { book.scrollLeft = to; return; }
  const s = spring(95, 17.5); s.x = book.scrollLeft; s.t = to; s.v = v0;
  book.style.scrollSnapType = 'none';
  let last = performance.now();
  const f = now => {
    const dt = clamp((now - last) / 1000, .001, .3), n = Math.ceil(dt / .008); last = now; let e;
    for (let j = 0; j < n; j++) e = s.step(dt / n);
    book.scrollLeft = s.x;
    if (e > 1.2) turning = requestAnimationFrame(f);
    else { book.scrollLeft = to; book.style.scrollSnapType = ''; turning = 0; }
  };
  turning = requestAnimationFrame(f); lockTill = performance.now() + 620;
  landing = setTimeout(() => { if (turning) { stop(); book.scrollLeft = to; } }, 1600);
}
const stop = () => { clearTimeout(landing); if (turning) { cancelAnimationFrame(turning); turning = 0; book.style.scrollSnapType = ''; } };

let lastW = 0, lastA = 0;
book.addEventListener('wheel', e => {
  if (e.ctrlKey) return;
  const horiz = Math.abs(e.deltaX) > Math.abs(e.deltaY), d = horiz ? e.deltaX : e.deltaY, pg = pages[cur];
  if (!horiz && pg.scrollHeight > pg.clientHeight + 6) {
    const end = d > 0 ? pg.scrollTop + pg.clientHeight >= pg.scrollHeight - 3 : pg.scrollTop <= 3;
    if (!end) { lastW = performance.now(); return; }
  }
  e.preventDefault();
  const now = performance.now(), a = Math.abs(d) * (e.deltaMode === 1 ? 30 : 1), fresh = now - lastW > 140 || a > lastA * 1.6 + 8 || a >= 100;
  lastW = now; lastA = a;
  if (a < 6 || !fresh || now < lockTill) return;
  go(cur + Math.sign(d));
}, { passive: false });

addEventListener('keydown', e => {
  if ($('#toc').open || e.altKey || e.ctrlKey || e.metaKey) return;
  const m = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
  if (m) { e.preventDefault(); go(cur + m); }
  else if (e.key === 'Home') { e.preventDefault(); go(0); }
  else if (e.key === 'End') { e.preventDefault(); go(N - 1); }
});

/* 마우스로 잡아 끌기 */
let drag = null;
book.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'mouse') { stop(); return; }
  if (e.button || e.target.closest('a,button,p,h1,h2,h3,dl,li,blockquote')) return;
  drag = { x: e.clientX, s: book.scrollLeft, v: 0, lx: e.clientX, lt: e.timeStamp, on: false };
});
addEventListener('pointermove', e => {
  if (!drag) return; const dx = e.clientX - drag.x;
  if (!drag.on && Math.abs(dx) > 7) { drag.on = true; stop(); book.style.scrollSnapType = 'none'; book.classList.add('drag'); }
  if (drag.on) { book.scrollLeft = drag.s - dx; const dt = Math.max(1, e.timeStamp - drag.lt); drag.v = -(e.clientX - drag.lx) / dt * 1000; drag.lx = e.clientX; drag.lt = e.timeStamp; }
});
addEventListener('pointerup', () => {
  if (drag && drag.on) { book.classList.remove('drag'); const r = book.scrollLeft / W(); go(Math.abs(drag.v) > 350 ? (drag.v > 0 ? Math.ceil(r) : Math.floor(r)) : Math.round(r), drag.v); }
  drag = null;
});
$$('img').forEach(i => i.draggable = false);
$$('[data-go]').forEach(b => b.addEventListener('click', () => go(+b.dataset.go)));
$('#prev').onclick = () => go(cur - 1); $('#next').onclick = () => go(cur + 1);
document.addEventListener('focusin', e => { const p = e.target.closest && e.target.closest('.page'); if (p && pages.indexOf(p) !== cur && !turning) go(pages.indexOf(p)); });

/* 차례 */
const names = ['표지', '소장의 인사', '비서 여섯', '믿음까지 맡기게 될까', '12월에 있었던 일', '광은교회 세미나', '대신교단과 2월 준비', '세 번의 세미나', '쉬운방송 강의', '기독교 AI 트렌드 2027', '월간목회와 전자책', '강의 신청과 솔루션', '1월 계획', '세상에 딸깍은 없습니다', '사이트 바로가기'];
const tabs = $('.tabs'), firsts = [];
pages.forEach((p, i) => { const c = p.dataset.ch; if (!firsts.some(f => f.c === c)) { const b = document.createElement('button'); b.textContent = c; b.onclick = () => go(i); tabs.append(b); firsts.push({ c, b }); } });
const dlg = $('#toc');
names.forEach((n, i) => { const b = document.createElement('button'); b.innerHTML = `${n}<span>${i + 1}</span>`; b.onclick = () => { dlg.close(); go(i); }; $('#tocList').append(b); });
$('#tocBtn').onclick = () => dlg.showModal(); $('#tocClose').onclick = () => dlg.close();
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

/* 표지 글자 쪼개기 */
let n = 0; const chars = [];
$$('.kinetic .ln').forEach(l => { const t = l.textContent; l.textContent = ''; l.ariaHidden = 'true'; for (const c of t) { const s = document.createElement('span'); s.className = 'ch'; s.style.setProperty('--n', n++); s.textContent = c === ' ' ? '\u00a0' : c; l.append(s); chars.push({ el: s, s: spring(170, 13), x: 0, y: 0 }); } });
const measure = () => chars.forEach(c => { const r = c.el.getBoundingClientRect(); c.x = r.left + r.width / 2 + book.scrollLeft; c.y = r.top + r.height / 2; });

/* 비서 여섯: 숫자 세기 */
function count(el) {
  if (el.done) return; el.done = 1; const a = +el.dataset.count, b = +el.dataset.to; if (calm) return;
  const t0 = performance.now(); el.textContent = a;
  const f = t => { const k = clamp((t - t0 - 500) / 1300, 0, 1); el.textContent = Math.round(a + (b - a) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f);
}

/* 모핑: 휴대폰에서 펼친 책으로 */
const NS = 'http://www.w3.org/2000/svg', mO = $('#mO'), sample = p => { const L = p.getTotalLength(); return Array.from({ length: 180 }, (_, i) => { const q = p.getPointAtLength(L * i / 180); return [q.x, q.y]; }); };
const A = sample($('#mA')), B = sample($('#mB'));
const lines = [[[184, 70, 200, 70], [200, 120, 200, 218]], [[200, 70, 216, 70], [200, 218, 200, 316]]];
for (let i = 0; i < 4; i++) { const y = 128 + i * 44, z = 146 + i * 36; lines.push([[150, y, 200, y], [60, z - 8, 168, z + 2]], [[200, y, i % 2 ? 232 : 250, y], [232, z + 2, 340, z - 8]]); }
const ls = lines.map(() => { const l = document.createElementNS(NS, 'line'); $('#mL').append(l); return l; });
let mt = -1;
function morph(t) {
  t = clamp(t, 0, 1); t = t * t * (3 - 2 * t); if (Math.abs(t - mt) < .001) return; mt = t;
  mO.setAttribute('d', 'M' + A.map((a, i) => (a[0] + (B[i][0] - a[0]) * t).toFixed(1) + ' ' + (a[1] + (B[i][1] - a[1]) * t).toFixed(1)).join('L') + 'Z');
  ls.forEach((l, i) => ['x1', 'y1', 'x2', 'y2'].forEach((k, j) => l.setAttribute(k, lines[i][0][j] + (lines[i][1][j] - lines[i][0][j]) * t)));
}

/* 딸깍: 누를 때마다 시간이 한 겹씩 떨어져 쌓인다 */
const words = ['본문 앞에 앉은 시간', '성도를 만난 시간', '지우고 다시 쓴 문장', '틀려 본 경험', '끝까지 남은 질문'];
const stack = $('#stack'), ddal = $('#ddal'), msg = $('#ddalmsg'); let layers = [], ac;
function tick() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = 'square'; o.frequency.setValueAtTime(1500, t); o.frequency.exponentialRampToValueAtTime(240, t + .028); g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.0001, t + .05); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .06); } catch (_) {} }
ddal.addEventListener('click', () => {
  tick();
  if (layers.length === words.length) { stack.replaceChildren(); layers = []; ddal.firstChild.textContent = '딸깍'; msg.textContent = '한번 눌러 보세요.'; return; }
  const i = layers.length, el = document.createElement('div'); el.className = 'layer'; el.textContent = words[i];
  stack.append(el); const h = el.offsetHeight + 2, rest = -i * h; el.style.backgroundPositionY = (i * h - 224) + 'px';
  const o = { el, y: calm ? rest : -stack.offsetHeight - 70, v: 0, r: calm ? 0 : (Math.random() - .5) * 9, rest, live: !calm };
  el.style.transform = `translateY(${o.y}px)`; layers.push(o);
  msg.textContent = i < 4 ? `딸깍 한 번에 나온 것은 없습니다. ${words[i]}이 놓였습니다.` : '다섯 겹이 쌓였습니다. 이제 나만의 오리지널입니다.';
  if (i === 4) ddal.firstChild.textContent = '다시';
});
function fall(dt) { for (const o of layers) if (o.live) { o.v += 3400 * dt; o.y += o.v * dt; if (o.y >= o.rest) { o.y = o.rest; o.r *= -.3; if (o.v < 130) { o.live = false; o.r = 0; } else o.v *= -.34; } o.el.style.transform = `translateY(${o.y}px) rotate(${o.r}deg)`; } }

/* 자석 버튼, 기울어지는 포스터 */
if (fine && !calm) {
  $$('[data-mag]').forEach(el => { const sx = spring(210, 15), sy = spring(210, 15); let on = 0;
    const run = () => { const e = sx.step(1 / 60) + sy.step(1 / 60); el.style.translate = `${sx.x}px ${sy.x}px`; on = e > .05 ? requestAnimationFrame(run) : 0; };
    const kick = () => { if (!on) on = requestAnimationFrame(run); };
    el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(), g = r.width > 300 ? .035 : .24; sx.t = (e.clientX - r.left - r.width / 2) * g; sy.t = (e.clientY - r.top - r.height / 2) * g; kick(); });
    el.addEventListener('pointerleave', () => { sx.t = sy.t = 0; kick(); }); });
  $$('[data-tilt]').forEach(el => { const base = '';
    el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; el.style.transform = `${base}perspective(900px) rotateX(${-y * 9}deg) rotateY(${x * 11}deg) scale(1.02)`; });
    el.addEventListener('pointerleave', () => el.style.transform = ''); });
}
$$('[data-d]').forEach(e => e.style.setProperty('--d', innerWidth < 820 ? e.dataset.d * .5 : e.dataset.d));

/* 리본: 매거진 전체를 가로지르는 하나의 흐름 (WebGL) */
const cv = $('#ribbon'), gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
let U, rib = { y: spring(26, 9), a: spring(26, 9), k: spring(26, 9), m: spring(26, 9) };
if (gl) {
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `precision highp float;uniform vec2 r;uniform float t,s,yc,am,k,m;
vec3 hue(float x){x=clamp(x,0.,1.);vec3 m=vec3(.918,.282,.882),pk=vec3(.965,.70,1.),v=vec3(.659,.682,.996),b=vec3(.082,.502,.992);
return x<.3?mix(m,pk,x/.3):x<.6?mix(pk,v,(x-.3)/.3):mix(v,b,(x-.6)/.4);}
void main(){vec2 u=gl_FragCoord.xy/r;u.y=1.-u.y;float asp=clamp(r.x/r.y,.7,2.2);float X=u.x*asp+s*.78;vec3 c=vec3(0.);float a=0.;
for(int i=0;i<6;i++){float f=float(i),h=f*.36;
float y=yc+am*(.62*sin(X*1.25+h+t*.16)+.38*sin(X*2.3-t*.12+h*1.6));
float w=(.085+.075*sin(X*1.7+h*2.1+t*.19))*(am*3.6+.45);w=abs(w)+.006;
float d=(u.y-y)/w,px=1.6/(w*r.y);float q=smoothstep(1.+px,1.-px,abs(d));
float al=q*mix(.10,.42,.5+.5*d*(mod(f,2.)<.5?1.:-1.))*k*.72;
vec3 cc=hue(.5+.56*sin(X*1.55+h*.4+d*.3-1.5+t*.05));
c=c*(1.-al)+cc*al;a=a*(1.-al)+al;}
float g=m>0.?mix(1.,1.-smoothstep(.30,.62,u.x),m):mix(1.,smoothstep(.38,.70,u.x),-m);g=mix(.16,1.,g);gl_FragColor=vec4(c,a)*g;}`));
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  U = Object.fromEntries(['r', 't', 's', 'yc', 'am', 'k', 'm'].map(n => [n, gl.getUniformLocation(pr, n)]));
}
const look = i => { const d = pages[i].dataset; return [+d.y, +d.a, +d.k * (innerWidth < 821 && !/cover|january|last/.test(pages[i].className) ? .55 : 1), innerWidth < 821 ? 0 : +(d.m || 0)]; };
let scale = 1, slow = 0, ticks = 0, skip = 1;
function size() { const q = Math.min(devicePixelRatio || 1, 1.5) * scale; cv.width = innerWidth * q; cv.height = innerHeight * q; if (gl) gl.viewport(0, 0, cv.width, cv.height); }
{ const l = look(0); ['y', 'a', 'k', 'm'].forEach((q, j) => { rib[q].x = rib[q].t = l[j]; }); }

/* 한 프레임 */
let ptr = null, prev = performance.now(), shown = -1, still = false;
if (fine && !calm) addEventListener('pointermove', e => { ptr = [e.clientX, e.clientY]; });
function frame(now) {
  const gap = now - prev, dt = Math.min(.034, gap / 1000); prev = now; ticks++;
  /* 느린 기기: 리본 해상도를 낮추고, 그래도 느리면 드문드문 그린다 */
  if (gap < 1000) { slow = slow * .9 + gap * .1; if (ticks > 24 && slow > 30) { ticks = 0; slow = 16; if (scale > .3) { scale *= .6; size(); } else skip = Math.min(skip * 2, 8); } }
  const f = book.scrollLeft / W(), i = clamp(Math.round(f), 0, N - 1);
  pages.forEach((p, j) => { const d = j - f; if (Math.abs(d) < 1.05) p.style.setProperty('--p', d.toFixed(4)); if (Math.abs(d) < .55 && !p.classList.contains('in')) { p.classList.add('in'); $$('[data-count]', p).forEach(count); } });
  if (i !== shown) { shown = cur = i; $('#count').textContent = `${i + 1} / ${N}`; $('#prev').disabled = !i; $('#next').disabled = i === N - 1;
    firsts.forEach(t => t.c === pages[i].dataset.ch ? t.b.setAttribute('aria-current', 'page') : t.b.removeAttribute('aria-current'));
    const l = look(i); rib.y.t = l[0]; rib.a.t = l[1]; rib.k.t = l[2]; rib.m.t = l[3]; still = false; }
  $('#prog').style.transform = `scaleX(${clamp((f + 1) / N, 0, 1)})`;
  morph(1 - Math.abs(f - 3) * 1.15); fall(dt);
  if (i === 0 && ptr) for (const c of chars) { const g = Math.hypot(c.x - book.scrollLeft - ptr[0], c.y - ptr[1]), R = innerWidth * .13; c.s.t = g < R ? -26 * (1 - g / R) ** 2 : 0; if (Math.abs(c.s.x - c.s.t) + Math.abs(c.s.v) > .02) { c.s.step(dt || .016); c.el.style.translate = `0 ${c.s.x.toFixed(2)}px`; } }
  if (gl && !still && ticks % skip === 0) { ['y', 'a', 'k', 'm'].forEach(q => { if (calm) rib[q].x = rib[q].t; else rib[q].step(dt); });
    gl.uniform2f(U.r, cv.width, cv.height); gl.uniform1f(U.t, calm ? 2 : now / 1000); gl.uniform1f(U.s, f); gl.uniform1f(U.yc, rib.y.x); gl.uniform1f(U.am, rib.a.x); gl.uniform1f(U.k, rib.k.x); gl.uniform1f(U.m, clamp(rib.m.x, -1, 1)); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  requestAnimationFrame(frame);
}
let rz; addEventListener('resize', () => { const at = cur; stop(); size(); book.scrollLeft = at * W(); clearTimeout(rz); rz = setTimeout(() => { book.scrollLeft = at * W(); measure(); }, 160); });
size(); (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => setTimeout(measure, 1600));
window.__go = i => { stop(); book.scrollLeft = i * W(); };
requestAnimationFrame(frame);
})();
