/* =========================================================
   クモ女（新しい体と動き） 2026-12-25
   使い方：loadSpider の中で attachKumo(つなぐ物の一覧) を呼ぶ。今の SP の状態（crawl / chase など）を見て、姿だけを作る。
   当たり判定・追いかけ方・撮れ高・音の決まりは、今のゲームのまま。
   ========================================================= */
import * as T from 'three';
import { build, merge } from './core.js';
import { crawler, route } from './walk.js?v=190';
import { Near } from './near.js';
import { Z, R as RAD } from './data.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = t => { t = cl(t); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const Q = (ax, a) => new T.Quaternion().setFromAxisAngle(ax, a), AX = V(1, 0, 0), AY = V(0, 1, 0), AZ = V(0, 0, 1), QZ = Q(AZ, Math.PI), QZi = QZ.clone().invert(), PI = Math.PI;
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a)), up = V(0, 1, 0), dn = V(0, -1, 0);
const TIP = V(0, .29, -.79), MID = V(0, .27, 0), HOME = [[.62, .50], [.76, .20], [.74, -.24], [.48, -.68]];

export async function attachKumo(E) {
  const { SP, scene, camera, world, player, LH, HT } = E;
  const tex = async u => { const t = await new T.TextureLoader().loadAsync(u); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  const [face, body] = await Promise.all([tex(E.faceUrl), tex(E.bodyUrl)]);
  const k = merge(build({ face, Z, R: RAD }), body), R = k.root, SZ = E.size || 1; if (E.size) R.scale.multiplyScalar(E.size); const S = R.scale.x, H0 = E.size ? .27 * S : .33;   /* E.size：体の大きさ（書かなければ今まで通り）／H0：床に立った時の体の中心の高さ */
  /* 巣の奥に潜る時、天井より上を消す高さ */
  const uTop = { value: 99 };
  R.traverse(o => { if (!o.isMesh) return; const m = o.material; m.onBeforeCompile = h => { h.uniforms.uTop = uTop; h.vertexShader = 'varying float vWy;\n' + h.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWy=(modelMatrix*vec4(transformed,1.)).y;'); h.fragmentShader = 'varying float vWy;uniform float uTop;\n' + h.fragmentShader.replace('void main() {', 'void main() {\nif(vWy>uTop)discard;'); }; m.customProgramCacheKey = () => 'kumoTop'; o.frustumCulled = false; });
  const W = new T.Group(); W.add(R); R.quaternion.copy(QZ); W.visible = false; scene.add(W);
  const hole = new T.Mesh(new T.CircleGeometry(.42 * SZ, 28), new T.MeshBasicMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 10, 32, 32, 32); r.addColorStop(0, 'rgba(1,1,1,1)'); r.addColorStop(.55, 'rgba(1,1,1,.96)'); r.addColorStop(1, 'rgba(1,1,1,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })(), transparent: true, depthWrite: false })); hole.rotation.x = PI / 2; hole.visible = false; scene.add(hole);

  /* ---------- 今のゲームが触る名前をそろえる ---------- */
  SP.wrap = W; SP.kumo = k; SP.face = k.head; SP.faceOff = V(0, -.02, .10); SP.legs = []; SP.hair = []; SP.act = {}; SP.cur = null; SP.mouth = 0;
  SP.headTilt = () => { }; SP.hairFix = () => { }; SP.legsToFace = () => { };
  for (const n of ['CeilingCrawl', 'HangListen', 'DropSpread', 'FaceLatch', 'PeelAway']) { const a = { name: n }; for (const f of ['reset', 'play', 'stop', 'fadeIn', 'fadeOut', 'setEffectiveWeight', 'setLoop']) a[f] = () => a; SP.act[n] = a; }
  let inSP = false; SP.mixer = { timeScale: 1, update(dt) { if (!inSP) generic(dt); } };
  SP.thread = new T.Mesh(new T.CylinderGeometry(.005, .005, 1, 5, 1, true), new T.MeshBasicMaterial({ color: 0xd8d8d0, transparent: true, opacity: .75 })); SP.thread.visible = false; SP.thread.frustumCulled = false; scene.add(SP.thread);
  SP.showThread = () => { };
  const thread = (top, p) => { const m = SP.thread; m.visible = !!p && top - p.y > .02; if (!m.visible) return; m.position.set(p.x, (top + p.y) / 2, p.z); m.scale.set(1, top - p.y, 1); m.quaternion.identity(); };

  /* ---------- 校舎の壁を集める（少しずつ） ---------- */
  let near = null, scan = null; const mkNear = () => { const n = new Near({ skip: () => [W, SP.thread, hole, camera, ...SP.webs.map(w => w.o), ...E.skip()], glass: E.glass, HT, floors: { y: [0, LH], groups: E.floorGroups() }, stairs: E.stairs.map(s => s.room) }); const g = n.scan(scene); scan = () => { const t = performance.now(); while (performance.now() - t < 3) if (g.next().done) { near = n; scan = null; return; } }; };
  const env = { floorY: null, slope: 0, hit: (a, b) => near ? near.hit(a, b) : null, stair: (x, z) => E.stairs.find(s => x >= s.room[0] && x < s.room[1] && z >= s.room[2] && z <= s.room[3]) || null, place(p, q) { R.position.set(0, 0, 0); W.position.copy(p); W.quaternion.copy(q).multiply(QZi); W.updateMatrixWorld(true); } };
  env.size = SZ; const C = crawler(k, env), rq = new T.Quaternion(), nW = () => V(0, 1, 0).applyQuaternion(R.getWorldQuaternion(rq)), lw = (x, y, z) => R.localToWorld(V(x, y, z));
  const place = (yaw, a, lp, wp, qq) => { const q = qq || Q(AY, yaw).multiply(Q(AX, a)).multiply(QZ); env.place(wp.clone().sub(lp.clone().multiplyScalar(S).applyQuaternion(q)), q); };
  /* 足の行き先：急に飛ばないように、前の位置からなめらかに */
  const ov = (L, p, n, dt, rate = 16, a = null, aw = 1) => { if (!L.w) L.w = { p: p.clone(), n: n.clone() }; const w = rate >= 99 ? 1 : 1 - Math.exp(-dt * rate); L.w.p.lerp(p, w); L.w.n.lerp(n, w); if (L.w.n.lengthSq() < .01) L.w.n.copy(n); L.w.n.normalize(); L.ov = { p: L.w.p, n: L.w.n, a, aw }; };
  const grab = () => k.legs.map(L => L.dbg ? { p: R.localToWorld(L.dbg[3].clone()), n: nW() } : null);
  const M = { st: '', t: 0, px: 0, pz: 0, v: 0, yaw: null, ps: 0, walk: false, mem: {}, sub: null, die: null }; SP.kumoM = M;
  const enter = () => { M.mem = { f: grab() }; k.legs.forEach((L, i) => { L.w = M.mem.f[i] && M.walk !== null ? { p: M.mem.f[i].p.clone(), n: M.mem.f[i].n.clone() } : null; L.hw = null; }); };
  const idle = (o = {}) => { const m = SP.mouth || 0; return { act: 1, v: 0, far: M.far, open: m > .02 ? -.42 + m * .9 : undefined, os: m > .02 ? 34 : undefined, ...o }; };
  const vis = a => k.legs.forEach(L => L.m.forEach(m => m.visible = a));

  /* ---------- 這う（天井・階段の壁・床） ---------- */
  function walk(dt, floor, o = {}) {
    const P = SP.pos; if (!M.walk) { C.reset(); M.walk = true; M.yaw = SP.yaw; M.px = P.x; M.pz = P.z; M.v = 0; k.legs.forEach(L => { L.w = null; L.hw = null; }); vis(true); }
    const mv = Math.hypot(P.x - M.px, P.z - M.pz); if (mv > 1.2) { C.reset(); M.yaw = SP.yaw; M.v = 0; } else M.v += (Math.min(4, mv / Math.max(dt, 1e-3)) - M.v) * (1 - Math.exp(-dt * 12)); M.px = P.x; M.pz = P.z;
    const st = env.stair(P.x, P.z), gy = SP.gy !== undefined && ['chase', 'ret', 'inv'].includes(SP.st) ? SP.gy : SP.lv ? LH : 0;
    /* 向き：なめらかに回さず、小刻みにカクッと向ける */
    let piv = false; const dh = wrapA(SP.yaw - M.yaw); M.ps -= dt; if (M.snap) { M.snap.t += dt / .048; const u = ss(M.snap.t); M.yaw = M.snap.a + M.snap.d * u; if (M.snap.t >= 1) { M.snap = null; M.ps = .042; } piv = true; } else if (Math.abs(dh) > .30 && !st) { if (M.ps <= 0) M.snap = { a: M.yaw, d: Math.sign(dh) * Math.min(.42, Math.abs(dh)), t: 0 }; piv = true; } else M.yaw += cl(dh, -4.5 * dt, 4.5 * dt);
    if (dt > 0 && M.v > .05) env.slope = env.slope * .9 + .1 * cl((gy - (M.gy ?? gy)) / Math.max(M.v * dt, 1e-3), -1.2, 1.2); M.gy = gy;
    const fy = SP.lv ? LH : 0, f = V(Math.sin(M.yaw), 0, Math.cos(M.yaw)); let r;
    if (floor) { env.floorY = fy; r = { p: V(P.x, fy, P.z), n: up.clone(), f }; } else { let z = P.z; for (const q of E.slits || []) if (q.lv === SP.lv && Math.abs(P.z - q.z) < 1) z = lerp(z, q.z, ss((2.1 - Math.abs(P.x - q.x)) / 1.0));   /* 片側が閉じた戸は、開いている側へ体を寄せてくぐる（見た目だけ。居場所は変えない） */
      r = route(C, env, P.x, z, M.yaw, gy); env.floorY = near || r.wall ? null : r.p.y; if (o.drop) r.p.y -= o.drop; }
    C.update(dt, r.p, r.n, r.f, M.v, { ...idle(), wall: r.wall, pivot: piv && M.v < 3.2, hs: 40, ...o });
  }
  const target = () => V(camera.position.x, camera.position.y, camera.position.z);

  /* ---------- 糸でぶら下がった時の脚 ---------- */
  const hangLegs = (dt, t, rate = 7, fy = -99) => { for (const L of k.legs) { const s = L.s, w = Math.sin(t * (.62 + .11 * L.i) + L.trem), w2 = Math.sin(t * (.9 + .07 * L.i) + L.trem * 1.7), tw = Math.max(0, Math.sin(t * 1.9 + L.trem * 3) - .88) * .35;
      const f = [[.40 + .05 * w, -.10 + .05 * w2, .80 + .07 * w], [.68 + .05 * w, -.10 + .05 * w2, .44 + .07 * w], [.70 + .05 * w, -.12 + .05 * w2, .02 + .06 * w], [.035, .035, (s > 0 ? -.80 : -.76) + .010 * w]][L.i], n = [[.42, .62, -.55], [.62, .66, -.25], [.55, .80, -.05], [.86, .30, .42]][L.i];
      const p = lw(s * f[0], .27 + f[1] - tw * .4, f[2] + tw * .3), nn = V(s * n[0], n[1], n[2]).normalize().applyQuaternion(R.getWorldQuaternion(rq)); if (p.y < fy + .01) { p.y = fy + .01; nn.lerp(up, .8).normalize(); }
      const q = M.mem.hw = Math.min(1, (M.mem.hw || 0) + dt / 6); ov(L, p, nn, dt, rate, L.i === 3 ? lw(s * (.375 + .012 * w2), .36, -.565 + .012 * w) : null, L.i === 3 ? ss(t / .7) : 0); } };
  /* 天井から糸でぶら下がる。a0＝入りの秒数 */
  function hangAt(dt, t, x, z, top, tipY, yaw, o = {}, fy) { M.walk = false; env.floorY = null; const w = ss(t / .8); const a = w * PI / 2 + Math.sin(t * 1.05) * .03 * w, lp = MID.clone().lerp(TIP, w), sw = Math.sin(t * 1.05) * .03 * w, wp = V(x + sw, lerp(top - H0, tipY, w), z + Math.cos(t * .8) * .02 * w); place(yaw, a, lp, wp); hangLegs(dt, t, 5 + 4 * w, fy); thread(top, w > .3 ? lw(TIP.x, TIP.y, TIP.z) : null); k.step(dt, idle({ bend: 1.42 * w, roll: PI, ...o })); }

  /* ---------- 着地：糸から床へ ---------- */
  function land(dt, u) { if (M.st !== 'land') return; M.walk = false; const e = ss(u), fy = SP.lv ? LH : 0, x = SP.P0.x, z = SP.P0.z, a = lerp(PI / 2, PI, e); if (M.mem.cy === undefined) M.mem.cy = R.localToWorld(MID.clone()).y; place(M.yaw, a, MID, V(x, lerp(M.mem.cy, fy + .27 * S, e), z)); k.legs.forEach((L, i) => { const h = HOME[i % 4], w = ss((u - .08 * L.i) / .6), g = M.mem.f[i] || { p: lw(L.s * h[0], 0, h[1]), n: up }, p = g.p.clone().lerp(lw(L.s * h[0], 0, h[1]).setY(fy), w); p.y = Math.max(fy, p.y) + Math.sin(PI * cl((u - .08 * L.i) / .6)) * .06; ov(L, p, g.n.clone().lerp(up, w), dt, 99); }); thread(SP.lv ? LH + HT : HT, u < .9 ? lw(0, .29, -.79) : null); k.step(dt, idle({ bend: lerp(1.42, 0, e), roll: PI, hroll: e * PI })); if (u > .9) { M.afterLand = true; } }

  /* ---------- 名前で決まる形（襲撃ムービーなど、置き場所をゲームが決める時） ---------- */
  let gt = 0, gn = ''; function generic(dt) {
    if (M.cine) return;   /* 襲撃ムービー（kumoCine）が形を作っている間は、何もしない */
    const n = SP.cur ? SP.cur.name : 'HangListen'; if (n !== gn) { gn = n; gt = 0; if (M.walk) { M.walk = false; enter(); } } gt += dt; M.walk = false; env.floorY = null; uTop.value = 99; vis(true); W.updateMatrixWorld(true);
    const roll = PI;
    if (n === 'CeilingCrawl') { k.legs.forEach(L => { L.ov = null; L.w = null; }); k.step(dt, idle({ v: .9, roll })); R.position.set(0, 0, -k.z * S); W.updateMatrixWorld(true); return; }
    R.position.set(0, 0, 0); k.z = 0; k.v = 0; W.updateMatrixWorld(true);
    if (n === 'HangListen') { k.legs.forEach((L, i) => { const h = HOME[i % 4], j = Math.max(0, Math.sin(gt * 2.1 + L.trem * 3) - .9) * .5; ov(L, lw(L.s * h[0], j, h[1]), nW(), dt, 10); }); k.step(dt, idle({ roll })); return; }
    if (n === 'FaceLatch') { screenLegs(dt, gt); k.step(dt, idle({ roll, open: 1, os: 45, click: 9, bulge: 1, look: [Math.sin(gt * 41) * .05, Math.sin(gt * 53) * .04, Math.sin(gt * 37) * .07] })); return; }
    const o = n === 'PeelAway' ? ss(gt / .5) : 0; k.legs.forEach((L, i) => { const f = [[.42, .30, 1.0], [.80, .16, .72], [.88, .10, .10], [.60, .05, -.55]][L.i], h = HOME[i % 4]; ov(L, lw(L.s * lerp(f[0], h[0], o), lerp(f[1], 0, o), lerp(f[2], h[1], o)), V(L.s * -.2 * (1 - o), 1, -.5 * (1 - o)).normalize().applyQuaternion(R.getWorldQuaternion(rq)), dt, 26); }); k.step(dt, idle({ roll, open: 1 - o, os: 45, bulge: 1 - o, look: [0, 0, Math.sin(gt * 80) * .05] }));
  }
  /* 襲撃ムービー：足を1本ずつ、ばらばらにカクカク動かす。顔の置き場所はゲームが決める */
  SP.kumoLegs = (dt, amt = .45) => { M.walk = false; env.floorY = null; uTop.value = 99; vis(true); if (SP.kumoScreen > .02) { screenLegs(dt, .1 + .11 * SP.kumoScreen); k.step(dt, idle({ roll: PI, open: 1, os: 45, click: 9, bulge: 1 })); return; } const jt = M.jt || (M.jt = k.legs.map(() => ({ n: 0, x: 0, y: 0, z: 0 }))); k.legs.forEach((L, i) => { const J = jt[i]; J.n -= dt; if (J.n <= 0) { J.n = .05 + Math.random() * .13; J.x = (Math.random() - .5) * amt * .8; J.y = Math.random() * amt * .7; J.z = (Math.random() - .5) * amt * .9; }
      const f = [[.50, .16, .92], [.84, .10, .52], [.88, .06, -.08], [.60, .02, -.60]][L.i]; ov(L, lw(L.s * (f[0] + J.x), f[1] + J.y, f[2] + J.z), nW(), dt, 26); }); k.step(dt, idle({ roll: PI, open: 1, os: 45, click: 9, bulge: 1 })); };
  /* 顔に張り付く時：8本の脚が、画面のふちから内側へ閉じる */
  const screenLegs = (dt, t) => { const cq = camera.quaternion, cp = camera.position, th = Math.tan(T.MathUtils.degToRad(camera.fov / 2)), close = ss((t - .10) / .24), fw = V(0, 0, -1).applyQuaternion(cq); for (const L of k.legs) { const nx = L.s * (1.25 - .62 * close), ny = [.62, .22, -.20, -.58][L.i] * (1 - .15 * close), dir = V(nx * th * camera.aspect, ny * th, -1).applyQuaternion(cq).normalize(), p = cp.clone().addScaledVector(dir, .42 + Math.sin(t * 40 + L.trem) * .006), out = V(L.s, ny, 0).applyQuaternion(cq); ov(L, p, fw.clone().addScaledVector(out, .9).normalize(), dt, 24); } };

  /* ---------- 襲撃ムービー（2026-12-25 作り直し） ----------
     顔はいつもカメラの真正面。体と8本の脚は、立ち上がる・糸で下がるという本物の姿勢から作る。
     kind：'rear'＝床で立ち上がって前脚を振り上げ、駆け寄ってつかみかかる ／ 'drop'＝天井から頭を下にして糸で落ちてきて、つかみかかる
     o：{ p 顔を置く所, yaw 体の向き, up 前脚の振り上げ 0〜1, grab 画面のふちをつかむ 0〜1, open 口, shake 首の震え }。kind なしで呼ぶと終わり */
  SP.kumoCine = (kind, dt, o) => {
    if (!kind) { if (M.cine) { M.cine = null; M.walk = false; thread(0, null); k.legs.forEach(L => { L.w = null; L.ov = null; L.hw = null; }); } return; }
    const fy = SP.lvCine ? LH : 0, first = M.cine !== kind; if (first) { M.cine = kind; M.ct = 0; M.cf = V(0, .06, .62); M.fs = null; k.legs.forEach(L => { L.w = null; L.ov = null; L.hw = null; L.pol = null; }); }
    M.ct += dt; M.walk = false; env.floorY = null; uTop.value = 99; hole.visible = false; k.z = 0; k.v = 0; vis(true); k.hair.visible = true;
    const t = M.ct, r0 = first ? 99 : 0, g = ss(o.grab), rt = V(Math.cos(o.yaw), 0, -Math.sin(o.yaw)), fw = V(Math.sin(o.yaw), 0, Math.cos(o.yaw)), rear = kind === 'rear';   /* rt：体から見て左右、fw：カメラの方 */
    const pit = rear ? lerp(.98, .62, g) + Math.sin(t * 2.3) * .03 : PI / 2 - .30 * g + Math.sin(t * 1.4) * .04;
    const q = rear ? Q(AY, o.yaw).multiply(Q(AX, -pit)) : Q(AY, o.yaw).multiply(Q(AX, pit)).multiply(QZ);
    place(0, 0, M.cf, o.p, q); const at = (x, y, z) => o.p.clone().addScaledVector(rt, x).addScaledVector(up, y).addScaledVector(fw, z);
    /* 画面のふちをつかむ所：脚の先を、カメラのすぐ前へ外側から差し入れる（a＝先から2つ目の関節。画面の外に置いて、脚が画面に沿って見えるように） */
    const cq = camera.quaternion, th = Math.tan(T.MathUtils.degToRad(camera.fov / 2)), edge = L => { const sg = V(L.s, 0, 0).applyQuaternion(R.getWorldQuaternion(rq)).dot(V(1, 0, 0).applyQuaternion(cq)) > 0 ? 1 : -1, z = .60 + .02 * L.i, ny = (rear ? [.66, -.10, -.6, -.95] : [-.66, .10, .62, .9])[L.i], tw = Math.sin(t * 38 + L.trem) * .006, p = camera.position.clone().add(V(sg * .70 * th * camera.aspect * z + tw, ny * th * z, -z).applyQuaternion(cq)), out = V(sg, ny * .75, .24).normalize().applyQuaternion(cq); return { p, n: V(0, 0, 1).applyQuaternion(cq), a: p.clone().addScaledVector(out, L.c * S) }; };
    if (rear) {
      /* うしろ4本は床をふむ。体が動いた分だけ、1本ずつ踏み替える */
      if (!M.fs) M.fs = k.legs.map(() => null);
      k.legs.forEach((L, j) => {
        if (L.i >= 2) { const h = L.i === 2 ? at(L.s * .62, 0, -.30) : at(L.s * .46, 0, -1.02); h.y = fy; let f = M.fs[j]; if (!f) f = M.fs[j] = { a: h.clone(), b: h.clone(), t: 1 };
          const busy = M.fs.some((x, i) => x && i !== j && x.t < .55); if (f.t >= 1 && f.b.distanceTo(h) > .16 && !busy) { f.a = f.b; f.b = h.clone().addScaledVector(fw, .10); f.t = 0; }
          if (f.t < 1) f.t = Math.min(1, f.t + dt / .10); const p = f.a.clone().lerp(f.b, ss(f.t)); p.y = fy + Math.sin(PI * f.t) * .10; ov(L, p, up, dt, 99); return; }
        /* 前4本：床の近くから、頭の上まで振り上げる。先は少しずつ別々にゆれる */
        const u = ss(cl(o.up * 1.35 - (L.i * .20 + (L.s > 0 ? .10 : 0)))), w = Math.sin(t * 5.1 + L.trem) * .035, w2 = Math.sin(t * 6.7 + L.trem * 2) * .03, lo = L.i ? at(L.s * .66, -.92, .12) : at(L.s * .40, -.80, .36), hi = L.i ? at(L.s * (.74 + w), .30 + w2, .34) : at(L.s * (.46 + w), .80 + w2, .42);
        const p = lo.lerp(hi, u), n = V(0, 0, 0).addScaledVector(rt, -L.s * .35).addScaledVector(up, lerp(1, -.35, u)).addScaledVector(fw, -.55 * u).normalize(); let e = null, gg = 0; if (g > 0) { e = edge(L); gg = ss(cl(o.grab * 1.4 - .12 * L.i - (L.s > 0 ? .08 : 0))); p.lerp(e.p, gg); n.lerp(e.n, gg).normalize(); } ov(L, p, n, dt, Math.max(r0, gg > 0 ? 45 : 30), e && e.a, gg); });
      thread(0, null);
    } else {
      /* 糸でぶら下がる姿勢のまま、脚を開く → つかみかかる */
      const op = ss(o.up); hangLegs(dt, t + 1, first ? 99 : 14, fy);
      k.legs.forEach(L => { if (op <= 0 && g <= 0) return; const b = L.ov, w = Math.sin(t * 6 + L.trem) * .03; if (L.i === 3 && g <= 0) return; const e = edge(L), wide = at(L.s * -([.52, .80, .72, .3][L.i] + w), [-.62, -.12, .46, .9][L.i] + w, [.34, .30, .05, -.2][L.i]), p = b.p.clone(), n = b.n.clone(); if (L.i < 3) { p.lerp(wide, op); n.lerp(V().addScaledVector(rt, L.s * .4).addScaledVector(fw, -.7).normalize(), op).normalize(); } const gg = L.i < 3 ? ss(cl(o.grab * 1.4 - .12 * L.i)) : 0; p.lerp(e.p, gg); n.lerp(e.n, gg).normalize(); L.ov = gg > 0 ? { p, n, a: e.a, aw: gg } : { p, n, a: b.a, aw: b.aw * (1 - op) }; });
      thread(fy + HT, lw(TIP.x, TIP.y, TIP.z));
    }
    /* 顔：体の傾きの分だけ首を曲げて、いつもカメラを見る。残ったずれは測って直す */
    const sh = o.shake || 0, e = M.ce || (M.ce = { y: 0, p: 0 }); if (first) e.y = e.p = 0;
    k.step(dt, idle({ bend: rear ? pit : pit - .11, roll: rear ? 0 : PI, open: o.open, os: 45, click: o.open > .3 ? 9 : 0, bulge: o.open > .5 ? 1 : 0, hs: 60, look: [e.y + Math.sin(t * 43) * .05 * sh, e.p + Math.sin(t * 53) * .04 * sh, Math.sin(t * 37) * .09 * sh + (o.tilt || 0)] })); W.updateMatrixWorld(true);
    M.cf.lerp(R.worldToLocal(k.head.localToWorld(SP.faceOff.clone())), first ? 1 : .5);
    if (first) place(0, 0, M.cf, o.p, q);
  };

  /* ---------- 巣から巣へ ---------- */
  const rim = (w, L, r, H) => { const an = [.55, 1.25, 1.95, 2.65][L.i], f = V(Math.sin(M.yaw), 0, Math.cos(M.yaw)), rt = V(f.z, 0, -f.x); return V(w.x, H, w.z).addScaledVector(rt, -Math.sin(an) * L.s * r).addScaledVector(f, Math.cos(an) * r); };
  function webIn(dt, t, w, H) { M.walk = false; uTop.value = H - .004; hole.visible = true; hole.position.set(w.x, H - .006, w.z); hole.scale.setScalar(ss(t / .4)); const a = ss(t / .75) * PI / 2, ju = cl((t - .55) / 1.5), sl = Math.max(0, ju + Math.sin(ju * PI * 8) * .022); place(M.yaw, a, MID, V(lerp(M.sx, w.x, ss(t / .6)), lerp(H - .27 * S, H + 1.25 * SZ, sl ** 1.15), lerp(M.sz, w.z, ss(t / .6))));
    k.legs.forEach((L, i) => { const q = [.95, .70, .42, .16][L.i] + (L.s > 0 ? .10 : 0), h = ss((t - q) / .24), g = M.mem.f[i] || { p: rim(w, L, .4 * SZ, H), n: dn }, b = g.p.clone().lerp(rim(w, L, .40 * SZ, H), ss((t - .1 - .07 * L.i) / .25)), cu = lw(L.s * .15, -.03, [.42, .22, .02, -.15][L.i]); ov(L, b.lerp(cu, h), g.n.clone().lerp(nW(), h).normalize(), dt, 99); L.m.forEach(m => m.visible = t < 1.32); }); k.hair.visible = t < 2.0; k.step(dt, idle({ bend: a * .93, roll: PI, hl: 1 - .98 * ss((t - 1.4) / .6), look: t > 1.5 ? [0, .05, Math.sin(t * 3) * .12] : undefined })); }
  function webOut(dt, u, w, H) { M.walk = false; uTop.value = H - .004; hole.visible = true; hole.position.set(w.x, H - .006, w.z); hole.scale.setScalar(ss(u / .3) * (1 - ss((u - 3.2) / .5))); const rise = ss((u - 1.9) / .95), out = ss((u - 2.95) / .75), a = lerp(PI / 2, 0, out), y = u < 2.95 ? lerp(H + .86 * SZ, H + .50 * SZ, rise) : lerp(H + .50 * SZ, H - .27 * S, out); place(M.yaw, a, MID, V(w.x, y, w.z));
    k.legs.forEach((L, j) => { const o = [0, 5, 1, 4, 2, 7, 3, 6].indexOf(j), q = .75 + o * .145, h = cl((u - q) / .20), an = [.55, 1.25, 1.95, 2.65][L.i], rp = rim(w, L, .47 * SZ, H), ins = V(w.x, H + .30, w.z).lerp(rp, .12).setY(H + .30), p = ins.lerp(rp, ss(h)); p.y -= Math.sin(PI * cl(h * .9)) * .20; L.hw = u < 3 ? { p: V(w.x, H + .03, w.z).lerp(rp, .22).setY(H + .03), w: 1 - ss((u - 2.3) / .65) } : null; const hm = HOME[L.i]; ov(L, p.lerp(lw(L.s * hm[0], 0, hm[1]), ss((u - 3.0 - .06 * L.i) / .4)), dn, dt, 99); L.m.forEach(m => m.visible = u > q); }); k.hair.visible = u > 2.05; k.step(dt, idle({ bend: a * .93, roll: PI, hl: ss((u - 2.05) / .8), still: u < 1.9, look: u < 2.35 ? [0, .12, 0] : [Math.sin(u * 2) * .05, .05, .35 * (1 - out)] })); }

  /* ---------- 天井から飛びかかる：止まる→両手を上げる→つく→縮む→反転して床へ ---------- */
  const T4 = .92, T5 = 1.40;
  function pounce(dt, t, a, b, H, fy) { if (t < T4) { const am = ss((t - .10) / .13) * (1 - ss((t - .40) / .09)), e = ss((t - .52) / .20); SP.pos.set(a.x, H, a.z); walk(dt, false, { arms: am, bx: -.36 * am - .12 * e, dip: -.15 * e, open: am > .3 ? .4 : .2 * e, os: 40, face: am > .3 ? target() : null, look: [0, 0, Math.sin(t * 95) * .035 * e] }); return; }
    if (M.walk) { M.walk = false; enter(); } const e = cl((t - T4) / (T5 - T4)), th = ss(e * 1.06) * PI, q = Q(AY, M.yaw).multiply(Q(AZ, PI + th)).multiply(Q(AX, Math.sin(e * PI) * -.35)); place(0, 0, MID, V(lerp(a.x, b.x, e ** .85), lerp(H - .15 * SZ, fy + H0, e ** 1.9), lerp(a.z, b.z, e ** .85)), q); k.legs.forEach((L, i) => { const f = [[.56, .74], [.86, .30], [.90, -.22], [.60, -.70]][L.i], p = lw(L.s * f[0], -.02, f[1]); if (e > .8) p.y = Math.max(fy, p.y); const w = ss((t - T4) / .11), g = M.mem.f[i]; ov(L, g ? g.p.clone().lerp(p, w) : p, g ? g.n.clone().lerp(nW(), w).normalize() : nW(), dt, 99); }); k.step(dt, idle({ roll: PI - th, open: 1, os: 40, bulge: 1, look: [0, 0, 0] })); }
  /* 床に着いた直後のしずみ込み */
  function crouch(dt, u, fy, yaw, x, z, o = {}) { M.walk = false; place(0, 0, V(), V(x, fy, z), Q(AY, yaw)); k.legs.forEach(L => { const f = [[.62, .62], [.84, .26], [.84, -.24], [.56, -.70]][L.i]; ov(L, lw(L.s * f[0], 0, f[1]), up, dt, 40); }); k.step(dt, idle({ roll: 0, dip: -.17 * Math.exp(-u * 7) * Math.cos(u * 13), ...o })); }

  /* ---------- お札：ひっくり返って、ピクピクしながら血溜まりへ ---------- */
  function die(dt) { const D = M.die; D.t += dt; const t = D.t, fy = D.fy; W.visible = true; uTop.value = 99; vis(true); k.z = 0; k.v = 0;   /* 這う動きの進みが残ると、倒れた体が手前へずれる */
    if (t < .5) { W.position.copy(D.p0); W.quaternion.copy(D.q0); W.updateMatrixWorld(true); screenLegs(dt, .5); k.step(dt, idle({ roll: PI, act: 0, open: .9, look: [Math.sin(t * 120) * .03, .12, Math.sin(t * 131) * .05] })); return; }
    const e0 = ss((t - .5) / .34), u = t - .84, e = cl(u / .52), rl = ss(e) * PI, sink = ss((u - 2.35) / 2.5), jk = u > 0 ? Math.exp(-((u * 2.1) % 1) * 9) * Math.sin(u * 70) * (1 - sink * .5) : 0;
    if (!D.c0) { D.c0 = R.localToWorld(MID.clone()); D.qs = R.getWorldQuaternion(new T.Quaternion()); D.q1 = Q(AY, D.yaw); enter(); }
    const by = fy + (u < 0 ? H0 : lerp(H0, .40 * SZ, ss(e)) + Math.sin(e * PI) * .42 - sink * 1.35 + (u > .52 ? Math.abs(jk) * .018 : 0)), c = V(D.x, by, D.z), q = D.q1.clone().multiply(Q(AZ, Math.max(0, rl))).multiply(Q(AX, .10 * ss(e) + jk * .02)); if (u < 0) { c.lerpVectors(D.c0, c, e0); q.copy(D.qs).slerp(D.q1, e0); }
    place(0, 0, MID, c, q); k.legs.forEach((L, i) => { const air = lw(L.s * [.62, .82, .82, .58][L.i], .0 - (u > 0 ? .1 : 0), [.60, .24, -.22, -.62][L.i]), cu = lw(L.s * [.07, .10, .10, .07][L.i], -.30 - .03 * L.i, [.20, .08, -.06, -.18][L.i]), w = u > 0 ? ss((u - .45 - .05 * ((i * 3) % 8)) / .75) : 0, tw = u > 0 ? Math.exp(-((u * 1.7 + i * .37) % 1) * 8) * Math.sin(u * 85 + i) : 0, p = air.lerp(cu, w); if (w > .5) { p.x += L.s * Math.abs(tw) * .14 * (1 - sink * .4); p.y += tw * .05; } ov(L, p, nW(), dt, u > .3 ? 60 : 20); });
    k.step(dt, idle({ roll: 0, bend: .30 * ss(e), act: 0, open: .9 - ss((u - .6) / 1.2) * .6 + Math.abs(jk) * .3, look: [jk * .25, 0, .12 * ss(e) + jk * .3] })); if (u > 1.5 && !D.pool) { D.pool = E.pool(V(D.x, fy, D.z)); } if (u > 4.4) k.hair.visible = false; if (u > 5.0) { W.visible = false; k.hair.visible = true; if (D.tag) { D.tag.parent && D.tag.parent.remove(D.tag); } M.die = null; M.walk = false; } }

  /* ---------- 毎コマ：今の状態を見て形を作る ---------- */
  function post(dt) {
    if (scan) scan(); if (!W.visible && !M.die) { thread(0, null); hole.visible = false; M.st = SP.st; M.walk = false; return; }
    const s = SP.st; if (s !== M.st) { const was = M.st; M.st = s; M.t = 0; if (!(['crawl', 'hang', 'chase', 'ret', 'inv', 'flee'].includes(s) && M.walk) && s !== 'fcrawl') enter(); if (s === 'chase' && was !== 'ret') M.threat = 0; }
    M.t += dt; M.far = camera.position.distanceTo(W.position) > 15 || Math.abs((SP.lv ? LH : 0) - player.y) > 2 && !E.stairZone(player.x, player.z); if (M.die) { die(dt); return; }
    if (!['descend', 'land', 'under'].includes(s) && M.sub !== 'spin') thread(0, null); if (!['webin', 'webout'].includes(s)) { uTop.value = 99; hole.visible = false; k.hair.visible = true; }
    const fy = SP.lv ? LH : 0, H = fy + HT;
    if (s === 'crawl' || s === 'inv' || s === 'ret') { M.sub = null; walk(dt, false, s === 'inv' ? { face: M.t > .3 ? target() : null } : {}); }
    else if (s === 'hang') { if (M.sub === 'spin') { const T0 = SP.hangFor, t = M.t, bk = t > T0 - .85 ? ss((T0 - t) / .85) : 1; if (M.mem.y0 === undefined) M.mem.y0 = M.yaw; hangAt(dt, bk < 1 ? bk * .8 : t, SP.pos.x, SP.pos.z, H, H - .16 - .10 * ss(t / 2), M.mem.y0 + Math.max(0, t - .6) * .42 + Math.sin(t * .9) * .10); if (t > T0 - .03) { M.sub = null; SP.yaw = M.yaw = wrapA(M.mem.y0 + (t - .6) * .42); } } else walk(dt, false, SP.armDrop ? { face: target(), open: .3, os: 20 } : {}); }
    else if (s === 'chase') { M.threat += dt; const u = M.threat, am = ss(u / .13) * (1 - ss((u - .52) / .14)); walk(dt, false, { arms: am, bx: -.30 * am, face: target(), click: 7, open: am > .3 ? .5 : .18 + .2 * Math.abs(Math.sin(world.t * 5.4)), os: 30 }); }
    else if (s === 'flee') { const t = M.t; const e = ss(t / .09) * (1 - ss((t - .45) / .2)); walk(dt, SP.onFloor, { dip: -.12 * e, open: .7 * e, os: 60, look: [Math.sin(t * 88) * .05, .1 * e, Math.sin(t * 97) * .07] }); }
    else if (s === 'descend') { if (M.yaw === null) M.yaw = SP.yaw; hangAt(dt, M.t, SP.pos.x, SP.pos.z, H, Math.min(SP.pos.y, H - .05), M.yaw + ss((M.t - .6) / 2.4) * PI * .5 * 0, {}, fy); }
    else if (s === 'land') land(dt, cl(SP.t / .6));
    else if (s === 'fcrawl') { if (!M.walk && M.afterLand) { M.afterLand = false; C.reset(); C.ro = PI; C.hold = .5; const yw = SP.yaw; walk0 = true; } walk(dt, true, { keep: walk0 }); walk0 = false; }
    else if (s === 'jump') { M.walk = false; const kk = cl(SP.t / .6), e = ss(kk), q = W.quaternion.clone().multiply(QZ); generic2(dt, kk); }
    else if (s === 'webin') webIn(dt, M.t, SP.web.touch, H); else if (s === 'webout') webOut(dt, M.t, SP.web.touch, H);
    else if (s === 'pounce') { const p = M.p; if (p.t < T5) pounce(dt, p.t, p.a, p.b, H, fy); else crouch(dt, p.t - T5, fy, M.yaw, p.b.x, p.b.z, { click: p.t > T5 + .25 ? 8 : 0, open: .4, os: 30, look: [Math.sin(p.t * 37) * .15, -.12, Math.sin(p.t * 33) * .22] }); }
    else if (s === 'under') under(dt);
    else { if (s === 'sealed' && SP.cur && SP.cur.name === 'CeilingCrawl') SP.cur = SP.act.FaceLatch; generic(dt); }   // drop / latch / peel / sealed / preyed / 襲撃ムービー
  }
  let walk0 = false;
  function generic2(dt, kk) { k.z = 0; R.position.set(0, 0, 0); W.updateMatrixWorld(true); k.legs.forEach(L => { const f = [[.56, .74], [.86, .30], [.90, -.22], [.60, -.70]][L.i]; ov(L, lw(L.s * f[0], -.05, f[1]), nW(), dt, 22); }); k.step(dt, idle({ roll: kk * PI, open: .6 })); }

  /* ---------- ベッド・ピアノの下に隠れた時 ----------
     string：糸でスッと降りてきて、逆さの顔でのぞき込む ／ slam：一瞬静かになって、目の前にバーンと降りてくる */
  function under(dt) { const U = SP.und; if (!U) return; U.t += dt; const t = U.t, H = (SP.lv ? LH : 0) + HT, fy = SP.lv ? LH : 0, c = camera.position, yaw = Math.atan2(c.x - U.x, c.z - U.z);
    if (U.kind === 'string') { const T0 = .75, w = 1 - (1 - cl((t - .1) / T0)) ** 3, fyw = Math.max(fy + .34 * SZ, c.y + .08), tip = lerp(H - .1, fyw + U.off, w) + Math.sin(Math.max(0, t - .1 - T0) * 11) * Math.exp(-Math.max(0, t - .1 - T0) * 5) * .05; M.walk = false; place(yaw + (1 - w) * 1.4, PI / 2, TIP, V(U.x, tip, U.z)); hangLegs(dt, t + .8, 12, fy); thread(H, lw(TIP.x, TIP.y, TIP.z)); const g = ss((t - 1.25) / .15); k.step(dt, idle({ bend: 1.46, roll: PI, open: .1 + .8 * g, os: 40, click: g > .3 ? 9 : 0, look: [0, 0, Math.sin(t * 60) * .05 * g + (t > .9 && t < 1.25 ? .35 : 0)], hs: 50 })); const h = k.head.getWorldPosition(V()); if (w > .98) U.off += (fyw - h.y) * .3; if (t > .12 && !U.s1) { U.s1 = 1; E.fx('string', V(U.x, H, U.z)); } if (t > 1.28 && !U.s2) { U.s2 = 1; E.fx('scream', h); } if (t > 1.75) U.done = true; }
    else { const T1 = .42, T2 = .64; if (t < T1) { uTop.value = 99; W.visible = true; SP.pos.set(U.x, H, U.z); SP.yaw = yaw; M.yaw = yaw; walk(dt, false, { dip: -.12 * ss(t / .3), still: t < .3 }); } else if (t < T2) { if (M.walk) { M.walk = false; enter(); } const e = cl((t - T1) / (T2 - T1)), th = ss(e) * PI; place(0, 0, MID, V(U.x, lerp(H - .3 * SZ, fy + H0, e ** 1.8), U.z), Q(AY, yaw).multiply(Q(AZ, PI + th))); k.legs.forEach(L => { const f = [[.56, .74], [.86, .30], [.90, -.22], [.60, -.70]][L.i], p = lw(L.s * f[0], .02, f[1]); p.y = Math.max(fy, p.y); ov(L, p, nW(), dt, 40); }); k.step(dt, idle({ roll: PI - th, open: 1, os: 60, bulge: 1, look: [0, 0, 0] })); } else { if (!U.s1) { U.s1 = 1; E.fx('slam', V(U.x, fy, U.z)); } const u = t - T2; crouch(dt, u, fy, yaw, U.x, U.z, { dip: -.17 - .06 * Math.exp(-u * 9) * Math.cos(u * 20), open: .5 + .5 * ss((u - .5) / .12), os: 50, click: u > .15 ? 9 : 0, bulge: ss((u - .5) / .1), look: [Math.sin(t * 41) * .10 * ss(u / .2), .10, Math.sin(t * 33) * .28 * ss(u / .2)], hs: 55 }); if (u > .52 && !U.s2) { U.s2 = 1; E.fx('scream', V(U.x, fy + .3, U.z)); } if (u > .80) U.done = true; } }
    if (U.done) { const go = U.go; SP.und = null; go && go(); } }
  SP.startUnder = function (spot, go) { const kind = SP.underForce || (Math.random() < .5 ? 'slam' : 'string'); SP.und = { ...spot, kind, t: 0, off: 1.50 * SZ, go }; if (kind === 'slam' && spot.far) { SP.und.x = spot.far.x; SP.und.z = spot.far.z; } SP.st = 'under'; SP.t = 0; SP.stepStop(true); SP.onFloor = false; W.visible = true; if (E.dev) console.log('KUMO under', kind); };

  /* ---------- 今のゲームの決まりに、少しだけ足す ---------- */
  function late() {
    const u0 = SP.update; SP.update = function (dt) { if (['webin', 'webout', 'pounce', 'under'].includes(this.st)) { if (world.state === 'play') { special(dt); } inSP = false; if (world.state === 'play') post(dt); return; } const v0 = this.st; inSP = true; let r; try { r = u0.call(this, dt); } finally { inSP = false; } if (world.state === 'play') { if (v0 !== 'hang' && this.st === 'hang' && !this.armDrop) spinMaybe(); chaseMaybe(dt); post(dt); } return r; };
    const w0 = SP.warp; SP.warp = function () { const pd = Math.hypot(player.x - this.pos.x, player.z - this.pos.z); if (this.kumoNow || this.st !== 'crawl' || this.lv !== player.lv || pd > 18 || !near) { this.kumoNow = false; const r = w0.call(this); this.emergeT = undefined; this.emergeOp && this.emergeOp(1); M.walk = false; if (this.st === 'crawl' && this.lv === player.lv && Math.hypot(player.x - this.pos.x, player.z - this.pos.z) < 18) { this.st = 'webout'; this.t = 0; } return r; } this.st = 'webin'; this.t = 0; M.warp0 = w0; M.sx = this.pos.x; M.sz = this.pos.z; this.stepStop(false); };
    const f0 = SP.updFlee; SP.updFlee = function (dt) { this.kumoNow = true; const r = f0.call(this, dt); this.kumoNow = false; return r; };
    const r0 = SP.reset; SP.reset = function () { const r = r0.apply(this, arguments); this.und = null; if (M.die && M.die.tag) M.die.tag.removeFromParent(); M.die = null; M.sub = null;   /* お札で倒れる途中でやり直した時、顔にお札が残らないように */ M.walk = false; uTop.value = 99; hole.visible = false; mkNear(); return r; };
    mkNear(); E.late && E.late({ K: k, M, startDie });
  }
  function startDie(tag) { const q = V(0, 0, -1).applyQuaternion(camera.quaternion).setY(0).normalize(); let x = player.x + q.x * 1.45, z = player.z + q.z * 1.45; [x, z] = E.collide(x, z, .45, SP.lv); M.die = { t: 0, p0: W.position.clone(), q0: W.quaternion.clone(), x, z, fy: E.stairZone(player.x, player.z) ? player.y : SP.lv ? LH : 0, yaw: Math.atan2(player.x - x, player.z - z), tag }; if (tag) { k.head.add(tag); tag.position.set(.01, .08, .16); tag.rotation.set(0, 0, .12); tag.visible = true; } }
  function spinMaybe() { if (!near || !SP.web || !SP.web.def.front || E.stairZone(SP.pos.x, SP.pos.z) || Math.random() > (SP.spinP ?? .45)) return; if (C.low(SP.pos.x, SP.pos.z, V(0, 0, 1), SP.lv ? LH : 0, (SP.lv ? LH : 0) + HT) < (SP.lv ? LH : 0) + HT - .25) return; M.sub = 'spin'; SP.hangFor = 6 + Math.random() * 3; }
  /* 追いかけている途中で、たまに飛びかかる */
  function chaseMaybe(dt) { if (SP.st !== 'chase' || !near) { return; } const d = Math.hypot(player.x - SP.pos.x, player.z - SP.pos.z), fy = SP.lv ? LH : 0; if (world.t < (SP.pounceAt || 0) || world.noCatch || SP.hiddenNow() || world.t < (SP.omHold || 0) + 1.2 || SP.lv !== player.lv || d < 2.3 || d > 4.0 || E.stairZone(player.x, player.z) || E.stairZone(SP.pos.x, SP.pos.z) || E.segBlocked(SP.pos.x, SP.pos.z, player.x, player.z, SP.lv, .25)) return; const f = V(player.x - SP.pos.x, 0, player.z - SP.pos.z).normalize(); if (Math.abs(wrapA(Math.atan2(f.x, f.z) - SP.yaw)) > .5) return; SP.pounceAt = world.t + 1.0; if (C.low(SP.pos.x, SP.pos.z, f, fy, fy + HT) < fy + HT - .25 || C.top(lerp(SP.pos.x, player.x, .5), lerp(SP.pos.z, player.z, .5), fy, fy + HT) < fy + HT - .3) return; if (Math.random() > (SP.pounceP ?? .5)) { SP.pounceAt = world.t + 5; return; }
    SP.pounceAt = world.t + 14; M.p = { t: 0, a: SP.pos.clone(), b: SP.pos.clone() }; SP.st = 'pounce'; SP.t = 0; SP.yaw = Math.atan2(f.x, f.z); SP.stepStop(false); if (E.dev) console.log('KUMO pounce'); }
  function special(dt) { SP.t += dt; const s = SP.st;
    if (s === 'webin') { SP.web.jig = Math.max(SP.web.jig, .25 * (1 - SP.t / 3)); if (SP.t > 2.25) { M.warp0.call(SP); SP.emergeT = undefined; SP.emergeOp && SP.emergeOp(1); SP.st = 'webout'; SP.t = 0; M.yaw = SP.yaw; if (SP.lv !== player.lv) { SP.st = 'crawl'; M.walk = false; } } }
    else if (s === 'webout') { if (SP.t > .35) SP.web.jig = Math.max(SP.web.jig, .5 * (1 - SP.t / 3)); if (SP.t > 3.75) { SP.st = 'crawl'; SP.t = 0; SP.tgt = null; } }
    else if (s === 'pounce') { const p = M.p; p.t += dt; const fy = SP.lv ? LH : 0;
      if (p.t < T4 - .06) { const dx = player.x - p.a.x, dz = player.z - p.a.z, d = Math.hypot(dx, dz) || 1, go = cl(d - 1.15, .5, 3.4); let x = p.a.x, z = p.a.z; /* 壁や戸口の手前で必ず止める */for (let r = .2; r <= go; r += .1) { const nx = p.a.x + dx / d * r, nz = p.a.z + dz / d * r, [cx, cz] = E.collide(nx, nz, .55, SP.lv); if (Math.hypot(cx - nx, cz - nz) > .02 || E.stairZone(nx, nz)) break; x = nx; z = nz; } p.b.set(x, 0, z); if (p.t < .5) SP.yaw = Math.atan2(dx, dz); }
      if (!p.s0 && p.t > .10) { p.s0 = 1; E.fx('threat', SP.pos.clone()); } if (!p.s1 && p.t > T4) { p.s1 = 1; E.fx('leap', SP.pos.clone()); } if (!p.s2 && p.t > T5) { p.s2 = 1; SP.pos.set(p.b.x, fy, p.b.z); E.fx('slam', SP.pos.clone()); }
      if (p.t > T5 + .55) { const dx = player.x - p.b.x, dz = player.z - p.b.z, d = Math.hypot(dx, dz); if (d < 1.45 && SP.lv === player.lv && !SP.hiddenNow() && !world.noCatch && !E.segBlocked(p.b.x, p.b.z, player.x, player.z, SP.lv, .05)) { SP.pos.y = fy + HT; SP.onFloor = false; SP.startDrop(); } else { SP.onFloor = true; SP.pos.set(p.b.x, fy, p.b.z); SP.startJump(true); } } }
    else if (s === 'under') { if (SP.t > 6) { SP.und = null; SP.st = 'crawl'; } } }
  let lateDone = false; SP.kumoLate = () => { if (!lateDone) { lateDone = true; late(); } };
  SP.ready = true; return { k, C, env, post, M, near: () => near };
}
