/* オフタリサマの新しい体 2026-12-26
   ・骨の名前・置き方・前からある動き（歩き・見つけた・つかむ等）は前と同じ。だから URAH の動き・判定・お札・顔の入れ替わりは、そのまま使える
   ・帯の下の口：下あご（着物の前がわ）の骨 Jaw と、裾の骨 JawHem を動かして開く。口の部品も同じ1枚の絵・同じ1つの形なので、開けても重くならない
   setup(THREE, URAH, gltf, {tex}) */
export async function setup(THREE, U, gltf) {
  const V3 = THREE.Vector3, root = gltf.scene; let mesh = null; root.traverse(o => { if (o.name) U.bones[o.name] = U.bones[o.name] || o; if (o.isSkinnedMesh) mesh = o; });
  /* 絵を Image で読み直す（iPhoneのSafariで、標準の読み方だと絵が貼られないことがあるため） */
  const J = gltf.parser.json, im = J.images[0], u8 = new Uint8Array(await gltf.parser.getDependency('bufferView', im.bufferView)); let s = ''; for (let k = 0; k < u8.length; k += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(k, k + 0x8000));
  const img = new Image(); await new Promise((ok, ng) => { img.onload = ok; img.onerror = ng; img.src = 'data:' + im.mimeType + ';base64,' + btoa(s); });
  const map = new THREE.Texture(img); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.needsUpdate = true; if (mesh.material.map) mesh.material.map.dispose();
  mesh.material = new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide, emissive: 0x151313, emissiveMap: map }); mesh.material.name = 'Urah'; const near = { value: 0 };
  /* のみ込まれる場面だけ（near=1）：カメラのすぐ前の手や歯が、手元のライトで白く飛ばないように、近い所ほど暗くする */
  mesh.material.onBeforeCompile = c => { c.uniforms.uNear = near; c.fragmentShader = c.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNear;').replace('#include <opaque_fragment>', 'outgoingLight *= mix(1., pow(clamp(length(vViewPosition), .22, 1.), 2.4), uNear);\n#include <opaque_fragment>'); }; mesh.material.customProgramCacheKey = () => 'ofutari1'; mesh.frustumCulled = false; mesh.castShadow = false;
  /* 目の光：見つけた時だけ。能面は細く白く、般若は金の目がにじむ */
  const glow = (col, w, h) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.22, col); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return [new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }), new THREE.PlaneGeometry(w, h)]; };
  const H = U.bones.Head, hp = new V3(0, 1.115, 0), eye = (m, g, x, y, z, back) => { const e = new THREE.Mesh(g, m); e.position.set(x, y, z).sub(hp); if (back) e.rotation.y = Math.PI; e.renderOrder = 6; H.add(e); };
  { const [m, g] = glow('#b9c4d8', .085, .034); U.glow.noh.push(m); eye(m, g, -.0755, 1.353, .262); eye(m, g, .0725, 1.353, .262); }
  { const [m, g] = glow('#7a3204', .060, .046); U.glow.hannya.push(m); eye(m, g, -.0775, 1.343, -.282, 1); eye(m, g, .0645, 1.343, -.282, 1); }
  /* 口 */
  const jin = U.bones.JawIn, bin = U.bones.BodyIn, i0 = jin.position.clone(), jaw = U.bones.Jaw, hem = U.bones.JawHem, j0 = jaw.position.clone(), h0 = hem.position.clone(), c = new THREE.Object3D(); U.bones.Body.add(c); let sw = 0, last = 0;
  /* 髪の先は、頭の回転に少し遅れてついてきて、ふわっと広がる */
  const hair = U.bones.Hair, e0 = new THREE.Euler(); let hy = null, lag = 0, ht = 0; const hairTick = () => { const t = performance.now() / 1000, dt = Math.min(.05, Math.max(.001, t - ht)); ht = t; e0.setFromQuaternion(H.quaternion, 'YXZ'); if (hy === null) hy = e0.y; let d = e0.y - hy; d = Math.atan2(Math.sin(d), Math.cos(d)); hy = e0.y; const w = Math.max(-9, Math.min(9, d / dt)); lag += (-w * .075 - lag) * Math.min(1, dt * 14); hair.rotation.y = lag; const f = 1 + Math.min(.22, Math.abs(lag) * .3); hair.scale.set(f, 1 - Math.min(.10, Math.abs(lag) * .14), f); };
  const set = k => { k = Math.max(0, Math.min(1.75, k)); const t = performance.now() / 1000; sw += .016; const e = k < 1 ? k * k * (3 - 2 * k) * .35 + k * .65 : 1 + (k - 1) * .45, tr = k > .05 ? Math.sin(t * 31) * .010 + Math.sin(t * 19) * .008 : 0;   // 開いている間は、あごがわななく
    jaw.rotation.set(.60 * e + tr, 0, tr * .8); jaw.scale.set(1 + .07 * e, 1, 1 + .30 * e); jaw.position.copy(j0);
    hem.rotation.set(.13 * e + tr * .5, 0, Math.sin(t * 1.7) * .012); hem.scale.set(1 + .10 * e, 1 - .30 * e, 1 + .32 * e); hem.position.copy(h0); hem.position.y += -.005 * e + Math.max(0, e - 1) * .30;   // 裾が床にもぐらない高さ
    /* 閉じている時は、下の歯とよだれを上の歯の裏へ引っこめる（歯が帯を突き抜けたり、よだれが黒い線に見えたりしない） */
    const u = Math.max(0, Math.min(1, (e - .40) / .22)), o = u * u * (3 - 2 * u), z = .80 + .20 * o; jin.scale.set(z, 1, z); bin.scale.set(z, 1, z); jin.position.copy(i0); jin.position.y -= .060 * (1 - o);
    hairTick(); c.position.set(0, .628 - .15 * e, .25 + .05 * e).sub(U.bodyRest); last = k; };
  U.bodyRest = new V3(0, .205, 0); set(0);
  U.mouth = { g: c, sides: [{ m: c }], set }; U.neo = Object.assign(motion(THREE, U), { mesh, map, near, k: () => last }); return true;
}

/* 動きの仕上げ（見た目だけ。位置・速さ・判定は変えない）
   lean  … 体のゆれ。能面＝上体がまったく揺れず、滑るように来る。般若＝前のめりで、左右に大きくあおる。見つけた瞬間は体をのけぞらせる
   avoid … 腕が頭・胴・裾・ほかの腕に入りそうな時、手の位置はそのままで、ひじだけを空いている方へ逃がす。床の下に抜けた手は床の上へ戻す */
function motion(THREE, U) {
  const V3 = THREE.Vector3, Q4 = THREE.Quaternion, ARMS = [['FrontR', -1, 1], ['FrontL', 1, 1], ['BackR', -1, -1], ['BackL', 1, -1]], sw = {}, done = {}; for (const [k] of ARMS) sw[k] = 0;
  const L = { p: 0, y: 0, r: 0 }, v = () => new V3(), A = v(), B = v(), D = v();
  const lean = (dt, w) => {   // w：時刻・歩みの位相・状態
    let p = 0, y = 0, r = 0; const s = Math.sin, ph = w.ph * Math.PI * 2;
    if (w.st === 'chase' && !w.frozen) { if (w.face === 'hannya') { p = .13 + .06 * s(ph * 2 + .6); r = .085 * s(ph); y = .07 * s(ph + 1.2); } else p = .03; if (w.a < .62) { const e = s(Math.PI * Math.min(1, w.a / .62)); p -= .42 * e; r *= 1 - e; } }
    else if (w.st === 'prey' || w.st === 'alert') { p = .10 + .05 * s(ph * 2); r = .07 * s(ph); }
    else if (w.st === 'walk') { if (w.moving) { r = .040 * s(ph); y = .030 * s(ph + 1.4); p = .02 + .018 * s(ph * 2); } else { p = .014 * s(w.t * 1.5); r = .010 * s(w.t * .9); } }
    else if (w.st === 'feed') { p = .30 + .07 * s(w.t * 7.5); r = .06 * s(w.t * 5.1); }
    else if (w.st === 'rest') { p = .10 + .02 * s(w.t * 4.6); r = .02 * s(w.t * 2.3); }
    const k = Math.min(1, dt * (w.a < .62 ? 22 : 9)); L.p += (p - L.p) * k; L.y += (y - L.y) * k; L.r += (r - L.r) * k; return L;
  };
  /* 線分どうしの近さ（6点で見る） */
  const near = (p1, q1, p2, q2, best) => { D.subVectors(q2, p2); const dd = Math.max(1e-6, D.lengthSq()); for (let i = 0; i <= 5; i++) { A.copy(p1).lerp(q1, i / 5); const t = Math.max(0, Math.min(1, B.subVectors(A, p2).dot(D) / dd)); B.copy(p2).addScaledVector(D, t); const d = A.distanceTo(B); if (d < best) best = d; } return best; };
  const world = k => U.bones[k].getWorldPosition(v()), E2 = v(), ax = v(), q = new Q4(), wq = new Q4(), pq = new Q4();
  const avoid = (dt, floor, solve) => {
    U.root.updateMatrixWorld(true); const s = U.root.scale.x, bd = U.bones.Body, P = (x, y, z) => bd.localToWorld(new V3(x, y - .205, z)), H = U.bones.Head, hd = [H.localToWorld(new V3(0, .07, 0)), H.localToWorld(new V3(0, .45, 0))], to = [P(0, .70, 0), P(0, 1.0, 0)], sk = [P(0, .22, 0), P(0, .50, 0)], ok = [];
    for (const [k, side, fz] of ARMS) {
      const sh = U.bones[k + 'Shoulder'], el = U.bones[k + 'Elbow'], hb = U.bones[k + 'Hand'];
      if (done[k] && done[k].angleTo(sh.quaternion) < 1e-6) { ok.push([world(k + 'Shoulder'), world(k + 'Elbow'), world(k + 'Hand')]); continue; }   // 姿勢が作り直されていない時は、二重にかけない
      let S = world(k + 'Shoulder'), E = world(k + 'Elbow'), W = world(k + 'Hand');
      if (solve && W.y < floor - .03 * s) { const T = W.clone(); T.y = floor + .04 * s; const o = P(side, .2, fz * .3).sub(P(0, .2, 0)).normalize(); solve(k, T, o.add(new V3(0, 1, 0))); S = world(k + 'Shoulder'); E = world(k + 'Elbow'); W = world(k + 'Hand'); }
      ax.subVectors(W, S).normalize(); const cost = a => { E2.subVectors(E, S).applyAxisAngle(ax, a).add(S); const U0 = S.clone().lerp(E2, .5); let c = 0; const hit = (r, a1, b1, w) => { let d = near(U0, E2, a1, b1, 9); d = near(E2, W, a1, b1, d); const g = r * s - d; if (g > 0) c += g * w; };
        hit(.265, hd[0], hd[1], 14); hit(.315, to[0], to[1], 10); hit(.41, sk[0], sk[1], 6); for (const o of ok) { let d = near(U0, E2, o[0].clone().lerp(o[1], .5), o[1], 9); d = near(U0, E2, o[1], o[2], d); d = near(E2, W, o[0].clone().lerp(o[1], .5), o[1], d); d = near(E2, W, o[1], o[2], d); const g = .15 * s - d; if (g > 0) c += g * 9; } if (E2.y > floor + 2.45) c += (E2.y - floor - 2.45) * 8; return c + Math.abs(a) * .035 + Math.abs(a - sw[k]) * .05; };
      let bA = 0, bC = 1e9; for (const a of [0, .3, -.3, .6, -.6, .95, -.95, 1.3, -1.3, 1.7, -1.7, 2.1, -2.1]) { const c = cost(a); if (c < bC) { bC = c; bA = a; } }
      sw[k] += (bA - sw[k]) * Math.min(1, dt * 16); if (Math.abs(sw[k]) > .004) { const hw = hb.getWorldQuaternion(new Q4()); q.setFromAxisAngle(ax, sw[k]); sh.getWorldQuaternion(wq).premultiply(q); sh.parent.getWorldQuaternion(pq).invert(); sh.quaternion.copy(pq.multiply(wq)); sh.updateMatrixWorld(true); el.getWorldQuaternion(pq).invert(); hb.quaternion.copy(pq.multiply(hw)); hb.updateMatrixWorld(true); }
      done[k] = sh.quaternion.clone(); ok.push([S, world(k + 'Elbow'), W]);
    }
  };
  return { lean, avoid };
}
