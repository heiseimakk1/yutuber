/* 天井・壁から出る手（白い手・赤い手）2026-12-26
   ・根元（面から出る所）はぜったいに動かない。肩から先だけが、重さでぶらんと揺れる
   ・白い手：血の気のない半透明の死人の腕。力なく垂れて揺れる → 指が1本ずつピクッと起きる → こちらへ持ち上がり、何度もつかみにくる
   ・赤い手：濡れた血で光る腕。垂れずに、いきなり突き出して激しくかきむしる
   setup(THREE, gltf, {scene, fix, n}) → 腕の配列。形と絵は全部の腕で1つを使い回す */
const Y1 = .62, Y2 = 1.18, LH = .11, LT = 1.46;
let T3, V3, Q4, M4;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

function blot(THREE, red) {   // 根元のしみ：白い手は黒いカビ、赤い手はにじんだ血
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, col = red ? '70,2,4' : '16,13,12';
  const dot = (x, y, r, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(.55, `rgba(${col},${a * .6})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  dot(64, 64, 40, .95); dot(64, 64, 24, .95); for (let i = 0; i < 60; i++) { const a = R() * 6.283, d = 14 + R() * R() * 38; dot(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 3 + R() * 11, .25 + R() * .5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* 絵3枚を Image で読み直す（iPhoneのSafariで、標準の読み方だと絵が貼られないことがあるため） */
async function images(THREE, gltf) {
  const J = gltf.parser.json, one = async (i, srgb) => { const im = J.images[i], u8 = new Uint8Array(await gltf.parser.getDependency('bufferView', im.bufferView)); let q = ''; for (let k = 0; k < u8.length; k += 0x8000) q += String.fromCharCode.apply(null, u8.subarray(k, k + 0x8000));
    const e = new Image(); await new Promise((ok, ng) => { e.onload = ok; e.onerror = ng; e.src = 'data:' + im.mimeType + ';base64,' + btoa(q); }); const t = new THREE.Texture(e); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; };
  return Promise.all([one(0, true), one(1, true), one(2, false)]);
}

export async function setup(THREE, gltf, o) {
  T3 = THREE; V3 = THREE.Vector3; Q4 = THREE.Quaternion; M4 = THREE.Matrix4;
  const src = []; gltf.scene.traverse(m => { if (m.isSkinnedMesh) src.push(m); }); const sm = src[0];
  const mt = sm.material, [map, red, nm] = await images(THREE, gltf), geo = sm.geometry, spots = [blot(THREE, false), blot(THREE, true)], disc = new THREE.CircleGeometry(1, 20);
  const arms = []; for (const t of [mt.map, mt.emissiveMap, mt.normalMap]) if (t) t.dispose(); for (let i = 0; i < o.n; i++) arms.push(new Arm(THREE, o.scene, sm, { geo, map, red, nm, spots, disc }, i >= o.n / 2)); return arms;
}

class Arm {
  constructor(THREE, scene, sm, K, isRed) {
    this.K = K; const grp = this.grp = new THREE.Group(); grp.visible = false; scene.add(grp);
    /* 面より奥は、絵を描く所で自分で切り取る（ゲーム全体の切り取り設定に左右されない）。白い手は、まん中ほど薄く、ふちほど濃い */
    const cut = this.cut = { value: new THREE.Vector4(0, 1, 0, 0) }, rim = m => { m.onBeforeCompile = s => { s.uniforms.uCut = cut; s.vertexShader = 'uniform vec4 uCut;varying float vCut;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvCut=dot(modelMatrix*vec4(transformed,1.),uCut);'); s.fragmentShader = 'varying float vCut;\n' + s.fragmentShader.replace('void main() {', 'void main() {\nif(vCut<0.)discard;');
      if (m.userData.rim) { s.uniforms.uRim = m.userData.rim; s.fragmentShader = 'uniform vec2 uRim;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'float rm=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));diffuseColor.a*=mix(uRim.x,uRim.y,rm*rm);\n#include <opaque_fragment>'); } }; m.customProgramCacheKey = () => 'te2' + (m.userData.rim ? 'r' : ''); return m; };
    const base = { normalMap: K.nm, normalScale: new THREE.Vector2(1, 1), transparent: true, depthWrite: false };
    this.white = rim(Object.assign(new THREE.MeshLambertMaterial({ ...base, map: K.map, emissive: 0x2c2a28, emissiveMap: K.map }), { userData: { rim: { value: new THREE.Vector2(.60, 1.) } } }));
    this.redM = rim(Object.assign(new THREE.MeshPhongMaterial({ ...base, map: K.red, emissive: 0x6a5a5a, emissiveMap: K.red, specular: 0x8a6058, shininess: 46 }), { userData: { rim: { value: new THREE.Vector2(.97, 1.) } } }));
    const bones = [], B = this.B = {}, pair = new Map(); for (const b of sm.skeleton.bones) { const n = new THREE.Bone(); n.name = b.name; n.position.copy(b.position); bones.push(n); pair.set(b, n); B[b.name] = n; }
    for (const b of sm.skeleton.bones) if (pair.has(b.parent)) pair.get(b.parent).add(pair.get(b)); grp.add(B.U);
    const sk = new THREE.Skeleton(bones, sm.skeleton.boneInverses), mk = (m, ro) => { const q = new THREE.SkinnedMesh(K.geo, m); q.frustumCulled = false; q.castShadow = q.receiveShadow = false; q.renderOrder = ro; grp.add(q); q.bind(sk, new M4()); return q; };
    mk(rim(new THREE.MeshBasicMaterial({ colorWrite: false })), 3.9); this.mesh = mk(isRed ? this.redM : this.white, 4);   // 先に奥行きだけ描く：半透明でも、向こう側の指が透けて重ならない
    this.spot = new THREE.Mesh(K.disc, new THREE.MeshLambertMaterial({ map: K.spots[isRed ? 1 : 0], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); this.spot.renderOrder = 3; grp.add(this.spot);
    this.rest = bones.map(b => b.quaternion.clone()); this.P = [0, 1, 2, 3].map(() => new V3()); this.O = [0, 1, 2, 3].map(() => new V3());
    this.zU = new V3(0, 0, 1); this.zH = new V3(1, 0, 0); this.curl = new Float32Array(5); this.cv = new Float32Array(5); this.ct = new Float32Array(5); this.spr = 0; this.sprT = 0; this.N = new V3(); this.p = new V3(); this.isRed = isRed; this.used = false; this.fingerPose = new Float32Array(10); this.te = this;
  }
  /* p=面の上の点、N=面の向き、b0=腕のどこから先を出すか（0＝肩から全部、.55＝ひじから先だけ） */
  start({ p, N, b0 = 0, red = this.isRed, seed }) {
    this.p.copy(p); this.N.copy(N); this.b0 = b0; this.b = LT; this.red_ = red; this.mesh.material = red ? this.redM : this.white; this.spot.material.map = this.K.spots[red ? 1 : 0];
    this.cut.value.set(N.x, N.y, N.z, -(N.dot(p) - .004)); this.spot.position.copy(p).addScaledVector(N, .006); this.spot.quaternion.setFromUnitVectors(new V3(0, 0, 1), N); this.spot.scale.setScalar(.001); this.grp.visible = true;
    const a = Math.random() * 6.283, u = Math.abs(N.y) > .5 ? new V3(Math.cos(a), 0, Math.sin(a)) : new V3(0, -1, 0); this.sw = Math.abs(N.y) > .5 ? u.clone() : new V3(-N.z, 0, N.x).multiplyScalar(a > 3.14 ? 1 : -1); this.zU.copy(u); this.zH.copy(u).applyAxisAngle(N, 1.1 * (a > 3 ? 1 : -1)); if (Math.abs(this.zH.dot(N)) > .9) this.zH.copy(this.sw);
    this.w = 0; this.jx = this.jy = 0; this.look = null; this.bk = undefined; this.tm = 0; this.acc = 0; this.nx = 0; this.lt = -1; this.kick = 0; this.ph = a; this.tick = 0;
    for (let i = 0; i < 4; i++) { this.P[i].copy(p); this.O[i].copy(p); } this.curl.fill(.4); this.ct.fill(.4); this.cv.fill(0); this.spr = this.sprT = .3; this.solve(1 / 60, 0, null, 0); this.write(); return this;
  }
  lens() { const b = this.b; return [Math.max(.001, Y1 - b), clamp(Y2 - b, .001, Y2 - Y1), clamp(Y2 + LH - b, .001, LH)]; }
  /* 3つの節の振り子。will=こちらへ伸ばす力（0＝だらん）、goal=手首の行き先 */
  solve(dt, will, goal, stiff) {
    this.acc = Math.min(this.acc + dt, .1); const h = 1 / 120, P = this.P, O = this.O, N = this.N, L = this.lens(), v = new V3(), d = new V3();
    while (this.acc >= h) {
      this.acc -= h; this.tm += h; const g = 9.8 * (1 - will * .93), dm = Math.pow(.42 + (.0012 - .42) * Math.min(1, will * 2), h);
      for (let i = 1; i < 4; i++) { v.subVectors(P[i], O[i]).multiplyScalar(dm); O[i].copy(P[i]); P[i].add(v); P[i].y -= g * h * h * (i === 3 ? 1.25 : 1); }
      if (will && goal) { P[2].addScaledVector(d.subVectors(goal, P[2]), will * 150 * h * h); if (this.look) P[3].addScaledVector(d.copy(this.look).multiplyScalar(LH).add(P[2]).sub(P[3]), will * 190 * h * h); }
      if (stiff) { d.copy(N).multiplyScalar(L[0]).add(this.p).sub(P[1]); P[1].addScaledVector(d, stiff * h * h * 60); }
      for (let k = 0; k < 6; k++) { P[0].copy(this.p); for (let i = 0; i < 3; i++) { d.subVectors(P[i + 1], P[i]); const l = d.length() || 1e-6; d.multiplyScalar((l - L[i]) / l); if (i === 0) P[1].sub(d); else { P[i].addScaledVector(d, .5); P[i + 1].addScaledVector(d, -.5); } }
        for (let i = 1; i < 4; i++) { const q = v.subVectors(P[i], this.p).dot(N), m = i === 1 ? (N.y < -.5 ? .02 : L[0] * .64) : .07; if (q < m && L[i - 1] > .02) P[i].addScaledVector(N, m - q); } }   // 面の中へ入らない
    }
  }
  basis(q, y, z) { const Y = y, Z = z.clone().addScaledVector(Y, -z.dot(Y)); if (Z.lengthSq() < 1e-6) Z.set(.3, .2, .9).addScaledVector(Y, -(.3 * Y.x + .2 * Y.y + .9 * Y.z)); Z.normalize(); const X = new V3().crossVectors(Y, Z); return q.setFromRotationMatrix(new M4().makeBasis(X, Y, Z)); }
  write() {
    const P = this.P, b = this.b, B = this.B, N = this.N, n = (a, c) => { const v = new V3().subVectors(c, a); return v.lengthSq() > 4e-6 ? v.normalize() : N.clone(); };
    const dH = n(P[2], P[3]), dF = b < Y2 - .01 ? n(P[1], P[2]) : N.clone(), dU = b < Y1 - .01 ? n(P[0], P[1]) : N.clone(), wr = b < Y2 ? P[2].clone() : this.p.clone().addScaledVector(dH, Y2 - b), el = b < Y1 ? wr.clone().addScaledVector(dF, Y1 - Y2) : wr.clone().addScaledVector(dF, Y1 - Y2);
    const bend = dF.clone().addScaledVector(dU, -dF.dot(dU)); if (bend.length() > .12) this.zU.lerp(bend.normalize(), .12).normalize();
    { const a = this.zH.clone().addScaledVector(dU, -this.zH.dot(dU)); if (a.length() > .25) this.zU.lerp(a.normalize(), .06).normalize(); }   // 手のひらの向きに、腕ぜんたいが少しずつついてくる
    const qU = this.basis(new Q4(), dU, this.zU), zf = new V3(0, 0, 1).applyQuaternion(qU); let zt = this.zH.clone();
    { const a = zf.clone().addScaledVector(dH, -zf.dot(dH)), c = zt.clone().addScaledVector(dH, -zt.dot(dH)); if (a.lengthSq() > .01 && c.lengthSq() > .01) { a.normalize(); c.normalize(); const g = Math.atan2(new V3().crossVectors(a, c).dot(dH), a.dot(c)), m = 1.45; if (Math.abs(g) > m) zt = a.applyAxisAngle(dH, clamp(g, -m, m)); } }   // 手首は、人の腕がねじれる限界（約83度）まで。しぼった形にならない
    const qH = this.basis(new Q4(), dH, zt), zh = new V3(0, 0, 1).applyQuaternion(qH), qF = this.basis(new Q4(), dF, zf.clone().lerp(zh, .25)), q2 = this.basis(new Q4(), dF, zf.lerp(zh, .72));
    B.U.position.copy(el).addScaledVector(dU, -Y1); B.U.quaternion.copy(qU); B.F.quaternion.copy(qU).invert().multiply(qF); B.F2.quaternion.copy(qF).invert().multiply(q2); B.H.quaternion.copy(q2).invert().multiply(qH);
    const e = new T3.Euler(), ax = Arm.TX || (Arm.TX = new V3(-.62, .74, .20).cross(new V3(.75, .1, .65)).normalize());
    for (let i = 0; i < 5; i++) { const c = this.curl[i], s = this.spr; if (i < 4) { B['f' + i + 0].quaternion.setFromEuler(e.set(c * .95, 0, (1.4 - i) * .17 * s)); B['f' + i + 1].quaternion.setFromEuler(e.set(Math.max(-.08, c * 1.15), 0, 0)); B['f' + i + 2].quaternion.setFromEuler(e.set(Math.max(-.12, c * .8), 0, 0)); } else for (let j = 0; j < 3; j++) B['f4' + j].quaternion.setFromAxisAngle(ax, c * [.55, .6, .7][j]); }
    this.E = el; this.W = wr; this.tip = wr.clone().addScaledVector(dH, .24); this.grp.updateMatrixWorld(true);
  }
  fingers(dt, k, z = .55) { for (let i = 0; i < 5; i++) { this.cv[i] += ((this.ct[i] - this.curl[i]) * k - this.cv[i] * 2 * z * Math.sqrt(k)) * dt; this.curl[i] = clamp(this.curl[i] + this.cv[i] * dt, -.45, 1.75); } this.spr += (this.sprT - this.spr) * Math.min(1, dt * 12); }
  palm(dir, k) { this.zH.lerp(dir, k).normalize(); }
  /* 天井・壁の手。st=scratch/out/grope/back（ゲームの流れはそのまま）。戻り値 'crack' は指が鳴る瞬間 */
  ghost(dt, st, t, dur, cam, floor) {
    dt = Math.min(dt, .05); let ev = null; const red = this.red_, P = this.P, ceil = this.N.y < -.5, HANG = red ? .25 : ceil ? 1.35 : 1.0, body = cam; let will = 0, goal = null;
    if (st === 'scratch') { this.b = LT - .15 - .02 * Math.sin(t * 9); for (let i = 0; i < 5; i++) this.ct[i] = .55 + .5 * Math.sin(t * 13 + i * 1.3); this.fingers(dt, 500); }
    if (st === 'out') { const u = clamp(t / .26, 0, 1); this.b = LT + (this.b0 - LT) * (1 - Math.pow(1 - u, 2.6)); this.ct.fill(red ? -.2 : .25); this.sprT = red ? 1.3 : .8; this.fingers(dt, 260);
      if (u >= 1 && !this.kick) { this.kick = 1; const k = ceil ? 1.9 : 1.1; for (let i = 1; i < 4; i++) this.O[i].addScaledVector(this.sw, -k * i / 3 / 120); } }   // 出きった勢いで、ぶらんと振れはじめる
    if (st === 'grope') {
      this.b = this.b0; const w = t - HANG;
      if (w < 0) {   // だらんと垂れて揺れる。指は力が抜けて、ときどき1本だけピクッ
        this.sprT = .15; for (let i = 0; i < 5; i++) this.ct[i] = .42 + i * .05 + (this.tw === i && this.tm < this.twT ? .75 : 0); if (this.tm > this.nx) { this.nx = this.tm + .22 + Math.random() * .3; this.tw = Math.random() * 5 | 0; this.twT = this.tm + .07; } this.fingers(dt, 420, .5);
        if (w > -.34 && this.lt < 0) { this.lt = 0; ev = 'crack'; } if (w > -.34) { this.ct.fill(1.25); this.fingers(dt, 380); }
      } else {   // 起きる → こちらへ持ち上がり、くり返しつかみにくる
        const per = red ? .52 : .82, n = Math.floor(w / per), f = w / per - n, S = this.p, R = Y2 - this.b0; if (n !== this.lt) { this.lt = n; ev = 'crack'; this.jx = (Math.random() - .5) * .34; this.jy = (Math.random() - .5) * .22; }
        const to = new V3().subVectors(body, S), D = to.length(); to.normalize(); to.addScaledVector(this.N, ceil ? 1.0 : .55).normalize(); const lunge = f < .3 ? ss(0, .3, f) : 1 - .34 * ss(.42, 1, f); let far = Math.min(R * (.70 + .27 * lunge), D - .92); far = Math.max(.35, far); goal = S.clone().addScaledVector(to, far); const side = new V3(to.z, 0, -to.x).normalize(); goal.addScaledVector(side, this.jx); goal.y += this.jy - (1 - lunge) * .16; goal.addScaledVector(side, Math.sin(this.tm * 47) * .006);
        if (goal.y < floor + .3) goal.y = floor + .3; will = ss(0, .55, w) * (red ? 1 : .55 + .45 * lunge) * (1 - .0 * n);
        const lk = this.look = new V3().subVectors(body, P[2]).normalize(); lk.y += .35 * (1 - lunge); lk.normalize(); this.palm(new V3(0, -1, 0).addScaledVector(side, Math.sin(n * 2.4) * .8), 1 - Math.pow(.004, dt));
        const shut = f > .30 && f < .74; this.sprT = shut ? .1 : 1.5; for (let i = 0; i < 5; i++) this.ct[i] = shut ? 1.15 + .12 * i : -.22 + .10 * Math.sin(this.tm * 31 + i * 2.1); this.fingers(dt, shut ? 700 : 260, .6);
      }
    }
    if (st === 'back') { if (this.bk === undefined || t < dt * 1.5) this.bk = this.b; this.b = this.bk + (LT - this.bk) * ss(0, .24, t); this.ct.fill(-.3); this.sprT = 1.6; this.fingers(dt, 500); }
    this.solve(dt, will, goal, ceil ? 0 : will ? 0 : .5); this.write(); const k = st === 'scratch' ? .5 : 1; this.spot.scale.setScalar(Math.max(.001, .19 * (st === 'back' ? 1 - ss(.1, .24, t) : ss(0, .3, t + (st === 'grope' ? 1 : 0)) * k))); return ev;
  }
  /* 追跡中の赤い手：垂れない。突き出して、かきむしる。根元は固定、手首は want のまわりだけ */
  claw(dt, out, t, want, cam) {
    dt = Math.min(dt, .05); this.b = LT + (this.b0 - LT) * out; const n = Math.floor(t * 5.5), f = t * 5.5 - n, to = new V3().subVectors(cam, this.p); to.y *= .5; to.normalize(); if (n !== this.lt) { this.lt = n; this.jx = (Math.random() - .5) * .16; this.jy = (Math.random() - .5) * .16; }
    const g = want.clone(); g.y += this.jy; g.addScaledVector(this.sw, this.jx + .10 * clamp(to.dot(this.sw), -1, 1)); this.look = this.N.clone().addScaledVector(to, .6); this.look.y += Math.sin(t * 17) * .35; this.look.normalize(); this.palm(new V3(this.sw.x * Math.sin(n * 1.9) * .6, -1, this.sw.z * Math.sin(n * 1.9) * .6), 1 - Math.pow(.0005, dt));
    this.sprT = f < .5 ? 1.5 : .6; for (let i = 0; i < 5; i++) this.ct[i] = f < .45 ? -.25 : 1.0 + .25 * Math.sin(i * 2 + n); this.fingers(dt, 900, .55); this.solve(dt, .98, g, .6); this.write(); this.spot.scale.setScalar(Math.max(.001, .17 * out));
  }
  stop() { this.grp.visible = false; this.used = false; }
}

/* 便器の中の目（2026-12-26 作り直し）。絵の読み込みなし：壁の目で使っている細かい模様（tex）を借りて、計算で描く
   白目のむら・血管・虹彩の筋・濡れたつや・まぶたの肉・まつ毛。見る向き gaze と開き具合 op は look() で動かす */
export function toiletEye(THREE, tex, r) {
  const g = new THREE.Group(), U = { tE: { value: tex }, gz: { value: new THREE.Vector3(0, 1, 0) }, op: { value: 1 }, pu: { value: .42 }, cam: { value: new THREE.Vector3(0, 1, 0) } };
  const head = `varying vec3 vD;uniform sampler2D tE;uniform vec3 gz,cam;uniform float op,pu;float S(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
vec2 lids(vec3 d,vec3 t){float e=d.z,q=(e+.10)/(e<-.10?.80:1.0),a=min(abs(q),1.),f=e<-.10?pow(1.-a*a,.62):pow(max(cos(a*1.5708),0.),1.1);float ln=-.10+.05*e,w=(t.r-.5)*.05*op-.012*(1.-op),u=mix(ln,.60*f,op),l=mix(ln,-.52*f,min(1.,op*1.4));float x=abs(q)>=1.?1.-abs(q):1.;return vec2(min(u-d.x+w,x),min(d.x-l+w,x));}
`;
  const mk = (geo, frag, spec) => { const m = new THREE.MeshLambertMaterial({ color: 0xffffff }); m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = 'varying vec3 vD;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=normalize(position);'); s.fragmentShader = head + s.fragmentShader.replace('#include <map_fragment>', frag).replace('#include <opaque_fragment>', spec + '\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'eye' + frag.length; const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = false; g.add(o); return o; };
  const lum = 'float li=dot(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,vec3(.333))/max(.02,dot(diffuseColor.rgb,vec3(.333)));';
  mk(new THREE.SphereGeometry(r, 16, 6, 0, Math.PI * 2, 0, 1.15), `
    vec3 d=normalize(vD),V=normalize(cam);vec3 t1=normalize(cross(gz,vec3(0.,0.,1.))),t2=cross(t1,gz);vec3 tx=texture2D(tE,d.xz*.62+.3).rgb;vec2 ld=lids(d,tx);
    vec2 k=vec2(dot(d,t2),dot(d,t1));k+=vec2(dot(V-gz,t2),dot(V-gz,t1))*.10*S(.46,.2,length(k));float R=.43,rr=length(k),an=atan(k.y,k.x);if(dot(d,gz)<0.)rr=2.;
    vec3 fx=texture2D(tE,vec2(an*1.9,rr*.55)).rgb,fy=texture2D(tE,vec2(an*.55+.4,rr*1.3)).rgb;float edge=length(d.xz);
    vec3 c=vec3(.86,.80,.71)*(.70+.42*tx.r);c=mix(c,vec3(.62,.30,.24),S(.45,.95,edge)*.55);float vn=max(tx.g,texture2D(tE,d.zx*1.15+.7).g*.8)*S(R*.9,R*1.9,rr);c=mix(c,vec3(.46,.045,.035),clamp(vn*1.25,0.,1.));
    float fb=.5+.5*sin(an*58.+fx.r*9.),cl=S(pu*R*1.9,pu*R*1.15,rr+.05*fy.r);vec3 ic=mix(vec3(.060,.036,.022),vec3(.24,.15,.080),fb*.55+fy.r*.45);ic=mix(ic,vec3(.30,.17,.065),cl*.6);ic*=S(R*1.02,R*.78,rr)*.88+.12;ic=mix(vec3(.004),ic,S(pu*R*.93,pu*R*1.07,rr+(fx.r-.5)*.018));
    c=mix(ic,c,S(R*.95,R*1.09,rr));c*=1.-.35*S(R*1.35,R,rr)*step(R,rr);c*=S(-.02,.30,ld.x)*.80+.20;c*=S(-.02,.12,ld.y)*.45+.55;diffuseColor.rgb=c;`,
    lum + `vec3 n2=normalize(d+(d-gz)*.35*S(.5,.1,rr));vec3 hv=normalize(V+vec3(.45,1.1,-.35));float sp=pow(max(dot(n2,hv),0.),260.)*1.6+pow(max(dot(n2,normalize(V+vec3(.2,.9,.55))),0.),700.)*1.2+pow(max(dot(n2,hv),0.),18.)*.05;float tl=S(.075,.03,abs(ld.y-.035))*(.10+.9*tx.b);outgoingLight+=vec3(1.,.98,.95)*(sp+tl*.35)*clamp(li,.25,1.2)*S(.0,.05,min(ld.x,ld.y));`);
  mk(new THREE.SphereGeometry(r * 1.045, 20, 7, 0, Math.PI * 2, 0, 1.75), `
    vec3 d=normalize(vD);vec3 tx=texture2D(tE,d.xz*.62+.3).rgb,ty=texture2D(tE,d.xz*2.3+.1).rgb;vec2 ld=lids(d,tx);float m=min(ld.x,ld.y);
    float la=step(.0,ld.x)*step(ld.x,.10+.11*ty.r)*step(.0,ld.y)*step(.78-1.3*(.2-ld.x)*step(ld.x,.2),sin(d.z*62.+sin(d.z*23.)*1.1+(ld.x)*7.*sign(d.z)));if(m>.0&&la<.5)discard;
    float o=max(0.,-m);vec3 c=mix(vec3(.50,.36,.33),vec3(.30,.17,.20),S(.35,.7,tx.r));c*=.72+.5*ty.r;c=mix(c,vec3(.42,.07,.06),tx.g*.55);float rim=S(.075,.0,o);c=mix(c,vec3(.66,.24,.20),rim*.85);float fo=S(.035,.0,abs(o-.17-.05*d.z))*step(0.,d.x);c*=1.-.6*fo;c*=1.-.45*S(.05,.0,abs(o-.10))*step(d.x,0.);
    c=mix(c,vec3(.05,.008,.008),S(.55,.12,d.y));if(la>.5)c=vec3(.012,.009,.008);diffuseColor.rgb=c;`,
    lum + `vec3 hl=normalize(normalize(cam)+vec3(.45,1.1,-.35));vec3 nl=normalize(d+(ty.rrr-.5)*.22);float s3=(pow(max(dot(nl,hl),0.),40.)*.16+rim*ty.b*1.1+pow(max(dot(nl,hl),0.),300.)*.4)*(1.-la);outgoingLight+=vec3(s3)*clamp(li,.25,1.2);`);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(r * 1.42, 28), new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, depthWrite: false })); pool.rotation.x = -Math.PI / 2; pool.position.y = .026; g.add(pool);   // まわりの血：ふちは水ににじむ
  { const m = pool.material, W = { tE: U.tE, fa: U.fa = { value: 1 } }; m.onBeforeCompile = s => { Object.assign(s.uniforms, W); s.vertexShader = 'varying vec2 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvP=position.xy/${(r * 1.42).toFixed(4)};`); s.fragmentShader = 'varying vec2 vP;uniform sampler2D tE;uniform float fa;\n' + s.fragmentShader.replace('#include <map_fragment>', 'float k=length(vP);vec3 q=texture2D(tE,vP*.5+.2).rgb;diffuseColor=vec4(mix(vec3(.012,.001,.001),vec3(.20,.012,.010),smoothstep(.55,1.,k+q.r*.25)),fa*(1.-smoothstep(.62,.98,k+(q.r-.5)*.45)));'); }; m.customProgramCacheKey = () => 'eyepool'; }
  return { g, U, look(cam, off, op, pu) { const c = g.worldToLocal(cam.clone()).normalize(); U.cam.value.copy(c); const v = U.gz.value.copy(c); v.x = v.x * .30 + off[0]; v.z += off[1]; v.y = Math.max(v.y, .35); v.normalize(); U.op.value = op; U.pu.value = pu; } };
}
