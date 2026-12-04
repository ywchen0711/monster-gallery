// A parametric cartoon slime: buildSlime(recipe) returns { root, update(t, moving), dispose() } like the gallery's other
// builders (root on the ground at y = 0, facing +z, cel shaded with a black outline). The recipes are in cute.js and
// scary.js; every field is optional except id. Fields:
//   shape   mound dome puddle cube egg pear lumpy star twin bean mochi slug ghost bell scoop melt pudding lean ball
//           ring stack stack3 cluster
//   size, c (body colour), c2 / c3 (pattern colours), pat (grad belly face stripes melon spots cow cap dip tips rot
//           sole half tiger veins wrap band rainbow top), n (pattern count), wob (lumpiness)
//   glass   true or an opacity: a see-through jelly (inner = the colour of its inside), inside: something floating in it
//   shine   spots streak star none (the gloss)
//   eyes    dot bead sparkle white wide happy closed line squint star heart glow socket void slit cross button googly
//           swirl; eyeLay pair cyclops tri many stack uneven wide close four stalks; eyeR, eyeX, eyeC, eyeN, eyeTilt, fy
//   lid     sleepy angry sad; brows angry worried flat
//   mouth   smile wide tiny open cat tongue o fang vamp buck maw grin stitch zigzag frown drool scream jaw smirk
//           grimace sewn snaggle none; mouthW, mouthC; cheeks (a colour, or 'lines')
//   add     accessories and features, each 'name' or ['name', { options }] (see ADD below)
//   stand   cone cup pot plate eggshell lily cloud
//   fx      hearts sparkles notes zzz bubbles petals snow flames embers smoke rain zap wisps bats fireflies leaves
//           flies stars confetti mist gloom
//   move    hop bounce bighop jiggle waddle crawl float roll ooze twitch lurch pulse sway shiver stretch slither
import * as THREE from 'three';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, flat, outline, INK, G, smoothShape, hop, waddle } from '../toonkit.js';

const V3 = THREE.Vector3, TAU = Math.PI * 2, PI = Math.PI;
const UP = new V3(0, 1, 0), ZZ = new V3(0, 0, 1);
const clamp = (a, b, c) => Math.max(b, Math.min(c, a));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash01 = (k) => { const s = Math.sin(k * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const mix = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();

// ---- materials (shared) ----
const ramp = (() => {
  const d = new Uint8Array([95, 95, 95, 255, 178, 178, 178, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();
const MATS = new Map();
const cached = (k, f) => { if (!MATS.has(k)) MATS.set(k, f()); return MATS.get(k); };
const vcToon = () => cached('vc', () => new THREE.MeshToonMaterial({ color: '#ffffff', vertexColors: true, gradientMap: ramp }));
const vcGlass = (op) => cached('vcg' + op, () => new THREE.MeshToonMaterial({ color: '#ffffff', vertexColors: true, gradientMap: ramp, transparent: true, opacity: op, depthWrite: false }));
const backToon = (c) => cached('bk' + c, () => new THREE.MeshToonMaterial({ color: c, gradientMap: ramp, side: THREE.BackSide }));
const twoSide = (c) => cached('ds' + c, () => new THREE.MeshToonMaterial({ color: c, gradientMap: ramp, side: THREE.DoubleSide }));
const glowM = (c, op) => cached('gw' + c + op, () => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false }));
const auraM = (c, op) => cached('au' + c + op, () => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false, side: THREE.BackSide }));
const U = { unlit: true };

// a part: geometry, colour, place, scale; outlined if ol
function P(parent, geom, color, p, s, o = {}) {
  const m = new THREE.Mesh(geom, o.m || (o.unlit ? flat(color) : toon(color)));
  if (p) m.position.set(p[0], p[1], p[2]);
  if (s !== undefined) { if (typeof s === 'number') m.scale.setScalar(s); else m.scale.set(s[0], s[1], s[2]); }
  if (o.r) m.rotation.set(o.r[0], o.r[1], o.r[2]);
  m.castShadow = !o.unlit && !o.noShadow;
  if (o.ol) outline(m, o.ol === true ? 0.02 : o.ol);
  parent.add(m);
  return m;
}
const grp = (parent, p = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(p[0], p[1], p[2]); parent.add(g); return g; };

// ---- shared geometries ----
const GEO = {
  ball: G.ball, lo: G.ballLo, cyl: G.cyl, cone: G.cone, cap: G.cap,
  cone5: new THREE.ConeGeometry(1, 1, 5), cone8: new THREE.ConeGeometry(1, 1, 8), cone6: new THREE.ConeGeometry(1, 1, 6),
  cyl8: new THREE.CylinderGeometry(1, 1, 1, 10), frust: new THREE.CylinderGeometry(0.7, 1, 1, 20),
  dome: new THREE.SphereGeometry(1, 32, 12, 0, TAU, 0, PI / 2),
  oct: new THREE.OctahedronGeometry(1, 0), ico: new THREE.IcosahedronGeometry(1, 0),
  box: new THREE.BoxGeometry(1, 1, 1),
};
const TOR = new Map();
const torusG = (r, tube, arc = TAU, ts = 10) => { const k = [r, tube, arc].join(); if (!TOR.has(k)) TOR.set(k, new THREE.TorusGeometry(r, tube, 8, Math.max(12, Math.round(36 * arc / TAU)), arc)); return TOR.get(k); };
// thin flat shapes with smoothed normals so the outline does not break
function slabGeo(points, depth = 0.04, bevel = 0.01) {
  const sh = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  let g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -depth / 2); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); g.computeVertexNormals();
  return g;
}
const ring = (n, f) => { const p = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; const r = f(a); p.push([Math.cos(a) * r, Math.sin(a) * r]); } return p; };
const ell = (rw, rh, ox = 0, oy = 0, n = 32) => { const p = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; p.push([ox + rw * Math.cos(a), oy + rh * Math.sin(a)]); } return p; };
const arcPts = (rw, rh, ox, oy, a0, a1, n = 12) => { const p = []; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; p.push([ox + rw * Math.cos(a), oy + rh * Math.sin(a)]); } return p; };
const SHP = {
  heart: (() => { const p = []; for (let i = 0; i < 40; i++) { const t = (i / 40) * TAU; p.push([Math.pow(Math.sin(t), 3), (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16 + 0.1]); } return p; })(),
  star: (() => { const p = []; for (let i = 0; i < 10; i++) { const a = PI / 2 + (i / 10) * TAU, r = i % 2 ? 0.45 : 1; p.push([Math.cos(a) * r, Math.sin(a) * r]); } return p; })(),
  spark: (() => { const p = []; for (let i = 0; i < 8; i++) { const a = PI / 2 + (i / 8) * TAU, r = i % 2 ? 0.22 : 1; p.push([Math.cos(a) * r, Math.sin(a) * r]); } return p; })(),
  flower: ring(50, (a) => 0.6 + 0.4 * Math.abs(Math.cos(2.5 * a))),
  leaf: smoothShape([[0, 0], [0.3, 0.2], [0.65, 0.16], [1, 0], [0.65, -0.14], [0.3, -0.16]], 6),
  flame: smoothShape([[-0.09, 0], [0.09, 0], [0.13, 0.16], [0.05, 0.3], [0.13, 0.46], [0.1, 0.62], [0.02, 0.78], [-0.01, 0.6], [-0.08, 0.44], [-0.02, 0.32], [-0.13, 0.16]], 6).map(([x, y]) => [x * 1.6, y * 1.3 - 0.5]),
  bolt: [[-0.15, 1], [0.35, 1], [0.08, 0.25], [0.4, 0.25], [-0.25, -1], [-0.02, -0.1], [-0.35, -0.1]],
  zed: [[-0.5, 0.5], [0.5, 0.5], [0.5, 0.3], [-0.15, -0.3], [0.5, -0.3], [0.5, -0.5], [-0.5, -0.5], [-0.5, -0.3], [0.15, 0.3], [-0.5, 0.3]],
  wing: smoothShape([[0, 0], [0.3, 0.25], [0.7, 0.45], [1, 0.42], [0.85, 0.18], [0.95, 0.06], [0.7, -0.04], [0.75, -0.18], [0.45, -0.14], [0.2, -0.12]], 6),
  bat: smoothShape([[0, 0], [0.45, 0.35], [0.95, 0.42], [0.85, 0.1], [0.65, 0.16], [0.6, -0.1], [0.38, 0.02], [0.25, -0.2]], 6),
  blade: [[-0.06, 0], [0.06, 0], [0.06, 0.45], [0.02, 0.6], [-0.06, 0.72]],
  mustache: smoothShape([[0, 0.05], [0.25, 0.12], [0.5, 0.05], [0.7, 0.18], [0.62, -0.05], [0.4, -0.1], [0.15, -0.06], [0, -0.04], [-0.15, -0.06], [-0.4, -0.1], [-0.62, -0.05], [-0.7, 0.18], [-0.5, 0.05], [-0.25, 0.12]], 4),
  note: [[0, 0], [0.12, 0], [0.12, 0.62], [0.42, 0.5], [0.42, 0.66], [0.12, 0.82], [0, 0.82]],
  pad: (() => { const p = []; for (let i = 0; i <= 40; i++) { const a = 0.35 + (i / 40) * (TAU - 0.7); p.push([Math.cos(a), Math.sin(a)]); } p.push([0.1, 0]); return p; })(),
  leaves5: ring(40, (a) => 0.35 + 0.65 * Math.pow(Math.abs(Math.cos(2.5 * a)), 3)),
  snow: (() => { const p = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, r = i % 2 ? 0.3 : 1; p.push([Math.cos(a) * r, Math.sin(a) * r]); } return p; })(),
};
const SG = new Map();
const shapeG = (name, depth = 0.04, bevel = 0.01) => { const k = name + depth + bevel; if (!SG.has(k)) SG.set(k, slabGeo(SHP[name], depth, bevel)); return SG.get(k); };
// merged parts: bones, rib cages, skulls, fish
const MG = new Map();
function merged(name) {
  if (MG.has(name)) return MG.get(name);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const put = (g, p, s, r = [0, 0, 0]) => g.clone().applyMatrix4(m4.compose(new V3(...p), q.setFromEuler(e.set(...r)), new V3(...s)));
  const sph = new THREE.SphereGeometry(1, 16, 12), cy = new THREE.CylinderGeometry(1, 1, 1, 12);
  let out;
  if (name === 'bone') out = mergeGeometries([put(cy, [0, 0, 0], [0.045, 0.5, 0.045]), ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => put(sph, [a * 0.04, b * 0.25, 0], [0.058, 0.058, 0.058]))]);
  else if (name === 'ribs') {
    const parts = [put(cy, [0, 0.02, -0.2], [0.035, 0.62, 0.035])];
    for (let i = 0; i < 4; i++) {
      const sc = 1 - i * 0.1, L = PI * 1.45, g = new THREE.TorusGeometry(0.2 * sc, 0.028, 8, 24, L);
      g.rotateX(PI / 2); g.rotateY(PI / 2 + L / 2); g.translate(0, 0.2 - i * 0.12, -0.2 + 0.2 * sc); parts.push(g);
    }
    out = mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g; }));
  } else if (name === 'skull') out = mergeGeometries([put(sph, [0, 0.05, 0], [0.3, 0.27, 0.29]), put(sph, [0, -0.15, 0.06], [0.2, 0.14, 0.2])]);
  else if (name === 'fish') out = mergeGeometries([put(sph, [0, 0, 0], [0.22, 0.13, 0.08]), put(new THREE.ConeGeometry(1, 1, 12), [-0.27, 0, 0], [0.12, 0.16, 0.04], [0, 0, PI / 2])].map((g) => { g.deleteAttribute('uv'); return g; }));
  out.computeVertexNormals();
  MG.set(name, out);
  return out;
}

// ---- marks laid onto the curved skin: a finely cut flat sheet, bent to the local curvature ----
function sheet(pts, th = 0.025) {
  const g0 = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), 4);
  const idx = g0.index.array, pa = g0.attributes.position; let tri = [];
  for (let i = 0; i < idx.length; i += 3) tri.push([0, 1, 2].map((k) => [pa.getX(idx[i + k]), pa.getY(idx[i + k])]));
  for (let pass = 0; pass < 6; pass++) {
    const nx = []; let split = false;
    for (const [a, b, c] of tri) {
      const e = Math.max(Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(b[0] - c[0], b[1] - c[1]), Math.hypot(c[0] - a[0], c[1] - a[1]));
      if (e <= th) { nx.push([a, b, c]); continue; }
      split = true; const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], ab = m(a, b), bc = m(b, c), ca = m(c, a);
      nx.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
    }
    tri = nx; if (!split) break;
  }
  const pos = new Float32Array(tri.length * 9); let o = 0;
  for (const t of tri) for (const p of t) { pos[o++] = p[0]; pos[o++] = p[1]; pos[o++] = 0; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g0.dispose();
  return mergeVertices(out);
}
function grow(pts, w) {
  let area = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const sg = area > 0 ? 1 : -1;
  return pts.map((p, i) => {
    const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const n = Math.hypot(tx, ty) || 1; tx /= n; ty /= n;
    return [p[0] + ty * w * sg, p[1] - tx * w * sg];
  });
}
function strip(pl, w0, w1 = w0) {
  const L = [], R = [];
  for (let i = 0; i < pl.length; i++) {
    const a = pl[Math.max(0, i - 1)], b = pl[Math.min(pl.length - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const n = Math.hypot(tx, ty) || 1; tx /= n; ty /= n;
    const w = (w0 + (w1 - w0) * (i / Math.max(1, pl.length - 1))) / 2;
    L.push([pl[i][0] - ty * w, pl[i][1] + tx * w]); R.push([pl[i][0] + ty * w, pl[i][1] - tx * w]);
  }
  return L.concat(R.reverse());
}
const rot2 = (pts, a) => pts.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
const sc2 = (pts, sx, sy = sx, ox = 0, oy = 0) => pts.map(([x, y]) => [ox + x * sx, oy + y * sy]);

// ---- raycasting onto the body ----
const _rc = new THREE.Raycaster(), _o = new V3(), _d = new V3(), _nm = new THREE.Matrix3();
function cast(targets, o, d) {
  _rc.set(o, d); _rc.far = 60;
  const h = _rc.intersectObjects(targets, false)[0];
  if (!h) return null;
  const n = h.face.normal.clone(); _nm.getNormalMatrix(h.object.matrixWorld); n.applyMatrix3(_nm).normalize();
  if (n.dot(d) > 0) n.negate();
  return { p: h.point.clone(), n };
}

// ---- a noodle: a tapered tube along a bendable centre line in its local xy plane (tentacles, stalks, worms, horns) ----
function noodle(ctx, parent, { len = 0.6, r0 = 0.06, r1 = 0.02, color = '#888888', rings = 12, sides = 8, ol = 0.018, unlit = false, m }) {
  const nv = rings * sides + 1, pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = [];
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides, c = a + sides, d = b + sides; idx.push(a, b, c, b, d, c); }
  const L = (rings - 1) * sides, tip = rings * sides;
  for (let j = 0; j < sides; j++) idx.push(L + j, L + (j + 1) % sides, tip);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new V3(), len + r0 + 0.1);
  ctx.own.push(geo);
  const mesh = new THREE.Mesh(geo, m || (unlit ? flat(color) : toon(color))); mesh.castShadow = !unlit;
  if (ol) outline(mesh, ol);
  parent.add(mesh);
  const h = new Float32Array(rings), seg = len / (rings - 1), cs = new Float32Array(sides), sn = new Float32Array(sides);
  for (let j = 0; j < sides; j++) { cs[j] = Math.cos((j / sides) * TAU); sn[j] = Math.sin((j / sides) * TAU); }
  const N = {
    mesh, h, tipX: 0, tipY: 0, tipH: 0,
    curl(h0, curl, amp = 0, t = 0, w = 0, ph = 0) {
      let a = h0; const k = 2 / (rings * rings);
      for (let i = 0; i < rings; i++) { h[i] = a; a += (curl + amp * Math.sin(t * w - i * 0.6 + ph)) * (i + 1) * k; }
      return N;
    },
    pose() {
      let x = 0, y = 0;
      for (let i = 0; i < rings; i++) {
        if (i > 0) { x += Math.cos(h[i - 1]) * seg; y += Math.sin(h[i - 1]) * seg; }
        const hh = i === 0 ? h[0] : (h[i - 1] + h[i]) * 0.5, nx = -Math.sin(hh), ny = Math.cos(hh), r = r0 + (r1 - r0) * (i / (rings - 1));
        for (let j = 0; j < sides; j++) {
          const ox = cs[j] * nx, oy = cs[j] * ny, oz = sn[j], k = (i * sides + j) * 3;
          pos[k] = x + ox * r; pos[k + 1] = y + oy * r; pos[k + 2] = oz * r; nor[k] = ox; nor[k + 1] = oy; nor[k + 2] = oz;
        }
      }
      const hl = h[rings - 1], k = tip * 3;
      pos[k] = x + Math.cos(hl) * r1 * 1.2; pos[k + 1] = y + Math.sin(hl) * r1 * 1.2; pos[k + 2] = 0; nor[k] = Math.cos(hl); nor[k + 1] = Math.sin(hl); nor[k + 2] = 0;
      N.tipX = x; N.tipY = y; N.tipH = hl;
      geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true;
      return N;
    },
  };
  return N;
}
// a lathe (cups, pots, egg shells), optionally with a jagged rim
function lathe(ctx, prof, { jag = 0, seg = 32 } = {}) {
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  if (jag) {
    const pa = g.attributes.position, top = prof[prof.length - 1][1];
    for (let i = 0; i < pa.count; i++) if (Math.abs(pa.getY(i) - top) < 1e-4) { const a = Math.atan2(pa.getZ(i), pa.getX(i)); pa.setY(i, top + jag * (Math.abs(((a / TAU) * 14 + 10) % 1 - 0.5) * 2 - 0.5)); }
    g.computeVertexNormals();
  }
  ctx.own.push(g);
  return g;
}

// ---- body shapes: a unit sphere point (x, y, z) to a point of the jelly ----
const SHAPES = {
  mound: (x, y, z) => { const k = 1 + 0.28 * Math.max(0, -y); return [x * 0.8 * k, y > 0 ? y * 0.82 : y * 0.32, z * 0.7 * k]; },
  dome: (x, y, z) => { const k = (1 + 0.22 * Math.max(0, -y)) * (1 - 0.1 * Math.max(0, y)); return [x * 0.6 * k, y > 0 ? y * 1.1 : y * 0.3, z * 0.56 * k]; },
  puddle: (x, y, z, th) => { const k = (1 + 0.2 * Math.max(0, -y)) * (1 + 0.06 * Math.sin(7 * th) * (1 - Math.abs(y))); return [x * 0.98 * k, y > 0 ? y * 0.5 : y * 0.14, z * 0.86 * k]; },
  cube: (x, y, z) => { const s = (a) => Math.sign(a) * Math.pow(Math.abs(a), 0.45); const k = 1 + 0.1 * Math.max(0, -y); return [s(x) * 0.62 * k, y > 0 ? s(y) * 0.95 : s(y) * 0.2, s(z) * 0.56 * k]; },
  egg: (x, y, z) => { const k = 1 + 0.12 * Math.max(0, -y) - 0.22 * Math.max(0, y) ** 2; return [x * 0.62 * k, y > 0 ? y * 1.05 : y * 0.4, z * 0.58 * k]; },
  pear: (x, y, z) => { const k = 1 - 0.42 * sstep(0, 0.7, y) + 0.05 * Math.max(0, -y); return [x * 0.75 * k, y > 0 ? y * 1.2 : y * 0.32, z * 0.68 * k]; },
  lumpy: (x, y, z) => { const n = 1 + 0.09 * Math.sin(x * 6 + 1) * Math.cos(z * 5 + y * 4) + 0.06 * Math.sin(y * 8 + x * 4 + 2) + 0.05 * Math.cos(z * 7 - x * 3); const k = (1 + 0.25 * Math.max(0, -y)) * n; return [x * 0.8 * k, y > 0 ? y * 0.85 * n : y * 0.32, z * 0.7 * k]; },
  star: (x, y, z, th) => { const r = 1 + 0.55 * Math.pow(Math.max(0, Math.cos(5 * (th + PI / 2))), 1.5) * (1 - 0.6 * Math.abs(y)); return [x * 0.62 * r, (y > 0 ? y * 0.66 : y * 0.2) / Math.pow(r, 1.2), z * 0.62 * r]; },
  twin: (x, y, z) => { const k = 1 + 0.25 * Math.max(0, -y), b = Math.exp(-((x - 0.45) ** 2) / 0.06) + Math.exp(-((x + 0.45) ** 2) / 0.06); return [x * 0.85 * k, y > 0 ? y * (0.55 + 0.4 * b) : y * 0.3, z * 0.68 * k]; },
  bean: (x, y, z) => { const k = 1 + 0.2 * Math.max(0, -y); return [x * 0.95 * k, y > 0 ? y * 0.62 : y * 0.26, z * 0.56 * k]; },
  mochi: (x, y, z) => { const b = 1 + 0.14 * (1 - y * y), k = 1 + 0.15 * Math.max(0, -y); return [x * 0.76 * b * k, y > 0 ? y * 0.62 : y * 0.24, z * 0.68 * b * k]; },
  slug: (x, y, z) => { const head = Math.exp(-((z - 0.45) ** 2) / 0.1); return [x * 0.55 * (1 + 0.25 * Math.max(0, -y)), y > 0 ? y * 0.42 + 0.5 * head * Math.sqrt(y) : y * 0.2, z * 0.95]; },
  ghost: (x, y, z, th) => skirt(x, y, z, th, 0.08),
  bell: (x, y, z, th) => skirt(x, y, z, th, 0.4),
  scoop: (x, y, z, th) => { const k = y < -0.2 ? 1 + 0.1 * Math.sin(8 * th) * (-y - 0.2) : 1; return [x * 0.62 * k, y > 0 ? y * 0.6 : y * 0.45, z * 0.6 * k]; },
  melt: (x, y, z, th) => { const t = Math.max(0, -y), k = 1 + 0.75 * Math.pow(t, 0.7), w = 1 + 0.12 * Math.sin(5 * th + 1) * t; return [x * 0.58 * k * w, y > 0 ? y * 0.85 : y * 0.12, z * 0.54 * k * w]; },
  pudding: (x, y, z) => { const rx = Math.hypot(x, z), f = rx > 1e-6 ? Math.pow(rx, 0.4) / rx : 0, yy = Math.sign(y) * Math.pow(Math.abs(y), 0.4), r = 0.66 - 0.1 * yy; return [x * f * r, yy > 0 ? yy * 0.8 : yy * 0.12, z * f * r]; },
  lean: (x, y, z) => { const k = 1 + 0.26 * Math.max(0, -y), yy = y > 0 ? y * 0.95 : y * 0.3; return [x * 0.7 * k + 0.22 * Math.max(0, y) ** 2, yy, z * 0.62 * k]; },
  ball: (x, y, z) => [x * 0.62, y > 0 ? y * 0.62 : y * 0.52, z * 0.6],
};
function skirt(x, y, z, th, flare) {
  if (y >= 0) return [x * 0.6, y * 0.75, z * 0.56];
  const t = -y, rx = Math.hypot(x, z) || 1e-6, cx = x / rx, cz = z / rx, hem = 0.07 * Math.sin(6 * th);
  let r, yy;
  if (t < 0.85) { r = 0.6 * (1 + flare * t * t); yy = -0.62 * t / 0.85 + hem * (t / 0.85) ** 3; }
  else { const f = (1 - t) / 0.15; r = 0.6 * (1 + flare * 0.72) * f; yy = -0.62 + hem * f + 0.08 * (1 - f); }
  return [cx * r, yy, cz * r * 0.93];
}
function sphereBody(def, R, sx = 1, sy = sx, seed = 1) {
  let g = new THREE.SphereGeometry(1, 64, 44); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g);
  const pa = g.attributes.position, n = R.wob || 0, sd = seed + (R._seed % 97);
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), th = Math.atan2(z, x);
    let [X, Y, Z] = def(x, y, z, th);
    if (n) { const k = 1 + n * (Math.sin(x * 5 + sd) * Math.cos(z * 4 + y * 3 + sd) + 0.5 * Math.sin(y * 7 + x * 3 + sd * 2)); X *= k; Z *= k; if (Y > 0) Y *= k; }
    pa.setXYZ(i, X * sx, Y * sy, Z * sx);
  }
  g.computeVertexNormals(); g.computeBoundingBox();
  return g;
}

// ---- painting the body (vertex colours) ----
function paint(ctx, geo, oy) {
  const R = ctx.R, pa = geo.attributes.position, n = pa.count, col = new Float32Array(n * 3), H = ctx.bodyH, base = ctx.base;
  const c1 = new THREE.Color(R.c || '#7fd36a'), c2 = new THREE.Color(R.c2 || mix(R.c || '#7fd36a', '#ffffff', 0.5)), c3 = new THREE.Color(R.c3 || R.c2 || '#ffffff');
  const tmp = new THREE.Color(), d = new V3(), pat = R.pat, cn = R.n || 0, rnd = rng(R._seed + 7), W = ctx.Wmax;
  const spots = [];
  if (pat === 'spots' || pat === 'cow') for (let i = 0; i < (pat === 'cow' ? 7 : (cn || 10)); i++) { const v = new V3(rnd() * 2 - 1, rnd() * 1.6 - 0.5, rnd() * 2 - 1).normalize(); const a = pat === 'cow' ? 0.35 + rnd() * 0.25 : 0.16 + rnd() * 0.12; if (v.z > 0.55 && v.y < 0.5 && v.y > -0.3) v.z *= -1; spots.push([v, Math.cos(a + 0.03), Math.cos(a - 0.03)]); }
  for (let i = 0; i < n; i++) {
    const x = pa.getX(i), y = pa.getY(i) + oy, z = pa.getZ(i), yn = (y - base) / H, th = Math.atan2(z, x);
    d.set(x, y - base - H * 0.45, z).normalize();
    let k = 0, k3 = 0;
    switch (pat) {
      case 'grad': k = 1 - sstep(0.05, 0.95, yn); break;
      case 'top': k = sstep(0.55, 0.6, yn); break;
      case 'bellyV': { const e = (x / (0.5 * W)) ** 2 + ((yn - 0.27) / 0.25) ** 2; k = (1 - sstep(0.92, 1, e)) * sstep(0.05, 0.3, d.z); break; }
      case 'faceV': { const e = (x / (0.6 * W)) ** 2 + ((yn - (R.fy || 0.55) + 0.08) / 0.3) ** 2; k = (1 - sstep(0.85, 1, e)) * sstep(0.1, 0.35, d.z); break; }
      case 'stripes': k = sstep(0.25, 0.4, Math.sin(yn * TAU * (cn || 3))); break;
      case 'band': k = sstep(0.32, 0.35, yn) * (1 - sstep(0.47, 0.5, yn)); break;
      case 'melon': k = sstep(0.55, 0.7, Math.cos(th * (cn || 8))); break;
      case 'spots': case 'cow': for (const [v, a, b] of spots) k = Math.max(k, sstep(a, b, d.dot(v))); break;
      case 'cap': { const e = 0.64 - 0.14 * Math.pow(Math.max(0, Math.sin(th * (cn || 7) + 1)), 6); k = sstep(e - 0.015, e + 0.015, yn); break; }
      case 'dip': { const e = 0.36 + 0.05 * Math.sin(th * 5 + 0.7); k = 1 - sstep(e - 0.015, e + 0.015, yn); break; }
      case 'tips': k = sstep(0.8, 0.9, Math.hypot(x, z) / W); break;
      case 'rot': { const f = Math.sin(x * 7 + 1) * Math.sin(y * 9 + 2) * Math.sin(z * 8 + 3) + 0.5 * Math.sin(x * 13 + z * 11); k = sstep(0.12, 0.2, f); k3 = sstep(0.5, 0.58, f); break; }
      case 'sole': k = 1 - sstep(0.12, 0.17, yn); break;
      case 'half': k = sstep(-0.02, 0.02, x); break;
      case 'tiger': k = sstep(0.6, 0.75, Math.sin(th * (cn || 7) + 3 * Math.sin(yn * 5))) * sstep(0.1, 0.25, yn); break;
      case 'veins': k = 1 - sstep(0.06, 0.13, Math.abs(Math.sin(th * (cn || 5) + 2.5 * Math.sin(yn * 7 + th * 2)))); break;
      case 'wrap': k = sstep(0.25, 0.4, Math.sin((yn + x * 0.35) * TAU * (cn || 3.5))); break;
      case 'rainbow': tmp.setHSL(((1 - yn) * 0.8 + 0.95) % 1, 0.75, 0.72); break;
    }
    if (pat !== 'rainbow') { tmp.copy(c1); if (k) tmp.lerp(c2, k); if (k3) tmp.lerp(c3, k3); }
    tmp.multiplyScalar(1 - 0.14 * (1 - sstep(0, 0.22, yn)));
    col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

// ---- the stands a slime may sit in or on ----
const STAND_LIFT = { cone: 0.62, cup: 0.06, pot: 0.12, plate: 0.05, eggshell: 0.07, lily: 0.05, cloud: 0.28 };

// ---- eyes (built in a frame stuck on the skin: +z out of the skin, +y up) ----
const glint = (g, r, x = -0.3, y = 0.42, s = 0.33, z = 0.46) => P(g, GEO.lo, '#ffffff', [x * r, y * r, z * r], [s * r, s * r, 0.12 * r], U);
const EYES = {
  dot(g, r, c) { P(g, GEO.lo, c || INK, [0, 0, 0], [r, r * 1.2, r * 0.5], U); glint(g, r); return { blink: 1 }; },
  bead(g, r, c) { P(g, GEO.lo, c || INK, [0, 0, 0], [r * 0.6, r * 0.66, r * 0.4], U); glint(g, r * 0.6, -0.25, 0.35, 0.35, 0.45); return { blink: 1 }; },
  sparkle(g, r, c) {
    P(g, GEO.lo, INK, [0, 0, 0], [r, r * 1.25, r * 0.5], U);
    P(g, GEO.lo, c || '#6a7cff', [0, -r * 0.42, r * 0.4], [r * 0.72, r * 0.62, r * 0.2], U);
    glint(g, r, -0.32, 0.45, 0.4, 0.55); glint(g, r, 0.4, -0.22, 0.17, 0.58);
    return { blink: 1 };
  },
  white(g, r, c, side, o = {}) {
    const w = P(g, GEO.lo, '#ffffff', [0, 0, 0], [r, r * 1.1, r * 0.55], U); outline(w, 0.012);
    const pg = grp(g, [0, 0, r * 0.47]), pr = o.small ? 0.28 : 0.5;
    P(pg, GEO.lo, c || INK, [0, 0, 0], [r * pr, r * pr * 1.15, r * 0.14], U); glint(pg, r * pr * 1.6, -0.3, 0.35, 0.3, 0.4);
    return { blink: 1, pupil: pg, range: r * (o.small ? 0.5 : 0.35) };
  },
  wide(g, r, c, side) { return EYES.white(g, r, c, side, { small: 1 }); },
  happy(g, r, c, side, o) { mark(g, strip(arcPts(r * 0.8, r * 0.75, 0, -r * 0.35, PI * 0.12, PI * 0.88, 10), r * 0.3), c || INK); return {}; },
  closed(g, r, c) { mark(g, strip(arcPts(r * 0.8, r * 0.6, 0, r * 0.3, PI * 1.12, PI * 1.88, 10), r * 0.3), c || INK); return {}; },
  line(g, r, c) { mark(g, strip([[-r * 0.85, 0], [r * 0.85, 0]], r * 0.3), c || INK); return {}; },
  squint(g, r, c, side) { const s = side || 1; mark(g, strip([[s * r * 0.75, r * 0.6], [-s * r * 0.6, 0], [s * r * 0.75, -r * 0.6]], r * 0.3), c || INK); return {}; },
  star(g, r, c) { mark(g, sc2(SHP.star, r * 1.15), c || '#ffd23a', { ink: 0.02 }); return { blink: 1 }; },
  heart(g, r, c) { mark(g, sc2(SHP.heart, r * 1.05), c || '#ff4f7a', { ink: 0.02 }); glint(g, r, -0.35, 0.3, 0.26, 0.1); return { blink: 1 }; },
  glow(g, r, c) {
    P(g, GEO.lo, '#120e14', [0, 0, -r * 0.05], [r * 1.18, r * 1.0, r * 0.45], U);
    P(g, GEO.lo, c || '#c6ff3a', [0, 0, r * 0.08], [r, r * 0.8, r * 0.42], U);
    P(g, GEO.lo, mix(c || '#c6ff3a', '#ffffff', 0.7), [0, 0, r * 0.3], [r * 0.38, r * 0.3, r * 0.25], U);
    return { blink: 1 };
  },
  socket(g, r, c) {
    P(g, GEO.lo, '#0c0a10', [0, 0, 0], [r * 1.1, r * 1.3, r * 0.3], U);
    const pg = grp(g, [0, 0, r * 0.3]);
    P(pg, GEO.lo, c || '#ff3a2a', [0, 0, 0], [r * 0.26, r * 0.26, r * 0.12], U);
    return { pupil: pg, range: r * 0.45 };
  },
  void(g, r, c) { return EYES.socket(g, r, c || '#ffffff'); },
  slit(g, r, c) {
    const w = P(g, GEO.lo, c || '#ffd23a', [0, 0, 0], [r, r * 1.05, r * 0.5], U); outline(w, 0.014);
    const pg = grp(g, [0, 0, r * 0.45]);
    P(pg, GEO.lo, INK, [0, 0, 0], [r * 0.16, r * 0.82, r * 0.12], U);
    return { blink: 1, pupil: pg, range: r * 0.3 };
  },
  cross(g, r, c) { mark(g, strip([[-r * 0.75, -r * 0.75], [r * 0.75, r * 0.75]], r * 0.3), c || INK); mark(g, strip([[-r * 0.75, r * 0.75], [r * 0.75, -r * 0.75]], r * 0.3), c || INK, { lift: 0.008 }); return {}; },
  button(g, r, c) {
    P(g, GEO.cyl, c || '#2a2a33', [0, 0, r * 0.08], [r, r * 0.25, r], { r: [PI / 2, 0, 0], ol: 0.012 });
    for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) P(g, GEO.lo, '#0a0a0a', [x * r * 0.3, y * r * 0.3, r * 0.22], [r * 0.12, r * 0.12, r * 0.04], U);
    for (const a of [PI / 4, -PI / 4]) P(g, GEO.box, '#e8dcc0', [0, 0, r * 0.24], [r * 1.0, r * 0.1, r * 0.04], { unlit: true, r: [0, 0, a] });
    return {};
  },
  googly(g, r, c) {
    const w = P(g, GEO.ball, '#ffffff', [0, 0, r * 0.1], [r * 1.05, r * 1.05, r * 0.7], {}); outline(w, 0.014);
    const pg = grp(g, [0, 0, r * 0.78]);
    P(pg, GEO.lo, c || INK, [0, 0, 0], [r * 0.5, r * 0.5, r * 0.08], U);
    return { pupil: pg, range: r * 0.42, googly: 1 };
  },
  none() { return {}; },
  swirl(g, r, c) { const pl = []; for (let i = 0; i <= 30; i++) { const a = (i / 30) * PI * 4, rr = r * (0.12 + 0.85 * i / 30); pl.push([Math.cos(a) * rr, Math.sin(a) * rr]); } mark(g, strip(pl, r * 0.2), c || INK); return {}; },
};

// a mark in a stuck frame: pts in the frame's xy, bent to follow the skin
function mark(g, pts, color, { lift = 0.006, ink = 0, unlit = true, conform = null } = {}) {
  const k = g.userData.k || { kx: 0.6, ky: 0.6 };
  const lay = (P2, col, L) => {
    const geo = sheet(P2, conform ? 0.04 : 0.025), pa = geo.attributes.position;
    if (conform) {
      g.updateWorldMatrix(true, false);
      const inv = g.matrixWorld.clone().invert(), o = new V3(), d = new V3();
      for (let i = 0; i < pa.count; i++) {
        o.set(pa.getX(i), pa.getY(i), 2).applyMatrix4(g.matrixWorld); d.set(pa.getX(i), pa.getY(i), -2).applyMatrix4(g.matrixWorld).sub(o).normalize();
        const h = cast(conform, o, d); const z = h ? h.p.applyMatrix4(inv).z : -k.kx * pa.getX(i) ** 2 - k.ky * pa.getY(i) ** 2;
        pa.setZ(i, z + L);
      }
    } else for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i); pa.setZ(i, L - k.kx * x * x - k.ky * y * y); }
    if (!unlit) geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, unlit ? flat(col) : toon(col)); g.add(m); m.raycast = () => {};
    (g.userData.own || ownStack[ownStack.length - 1]).push(geo);
    return m;
  };
  if (ink) lay(grow(pts, ink), INK, lift);
  return lay(pts, color, lift + 0.003);
}
const ownStack = [];

// ---- mouths (in a stuck frame; w is the half width) ----
const DARK = '#4a1520', TONGUE = '#ff7d8e';
function teethRow(w, h, n, down = true) { const p = [[-w, 0], [w, 0]]; for (let i = n; i > 0; i--) { const x0 = -w + (2 * w * i) / n, x1 = -w + (2 * w * (i - 1)) / n; p.push([x0, down ? -0.004 : 0.004]); p.push([(x0 + x1) / 2, down ? -h : h]); } p.push([-w, down ? -0.004 : 0.004]); return p; }
const MOUTHS = {
  smile(g, w) { mark(g, strip(arcPts(w * 0.75, w * 0.6, 0, w * 0.3, PI * 1.15, PI * 1.85, 12), 0.032), INK); },
  wide(g, w) { mark(g, strip(arcPts(w * 1.25, w * 0.75, 0, w * 0.4, PI * 1.1, PI * 1.9, 16), 0.036), INK); },
  tiny(g, w) { mark(g, strip(arcPts(w * 0.4, w * 0.35, 0, w * 0.15, PI * 1.15, PI * 1.85, 8), 0.026), INK); },
  frown(g, w) { mark(g, strip(arcPts(w * 0.7, w * 0.45, 0, -w * 0.3, PI * 0.15, PI * 0.85, 12), 0.032), INK); },
  smirk(g, w) { mark(g, strip(rot2(arcPts(w * 0.7, w * 0.45, 0, w * 0.25, PI * 1.2, PI * 1.9, 12), 0.2), 0.03), INK); },
  open(g, w, c) {
    const pts = [[-w, 0.0], [w, 0.0], ...arcPts(w, w * 0.95, 0, 0, 0, -PI, 18).slice(1, -1)];
    mark(g, pts, c || DARK, { ink: 0.022 });
    mark(g, ell(w * 0.55, w * 0.3, 0, -w * 0.68, 20), TONGUE, { lift: 0.012 });
  },
  cat(g, w) { for (const s of [-1, 1]) mark(g, strip(arcPts(w * 0.42, w * 0.4, s * w * 0.42, w * 0.18, PI * 1.05, PI * 1.95, 10), 0.028), INK); },
  tongue(g, w) {
    MOUTHS.smile(g, w);
    mark(g, [...arcPts(w * 0.3, w * 0.42, w * 0.18, -w * 0.12, 0, -PI, 12)], TONGUE, { ink: 0.018, lift: 0.01 });
  },
  o(g, w, c) { mark(g, ell(w * 0.38, w * 0.48, 0, 0, 24), c || DARK, { ink: 0.022 }); },
  fang(g, w) { MOUTHS.smile(g, w); for (const s of [-1, 1]) mark(g, [[s * w * 0.62, -w * 0.12], [s * w * 0.32, -w * 0.25], [s * w * 0.5, -w * 0.55]], '#ffffff', { ink: 0.014, lift: 0.01 }); },
  vamp(g, w, c) { MOUTHS.open(g, w, c); for (const s of [-1, 1]) mark(g, [[s * w * 0.75, -0.005], [s * w * 0.4, -0.005], [s * w * 0.58, -w * 0.5]], '#ffffff', { lift: 0.016 }); },
  buck(g, w) { MOUTHS.smile(g, w); mark(g, [[-w * 0.26, -w * 0.28], [w * 0.26, -w * 0.28], [w * 0.24, -w * 0.62], [-w * 0.24, -w * 0.62]], '#ffffff', { ink: 0.016, lift: 0.01 }); mark(g, strip([[0, -w * 0.3], [0, -w * 0.6]], 0.012), INK, { lift: 0.016 }); },
  maw(g, w, c) {
    const W = w * 1.5, Hh = w * 0.95;
    mark(g, ell(W, Hh, 0, -Hh * 0.4, 40), c || '#2a0a12', { ink: 0.026 });
    mark(g, ell(W * 0.5, Hh * 0.32, 0, -Hh * 1.0, 20), '#c94a5e', { lift: 0.01 });
    mark(g, sc2(teethRow(W * 0.92, Hh * 0.55, 7, true), 1, 1, 0, Hh * 0.5), '#f4efdf', { lift: 0.016 });
    mark(g, sc2(teethRow(W * 0.8, Hh * 0.45, 6, false), 1, 1, 0, -Hh * 1.25), '#f4efdf', { lift: 0.016 });
  },
  grin(g, w, c) {
    const W = w * 1.35, top = (x) => 0.25 * W * (x / W) ** 2, bot = (x) => top(x) - W * 0.5 * Math.pow(1 - (x / W) ** 2, 0.8);
    const pts = []; for (let i = 0; i <= 20; i++) { const x = -W + (2 * W * i) / 20; pts.push([x, top(x)]); } for (let i = 19; i > 0; i--) { const x = -W + (2 * W * i) / 20; pts.push([x, bot(x)]); }
    mark(g, pts, c || '#2a0a12', { ink: 0.024 });
    const n = 8, tp = []; for (let i = 0; i <= n; i++) { const x = -W * 0.92 + (1.84 * W * i) / n; tp.push([x, top(x) + 0.003]); }
    for (let i = n; i > 0; i--) { const x0 = -W * 0.92 + (1.84 * W * i) / n, x1 = -W * 0.92 + (1.84 * W * (i - 1)) / n, xm = (x0 + x1) / 2; tp.push([x0, top(x0) - 0.004]); tp.push([xm, top(xm) - (top(xm) - bot(xm)) * 0.55]); }
    mark(g, tp, '#f4efdf', { lift: 0.014 });
  },
  stitch(g, w) { mark(g, strip([[-w, 0], [w, 0]], 0.024), INK); for (let i = 0; i < 5; i++) { const x = -w * 0.8 + (1.6 * w * i) / 4; mark(g, strip([[x - 0.01, w * 0.28], [x + 0.01, -w * 0.28]], 0.02), INK, { lift: 0.01 }); } },
  sewn(g, w) { mark(g, strip([[-w, 0], [w, 0]], 0.02), '#3a2a2a'); for (let i = 0; i < 4; i++) { const x = -w * 0.75 + (1.5 * w * i) / 3, s = w * 0.2; mark(g, strip([[x - s, s], [x + s, -s]], 0.022), '#e8dcc0', { lift: 0.01, ink: 0.008 }); mark(g, strip([[x - s, -s], [x + s, s]], 0.022), '#e8dcc0', { lift: 0.014, ink: 0.008 }); } },
  zigzag(g, w) { const pl = []; for (let i = 0; i <= 6; i++) pl.push([-w + (2 * w * i) / 6, (i % 2 ? -1 : 1) * w * 0.16]); mark(g, strip(pl, 0.028), INK); },
  drool(g, w, c) { MOUTHS.open(g, w * 0.8, c); },
  scream(g, w, c) { mark(g, ell(w * 0.5, w * 0.85, 0, -w * 0.3, 28), c || '#0c0a10', { ink: 0.022 }); },
  jaw(g, w) {
    const W = w * 1.2, Hh = w * 0.5;
    mark(g, ell(W * 1.08, Hh * 1.2, 0, -Hh * 0.5, 30), '#0c0a10', { ink: 0.02 });
    mark(g, [[-W, 0], [W, 0], [W * 0.92, -Hh], [-W * 0.92, -Hh]], '#f1ead6', { lift: 0.01 });
    mark(g, strip([[-W * 0.95, -Hh * 0.5], [W * 0.95, -Hh * 0.5]], 0.014), INK, { lift: 0.016 });
    for (let i = 1; i < 6; i++) { const x = -W + (2 * W * i) / 6; mark(g, strip([[x, 0], [x, -Hh]], 0.012), INK, { lift: 0.016 }); }
  },
  grimace(g, w) {
    const W = w * 1.1, Hh = w * 0.42;
    mark(g, [[-W, Hh], [W, Hh], [W * 1.05, 0], [W, -Hh], [-W, -Hh], [-W * 1.05, 0]], '#f4efdf', { ink: 0.022 });
    mark(g, strip([[-W, 0], [W, 0]], 0.014), INK, { lift: 0.012 });
    for (let i = 1; i < 6; i++) { const x = -W + (2 * W * i) / 6; mark(g, strip([[x, Hh], [x, -Hh]], 0.012), INK, { lift: 0.012 }); }
  },
  snaggle(g, w) { MOUTHS.smile(g, w); mark(g, [[w * 0.05, -w * 0.28], [w * 0.32, -w * 0.24], [w * 0.2, -w * 0.62]], '#ffffff', { ink: 0.014, lift: 0.01 }); },
  none() {},
};

// ---- the builder ----
export function buildSlime(R0) {
  const R = { ...R0, _seed: hashStr(R0.id || 'slime') };
  const scary = (R.id || '').startsWith('scary');
  const rnd = rng(R._seed);
  const root = new THREE.Group(), body = new THREE.Group(), model = new THREE.Group();
  root.add(body); body.add(model);
  const fxg = new THREE.Group(); root.add(fxg);
  const ctx = { R, rnd, scary, root, body, model, fxg, surf: [], eyes: [], pupils: [], anim: [], own: [], warn: [], mouth: null, gape: false };
  ownStack.push(ctx.own);
  try {
    buildBody(ctx);
    buildStand(ctx);
    for (const a of norm(R.add)) if (PRE[a[0]]) PRE[a[0]](ctx, a[1]);
    buildPatch(ctx);
    buildShine(ctx);
    buildFace(ctx);
    for (const a of norm(R.add)) { if (PRE[a[0]]) continue; const f = ADD[a[0]]; if (!f) throw new Error('unknown add: ' + a[0]); f(ctx, a[1]); }
    for (const a of norm(R.inside)) { const f = INSIDE[a[0]]; if (!f) throw new Error('unknown inside: ' + a[0]); f(ctx, a[1]); }
    for (const a of norm(R.fx)) { const f = FX[a[0]]; if (!f) throw new Error('unknown fx: ' + a[0]); f(ctx, a[1]); }
  } finally { ownStack.pop(); }
  const size = R.size || 1;
  model.scale.setScalar(size); fxg.scale.setScalar(size);
  // motion
  const move = R.move || (scary ? 'twitch' : 'hop');
  if (!MOVES[move]) throw new Error('unknown move: ' + move);
  const mv = MOVES[move], every = 2.6 + rnd() * 2.2, off = rnd() * 3, eyes = ctx.eyes, pupils = ctx.pupils, anim = ctx.anim, rove = scary || R.rove;
  const st = { W: ctx.Wmax * size, H: ctx.top * size };
  let meshes = 0; root.traverse((o) => { if (o.isMesh) meshes++; });
  return {
    root, meshes, warn: ctx.warn,
    update(t, moving) {
      const h = mv(body, t, moving, st) || 0;
      const bl = ((t + off) % every) < 0.13;
      for (let i = 0; i < eyes.length; i++) eyes[i].scale.y = bl ? 0.12 : 1;
      for (let i = 0; i < pupils.length; i++) {
        const [pg, r, gg] = pupils[i];
        if (gg) { pg.position.x = Math.sin(t * 7 + i * 2) * r * 0.6; pg.position.y = -Math.abs(Math.cos(t * 5 + i)) * r; }
        else if (rove) { const k = Math.floor(t * 0.9 + i * 0.13); pg.position.x = (hash01(k + R._seed % 50) - 0.5) * 2 * r; pg.position.y = (hash01(k * 3.1 + 7) - 0.5) * 1.4 * r; }
        else { pg.position.x = Math.sin(t * 0.6 + i * 0.4) * r * 0.5; pg.position.y = Math.sin(t * 0.9) * r * 0.25; }
      }
      for (let i = 0; i < anim.length; i++) anim[i](t, moving, h);
    },
    dispose() { for (const g of ctx.own) g.dispose(); },
  };
}
const norm = (a) => (a == null ? [] : (Array.isArray(a) && typeof a[0] === 'string' && a.length === 2 && typeof a[1] === 'object' && !Array.isArray(a[1]) ? [a] : [].concat(a))).map((x) => (Array.isArray(x) ? [x[0], x[1] || {}] : [x, {}]));

function bodyMesh(ctx, geo, y, color) {
  const R = ctx.R; let m;
  if (R.glass) {
    const op = R.glass === true ? 0.45 : R.glass;
    m = new THREE.Mesh(geo, color ? glowM(color, op) : vcGlass(op)); m.castShadow = false;
    const inner = new THREE.Mesh(geo, backToon(R.inner || mix(R.c || '#88ddff', '#ffffff', 0.3))); inner.castShadow = true; inner.raycast = () => {}; m.add(inner);
  } else { m = new THREE.Mesh(geo, color ? toon(color) : vcToon()); m.castShadow = true; }
  m.position.y = y; outline(m, 0.03); ctx.model.add(m); m.updateMatrixWorld(true);
  ctx.surf.push(m); ctx.bodies = ctx.bodies || []; ctx.bodies.push(m);
  return m;
}
function buildBody(ctx) {
  const R = ctx.R, shape = R.shape || 'mound', lift = STAND_LIFT[R.stand] || 0;
  const parts = [];   // [geometry, y offset, flat colour]
  if (shape === 'ring') {
    let g = new THREE.TorusGeometry(0.5, 0.3, 28, 64); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g); g.rotateX(PI / 2);
    const pa = g.attributes.position; for (let i = 0; i < pa.count; i++) { const y = pa.getY(i); if (y < 0) pa.setY(i, y * 0.6); }
    g.computeVertexNormals(); g.computeBoundingBox(); parts.push([g, 0]);
  } else if (shape === 'stack' || shape === 'stack3') {
    const three = shape === 'stack3';
    const a = sphereBody(SHAPES.mound, R, three ? 0.85 : 0.92); parts.push([a, 0]);
    let top = a.boundingBox.max.y;
    const sizes = three ? [0.5, 0.36] : [0.56];
    for (const s of sizes) { const b = sphereBody(SHAPES.ball, R, s / 0.62); const yb = top + s * 0.62 * 0.62 - b.boundingBox.min.y * 0.0 - s * 0.35; parts.push([b, yb]); top = yb + b.boundingBox.max.y; }
  } else if (shape === 'cluster') {
    parts.push([sphereBody(SHAPES.mound, R, 0.95), 0]);
  } else parts.push([sphereBody(SHAPES[shape] || SHAPES.mound, R), 0]);
  let minY = Infinity, maxY = -Infinity, wmax = 0;
  for (const [g, y] of parts) { minY = Math.min(minY, g.boundingBox.min.y + y); maxY = Math.max(maxY, g.boundingBox.max.y + y); wmax = Math.max(wmax, g.boundingBox.max.x, -g.boundingBox.min.x); }
  const shift = lift - minY;
  ctx.base = lift; ctx.bodyH = maxY - minY; ctx.top = lift + ctx.bodyH; ctx.Wmax = wmax;
  ctx.parts = parts.map(([g, y]) => { ctx.own.push(g); paint(ctx, g, y + shift); return bodyMesh(ctx, g, y + shift); });
  if (shape === 'cluster') {
    const H = ctx.bodyH;
    for (const [x, y, z, r] of [[-0.62, 0.32, -0.15, 0.36], [0.62, 0.3, -0.1, 0.34], [-0.3, 0.72, -0.32, 0.36], [0.32, 0.75, -0.3, 0.33], [0, 0.55, -0.55, 0.4]]) {
      const m = new THREE.Mesh(GEO.ball, R.glass ? glowM(R.c2 || R.c, 0.6) : toon(R.c2 || R.c)); m.position.set(x, lift + y * H, z); m.scale.setScalar(r); m.castShadow = true; outline(m, 0.028);
      ctx.model.add(m); m.updateMatrixWorld(true); ctx.surf.push(m);
    }
    ctx.top = Math.max(ctx.top, lift + 0.75 * H + 0.33);
  }
  // the face: on the top ball of a stack, otherwise part way up
  const FY = { dome: 0.6, puddle: 0.55, cube: 0.6, egg: 0.52, pear: 0.36, star: 0.6, twin: 0.45, slug: 0.62, ghost: 0.62, bell: 0.6, scoop: 0.5, melt: 0.6, pudding: 0.52, ring: 0.55, lean: 0.5, ball: 0.5 };
  if (shape === 'stack' || shape === 'stack3') { const [g, y] = parts[parts.length - 1]; ctx.ey = (g.boundingBox.min.y + g.boundingBox.max.y) / 2 + y + shift + (R.fy ? (R.fy - 0.5) * 0.4 : 0); }
  else ctx.ey = lift + ctx.bodyH * (R.fy || (R.inside ? 0.64 : 0) || FY[shape] || 0.55);
  ctx.wE = ctx.wAt ? 0 : 0;
  ctx.hit = (x, y, ry = 0, quiet) => {
    _o.set(x, y, 8); _d.set(0, 0, -1);
    if (ry) { _o.applyAxisAngle(UP, ry); _d.applyAxisAngle(UP, ry); }
    const h = cast(ctx.surf, _o, _d);
    if (h) return h;
    if (!quiet) ctx.warn.push(`miss ${x.toFixed(2)},${y.toFixed(2)},${ry.toFixed(2)}`);
    return { p: new V3(x, y, 0).applyAxisAngle(UP, ry), n: _d.clone().negate(), miss: true };
  };
  ctx.topAt = (x, z) => cast(ctx.surf, _o.set(x, 20, z), _d.set(0, -1, 0)) || { p: new V3(x, ctx.top, z), n: UP.clone(), miss: true };
  ctx.cy = lift + ctx.bodyH * 0.45;
  ctx.dirHit = (dx, dy, dz) => { const d = new V3(dx, dy, dz).normalize(); const c = new V3(0, ctx.cy, 0); return cast(ctx.surf, c.clone().addScaledVector(d, 8), d.clone().negate()) || { p: c.addScaledVector(d, 0.5), n: d, miss: true }; };
  ctx.wAt = (y) => { const a = cast(ctx.surf, _o.set(8, y, 0), _d.set(-1, 0, 0)); const ax = a ? a.p.x : null; const b = cast(ctx.surf, _o.set(-8, y, 0), _d.set(1, 0, 0)); return ax != null && b ? (ax - b.p.x) / 2 : 0.15; };
  ctx.wE = shape === 'ring' ? 0.4 : ctx.wAt(ctx.ey);
  ctx.T = shape === 'ring' ? ctx.topAt(0, 0.5) : ctx.topAt(0, shape === 'slug' ? 0.4 : 0);
  ctx.wT = ctx.wAt(ctx.T.p.y - 0.12);
}

// a frame stuck on the skin at (x, y) seen from the front (turned ry about the vertical)
function anchor(ctx, x, y, { ry = 0, lift = 0.004, parent, roll = 0, curv = true } = {}) {
  const h = ctx.hit(x, y, ry);
  const g = stick(ctx, h, { lift, parent, roll });
  if (curv && !h.miss) {
    const q = g.quaternion.clone().invert(), d = 0.08;
    const k = (hh) => { if (hh.miss) return 0.6; const l = hh.p.clone().sub(h.p).applyQuaternion(q); const r2 = l.x * l.x + l.y * l.y; return r2 > 1e-6 ? clamp(-l.z / r2, -0.5, 4) : 0.6; };
    g.userData.k = { kx: (k(ctx.hit(x - d, y, ry, true)) + k(ctx.hit(x + d, y, ry, true))) / 2, ky: (k(ctx.hit(x, y - d, ry, true)) + k(ctx.hit(x, y + d, ry, true))) / 2 };
  }
  return g;
}
function stick(ctx, h, { lift = 0, parent, roll = 0, up = false } = {}) {
  const g = new THREE.Group();
  g.position.copy(h.p).addScaledVector(h.n, lift);
  g.quaternion.setFromUnitVectors(up ? UP : ZZ, h.n);
  if (roll) g.rotateZ(roll);
  (parent || ctx.model).add(g);
  return g;
}

// ---- gloss ----
function buildPatch(ctx) {
  const R = ctx.R; if (R.pat !== 'belly' && R.pat !== 'face') return;
  const H = ctx.bodyH, y = ctx.base + H * (R.pat === 'belly' ? 0.3 : (R.fy || 0.55) - 0.04), w = ctx.wAt(y);
  const g = anchor(ctx, 0, y, { lift: 0 });
  const rw = R.pat === 'belly' ? w * 0.62 : w * 0.72, rh = R.pat === 'belly' ? H * 0.24 : H * 0.26;
  mark(g, ell(rw, rh, 0, 0, 48), R.c2 || '#ffffff', { lift: 0.004, unlit: false, conform: ctx.surf.slice() });
}
function buildShine(ctx) {
  const R = ctx.R, kind = R.shine || 'spots';
  if (kind === 'none') return;
  const H = ctx.bodyH, y = ctx.base + H * (R.shape === 'puddle' || R.shape === 'star' ? 0.78 : 0.8), w = ctx.wAt(y), s = clamp(H * 0.12, 0.08, 0.15) * (ctx.scary ? 0.65 : 1);
  const g = anchor(ctx, -w * 0.42, y, { ry: -0.25, lift: 0.002 });
  if (kind === 'spots') {
    P(g, GEO.lo, '#ffffff', [0, 0, 0], [s * 1.25, s * 0.7, 0.03], { unlit: true, r: [0, 0, 0.55] });
    P(g, GEO.lo, '#ffffff', [s * 1.3, s * 0.85, 0], [s * 0.35, s * 0.3, 0.025], U);
    if (!ctx.scary) { const g2 = anchor(ctx, w * 0.55, ctx.base + H * 0.42, { ry: 0.5, lift: 0.002 }); P(g2, GEO.lo, '#ffffff', [0, 0, 0], [s * 0.4, s * 0.25, 0.02], { unlit: true, r: [0, 0, -0.9] }); }
  } else if (kind === 'streak') {
    mark(g, strip(arcPts(s * 2.2, s * 2.2, s * 2.0, -s * 1.4, PI * 0.62, PI * 0.95, 10), s * 0.25, s * 0.55), '#ffffff', { lift: 0.002 });
    P(g, GEO.lo, '#ffffff', [s * 1.0, s * 0.9, 0], [s * 0.3, s * 0.3, 0.025], U);
  } else if (kind === 'star') {
    mark(g, sc2(SHP.spark, s * 1.3), '#ffffff', { lift: 0.002 });
    P(g, GEO.lo, '#ffffff', [s * 1.4, -s * 0.9, 0], [s * 0.3, s * 0.3, 0.025], U);
  }
}

// ---- the face ----
function buildFace(ctx) {
  const R = ctx.R, ey = ctx.ey, w = ctx.wE;
  const er = clamp(w * 0.17, 0.065, 0.13) * (R.eyeR || 1);
  const ex = (R.eyeX || 1) * clamp(w * 0.38, 0.14, 0.32);
  ctx.er = er; ctx.ex = ex;
  const type = R.eyes || 'dot', lay = R.eyeLay || 'pair';
  if (!EYES[type]) throw new Error('unknown eyes: ' + type);
  let spots = [];
  if (lay === 'pair') spots = [[-ex, ey, er, -1], [ex, ey, er, 1]];
  else if (lay === 'close') spots = [[-ex * 0.62, ey, er, -1], [ex * 0.62, ey, er, 1]];
  else if (lay === 'wide') spots = [[-ex * 1.45, ey, er, -1], [ex * 1.45, ey, er, 1]];
  else if (lay === 'uneven') spots = [[-ex * 1.05, ey + er * 0.2, er * 1.35, -1], [ex * 0.95, ey - er * 0.15, er * 0.7, 1]];
  else if (lay === 'cyclops') spots = [[0, ey + er * 0.25, er * 1.9, 0]];
  else if (lay === 'tri') spots = [[-ex * 1.1, ey - er * 0.2, er * 0.9, -1], [ex * 1.1, ey - er * 0.2, er * 0.9, 1], [0, ey + er * 1.3, er * 1.0, 0]];
  else if (lay === 'four') spots = [[-ex * 0.8, ey + er * 0.7, er * 0.85, -1], [ex * 0.8, ey + er * 0.7, er * 0.85, 1], [-ex * 1.3, ey - er * 0.6, er * 0.6, -1], [ex * 1.3, ey - er * 0.6, er * 0.6, 1]];
  else if (lay === 'stack') spots = [[0, ey + er * 1.9, er * 0.6, 0], [0, ey + er * 0.4, er * 0.85, 0], [0, ey - er * 1.3, er * 0.7, 0]];
  else if (lay === 'many') {
    const n = R.eyeN || 7, rnd = rng(ctx.R._seed + 3);
    spots.push([0, ey + er * 0.3, er * 1.15, 0]);
    for (let tries = 0; tries < 400 && spots.length < n; tries++) {
      const x = (rnd() * 2 - 1) * w * 0.82, y = ey - er * 0.6 + rnd() * (ctx.top - ey) * 0.8, r = er * (0.45 + rnd() * 0.55);
      if (ctx.wAt(y) < Math.abs(x) + r * 1.5) continue;
      if (spots.every(([a, b, c]) => Math.hypot(a - x, b - y) > (c + r) * 1.15)) spots.push([x, y, r, x < 0 ? -1 : 1]);
    }
  }
  if (lay === 'stalks') buildStalks(ctx, type, er);
  else for (const [x, y, r, side] of spots) {
    const g = anchor(ctx, x, y, { lift: 0.006 });
    const info = EYES[type](g, r, R.eyeC, side || 1) || {};
    if (R.eyeTilt && side) g.rotateZ(-side * R.eyeTilt);
    if (R.lid && info.blink) {
      const lc = R.lidC || mix(R.c || '#88cc66', '#000000', 0.12), a = R.lid === 'angry' ? -(side || 1) * 0.45 : R.lid === 'sad' ? (side || 1) * 0.45 : 0;
      const lg = grp(g); lg.rotation.z = a;
      P(lg, GEO.ball, lc, [0, r * 0.75, r * 0.12], [r * 1.25, r * 0.7, r * 0.62], { ol: 0.014 });
    }
    if (info.blink && !R.noBlink) ctx.eyes.push(g);
    if (info.pupil) ctx.pupils.push([info.pupil, info.range, info.googly ? 1 : 0]);
  }
  // brows
  if (R.brows) {
    for (const s of [-1, 1]) {
      const bx = s * ex, by = ey + er * 1.65 + (lay === 'cyclops' ? er * 0.8 : 0), L = er * 0.95;
      const g = anchor(ctx, lay === 'cyclops' ? s * er * 0.9 : bx, by, { lift: 0.006 });
      const a = R.brows === 'angry' ? s * -0.45 : R.brows === 'worried' ? s * 0.4 : 0;
      const pl = rot2([[-L, 0], [L, 0]], a);
      mark(g, strip(s > 0 ? pl : pl.reverse(), 0.04, 0.025), INK);
    }
  }
  // mouth
  const mt = R.mouth || 'smile';
  if (!MOUTHS[mt]) throw new Error('unknown mouth: ' + mt);
  const mw = clamp(w * 0.2, 0.07, 0.17) * (R.mouthW || 1);
  const my = (lay === 'cyclops' ? ey - er * 2.4 : lay === 'stalks' ? ey : lay === 'many' ? ey - er * 1.5 : ey - Math.max(er * 1.3, 0.1)) - 0.02 + (R.mouthY || 0);
  ctx.my = my; ctx.mw = mw;
  if (mt !== 'none') {
    const g = anchor(ctx, 0, my, { lift: 0.004 });
    MOUTHS[mt](g, mw, R.mouthC);
    ctx.mouth = g;
    if (mt === 'drool') {
      const d = grp(g, [mw * 0.4, -mw * 0.7, 0.02]);
      const dm = P(d, GEO.ball, '#bfe8ff', [0, -0.05, 0], [0.025, 0.06, 0.025], { ol: 0.012 });
      ctx.anim.push((t) => { const ph = (t * 0.6) % 1; dm.scale.y = 0.03 + ph * 0.08; dm.position.y = -0.03 - ph * 0.08; });
    }
    if (['maw', 'scream', 'grin', 'open', 'vamp', 'jaw'].includes(mt) && (ctx.scary || R.gape)) ctx.anim.push((t) => { g.scale.y = 1 + 0.25 * Math.max(0, Math.sin(t * 1.7)); });
  }
  // cheeks
  if (R.cheeks) {
    for (const s of [-1, 1]) {
      const cx = s * (lay === 'cyclops' ? er * 1.9 : ex + er * 0.55), cy = (lay === 'cyclops' ? ey - er * 1.2 : ey - er * 1.25);
      if (ctx.wAt(cy) < Math.abs(cx) + 0.05) continue;
      const g = anchor(ctx, cx, cy, { lift: 0.004 });
      if (R.cheeks === 'lines') for (let i = -1; i <= 1; i++) mark(g, strip([[i * er * 0.45 + er * 0.15, er * 0.35], [i * er * 0.45 - er * 0.15, -er * 0.35]], 0.018), '#e2507a');
      else mark(g, ell(er * 0.9, er * 0.55, 0, 0, 24), typeof R.cheeks === 'string' ? R.cheeks : '#ff9fb8');
    }
  }
}
function buildStalks(ctx, type, er) {
  const R = ctx.R, n = R.eyeN || 2, rnd = rng(R._seed + 11);
  for (let i = 0; i < n; i++) {
    const f = n === 1 ? 0 : (i / (n - 1)) * 2 - 1, x = f * ctx.wT * 0.55, h = ctx.topAt(x, ctx.T.p.z + 0.05);
    const side = x < 0 ? -1 : 1, ry = side < 0 ? PI : 0;
    const sg = grp(ctx.model, [h.p.x, h.p.y - 0.06, h.p.z]); sg.rotation.y = ry;
    const len = 0.3 + rnd() * 0.2 + (n > 2 ? 0.1 : 0);
    const nd = noodle(ctx, sg, { len, r0: 0.055, r1: 0.04, color: R.stalkC || R.c, rings: 9, ol: 0.02 });
    const lean = n === 1 ? 0 : 0.25 + Math.abs(f) * 0.35, ph = rnd() * 6;
    nd.curl(PI / 2 - lean, lean * 0.6).pose();
    const eg = grp(sg); eg.rotation.y = -ry;   // the eye always faces front
    const r = er * 1.05;
    P(eg, GEO.ball, R.stalkC || R.c, [0, 0, 0], r * 1.25, { ol: 0.02 });
    const fg = grp(eg, [0, 0, r * 1.1]);
    const info = EYES[type](fg, r, R.eyeC, side) || {};
    if (info.blink && !R.noBlink) ctx.eyes.push(fg);
    if (info.pupil) ctx.pupils.push([info.pupil, info.range, 0]);
    const wob = ctx.scary ? 0.5 : 0.3;
    ctx.anim.push((t) => { nd.curl(PI / 2 - lean, lean * 0.6, wob, t, 2.2, ph).pose(); eg.position.set(nd.tipX * (side < 0 ? 1 : 1), nd.tipY + r * 0.6, 0); });
  }
}

// ---- stands ----
function buildStand(ctx) {
  const R = ctx.R, s = R.stand; if (!s) return;
  const m = ctx.model, W = ctx.Wmax, lift = STAND_LIFT[s];
  if (s === 'cone') {
    P(m, GEO.cone, R.standC || '#e0a85a', [0, 0.36, 0], [0.4, 0.72, 0.4], { r: [PI, 0, 0], ol: 0.028 });
    for (let i = 0; i < 3; i++) P(m, GEO.cyl8, '#c98a3e', [0, 0.25 + i * 0.15, 0], [0.12 + i * 0.09, 0.02, 0.12 + i * 0.09], {});
    P(m, torusG(0.4, 0.045), '#c98a3e', [0, 0.7, 0], 1, { r: [PI / 2, 0, 0], ol: 0.02 });
  } else if (s === 'cup') {
    const r = Math.max(ctx.wAt(lift + 0.05), ctx.wAt(lift + 0.3)) + 0.06, hc = 0.42;
    const g = lathe(ctx, [[0.001, 0.05], [r * 0.75, 0.05], [r * 0.92, 0.1], [r, hc * 0.6], [r * 1.04, hc]]);
    const cup = P(m, g, R.standC || '#ffffff', [0, 0, 0], 1, { m: twoSide(R.standC || '#ffffff'), ol: 0.026 });
    P(m, torusG(r * 1.04, 0.02), R.standC2 || '#f2a7c0', [0, hc, 0], 1, { r: [PI / 2, 0, 0] });
    P(m, torusG(0.12, 0.03), R.standC || '#ffffff', [r + 0.05, hc * 0.55, 0], 1, { ol: 0.02 });
    P(m, GEO.cyl, R.standC2 || '#f2a7c0', [0, 0.025, 0], [r * 1.45, 0.05, r * 1.45], { ol: 0.024 });
  } else if (s === 'pot') {
    const r = Math.max(ctx.wAt(lift + 0.05), ctx.wAt(lift + 0.25)) + 0.06, hc = 0.42;
    const g = lathe(ctx, [[0.001, 0], [r * 0.72, 0], [r, hc]]);
    P(m, g, '#c8693a', [0, 0, 0], 1, { m: twoSide('#c8693a'), ol: 0.026 });
    P(m, GEO.cyl, '#d97e4a', [0, hc - 0.02, 0], [r * 1.08, 0.1, r * 1.08], { ol: 0.024 });
  } else if (s === 'plate') {
    P(m, GEO.cyl, R.standC || '#ffffff', [0, 0.025, 0], [W * 1.3, 0.05, W * 1.3], { ol: 0.024 });
    P(m, torusG(W * 1.3, 0.025), R.standC2 || '#9fd0f0', [0, 0.05, 0], 1, { r: [PI / 2, 0, 0] });
  } else if (s === 'eggshell') {
    const r = Math.max(ctx.wAt(lift + 0.06), ctx.wAt(lift + 0.2), ctx.wAt(lift + 0.36)) + 0.05, hc = 0.42;
    const g = lathe(ctx, [[0.001, 0], [r * 0.72, 0.0], [r * 0.95, 0.08], [r, hc * 0.55], [r * 0.98, hc]], { jag: 0.14 });
    P(m, g, R.standC || '#f6efdd', [0, 0, 0], 1, { m: twoSide(R.standC || '#f6efdd'), ol: 0.026 });
  } else if (s === 'lily') {
    P(m, shapeG('pad', 0.05, 0.01), '#5fae4a', [0, 0.025, 0], [W * 1.18, W * 1.18, 1], { r: [-PI / 2, 0, PI * 0.6], ol: 0.022 });
  } else if (s === 'cloud') {
    for (const [x, y, z, r] of [[0, 0.12, 0, 0.32], [-0.38, 0.1, 0.05, 0.24], [0.38, 0.1, 0.05, 0.25], [-0.15, 0.08, 0.3, 0.2], [0.2, 0.06, -0.28, 0.22]]) P(m, GEO.ball, '#ffffff', [x * W / 0.7, y, z], [r * W / 0.7, r * 0.6, r], { ol: 0.026 });
  }
}

// ---- accessories and features ----
// hats and things on top use the top point T and the top width wT
function topper(ctx, o, { tilt = 0.12, sink = 0.03 } = {}) {
  const T = o.x != null ? ctx.topAt(o.x, o.z || 0) : ctx.T;
  const g = grp(ctx.model, [T.p.x, T.p.y - sink, T.p.z]);
  g.rotation.z = o.tilt != null ? o.tilt : tilt * (ctx.rnd() < 0.5 ? -1 : 1);
  g.rotation.x = -0.08;
  return g;
}
const hatScale = (ctx) => clamp(ctx.wT * 0.95, 0.24, 0.5) / 0.4;
const sideTop = (ctx, s, f = 0.55, z = 0) => ctx.topAt(s * ctx.wT * f, z);
function flower(parent, c, cc = '#ffd84a', s = 1, p = [0, 0, 0]) {
  const f = grp(parent, p);
  P(f, shapeG('flower', 0.04, 0.008), c, [0, 0, 0], [0.16 * s, 0.16 * s, 1], { ol: 0.016 });
  P(f, GEO.ball, cc, [0, 0, 0.03], [0.055 * s, 0.055 * s, 0.03], {});
  return f;
}
function sway(ctx, g, amt = 0.15, rate = 3, ph = 0, axis = 'z') { const b = g.rotation[axis]; ctx.anim.push((t, mv, h) => { g.rotation[axis] = b + Math.sin(t * rate + ph) * amt * (mv ? 1 + h : 0.6); }); }
// spread points over the skin (fibonacci), avoiding the face unless asked
function spread(ctx, n, { yMin = 0.15, face = false, jitter = 0 } = {}) {
  const out = [], rnd = rng(ctx.R._seed + n * 13), N = n * 4;
  for (let i = 0; i < N && out.length < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996 + rnd() * jitter;
    const d = [Math.cos(a) * r, y, Math.sin(a) * r];
    if (y < yMin) continue;
    if (!face && d[2] > 0.45 && y < 0.55) continue;
    out.push(d);
  }
  return out.map((d) => ctx.dirHit(...d));
}
const PRE = {   // things that change the skin the face goes on
  mask(ctx, o) {
    const H = ctx.bodyH, w = ctx.wE, h = ctx.hit(0, ctx.ey - 0.03);
    const m = P(ctx.model, GEO.ball, o.c || '#f1ead8', [h.p.x, h.p.y, h.p.z - 0.06], [w * 0.78, H * 0.36, 0.16], { ol: 0.02 });
    m.updateMatrixWorld(true); ctx.surf.unshift(m);
  },
};
const ADD = {
  sprout(ctx, o) {
    const g = topper(ctx, o, { tilt: 0.05 }), c = o.c || '#6cc04a';
    P(g, GEO.cyl, mix(c, '#000000', 0.25), [0, 0.12, 0], [0.03, 0.26, 0.03], { ol: 0.016 });
    for (const s of [-1, 1]) P(g, GEO.ball, c, [s * 0.15, 0.27, 0], [0.18, 0.05, 0.1], { r: [0, 0, s * -0.45], ol: 0.018 });
    sway(ctx, g, 0.18, 8);
  },
  leaf(ctx, o) {
    const g = topper(ctx, o, { tilt: 0.1 }), c = o.c || '#5cb848';
    P(g, GEO.cyl, '#7a5230', [0, 0.08, 0], [0.025, 0.18, 0.025], { ol: 0.014 });
    P(g, shapeG('leaf', 0.03, 0.008), c, [0.0, 0.16, 0], [0.42, 0.42, 1], { r: [0, -0.3, 0.5], ol: 0.018 });
    sway(ctx, g, 0.12, 5);
  },
  flower(ctx, o) {
    const T = o.side ? sideTop(ctx, o.side, 0.5) : ctx.T;
    const g = grp(ctx.model, [T.p.x, T.p.y - 0.02, T.p.z]); g.quaternion.setFromUnitVectors(UP, T.n);
    P(g, GEO.cyl, '#4f9a3a', [0, 0.08, 0], [0.025, 0.16, 0.025], { ol: 0.014 });
    const f = flower(g, o.c || '#ff8fb8', o.cc, (o.s || 1) * hatScale(ctx), [0, 0.18, 0.02]); f.rotation.x = -0.35;
    sway(ctx, g, 0.1, 4);
  },
  bow(ctx, o) {
    const s = o.side || 1, T = sideTop(ctx, s, 0.5, 0.05), c = o.c || '#ff5c8a';
    const g = grp(ctx.model, [T.p.x, T.p.y + 0.02, T.p.z]); g.quaternion.setFromUnitVectors(UP, T.n); g.rotateY(-s * 0.3);
    const k = hatScale(ctx) * (o.s || 1);
    for (const q of [-1, 1]) P(g, GEO.ball, c, [q * 0.14 * k, 0.04 * k, 0], [0.15 * k, 0.1 * k, 0.06 * k], { r: [0, 0, q * 0.35], ol: 0.018 });
    P(g, GEO.ball, mix(c, '#000000', 0.15), [0, 0.03 * k, 0.02], [0.055 * k, 0.055 * k, 0.05 * k], { ol: 0.016 });
    for (const q of [-1, 1]) P(g, GEO.ball, c, [q * 0.06 * k, -0.07 * k, 0.01], [0.035 * k, 0.09 * k, 0.03 * k], { r: [0, 0, q * 0.4], ol: 0.014 });
  },
  tophat(ctx, o) {
    const g = topper(ctx, o, { tilt: 0.15 }), k = hatScale(ctx) * (o.s || 1), c = o.c || '#2a2a35';
    P(g, GEO.cyl, c, [0, 0.015 * k, 0], [0.36 * k, 0.03 * k, 0.36 * k], { ol: 0.022 });
    P(g, GEO.cyl, c, [0, 0.2 * k, 0], [0.22 * k, 0.38 * k, 0.22 * k], { ol: 0.022 });
    P(g, GEO.cyl, o.band || '#d94a5a', [0, 0.07 * k, 0], [0.225 * k, 0.07 * k, 0.225 * k], {});
  },
  witch(ctx, o) {
    const g = topper(ctx, o, { tilt: 0.12 }), k = hatScale(ctx) * (o.s || 1), c = o.c || '#4a3a7a';
    P(g, GEO.cyl, c, [0, 0.015 * k, 0], [0.48 * k, 0.03 * k, 0.48 * k], { ol: 0.022 });
    P(g, GEO.cone, c, [0, 0.27 * k, 0], [0.27 * k, 0.5 * k, 0.27 * k], { ol: 0.022 });
    P(g, GEO.cone, c, [0.06 * k, 0.6 * k, 0], [0.11 * k, 0.24 * k, 0.11 * k], { r: [0, 0, -0.7], ol: 0.02 });
    P(g, GEO.cyl, o.band || '#f2c25a', [0, 0.07 * k, 0], [0.255 * k, 0.06 * k, 0.255 * k], {});
  },
  party(ctx, o) {
    const g = topper(ctx, o, { tilt: 0.2 }), k = hatScale(ctx) * (o.s || 1), c = o.c || '#5ac8fa';
    P(g, GEO.cone, c, [0, 0.22 * k, 0], [0.18 * k, 0.45 * k, 0.18 * k], { ol: 0.02 });
    P(g, GEO.ball, o.c2 || '#ffe14a', [0, 0.46 * k, 0], 0.06 * k, { ol: 0.016 });
    for (const [y, a] of [[0.1, 0.5], [0.22, 2.6], [0.3, 4.4]]) { const r = 0.18 * k * (1 - (y + 0.0) / 0.45) + 0.005; P(g, GEO.lo, o.c2 || '#ffe14a', [Math.sin(a) * r, y * k, Math.cos(a) * r], 0.028 * k, U); }
    sway(ctx, g, 0.08, 6);
  },
  beanie(ctx, o) {
    const g = topper(ctx, o, { tilt: 0.06, sink: 0.12 }), r = clamp(ctx.wT * 0.85, 0.22, 0.5), c = o.c || '#e85a5a';
    P(g, GEO.dome, c, [0, 0, 0], [r, r * 0.75, r], { ol: 0.022 });
    P(g, torusG(1, 0.14), o.c2 || '#ffffff', [0, 0.01, 0], [r * 0.98, r * 0.98, r * 0.98 * 0.9], { r: [PI / 2, 0, 0], ol: 0.02 });
    P(g, GEO.ball, o.c2 || '#ffffff', [0, r * 0.78, 0], r * 0.22, { ol: 0.018 });
  },
  chef(ctx, o) {
    const g = topper(ctx, o, { tilt: 0.08 }), k = hatScale(ctx);
    P(g, GEO.cyl, '#ffffff', [0, 0.08 * k, 0], [0.2 * k, 0.16 * k, 0.2 * k], { ol: 0.02 });
    for (const [x, z] of [[-0.12, 0], [0.12, 0], [0, 0.1], [0, -0.1], [0, 0]]) P(g, GEO.ball, '#ffffff', [x * k, 0.24 * k, z * k], 0.14 * k, { ol: 0.02 });
  },
  crown(ctx, o) {
    const g = topper(ctx, o, { tilt: 0.1 }), k = hatScale(ctx) * (o.s || 0.85), c = o.c || '#ffd23a';
    P(g, GEO.cyl, c, [0, 0.05 * k, 0], [0.22 * k, 0.1 * k, 0.22 * k], { ol: 0.02 });
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; P(g, GEO.cone5, c, [Math.sin(a) * 0.2 * k, 0.15 * k, Math.cos(a) * 0.2 * k], [0.06 * k, 0.12 * k, 0.06 * k], { ol: 0.016 }); }
    for (let i = 0; i < 3; i++) { const a = (i - 1) * 0.6; P(g, GEO.oct, ['#e8445a', '#4a8cff', '#3ac46a'][i], [Math.sin(a) * 0.222 * k, 0.05 * k, Math.cos(a) * 0.222 * k], 0.035 * k, U); }
  },
  halo(ctx, o) {
    const T = ctx.T, g = grp(ctx.model, [T.p.x, T.p.y + 0.22, T.p.z]), r = clamp(ctx.wT * 0.6, 0.16, 0.3);
    const h = P(g, torusG(1, 0.14), o.c || '#ffe36a', [0, 0, 0], [r, r, r], { unlit: true, r: [PI / 2 - 0.2, 0, 0], ol: 0.016 });
    ctx.anim.push((t) => { g.position.y = T.p.y + 0.22 + Math.sin(t * 2) * 0.03; });
  },
  horns(ctx, o) {
    const c = o.c || '#f4ead0', len = (o.len || 0.32) * hatScale(ctx);
    for (const s of [-1, 1]) {
      const T = sideTop(ctx, s, o.f || 0.55, 0);
      const g = grp(ctx.model, [T.p.x, T.p.y - 0.05, T.p.z]); g.rotation.y = s < 0 ? PI : 0;
      noodle(ctx, g, { len, r0: 0.075 * (o.w || 1), r1: 0.005, color: c, rings: 9, ol: 0.02 }).curl(PI / 2 - 0.3, o.curl != null ? o.curl : -1.2).pose();
    }
  },
  candle(ctx, o) {
    const g = topper(ctx, o, { tilt: 0.05 }), c = o.c || '#fff4e0';
    P(g, GEO.cyl, c, [0, 0.14, 0], [0.065, 0.3, 0.065], { ol: 0.018 });
    P(g, GEO.ball, c, [0.05, 0.22, 0.045], [0.025, 0.06, 0.025], {});
    P(g, GEO.cyl8, INK, [0, 0.31, 0], [0.008, 0.05, 0.008], U);
    const f = grp(g, [0, 0.38, 0]);
    P(f, shapeG('flame', 0.03, 0.006), '#ff9a2a', [0, 0, 0], [0.16, 0.16, 1], { unlit: true, ol: 0.012 });
    P(f, shapeG('flame', 0.03, 0.006), '#ffe25a', [0, -0.012, 0.02], [0.09, 0.09, 1], U);
    ctx.anim.push((t) => { f.scale.y = 1 + Math.sin(t * 13) * 0.12; f.rotation.z = Math.sin(t * 7) * 0.1; f.rotation.y = 0; });
  },
  candles(ctx, o) { for (const x of [-0.45, 0, 0.45]) ADD.candle(ctx, { ...o, x: x * ctx.wT, z: x === 0 ? -0.05 : 0.05, tilt: x * 0.4 }); },
  umbrella(ctx, o) {
    const T = ctx.T, g = grp(ctx.model, [T.p.x + 0.12, T.p.y - 0.1, T.p.z - 0.05]), c = o.c || '#ff6b8a', r = Math.max(0.55, ctx.Wmax * 0.95);
    g.rotation.z = -0.2;
    P(g, GEO.cyl, '#8a5a3a', [0, 0.3, 0], [0.02, 0.62, 0.02], { ol: 0.014 });
    P(g, GEO.cone8, c, [0, 0.68, 0], [r, 0.26, r], { ol: 0.024 });
    P(g, GEO.ball, o.c2 || '#ffffff', [0, 0.83, 0], 0.035, { ol: 0.012 });
    sway(ctx, g, 0.06, 2.5);
  },
  cherry(ctx, o) {
    const T = ctx.T, g = grp(ctx.model, [T.p.x, T.p.y - 0.02, T.p.z]), k = hatScale(ctx);
    for (const s of [-1, 1]) {
      P(g, GEO.ball, o.c || '#e8263e', [s * 0.11 * k, 0.07 * k, 0.03], 0.1 * k, { ol: 0.018 });
      P(g, GEO.lo, '#ffffff', [s * 0.11 * k - 0.03 * k, 0.11 * k, 0.03 + 0.08 * k], 0.022 * k, U);
      const st = grp(g, [s * 0.11 * k, 0.15 * k, 0.03]); st.rotation.z = -s * 0.45;
      P(st, GEO.cyl, '#5a8a2a', [0, 0.13 * k, 0], [0.012, 0.26 * k, 0.012], { ol: 0.01 });
    }
    P(g, shapeG('leaf', 0.02, 0.006), '#5cb848', [0, 0.36 * k, 0.03], [0.22 * k, 0.22 * k, 1], { r: [0, 0, 0.4], ol: 0.014 });
  },
  headphones(ctx, o) {
    const y = ctx.ey + 0.04, w = ctx.wAt(y), c = o.c || '#ff7ab0', top = ctx.T.p.y + 0.06;
    const g = grp(ctx.model, [0, y, 0]);
    P(g, torusG(1, 0.05, PI), o.c2 || '#3a3a48', [0, 0, 0], [w + 0.06, (top - y), 1.3], { ol: 0.016 });
    for (const s of [-1, 1]) {
      P(g, GEO.cyl, c, [s * (w + 0.04), 0, 0], [0.16, 0.12, 0.16], { r: [0, 0, PI / 2], ol: 0.02 });
      P(g, GEO.cyl, o.c2 || '#3a3a48', [s * (w + 0.105), 0, 0], [0.1, 0.02, 0.1], { r: [0, 0, PI / 2] });
    }
  },
  catears(ctx, o) {
    const c = o.c || ctx.R.c, k = hatScale(ctx);
    for (const s of [-1, 1]) {
      const T = sideTop(ctx, s, 0.58), g = grp(ctx.model, [T.p.x, T.p.y - 0.03, T.p.z]); g.quaternion.setFromUnitVectors(UP, T.n);
      P(g, GEO.cone, c, [0, 0.1 * k, 0], [0.13 * k, 0.24 * k, 0.07 * k], { ol: 0.02 });
      P(g, GEO.cone, o.c2 || '#ffb3c8', [0, 0.085 * k, 0.04 * k], [0.07 * k, 0.15 * k, 0.03 * k], {});
      sway(ctx, g, 0.08, 5, s);
    }
  },
  bunnyears(ctx, o) {
    const c = o.c || ctx.R.c, k = hatScale(ctx);
    for (const s of [-1, 1]) {
      const T = sideTop(ctx, s, 0.42), g = grp(ctx.model, [T.p.x, T.p.y - 0.04, T.p.z]); g.rotation.z = -s * 0.22;
      const e = grp(g); if (o.flop && s > 0) e.rotation.z = -1.2;
      P(e, GEO.ball, c, [0, 0.3 * k, 0], [0.09 * k, 0.32 * k, 0.05 * k], { ol: 0.02 });
      P(e, GEO.ball, o.c2 || '#ffb3c8', [0, 0.3 * k, 0.03 * k], [0.05 * k, 0.24 * k, 0.025 * k], {});
      sway(ctx, g, 0.1, 6, s);
    }
  },
  dogears(ctx, o) {
    const c = o.c || mix(ctx.R.c, '#000000', 0.25), k = hatScale(ctx);
    for (const s of [-1, 1]) {
      const y = ctx.T.p.y - ctx.bodyH * 0.2, w = ctx.wAt(y), g = grp(ctx.model, [s * (w + 0.01), y, 0.04]);
      const e = grp(g); P(e, GEO.ball, c, [s * 0.04, -0.12, 0], [0.1, 0.22, 0.065], { r: [0, 0, s * 0.25], ol: 0.02 });
      ctx.anim.push((t, mv, h) => { e.rotation.z = s * (Math.sin(t * 6) * 0.08 + h * 0.5); });
    }
  },
  bearears(ctx, o) {
    const c = o.c || ctx.R.c, k = hatScale(ctx);
    for (const s of [-1, 1]) {
      const T = sideTop(ctx, s, 0.62), g = grp(ctx.model, [T.p.x, T.p.y - 0.03, T.p.z]); g.quaternion.setFromUnitVectors(UP, T.n);
      P(g, GEO.ball, c, [0, 0.04 * k, 0], [0.12 * k, 0.11 * k, 0.07 * k], { ol: 0.02 });
      P(g, GEO.ball, o.c2 || '#ffcbb0', [0, 0.04 * k, 0.04 * k], [0.065 * k, 0.06 * k, 0.04 * k], {});
    }
  },
  antenna(ctx, o) {
    const n = o.n || 1, c = o.c || '#ffe14a';
    for (let i = 0; i < n; i++) {
      const x = n === 1 ? 0 : (i ? 1 : -1) * ctx.wT * 0.3, T = ctx.topAt(x, 0), g = grp(ctx.model, [T.p.x, T.p.y - 0.03, T.p.z]);
      g.rotation.z = n === 1 ? 0.1 : (i ? -0.35 : 0.35);
      P(g, GEO.cyl, '#3a3a48', [0, 0.14, 0], [0.014, 0.28, 0.014], { ol: 0.01 });
      P(g, GEO.ball, c, [0, 0.3, 0], 0.055, { ol: 0.016, unlit: !!o.glow });
      sway(ctx, g, 0.2, 7, i);
    }
  },
  propeller(ctx, o) {
    const g = topper(ctx, o, { tilt: 0.05, sink: 0.06 }), r = clamp(ctx.wT * 0.5, 0.14, 0.28);
    P(g, GEO.dome, o.c || '#ff5a5a', [0, 0, 0], [r, r * 0.7, r], { ol: 0.02 });
    P(g, GEO.cyl, '#3a3a48', [0, r * 0.8, 0], [0.015, 0.14, 0.015], {});
    const pr = grp(g, [0, r * 0.7 + 0.08, 0]);
    for (const s of [-1, 1]) P(pr, GEO.ball, o.c2 || '#ffe14a', [s * 0.13, 0, 0], [0.13, 0.015, 0.045], { ol: 0.014, r: [s * 0.3, 0, 0] });
    ctx.anim.push((t, mv) => { pr.rotation.y = t * (mv ? 18 : 5); });
  },
  mushroom(ctx, o) {
    const g = topper(ctx, o, { tilt: 0.15 }), k = hatScale(ctx) * (o.s || 1);
    P(g, GEO.cyl, '#f3ead6', [0, 0.08 * k, 0], [0.07 * k, 0.18 * k, 0.07 * k], { ol: 0.016 });
    P(g, GEO.dome, o.c || '#e8443a', [0, 0.15 * k, 0], [0.22 * k, 0.16 * k, 0.22 * k], { ol: 0.02 });
    for (const [a, h] of [[0.4, 0.5], [2.3, 0.6], [4.2, 0.45], [0, 0.95]]) { const rr = Math.sqrt(1 - h * h); P(g, GEO.lo, '#ffffff', [Math.cos(a) * rr * 0.21 * k, 0.15 * k + h * 0.16 * k, Math.sin(a) * rr * 0.21 * k], 0.035 * k, U); }
  },
  glasses(ctx, o) {
    const c = o.c || '#3a3a48';
    for (const s of [-1, 1]) { const g = anchor(ctx, s * ctx.ex, ctx.ey, { lift: ctx.er * 0.6 + 0.02, curv: false }); P(g, torusG(1, 0.1), c, [0, 0, 0], ctx.er * 1.45, {}); if (o.tint) P(g, GEO.cyl, o.tint, [0, 0, -0.005], [ctx.er * 1.4, 0.005, ctx.er * 1.4], { unlit: true, r: [PI / 2, 0, 0] }); }
    const b = anchor(ctx, 0, ctx.ey + ctx.er * 0.2, { lift: ctx.er * 0.6 + 0.02, curv: false }); P(b, GEO.cyl, c, [0, 0, 0], [0.012, Math.max(0.02, ctx.ex * 2 - ctx.er * 2.9), 0.012], { r: [0, 0, PI / 2] });
  },
  shell(ctx, o) {
    const H = ctx.bodyH, g = grp(ctx.model, [0, ctx.base + H * 0.6, -ctx.Wmax * 0.45]), c = o.c || '#e0a060', r = H * 0.42;
    P(g, GEO.ball, c, [0, 0, 0], [r * 0.7, r, r], { ol: 0.026 });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const rr = r * (0.75 - i * 0.22); P(g, torusG(1, 0.08), o.c2 || '#a0603a', [s * r * (0.6 + i * 0.03), -r * 0.08 * i, r * 0.05 * i], rr, { r: [0, PI / 2, 0] }); }
  },
  strawberry(ctx, o) {
    const g = topper(ctx, o, { tilt: 0.05, sink: 0.04 }), k = clamp(ctx.wT * 0.9, 0.25, 0.5);
    P(g, shapeG('leaves5', 0.03, 0.008), '#4fae3e', [0, 0.01, 0], [k, k, 1], { r: [-PI / 2, 0, 0], ol: 0.018 });
    P(g, GEO.cyl, '#3f8a2e', [0, 0.08, 0], [0.025, 0.16, 0.025], { ol: 0.012 });
  },
  stem(ctx, o) {
    const g = topper(ctx, o, { tilt: 0.15 });
    P(g, GEO.cyl, '#7a5230', [0, 0.08, 0], [0.03, 0.18, 0.03], { ol: 0.014, r: [0, 0, -0.2] });
    P(g, shapeG('leaf', 0.03, 0.008), o.c || '#5cb848', [0.02, 0.14, 0], [0.3, 0.3, 1], { r: [0, 0.4, 0.3], ol: 0.016 });
  },
  balloon(ctx, o) {
    const g = grp(ctx.model, [ctx.Wmax * 0.55, ctx.base + ctx.bodyH * 0.5, 0.1]), c = o.c || '#ff5a7a';
    const st = grp(g); P(st, GEO.cyl, '#ffffff', [0, 0.45, 0], [0.006, 0.9, 0.006], {});
    const b = P(st, GEO.ball, c, [0, 1.05, 0], [0.2, 0.24, 0.2], { ol: 0.022 });
    P(st, GEO.cone, c, [0, 0.8, 0], [0.04, 0.05, 0.04], {});
    P(st, GEO.lo, '#ffffff', [-0.07, 1.13, 0.14], [0.04, 0.06, 0.03], U);
    st.rotation.z = -0.25; sway(ctx, st, 0.1, 1.8);
  },
  nightcap(ctx, o) {
    const g = topper(ctx, o, { tilt: 0.1, sink: 0.1 }), r = clamp(Math.max(ctx.wT, 0.36) * 0.85, 0.28, 0.45), c = o.c || '#6a7cff';
    P(g, GEO.dome, c, [0, 0, 0], [r, r * 0.5, r], { ol: 0.02 });
    P(g, torusG(1, 0.12), '#ffffff', [0, 0.01, 0], [r, r, r * 0.9], { r: [PI / 2, 0, 0], ol: 0.018 });
    const tip = grp(g, [0, r * 0.4, 0]); tip.rotation.z = -1.0;
    P(tip, GEO.cone, c, [0, r * 0.45, 0], [r * 0.55, r * 1.0, r * 0.55], { ol: 0.02 });
    P(tip, GEO.ball, o.c2 || '#ffe14a', [0, r * 0.98, 0], r * 0.16, { ol: 0.016 });
    sway(ctx, tip, 0.15, 3);
  },
  flowercrown(ctx, o) {
    const cols = o.cols || ['#ff8fb8', '#ffe14a', '#a98cff', '#ffffff', '#ff9a5a'];
    const n = 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + 0.3, x = Math.sin(a) * ctx.wT * 0.62, z = Math.cos(a) * ctx.wT * 0.55, T = ctx.topAt(x, z);
      const g = grp(ctx.model, [T.p.x, T.p.y + 0.01, T.p.z]); g.quaternion.setFromUnitVectors(ZZ, T.n);
      flower(g, cols[i % cols.length], '#ffd84a', 0.8);
    }
  },
  mini(ctx, o) {
    const g = topper(ctx, o, { tilt: 0.1, sink: 0.02 }), c = o.c || mix(ctx.R.c, '#ffffff', 0.3);
    P(g, GEO.ball, c, [0, 0.09, 0], [0.16, 0.12, 0.14], { ol: 0.02 });
    for (const s of [-1, 1]) P(g, GEO.lo, INK, [s * 0.05, 0.11, 0.13], [0.018, 0.024, 0.01], U);
    ctx.anim.push((t) => { g.position.y = ctx.T.p.y - 0.02 + Math.abs(Math.sin(t * 4)) * 0.05; });
  },
  gum(ctx, o) {
    if (!ctx.mouth) return;
    const g = grp(ctx.mouth, [0, -0.01, 0.02]), b = P(g, GEO.ball, o.c || '#ff8fc8', [0, 0, 0.1], 0.1, { ol: 0.018 });
    P(b, GEO.lo, '#ffffff', [-0.35, 0.4, 0.7], 0.2, U);
    ctx.anim.push((t) => { const ph = (t * 0.35) % 1, s = 0.04 + ph * ph * 0.18; b.scale.setScalar(s); b.position.z = s * 0.9; });
  },
  strawhat(ctx, o) {
    const g = topper(ctx, o, { tilt: 0.1, sink: 0.05 }), k = hatScale(ctx);
    P(g, GEO.cyl, o.c || '#f0d07a', [0, 0.01, 0], [0.55 * k, 0.025, 0.55 * k], { ol: 0.02 });
    P(g, GEO.dome, o.c || '#f0d07a', [0, 0.01, 0], [0.26 * k, 0.22 * k, 0.26 * k], { ol: 0.02 });
    P(g, GEO.cyl, o.band || '#e8445a', [0, 0.05 * k, 0], [0.262 * k, 0.05 * k, 0.262 * k], {});
  },
  beret(ctx, o) {
    const g = topper(ctx, o, { tilt: 0.3, sink: 0.02 }), k = hatScale(ctx);
    P(g, GEO.ball, o.c || '#d94a5a', [0.04, 0.03, 0], [0.32 * k, 0.08 * k, 0.3 * k], { ol: 0.02 });
    P(g, GEO.cyl, o.c || '#d94a5a', [0.04, 0.11 * k, 0], [0.015, 0.06, 0.015], {});
  },
  leafhat(ctx, o) {
    const g = topper(ctx, o, { tilt: 0.2, sink: 0.0 }), k = Math.max(0.6, ctx.wT * 1.6);
    P(g, shapeG('leaf', 0.03, 0.008), o.c || '#4fae3e', [-0.5 * k, 0.04, 0], [k, k * 1.2, 1], { r: [-PI / 2 + 0.15, 0, 0], ol: 0.02 });
    sway(ctx, g, 0.05, 2);
  },
  wings(ctx, o) {
    const bat = o.bat, c = o.c || (bat ? '#3a2a48' : '#ffffff'), y = ctx.base + ctx.bodyH * 0.55, w = ctx.wAt(y);
    const k = (o.s || 1) * clamp(ctx.bodyH * 0.6, 0.45, 0.8);
    const ws = [-1, 1].map((s) => {
      const g = grp(ctx.model, [s * w * 0.7, y, -ctx.Wmax * 0.35]); g.rotation.y = s * 0.5;
      P(g, shapeG(bat ? 'bat' : 'wing', 0.04, 0.01), c, [0, 0, 0], [s * k, k, 1], { ol: 0.02 });
      return [g, s];
    });
    ctx.anim.push((t, mv) => { for (const [g, s] of ws) g.rotation.y = s * (0.5 + Math.sin(t * (mv ? 12 : 4)) * 0.35); });
  },
  whiskers(ctx) {
    for (const s of [-1, 1]) { const g = anchor(ctx, s * (ctx.ex + ctx.er * 0.6), ctx.my + 0.02, { lift: 0.004 }); for (const a of [-0.2, 0, 0.2]) mark(g, strip(rot2([[0, 0], [s * ctx.er * 2.2, 0]], a * s), 0.014), INK); }
  },
  nose(ctx, o) { const g = anchor(ctx, 0, (ctx.ey + ctx.my) / 2, { lift: 0 }); P(g, GEO.ball, o.c || '#ff8fa8', [0, 0, 0], [ctx.er * 0.55, ctx.er * 0.42, ctx.er * 0.4], { ol: 0.014 }); },
  snout(ctx, o) {
    const g = anchor(ctx, 0, (ctx.ey + ctx.my) / 2 - 0.02, { lift: 0 }), c = o.c || '#ffa8b8', r = ctx.er * 1.1;
    P(g, GEO.cyl, c, [0, 0, r * 0.2], [r, r * 0.5, r * 0.75], { r: [PI / 2, 0, 0], ol: 0.016 });
    for (const s of [-1, 1]) P(g, GEO.lo, '#8a3a4a', [s * r * 0.35, 0, r * 0.47], [r * 0.15, r * 0.24, 0.02], U);
  },
  mustache(ctx, o) { const g = anchor(ctx, 0, ctx.my + ctx.mw * 0.5, { lift: 0.01 }); P(g, shapeG('mustache', 0.03, 0.006), o.c || '#3a2a20', [0, 0, 0.01], [ctx.mw * 1.6, ctx.mw * 1.6, 1], { ol: 0.012 }); },
  bandaid(ctx) {
    const g = anchor(ctx, ctx.wE * 0.55, ctx.ey + ctx.er * 2, { lift: 0.004, roll: 0.5 });
    mark(g, [[-0.11, -0.04], [0.11, -0.04], [0.11, 0.04], [-0.11, 0.04]], '#f4c99a', { ink: 0.01 });
    mark(g, [[-0.035, -0.035], [0.035, -0.035], [0.035, 0.035], [-0.035, 0.035]], '#e8a878', { lift: 0.012 });
  },
  tears(ctx, o) {
    const ds = [-1, 1].map((s) => { const g = grp(ctx.model); const h = ctx.hit(s * ctx.ex, ctx.ey - ctx.er * 1.2); g.position.copy(h.p).addScaledVector(h.n, 0.03); P(g, GEO.ball, o.c || '#8fd8ff', [0, 0, 0], [0.03, 0.045, 0.03], { ol: 0.01 }); return [g, g.position.y, s]; });
    ctx.anim.push((t) => { for (const [g, y, s] of ds) { const ph = (t * 0.8 + (s > 0 ? 0.5 : 0)) % 1; g.position.y = y - ph * 0.25; g.scale.setScalar(ph < 0.85 ? 1 : (1 - ph) / 0.15); } });
  },
  eyepatch(ctx, o) {
    const g = anchor(ctx, -ctx.ex, ctx.ey, { lift: ctx.er * 0.55 + 0.01 });
    mark(g, ell(ctx.er * 1.35, ctx.er * 1.2, 0, 0, 28), o.c || '#1a1a22', { ink: 0.012 });
    const s = anchor(ctx, 0, ctx.ey + ctx.er * 0.9, { lift: 0.006 });
    mark(s, strip([[-ctx.wE * 0.95, -ctx.er * 0.2], [0, ctx.er * 0.6], [ctx.wE * 0.95, ctx.er * 1.4]], 0.03), o.c || '#1a1a22');
  },
  freckles(ctx, o) { for (const s of [-1, 1]) { const g = anchor(ctx, s * (ctx.ex + ctx.er * 0.3), ctx.ey - ctx.er * 1.3, { lift: 0.004 }); for (const [x, y] of [[-0.03, 0.01], [0.02, 0.025], [0.035, -0.02], [-0.01, -0.025]]) mark(g, ell(0.011, 0.011, x, y, 10), o.c || '#b06a4a'); } },
  feet(ctx, o) {
    const c = o.c || mix(ctx.R.c, '#000000', 0.12), fs = [-1, 1].map((s) => { const f = P(ctx.model, GEO.ball, c, [s * ctx.Wmax * 0.4, ctx.base + 0.04, ctx.Wmax * 0.55], [0.14, 0.07, 0.17], { ol: 0.02 }); return [f, s]; });
    ctx.anim.push((t, mv) => { for (const [f, s] of fs) f.position.y = ctx.base + 0.04 + (mv ? Math.max(0, Math.sin(t * 8 + (s > 0 ? PI : 0))) * 0.06 : 0); });
  },
  arms(ctx, o) {
    const y = ctx.base + ctx.bodyH * 0.38, w = ctx.wAt(y), c = o.c || ctx.R.c;
    const as = [-1, 1].map((s) => { const g = grp(ctx.model, [s * (w - 0.04), y, 0.05]); P(g, GEO.ball, c, [s * 0.07, 0, 0], [0.11, 0.075, 0.08], { ol: 0.02 }); return [g, s]; });
    ctx.anim.push((t, mv) => { for (const [g, s] of as) g.rotation.z = s * (0.3 + Math.sin(t * (mv ? 9 : 2.5) + s) * 0.35); });
  },
  scarf(ctx, o) {
    const y = ctx.base + ctx.bodyH * 0.28, w = ctx.wAt(y), c = o.c || '#e8445a';
    P(ctx.model, torusG(1, 0.1), c, [0, y, 0], [w * 1.0, ctx.Wmax * 0.0 + w * 0.92, w * 1.0], { r: [PI / 2, 0, 0], ol: 0.02 });
    const tail = grp(ctx.model, [w * 0.45, y - 0.02, w * 0.75]); P(tail, GEO.box, c, [0, -0.1, 0], [0.12, 0.22, 0.04], { ol: 0.016, r: [0.2, 0, 0.15] });
  },
  lantern(ctx, o) {
    const y = ctx.base + ctx.bodyH * 0.35, w = ctx.wAt(y), g = grp(ctx.model, [w + 0.12, y, 0.15]);
    P(g, GEO.cyl, '#3a3a48', [0, 0.28, 0], [0.008, 0.16, 0.008], {});
    const lp = grp(g, [0, 0.12, 0]);
    P(lp, GEO.cyl, '#3a3a48', [0, 0.1, 0], [0.09, 0.03, 0.09], { ol: 0.014 });
    P(lp, GEO.cyl, '#3a3a48', [0, -0.1, 0], [0.09, 0.03, 0.09], { ol: 0.014 });
    P(lp, GEO.cyl8, o.c || '#ffd24a', [0, 0, 0], [0.075, 0.18, 0.075], U);
    sway(ctx, lp, 0.15, 3);
  },
  snowcap(ctx, o) {
    const n = 7;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, rr = i === 0 ? 0 : ctx.wT * 0.45, T = ctx.topAt(Math.sin(a) * rr, Math.cos(a) * rr); P(ctx.model, GEO.ball, '#ffffff', [T.p.x, T.p.y - 0.02, T.p.z], [0.16, 0.08, 0.16], { ol: 0.02 }); }
  },
  goggles(ctx, o) {
    const y = ctx.ey + ctx.er * 2.6;
    for (const s of [-1, 1]) { const g = anchor(ctx, s * ctx.ex, y, { lift: 0.03, curv: false }); P(g, GEO.cyl, o.c || '#5a4a3a', [0, 0, 0], [ctx.er * 1.25, 0.06, ctx.er * 1.25], { r: [PI / 2, 0, 0], ol: 0.016 }); P(g, GEO.cyl, '#9fe0ff', [0, 0, 0.032], [ctx.er, 0.005, ctx.er], { unlit: true, r: [PI / 2, 0, 0] }); }
  },
  tail(ctx, o) {
    const g = grp(ctx.model, [0, ctx.base + 0.15, -ctx.Wmax * 0.6]); g.rotation.y = PI / 2;
    const nd = noodle(ctx, g, { len: o.len || 0.45, r0: 0.06, r1: 0.02, color: o.c || ctx.R.c, rings: 10 });
    ctx.anim.push((t, mv) => { nd.curl(0.4, 1.6, mv ? 1.2 : 0.5, t, 5, 0).pose(); });
  },
  // ---- scary ----
  drips(ctx, o) {
    const n = o.n || 5, c = o.c || mix(ctx.R.c, '#000000', 0.08), rnd = rng(ctx.R._seed + 5), H = ctx.bodyH;
    for (let i = 0; i < n; i++) {
      const a = -1.5 + (i / Math.max(1, n - 1)) * 3.0 + (rnd() - 0.5) * 0.3, y = ctx.base + H * (0.22 + rnd() * 0.3);
      const h = ctx.hit(0, y, a);
      const g = grp(ctx.model, [h.p.x, h.p.y, h.p.z]);
      const L = 0.07 + rnd() * 0.08;
      const d = P(g, GEO.ball, c, [0, -L * 0.5, 0], [0.038, L, 0.038], { ol: 0.016 });
      const b = P(g, GEO.ball, c, [0, -L * 1.4, 0], [0.05, 0.06, 0.05], { ol: 0.014 });
      const ph = rnd();
      ctx.anim.push((t) => { const p = (t * 0.45 + ph) % 1, s = 1 + p * 0.5; d.scale.y = L * s; d.position.y = -L * 0.5 * s; b.position.y = -L * 1.4 * s - (p > 0.7 ? (p - 0.7) * 1.4 : 0); b.visible = b.position.y + g.position.y > 0.02; });
    }
  },
  puddle(ctx, o) {
    const c = o.c || mix(ctx.R.c, '#000000', 0.15), r = ctx.Wmax * (o.r || 1.35);
    const m = P(ctx.root, GEO.ball, c, [0, 0, 0.05], [r, 0.035, r * 0.9], { ol: 0.02 });
    ctx.anim.push((t) => { m.scale.x = r * (1 + Math.sin(t * 1.2) * 0.04); });
  },
  eyeballs(ctx, o) {
    const pts = spread(ctx, o.n || 6, { yMin: -0.1, face: false });
    pts.forEach((h, i) => {
      if (h.miss) return;
      const r = 0.06 + ((i * 37) % 5) * 0.012, g = stick(ctx, h, { lift: 0 });
      const ball = grp(g);
      const w = P(ball, GEO.ball, '#f4efe0', [0, 0, 0], r, { ol: 0.014 });
      P(ball, GEO.lo, o.c || '#d83a3a', [0, 0, r * 0.82], [r * 0.5, r * 0.5, r * 0.25], U);
      P(ball, GEO.lo, INK, [0, 0, r * 0.95], [r * 0.24, r * 0.24, r * 0.1], U);
      ctx.anim.push((t) => { const k = Math.floor(t * 0.8 + i * 0.37); ball.rotation.y = (hash01(k + i) - 0.5) * 1.4; ball.rotation.x = (hash01(k * 1.7 + i) - 0.5) * 1.0; });
    });
  },
  mouths(ctx, o) {
    const pts = spread(ctx, o.n || 3, { yMin: -0.1 }), rnd = rng(ctx.R._seed + 9);
    pts.forEach((h, i) => {
      if (h.miss) return;
      const g = stick(ctx, h, { lift: 0.004, roll: (rnd() - 0.5) * 0.6 }), w = 0.07 + rnd() * 0.05;
      g.userData.k = { kx: 0.7, ky: 0.7 };
      mark(g, ell(w, w * 0.5, 0, 0, 24), '#2a0a12', { ink: 0.018 });
      mark(g, sc2(teethRow(w * 0.9, w * 0.4, 5, true), 1, 1, 0, w * 0.42), '#f4efdf', { lift: 0.012 });
      mark(g, sc2(teethRow(w * 0.8, w * 0.35, 4, false), 1, 1, 0, -w * 0.42), '#f4efdf', { lift: 0.012 });
      ctx.anim.push((t) => { g.scale.y = 1 + 0.35 * Math.max(0, Math.sin(t * 2.3 + i * 1.7)); });
    });
  },
  tentacles(ctx, o) {
    const n = o.n || 4, c = o.c || ctx.R.c, rnd = rng(ctx.R._seed + 17), len = o.len || 0.7;
    for (let i = 0; i < n; i++) {
      const a = (o.back ? PI * 0.6 : PI * 0.25) + (i / n) * (o.back ? PI * 0.8 : PI * 1.5) + (rnd() - 0.5) * 0.3;
      const ang = o.back ? a + PI / 2 : a + PI * 0.25 + 0.0;
      const ry = o.back ? ang : 0.85 + (i / Math.max(1, n - 1)) * (TAU - 1.7);
      const h = ctx.hit(0, ctx.base + 0.12, ry, true);
      const g = grp(ctx.model, [h.p.x * 0.9, ctx.base + 0.1, h.p.z * 0.9]); g.rotation.y = ry - PI / 2;
      const nd = noodle(ctx, g, { len: len * (0.8 + rnd() * 0.4), r0: o.r || 0.08, r1: 0.015, color: c, rings: 14, ol: 0.02 });
      const ph = rnd() * 6, cu = o.up ? 3.2 : o.down ? 0.5 : 2.2, h0 = o.up ? 0.6 : o.down ? -1.35 : -0.12;
      ctx.anim.push((t, mv) => { nd.curl(h0, cu, mv ? 1.6 : 0.8, t, mv ? 3.5 : 1.8, ph).pose(); });
      nd.curl(h0, cu).pose();
    }
  },
  legs(ctx, o) {
    const n = o.n || 8, c = o.c || mix(ctx.R.c, '#000000', 0.25), y = ctx.base + ctx.bodyH * 0.35;
    for (let i = 0; i < n; i++) {
      const s = i < n / 2 ? -1 : 1, k = i % (n / 2), ry = s * (PI / 2) + (k - (n / 4 - 0.5)) * 0.42 * -s;
      const h = ctx.hit(0, y, ry, true), g = grp(ctx.model, [h.p.x * 0.92, y, h.p.z * 0.92]); g.rotation.y = ry - PI / 2;
      const nd = noodle(ctx, g, { len: o.len || 0.62, r0: 0.04, r1: 0.016, color: c, rings: 10, ol: 0.016 });
      const ph = k * 1.3 + (s > 0 ? PI : 0);
      ctx.anim.push((t, mv) => { nd.curl(1.0, -3.4, mv ? 0.9 : 0.25, t, mv ? 7 : 2, ph).pose(); });
    }
  },
  spikes(ctx, o) {
    const pts = spread(ctx, o.n || 10, { yMin: o.yMin != null ? o.yMin : 0.0 }), c = o.c || mix(ctx.R.c, '#000000', 0.2);
    for (const h of pts) { if (h.miss) continue; const g = stick(ctx, h, { lift: -0.02, up: true }); P(g, o.round ? GEO.cone8 : GEO.cone, c, [0, (o.len || 0.24) / 2, 0], [o.w || 0.075, o.len || 0.24, o.w || 0.075], { ol: 0.016 }); }
  },
  crystals(ctx, o) {
    const pts = spread(ctx, o.n || 6, { yMin: 0.2 }), rnd = rng(ctx.R._seed + 21), cols = [].concat(o.c || '#9fe8ff');
    pts.forEach((h, i) => {
      if (h.miss) return;
      const g = stick(ctx, h, { lift: -0.03, up: true }); g.rotateX((rnd() - 0.5) * 0.5); g.rotateZ((rnd() - 0.5) * 0.5);
      const L = 0.16 + rnd() * 0.16, c = cols[i % cols.length];
      P(g, GEO.cone6, c, [0, L * 0.45, 0], [0.06, L, 0.06], { ol: 0.016, unlit: !!o.glow });
    });
  },
  sprinkles(ctx, o) {
    const pts = spread(ctx, o.n || 16, { yMin: o.yMin != null ? o.yMin : 0.35, face: true, jitter: 1 }), cols = o.cols || ['#ff5a7a', '#ffe14a', '#5ac8fa', '#7ad86a', '#ffffff', '#b38cff'], rnd = rng(ctx.R._seed + 23);
    pts.forEach((h, i) => { if (h.miss) return; const g = stick(ctx, h, { lift: 0.008, roll: rnd() * PI }); P(g, GEO.cap, cols[i % cols.length], [0, 0, 0], [0.032, 0.03, 0.032], { r: [0, 0, PI / 2] }); });
  },
  dots(ctx, o) {
    const pts = spread(ctx, o.n || 10, { yMin: o.yMin != null ? o.yMin : -0.2, face: !!o.face }), c = o.c || '#ffffff', rnd = rng(ctx.R._seed + 29);
    pts.forEach((h) => { if (h.miss) return; const g = stick(ctx, h, { lift: 0.002 }); const r = (o.r || 0.06) * (0.7 + rnd() * 0.6); P(g, GEO.lo, c, [0, 0, 0], [r, r, 0.02], { unlit: !!o.unlit }); });
  },
  starspots(ctx, o) {
    const pts = spread(ctx, o.n || 10, { yMin: -0.2, face: false }), rnd = rng(ctx.R._seed + 31);
    pts.forEach((h, i) => { if (h.miss) return; const g = stick(ctx, h, { lift: 0.006, roll: rnd() }); g.userData.k = { kx: 0.6, ky: 0.6 }; mark(g, sc2(i % 3 ? SHP.star : SHP.spark, 0.035 + rnd() * 0.03), o.c || '#fff6a0'); });
  },
  heartspots(ctx, o) {
    const pts = spread(ctx, o.n || 7, { yMin: -0.2 }), rnd = rng(ctx.R._seed + 33);
    pts.forEach((h) => { if (h.miss) return; const g = stick(ctx, h, { lift: 0.006, roll: (rnd() - 0.5) * 0.8 }); g.userData.k = { kx: 0.6, ky: 0.6 }; mark(g, sc2(SHP.heart, 0.05 + rnd() * 0.03), o.c || '#ff6a9a'); });
  },
  seeds(ctx, o) {
    const pts = spread(ctx, o.n || 18, { yMin: -0.3, face: false, jitter: 0.6 });
    pts.forEach((h) => { if (h.miss) return; const g = stick(ctx, h, { lift: 0.004 }); P(g, GEO.lo, o.c || '#ffe08a', [0, 0, 0], [0.018, 0.03, 0.012], U); });
  },
  moss(ctx, o) {
    const pts = spread(ctx, o.n || 9, { yMin: 0.3, face: true, jitter: 1 }), rnd = rng(ctx.R._seed + 37);
    pts.forEach((h, i) => { if (h.miss) return; const g = stick(ctx, h, { lift: -0.02 }); const r = 0.07 + rnd() * 0.06; P(g, GEO.ball, i % 2 ? (o.c || '#5a9a3a') : mix(o.c || '#5a9a3a', '#c8ff7a', 0.3), [0, 0, 0], [r * 1.3, r * 1.3, r * 0.7], { ol: 0.016 }); });
  },
  warts(ctx, o) {
    const pts = spread(ctx, o.n || 9, { yMin: -0.2, face: false, jitter: 0.8 }), rnd = rng(ctx.R._seed + 41);
    pts.forEach((h) => { if (h.miss) return; const g = stick(ctx, h, { lift: -0.01 }); const r = 0.035 + rnd() * 0.04; P(g, GEO.ball, o.c || mix(ctx.R.c, '#000000', 0.2), [0, 0, 0], [r, r, r * 0.8], { ol: 0.012 }); });
  },
  bubblesin(ctx, o) { INSIDE.bubbles(ctx, o); },
  worms(ctx, o) {
    const pts = spread(ctx, o.n || 4, { yMin: 0.1, face: false }), rnd = rng(ctx.R._seed + 43);
    pts.forEach((h, i) => {
      if (h.miss) return;
      const g = grp(ctx.model, [h.p.x, h.p.y, h.p.z]); g.quaternion.setFromUnitVectors(new V3(1, 0, 0), h.n); g.rotateX(rnd() * PI);
      const nd = noodle(ctx, g, { len: 0.18 + rnd() * 0.1, r0: 0.026, r1: 0.02, color: o.c || '#e88a9a', rings: 8, ol: 0.012 });
      const ph = rnd() * 6;
      ctx.anim.push((t) => { nd.curl(0, 0.5, 3, t, 6, ph).pose(); });
    });
  },
  stitches(ctx, o) {
    const n = 9, H = ctx.bodyH, pts = [];
    for (let i = 0; i < n; i++) { const f = i / (n - 1); pts.push(ctx.hit(-ctx.Wmax * 0.9 + f * ctx.Wmax * 1.2, ctx.base + H * (0.95 - f * 0.55), -0.9 + f * 0.4 + (o.ry || 0), true)); }
    const c = o.c || '#2a1a1a';
    for (let i = 0; i < n - 1; i++) {
      const a = pts[i], b = pts[i + 1]; if (a.miss || b.miss) continue;
      const mid = a.p.clone().add(b.p).multiplyScalar(0.5), dir = b.p.clone().sub(a.p), L = dir.length(), nn = a.n.clone().add(b.n).normalize();
      const g = grp(ctx.model, [mid.x, mid.y, mid.z]); g.quaternion.setFromUnitVectors(new V3(1, 0, 0), dir.normalize());
      P(g, GEO.cyl8, c, [0, 0, 0], [L * 0.5, 0.015, 0.015], { unlit: true, r: [0, 0, PI / 2] });
      const tk = grp(ctx.model, [mid.x + nn.x * 0.005, mid.y + nn.y * 0.005, mid.z + nn.z * 0.005]); tk.quaternion.setFromUnitVectors(UP, nn); tk.rotateY(0);
      const side = new V3().crossVectors(dir, nn).normalize();
      const t2 = grp(ctx.model, [mid.x, mid.y, mid.z]); t2.quaternion.setFromUnitVectors(new V3(1, 0, 0), side);
      P(t2, GEO.cyl8, c, [0, 0, 0], [0.11, 0.013, 0.013], { unlit: true, r: [0, 0, PI / 2] });
    }
  },
  knife(ctx, o) {
    const T = ctx.topAt(ctx.wT * 0.3, -0.05), g = grp(ctx.model, [T.p.x, T.p.y - 0.12, T.p.z]); g.rotation.set(0.2, 0.3, -0.5);
    P(g, shapeG('blade', 0.025, 0.006), '#d8dde4', [0, -0.15, 0], [0.9, 0.9, 1], { ol: 0.016 });
    P(g, GEO.box, '#5a3a22', [0, -0.18, 0], [0.13, 0.03, 0.06], { ol: 0.014 });
    P(g, GEO.cyl, '#7a4a2a', [0, -0.3, 0], [0.04, 0.22, 0.04], { ol: 0.016 });
    g.scale.y = -1; g.position.y += 0.0;
  },
  nails(ctx, o) {
    const n = o.n || 2, rnd = rng(ctx.R._seed + 51);
    for (let i = 0; i < n; i++) {
      const T = ctx.topAt((i - (n - 1) / 2) * ctx.wT * 0.5, (rnd() - 0.5) * 0.2), g = grp(ctx.model, [T.p.x, T.p.y - 0.08, T.p.z]); g.quaternion.setFromUnitVectors(UP, T.n); g.rotateX((rnd() - 0.5) * 0.6); g.rotateZ((rnd() - 0.5) * 0.6);
      P(g, GEO.cyl8, '#8a8f98', [0, 0.12, 0], [0.022, 0.26, 0.022], { ol: 0.012 });
      P(g, GEO.cyl, '#9aa0aa', [0, 0.25, 0], [0.06, 0.02, 0.06], { ol: 0.012 });
    }
  },
  arrow(ctx, o) {
    const h = ctx.hit(0, ctx.base + ctx.bodyH * 0.6, -1.3), g = grp(ctx.model, [h.p.x, h.p.y, h.p.z]); g.quaternion.setFromUnitVectors(UP, h.n); g.rotateX(0.3);
    P(g, GEO.cyl8, '#8a5a3a', [0, 0.15, 0], [0.015, 0.4, 0.015], { ol: 0.01 });
    for (let i = 0; i < 3; i++) P(g, GEO.box, o.c || '#e8445a', [Math.sin(i * 2.1) * 0.03, 0.3, Math.cos(i * 2.1) * 0.03], [0.012, 0.1, 0.06], { r: [0, i * 2.1, 0], ol: 0.008 });
  },
  pins(ctx, o) {
    const pts = spread(ctx, o.n || 4, { yMin: 0.1 }), cols = ['#e8445a', '#4a8cff', '#ffd23a', '#7ad86a'];
    pts.forEach((h, i) => { if (h.miss) return; const g = stick(ctx, h, { lift: 0, up: true }); g.rotateX(0.4 - i * 0.2); P(g, GEO.cyl8, '#c8ccd4', [0, 0.08, 0], [0.008, 0.16, 0.008], {}); P(g, GEO.ball, cols[i % 4], [0, 0.17, 0], 0.035, { ol: 0.012 }); });
  },
  chains(ctx, o) {
    const y = ctx.base + ctx.bodyH * (o.y || 0.42), n = 16;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, h = ctx.hit(0, y + Math.sin(a * 1 + 0.5) * 0.08, a, true); if (h.miss) continue;
      const g = grp(ctx.model, [h.p.x, h.p.y, h.p.z]); g.rotation.y = a + PI / 2; if (i % 2) g.rotateX(PI / 2);
      P(g, torusG(1, 0.32), o.c || '#8a8f98', [0, 0, 0], [0.085, 0.06, 0.06], {});
    }
    if (o.ball) { const g = grp(ctx.root, [ctx.Wmax * 1.05, 0.11, 0.35]); P(g, GEO.ball, '#3a3d44', [0, 0, 0], 0.11, { ol: 0.02 }); }
  },
  aura(ctx, o) {
    for (const m of ctx.bodies) { const a = new THREE.Mesh(m.geometry, auraM(o.c || '#8affd8', o.op || 0.22)); a.scale.setScalar(1.12); a.raycast = () => {}; a.position.y = -ctx.base * 0.12; m.add(a); ctx.anim.push((t) => { a.scale.setScalar(1.1 + Math.sin(t * 2.5) * 0.04); }); }
  },
  hands(ctx, o) {
    const n = o.n || 2, c = o.c || ctx.R.c, rnd = rng(ctx.R._seed + 61);
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1, T = ctx.topAt(s * ctx.wT * (0.35 + 0.1 * (i >> 1)), (i >> 1) * -0.2);
      const g = grp(ctx.model, [T.p.x, T.p.y - 0.06, T.p.z]); g.rotation.y = s < 0 ? PI : 0;
      const nd = noodle(ctx, g, { len: o.len || 0.5, r0: 0.09, r1: 0.065, color: c, rings: 10, ol: 0.02 });
      const hand = grp(g), k = 1.45;
      P(hand, GEO.ball, c, [0.03, 0, 0], [0.1 * k, 0.085 * k, 0.05 * k], { ol: 0.018 });
      for (let f = 0; f < 4; f++) P(hand, GEO.cap, c, [0.14 * k, (f - 1.5) * 0.045 * k, 0], [0.045 * k, 0.07 * k, 0.045 * k], { r: [0, 0, -PI / 2 + (f - 1.5) * 0.22], ol: 0.014 });
      P(hand, GEO.cap, c, [0.05 * k, 0.1 * k, 0.02], [0.045 * k, 0.06 * k, 0.045 * k], { r: [0, 0, -0.5], ol: 0.014 });
      const ph = rnd() * 6;
      ctx.anim.push((t, mv) => {
        nd.curl(1.25, -0.6, mv ? 1.4 : 0.6, t, 2.4, ph).pose();
        hand.position.set(nd.tipX, nd.tipY, 0); hand.rotation.z = nd.tipH + Math.sin(t * 5 + ph) * 0.2;
      });
    }
  },
  flies(ctx, o) { FX.flies(ctx, o); },
  bones(ctx, o) {
    const pts = spread(ctx, o.n || 3, { yMin: 0.0 }), rnd = rng(ctx.R._seed + 71);
    pts.forEach((h) => { if (h.miss) return; const g = stick(ctx, h, { lift: -0.05, up: true }); g.rotateZ((rnd() - 0.5) * 0.8); P(g, merged('bone'), '#f4ecd6', [0, 0.18, 0], 0.9, { ol: 0.016 }); });
  },
  bandage(ctx, o) {
    const h = ctx.hit(ctx.wE * 0.4, ctx.base + ctx.bodyH * 0.35, 0.6), g = stick(ctx, h, { lift: 0.0 });
    const t = grp(g); P(t, GEO.box, o.c || '#efe6d0', [0, -0.12, 0.02], [0.08, 0.26, 0.012], { ol: 0.012, r: [0.15, 0, 0.2] });
    sway(ctx, t, 0.15, 2.5, 0, 'x');
  },
  grave(ctx, o) {
    const g = grp(ctx.root, [ctx.Wmax * 1.15 * (ctx.R.size || 1), 0, -0.45]); g.rotation.set(0, -0.35, 0.08);
    P(g, GEO.box, o.c || '#8a8f98', [0, 0.3, 0], [0.42, 0.6, 0.12], { ol: 0.022 });
    P(g, GEO.cyl, o.c || '#8a8f98', [0, 0.6, 0], [0.21, 0.12, 0.21], { r: [PI / 2, 0, 0], ol: 0.022 });
    P(g, GEO.box, '#5a5f68', [0, 0.42, 0.065], [0.05, 0.26, 0.01], U);
    P(g, GEO.box, '#5a5f68', [0, 0.48, 0.065], [0.18, 0.05, 0.01], U);
  },
  toadstools(ctx, o) {
    const pts = spread(ctx, o.n || 3, { yMin: 0.25, face: false, jitter: 1 }), rnd = rng(ctx.R._seed + 81);
    pts.forEach((h) => { if (h.miss) return; const g = stick(ctx, h, { lift: -0.02, up: true }); const k = 0.6 + rnd() * 0.5; P(g, GEO.cyl, '#e8dcc0', [0, 0.06 * k, 0], [0.03 * k, 0.12 * k, 0.03 * k], { ol: 0.012 }); P(g, GEO.dome, o.c || '#8a4a6a', [0, 0.11 * k, 0], [0.1 * k, 0.07 * k, 0.1 * k], { ol: 0.014 }); });
  },
  tongue(ctx, o) {
    if (!ctx.mouth) return;
    const g = grp(ctx.mouth, [0, -ctx.mw * 0.4, 0.0]); g.rotation.y = -PI / 2;
    const nd = noodle(ctx, g, { len: o.len || 0.4, r0: 0.05, r1: 0.04, color: o.c || '#d8506a', rings: 12, ol: 0.016 });
    ctx.anim.push((t) => { nd.curl(-1.2, 0.8, 0.9, t, 2.5, 0).pose(); });
  },
  glowcracks(ctx, o) {
    const c = o.c || '#ff8a2a', rnd = rng(ctx.R._seed + 91), H = ctx.bodyH;
    for (let k = 0; k < (o.n || 3); k++) {
      const ry = -1.6 + k * 1.3 + rnd() * 0.4, pts = [];
      let x = (rnd() - 0.5) * 0.3, y = ctx.base + H * (0.85 - rnd() * 0.15);
      for (let i = 0; i < 6; i++) { pts.push(ctx.hit(x, y, ry, true)); x += (i % 2 ? 1 : -1) * (0.05 + rnd() * 0.08); y -= H * 0.11; }
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1]; if (a.miss || b.miss) continue;
        const mid = a.p.clone().add(b.p).multiplyScalar(0.5), dir = b.p.clone().sub(a.p), L = dir.length();
        const g = grp(ctx.model, [mid.x, mid.y, mid.z]); g.quaternion.setFromUnitVectors(UP, dir.normalize());
        P(g, GEO.cyl8, c, [0, 0, 0], [0.022, L + 0.02, 0.022], U);
      }
    }
  },
  trap(ctx, o) {
    const n = 12, y = ctx.base + 0.06;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.13, h = ctx.hit(0, y, a, true); if (h.miss) continue; const g = grp(ctx.model, [h.p.x + Math.sin(a) * 0.03, 0.02, h.p.z + Math.cos(a) * 0.03]); g.rotation.y = a; g.rotateX(0.55); P(g, GEO.cone, '#fffaf0', [0, 0.13, 0], [0.065, 0.3, 0.065], { ol: 0.014 }); }
  },
  eggtop(ctx, o) {
    const g = topper(ctx, o, { tilt: 0.25, sink: 0.08 }), r = clamp(ctx.wT * 0.85, 0.2, 0.42);
    const geo = lathe(ctx, [[0.001, r * 0.8], [r * 0.5, r * 0.7], [r * 0.85, r * 0.4], [r, 0]], { jag: -0.1 });
    P(g, geo, o.c || '#f6efdd', [0, 0, 0], 1, { m: twoSide(o.c || '#f6efdd'), ol: 0.022 });
  },
  cloud(ctx, o) {
    const g = grp(ctx.root, [0, (ctx.top + 0.45) * (ctx.R.size || 1), 0]);
    for (const [x, y, r] of [[0, 0.05, 0.22], [-0.22, 0, 0.16], [0.22, 0, 0.17], [0.1, 0.12, 0.15]]) P(g, GEO.ball, o.c || '#ffffff', [x, y, 0], [r, r * 0.8, r * 0.8], { ol: 0.02 });
    ctx.anim.push((t) => { g.position.x = Math.sin(t * 0.8) * 0.08; });
    ctx.cloudG = g;
  },
  ribbon(ctx, o) { ADD.bow(ctx, { ...o, side: 0.001 }); },
};

// ---- things floating inside a see-through slime ----
function inner(ctx) { const y = ctx.base + ctx.bodyH * 0.36; return { c: new V3(0, y, -0.06), r: Math.min(ctx.wAt(y), ctx.Wmax) * 0.5 }; }
const INSIDE = {
  bubbles(ctx, o) {
    const { c, r } = inner(ctx), rnd = rng(ctx.R._seed + 101), H = ctx.bodyH;
    for (let i = 0; i < (o.n || 6); i++) {
      const x = (rnd() - 0.5) * r * 1.3, z = (rnd() - 0.5) * r * 1.0, s = (o.s || 0.03) + rnd() * 0.04, ph = rnd();
      const b = P(ctx.model, GEO.lo, o.c || '#ffffff', [x, c.y, z], s, { unlit: true });
      if (o.sink) { const y0 = ctx.base + H * (0.12 + rnd() * 0.22); ctx.anim.push((t) => { b.position.y = y0 + Math.sin(t * 1.5 + ph * 6) * 0.02; }); }
      else ctx.anim.push((t) => { const p = (t * 0.2 + ph) % 1; b.position.y = ctx.base + H * (0.12 + p * 0.6); b.scale.setScalar(s * Math.min(1, (1 - p) * 5)); });
    }
  },
  fish(ctx, o) {
    const { c, r } = inner(ctx), g = grp(ctx.model, [c.x, c.y, c.z]);
    const f = grp(g, [r * 0.6, 0, 0]); P(f, merged('fish'), o.c || '#ff8a3a', [0, 0, 0], 0.9 * Math.min(1, r * 2.2), {});
    f.rotation.y = -PI / 2;
    ctx.anim.push((t) => { g.rotation.y = t * 0.9; f.rotation.z = Math.sin(t * 8) * 0.15; });
  },
  coin(ctx, o) { const { c, r } = inner(ctx); const m = P(ctx.model, GEO.cyl, o.c || '#ffcf3a', [c.x, c.y, c.z], [r * 0.5, 0.04, r * 0.5], { r: [PI / 2, 0, 0] }); ctx.anim.push((t) => { m.rotation.z = t * 1.5; }); },
  gem(ctx, o) { const { c, r } = inner(ctx); const m = P(ctx.model, GEO.oct, o.c || '#ff5aa8', [c.x, c.y, c.z], [r * 0.45, r * 0.65, r * 0.45], {}); ctx.anim.push((t) => { m.rotation.y = t; }); },
  heart(ctx, o) { const { c, r } = inner(ctx); const m = P(ctx.model, shapeG('heart', 0.08, 0.02), o.c || '#ff3a6a', [c.x, c.y, c.z], [r * 0.6, r * 0.6, 1], {}); ctx.anim.push((t) => { const b = 1 + 0.12 * Math.max(0, Math.sin(t * 6)); m.scale.set(r * 0.6 * b, r * 0.6 * b, 1); }); },
  star(ctx, o) { const { c, r } = inner(ctx); const m = P(ctx.model, shapeG('star', 0.08, 0.02), o.c || '#ffd23a', [c.x, c.y, c.z], [r * 0.7, r * 0.7, 1], {}); ctx.anim.push((t) => { m.rotation.y = t * 1.2; }); },
  skull(ctx, o) {
    const { c, r } = inner(ctx), k = r * (o.k || 2.3), g = grp(ctx.model, [c.x, c.y + 0.06, c.z]);
    P(g, merged('skull'), o.c || '#f1ead6', [0, 0, 0], k, {});
    for (const s of [-1, 1]) { P(g, GEO.lo, '#1a1418', [s * 0.11 * k, 0.04 * k, 0.24 * k], [0.08 * k, 0.09 * k, 0.05 * k], U); P(g, GEO.lo, o.glow || '#ff4a3a', [s * 0.11 * k, 0.04 * k, 0.28 * k], [0.025 * k, 0.025 * k, 0.02 * k], U); }
    P(g, GEO.cone, '#1a1418', [0, -0.06 * k, 0.27 * k], [0.035 * k, 0.06 * k, 0.02 * k], { unlit: true, r: [0, 0, PI] });
    ctx.anim.push((t) => { g.rotation.y = Math.sin(t * 0.7) * 0.4; g.position.y = c.y + 0.02 + Math.sin(t * 1.3) * 0.02; });
  },
  ribs(ctx, o) { const { c, r } = inner(ctx); const m = P(ctx.model, merged('ribs'), o.c || '#f1ead6', [c.x, c.y + 0.04, c.z + 0.06], r * (o.k || 3.0), {}); ctx.anim.push((t) => { m.rotation.y = Math.sin(t * 0.6) * 0.25; }); },
  bones(ctx, o) {
    const { c, r } = inner(ctx), rnd = rng(ctx.R._seed + 111);
    for (let i = 0; i < (o.n || 3); i++) { const m = P(ctx.model, merged('bone'), o.c || '#f1ead6', [c.x + (rnd() - 0.5) * r, c.y + (rnd() - 0.5) * r * 0.8, c.z + (rnd() - 0.5) * r * 0.6], r * 0.9, { r: [rnd() * 3, rnd() * 3, rnd() * 3] }); const ph = rnd() * 6; ctx.anim.push((t) => { m.rotation.z = ph + t * 0.3; }); }
  },
  eyeballs(ctx, o) {
    const { c, r } = inner(ctx), rnd = rng(ctx.R._seed + 121);
    for (let i = 0; i < (o.n || 3); i++) {
      const b = grp(ctx.model, [c.x + (rnd() - 0.5) * r * 1.2, c.y + (rnd() - 0.5) * r * 0.9, c.z + (rnd() - 0.2) * r * 0.6]), s = r * (0.3 + rnd() * 0.15);
      P(b, GEO.ball, '#f4efe0', [0, 0, 0], s, {}); P(b, GEO.lo, o.c || '#3ab0d8', [0, 0, s * 0.82], [s * 0.5, s * 0.5, s * 0.25], U); P(b, GEO.lo, INK, [0, 0, s * 0.95], [s * 0.24, s * 0.24, s * 0.1], U);
      const ph = rnd() * 6; ctx.anim.push((t) => { b.rotation.y = Math.sin(t * 0.8 + ph) * 0.9; b.rotation.x = Math.sin(t * 0.6 + ph * 2) * 0.5; });
    }
  },
  duck(ctx, o) {
    const { c, r } = inner(ctx), k = r * 1.4, g = grp(ctx.model, [c.x, c.y - 0.03, c.z]);
    P(g, GEO.ball, o.c || '#ffd84a', [0, 0, 0], [0.2 * k, 0.14 * k, 0.15 * k], {}); P(g, GEO.ball, o.c || '#ffd84a', [0.08 * k, 0.15 * k, 0.04 * k], 0.1 * k, {}); P(g, GEO.cone, '#ff8a2a', [0.08 * k, 0.14 * k, 0.15 * k], [0.04 * k, 0.07 * k, 0.03 * k], { r: [PI / 2, 0, 0] });
    P(g, GEO.lo, INK, [0.12 * k, 0.18 * k, 0.11 * k], 0.015 * k, U);
    ctx.anim.push((t) => { g.rotation.y = Math.sin(t * 0.8) * 0.5; g.position.y = c.y - 0.03 + Math.sin(t * 1.6) * 0.02; });
  },
  candy(ctx, o) {
    const { c, r } = inner(ctx), k = r * 1.2, g = grp(ctx.model, [c.x, c.y, c.z]);
    P(g, GEO.ball, o.c || '#ff5a8a', [0, 0, 0], 0.12 * k, {}); for (const s of [-1, 1]) P(g, GEO.cone, o.c || '#ff5a8a', [s * 0.17 * k, 0, 0], [0.08 * k, 0.12 * k, 0.08 * k], { r: [0, 0, s * PI / 2] });
    ctx.anim.push((t) => { g.rotation.z = t * 0.7; });
  },
  core(ctx, o) {
    const { c, r } = inner(ctx), m = P(ctx.model, GEO.ball, o.c || '#ffef7a', [c.x, c.y, c.z], r * 0.4, U), h = P(ctx.model, GEO.ball, mix(o.c || '#ffef7a', '#ffffff', 0.6), [c.x, c.y, c.z], r * 0.22, U);
    ctx.anim.push((t) => { m.scale.setScalar(r * 0.4 * (1 + Math.sin(t * 3) * 0.12)); });
  },
  planet(ctx, o) {
    const { c, r } = inner(ctx), g = grp(ctx.model, [c.x, c.y, c.z]);
    P(g, GEO.ball, o.c || '#ffb35a', [0, 0, 0], r * 0.35, {}); P(g, torusG(1, 0.06), o.c2 || '#ffe8a8', [0, 0, 0], r * 0.6, { r: [PI / 2 - 0.4, 0, 0.3] });
    ctx.anim.push((t) => { g.rotation.y = t * 0.5; });
  },
  teeth(ctx, o) {
    const { c, r } = inner(ctx), rnd = rng(ctx.R._seed + 131);
    for (let i = 0; i < (o.n || 5); i++) { const m = P(ctx.model, GEO.cone6, '#f4efdf', [c.x + (rnd() - 0.5) * r * 1.3, c.y + (rnd() - 0.5) * r, c.z + (rnd() - 0.5) * r * 0.6], [0.035, 0.08, 0.035], { r: [rnd() * 3, rnd() * 3, rnd() * 3] }); const ph = rnd() * 6; ctx.anim.push((t) => { m.rotation.x = ph + t * 0.5; }); }
  },
  cherry(ctx, o) {
    const { c, r } = inner(ctx), g = grp(ctx.model, [c.x, c.y, c.z]);
    for (const s of [-1, 1]) P(g, GEO.ball, '#e8263e', [s * r * 0.25, -r * 0.1, 0], r * 0.25, {});
    P(g, GEO.cyl, '#5a8a2a', [0, r * 0.25, 0], [0.01, r * 0.7, 0.01], {});
    ctx.anim.push((t) => { g.rotation.y = Math.sin(t) * 0.6; });
  },
};

// ---- effects around the slime (in fxg: the slime's own units, not squashed by its hop) ----
function rising(ctx, n, build, { rise = 0.6, speed = 0.3, y0, spreadR, wob = 0.08, fall = false } = {}) {
  const H = ctx.top, ps = [];
  y0 = y0 != null ? y0 : H * 0.8; spreadR = spreadR != null ? spreadR : ctx.Wmax * 0.9;
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.5, m = build(i); m.position.set(Math.cos(a) * spreadR, y0, Math.sin(a) * spreadR * 0.6); ps.push([m, Math.cos(a) * spreadR, Math.sin(a) * spreadR * 0.6, i / n, m.scale.x, m.scale.y, m.scale.z]); }
  ctx.anim.push((t) => {
    for (let i = 0; i < ps.length; i++) {
      const [m, x, z, ph, sx, sy, sz] = ps[i], p = (t * speed + ph) % 1, s = Math.sin(p * PI);
      m.position.set(x + Math.sin(t * 2 + i) * wob, fall ? y0 + rise - p * rise : y0 + p * rise, z);
      m.scale.set(sx * s, sy * s, sz * s);
    }
  });
}
const FX = {
  hearts(ctx, o) { rising(ctx, 3, () => P(ctx.fxg, shapeG('heart', 0.04, 0.01), o.c || '#ff5a8a', [0, 0, 0], [0.09, 0.09, 1], { unlit: true, ol: 0.012 }), { speed: 0.35 }); },
  sparkles(ctx, o) {
    const ps = [], H = ctx.top, W = ctx.Wmax;
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.8; ps.push(P(ctx.fxg, shapeG('spark', 0.03, 0.006), o.c || '#fff27a', [Math.cos(a) * W * 1.05, H * (0.4 + (i % 2) * 0.45), Math.sin(a) * W * 0.5 + 0.1], [0.1, 0.1, 1], { unlit: true, ol: 0.01 })); }
    ctx.anim.push((t) => { ps.forEach((m, i) => { const s = Math.max(0.001, Math.sin(t * 3 + i * 1.7)) * 0.1; m.scale.set(s, s, 1); m.rotation.z = t * 0.8; }); });
  },
  notes(ctx, o) { rising(ctx, 3, (i) => P(ctx.fxg, shapeG('note', 0.03, 0.006), o.c || ['#5a7cff', '#ff5a8a', '#3ab07a'][i], [0, 0, 0], [0.16, 0.16, 1], { unlit: true, ol: 0.012 }), { speed: 0.3, wob: 0.15 }); },
  zzz(ctx, o) { rising(ctx, 3, () => P(ctx.fxg, shapeG('zed', 0.03, 0.006), o.c || '#ffffff', [0, 0, 0], [0.1, 0.1, 1], { unlit: true, ol: 0.012 }), { speed: 0.25, spreadR: ctx.Wmax * 0.5, rise: 0.5 }); },
  bubbles(ctx, o) { rising(ctx, 5, () => { const m = P(ctx.fxg, GEO.lo, o.c || '#bfefff', [0, 0, 0], 0.05, { unlit: true }); P(m, GEO.lo, '#ffffff', [-0.35, 0.35, 0.6], 0.3, U); return m; }, { speed: 0.3, rise: 0.8, y0: ctx.top * 0.6 }); },
  petals(ctx, o) { rising(ctx, 5, (i) => P(ctx.fxg, GEO.lo, o.c || '#ffb3cf', [0, 0, 0], [0.05, 0.012, 0.035], { unlit: true, r: [i, i * 2, 0] }), { speed: 0.22, rise: 1.0, y0: 0.05, fall: true, spreadR: ctx.Wmax * 1.1, wob: 0.2 }); },
  leaves(ctx, o) { rising(ctx, 4, (i) => P(ctx.fxg, shapeG('leaf', 0.02, 0.005), o.c || '#7ac84a', [0, 0, 0], [0.14, 0.14, 1], { unlit: true, r: [i, i * 2, 0], ol: 0.01 }), { speed: 0.2, rise: 1.1, y0: 0.05, fall: true, spreadR: ctx.Wmax * 1.1, wob: 0.25 }); },
  snow(ctx, o) { rising(ctx, 6, (i) => P(ctx.fxg, shapeG('snow', 0.02, 0.004), o.c || '#ffffff', [0, 0, 0], [0.06, 0.06, 1], { unlit: true, r: [0, 0, i] }), { speed: 0.18, rise: 1.2, y0: 0.05, fall: true, spreadR: ctx.Wmax * 1.05, wob: 0.15 }); },
  confetti(ctx, o) { const cols = ['#ff5a7a', '#ffe14a', '#5ac8fa', '#7ad86a', '#b38cff', '#ff9a3a']; rising(ctx, 6, (i) => P(ctx.fxg, GEO.box, cols[i], [0, 0, 0], [0.05, 0.03, 0.01], { unlit: true, r: [i, i * 2, i] }), { speed: 0.3, rise: 1.2, y0: 0.05, fall: true, spreadR: ctx.Wmax * 1.0, wob: 0.2 }); },
  flames(ctx, o) {
    const H = ctx.top, fs = [];
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * ctx.wT * 0.45, T = ctx.topAt(x, 0), f = grp(ctx.model, [T.p.x, T.p.y - 0.06, T.p.z]), k = i === 1 ? 1.3 : 0.9;
      P(f, shapeG('flame', 0.04, 0.008), o.c || '#ff6a2a', [0, 0.25 * k, 0], [0.42 * k, 0.5 * k, 1], { unlit: true, ol: 0.014 });
      P(f, shapeG('flame', 0.04, 0.008), o.c2 || '#ffd23a', [0, 0.2 * k, 0.03], [0.22 * k, 0.3 * k, 1], U);
      fs.push([f, i]);
    }
    ctx.anim.push((t) => { for (const [f, i] of fs) { f.scale.y = 1 + Math.sin(t * 11 + i * 2) * 0.15; f.rotation.z = Math.sin(t * 6 + i) * 0.12; } });
  },
  embers(ctx, o) { rising(ctx, 5, () => P(ctx.fxg, GEO.lo, o.c || '#ffa03a', [0, 0, 0], 0.03, U), { speed: 0.4, rise: 0.9, y0: ctx.top * 0.7, wob: 0.12 }); },
  smoke(ctx, o) { rising(ctx, 4, () => P(ctx.fxg, GEO.ball, o.c || '#8a8a96', [0, 0, 0], 0.12, { m: glowM(o.c || '#9a9aa6', 0.6) }), { speed: 0.22, rise: 0.8, y0: ctx.top * 0.85, spreadR: ctx.Wmax * 0.4, wob: 0.15 }); },
  gloom(ctx, o) { rising(ctx, 6, () => P(ctx.fxg, GEO.lo, o.c || '#1a1020', [0, 0, 0], 0.045, U), { speed: 0.3, rise: 0.9, y0: ctx.top * 0.4, spreadR: ctx.Wmax * 0.9, wob: 0.1 }); },
  mist(ctx, o) { rising(ctx, 5, () => P(ctx.fxg, GEO.ball, o.c || '#b8d8c8', [0, 0, 0], [0.22, 0.08, 0.22], { m: glowM(o.c || '#b8d8c8', 0.45) }), { speed: 0.12, rise: 0.15, y0: 0.05, spreadR: ctx.Wmax * 1.2, wob: 0.3 }); },
  rain(ctx, o) {
    if (!ctx.cloudG) ADD.cloud(ctx, { c: o.cloud || '#c8d0dc' });
    const g = ctx.cloudG, ds = [];
    for (let i = 0; i < 5; i++) ds.push(P(g, GEO.ball, o.c || '#7ac8ff', [(i - 2) * 0.1, -0.1, 0.05], [0.015, 0.04, 0.015], U));
    ctx.anim.push((t) => { ds.forEach((d, i) => { const p = (t * 1.2 + i * 0.37) % 1; d.position.y = -0.12 - p * 0.35; }); });
  },
  zap(ctx, o) {
    const bs = [], H = ctx.top;
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.6; bs.push(P(ctx.fxg, shapeG('bolt', 0.03, 0.006), o.c || '#ffe63a', [Math.cos(a) * ctx.Wmax * 1.0, H * (0.5 + i * 0.2), Math.sin(a) * 0.4 + 0.1], [0.12, 0.12, 1], { unlit: true, ol: 0.012, r: [0, 0, (i - 1) * 0.5] })); }
    ctx.anim.push((t) => { bs.forEach((b, i) => { b.visible = Math.sin(t * 9 + i * 2.1) > 0.3; }); });
  },
  wisps(ctx, o) {
    const ws = [], H = ctx.top;
    for (let i = 0; i < 3; i++) { const g = grp(ctx.fxg); P(g, shapeG('flame', 0.03, 0.006), o.c || '#9af0ff', [0, 0, 0], [0.18, 0.22, 1], { unlit: true, ol: 0.012 }); P(g, GEO.lo, '#ffffff', [0, -0.04, 0.02], 0.025, U); ws.push(g); }
    ctx.anim.push((t) => { ws.forEach((g, i) => { const a = t * 0.8 + (i / 3) * TAU; g.position.set(Math.cos(a) * ctx.Wmax * 1.25, H + 0.12 + Math.sin(t * 2 + i) * 0.08, Math.sin(a) * ctx.Wmax * 0.9 - 0.15); }); });
  },
  bats(ctx, o) {
    const bs = [], H = ctx.top;
    for (let i = 0; i < 3; i++) {
      const g = grp(ctx.fxg); P(g, GEO.ball, '#2a2030', [0, 0, 0], 0.04, {});
      const wl = [-1, 1].map((s) => P(g, shapeG('bat', 0.02, 0.004), '#2a2030', [s * 0.02, 0, 0], [s * 0.12, 0.12, 1], { ol: 0.008 }));
      bs.push([g, wl]);
    }
    ctx.anim.push((t) => { bs.forEach(([g, wl], i) => { const a = t * 1.1 + (i / 3) * TAU; g.position.set(Math.cos(a) * ctx.Wmax * 1.2, H + 0.25 + Math.sin(t * 3 + i) * 0.08, Math.sin(a) * ctx.Wmax * 0.9); g.rotation.y = -a; wl[0].rotation.y = Math.sin(t * 16 + i) * 0.7; wl[1].rotation.y = -wl[0].rotation.y; }); });
  },
  fireflies(ctx, o) {
    const fs = [];
    for (let i = 0; i < 5; i++) fs.push(P(ctx.fxg, GEO.lo, o.c || '#e8ff6a', [0, 0, 0], 0.03, U));
    ctx.anim.push((t) => { fs.forEach((f, i) => { f.position.set(Math.sin(t * 0.7 + i * 1.3) * ctx.Wmax * 1.1, ctx.top * 0.6 + Math.sin(t * 1.1 + i * 2) * 0.3, Math.cos(t * 0.5 + i * 1.9) * ctx.Wmax * 0.8); f.visible = Math.sin(t * 2.5 + i * 1.7) > -0.4; }); });
  },
  flies(ctx, o) {
    const fs = [], H = ctx.top;
    for (let i = 0; i < 4; i++) { const g = grp(ctx.fxg); P(g, GEO.lo, '#141414', [0, 0, 0], 0.022, U); for (const s of [-1, 1]) P(g, GEO.lo, '#d8e8f0', [s * 0.022, 0.015, 0], [0.02, 0.008, 0.012], U); fs.push(g); }
    ctx.anim.push((t) => { fs.forEach((g, i) => { const a = t * (2 + i * 0.4) + i * 1.6; g.position.set(Math.cos(a) * ctx.Wmax * (0.7 + 0.1 * i), H * 0.85 + Math.sin(a * 2.3) * 0.15, Math.sin(a) * ctx.Wmax * 0.6); }); });
  },
  stars(ctx, o) {
    const ss = [], H = ctx.top;
    for (let i = 0; i < 3; i++) ss.push(P(ctx.fxg, shapeG('star', 0.03, 0.006), o.c || '#ffe14a', [0, 0, 0], [0.07, 0.07, 1], { unlit: true, ol: 0.01 }));
    ctx.anim.push((t) => { ss.forEach((s, i) => { const a = t * 2 + (i / 3) * TAU; s.position.set(Math.cos(a) * 0.3, H + 0.12, Math.sin(a) * 0.25); s.rotation.z = t * 3; }); });
  },
};

// ---- motions: body is the group to move; returns a hop height (0..1) for things that react to it ----
const MOVES = {
  hop: (b, t, m) => hop(b, t, m, { rate: 1.6, height: 0.4 }),
  bounce: (b, t, m) => hop(b, t, m, { rate: 2.6, height: 0.22, squash: 0.22 }),
  bighop: (b, t, m) => hop(b, t, m, { rate: 1.05, height: 0.7, squash: 0.24 }),
  jiggle: (b, t, m) => { const a = m ? 1 : 0.35, w = Math.sin(t * 9) * 0.06 * a; b.position.y = 0; b.scale.set(1 + w, 1 - w * 1.2, 1 + w); b.rotation.z = Math.sin(t * 4.5) * 0.06 * a; return 0; },
  waddle: (b, t, m) => { waddle(b, t, m, { rate: 2.2, roll: 0.14, bob: 0.06 }); return 0; },
  crawl: (b, t, m) => { const s = m ? Math.sin(t * 4) : Math.sin(t * 1.5) * 0.3, k = s * 0.5 + 0.5; b.scale.set(1 - 0.06 * k, 1 - 0.14 * k, 1 + 0.22 * k); b.position.y = 0; b.position.z = m ? 0.06 * Math.sin(t * 4 - 1) : 0; return 0; },
  slither: (b, t, m) => { const r = m ? 3.5 : 1.2; b.rotation.y = Math.sin(t * r) * 0.15; b.scale.set(1 + Math.sin(t * r * 2) * 0.03, 1 - Math.sin(t * r * 2) * 0.04, 1 + Math.sin(t * r * 2 + 1) * 0.06); return 0; },
  float: (b, t, m) => { b.position.y = (m ? 0.32 : 0.25) + Math.sin(t * 2) * 0.1; b.rotation.z = Math.sin(t * 1.3) * 0.06; b.rotation.x = m ? 0.12 : 0; const s = Math.sin(t * 2.4) * 0.02; b.scale.set(1 + s, 1 - s, 1 + s); return 0; },
  roll: (b, t, m, st) => { const a = Math.sin(t * (m ? 3.2 : 1.2)) * (m ? 0.3 : 0.08), R = st.H * 0.5; b.rotation.z = a; b.position.x = -R * Math.sin(a); b.position.y = R * (1 - Math.cos(a)); return 0; },
  ooze: (b, t, m) => { const s = Math.sin(t * (m ? 2.2 : 1)), a = m ? 0.12 : 0.05; b.scale.set(1 + a * s, 1 - a * 1.3 * s, 1 + a * s); b.position.y = 0; return 0; },
  twitch: (b, t, m) => {
    const k = Math.floor(t * 7), h = hash01(k), j = h > 0.78 ? 1 : 0;
    const w = Math.sin(t * (m ? 3 : 1.6)) * (m ? 0.06 : 0.025);
    b.rotation.z = j * (hash01(k + 1) - 0.5) * 0.35 + w * 0.5; b.rotation.x = j * (hash01(k + 2) - 0.5) * 0.25;
    b.scale.set(1 + w, 1 - w * 1.2, 1 + w); b.position.y = 0; b.position.x = j * (hash01(k + 3) - 0.5) * 0.06; return 0;
  },
  lurch: (b, t, m) => { const r = m ? 0.9 : 0.4, p = (t * r) % 1, lean = Math.sin(p * PI) * (m ? 0.2 : 0.06), sl = p > 0.85 ? (p - 0.85) / 0.15 : 0; b.rotation.x = lean; b.scale.set(1 + sl * 0.1, 1 - sl * 0.14 + lean * 0.3, 1 + sl * 0.1); b.position.y = 0; return 0; },
  pulse: (b, t, m) => { const p = (t * (m ? 1.1 : 0.8)) % 1, k = Math.max(0, Math.sin(p * PI * 6)) * (p < 0.34 ? 1 : 0) * 0.07; b.scale.set(1 + k, 1 + k * 0.7, 1 + k); b.position.y = 0; b.rotation.z = m ? Math.sin(t * 2) * 0.05 : 0; return 0; },
  sway: (b, t, m) => { b.rotation.z = Math.sin(t * 1.4) * (m ? 0.16 : 0.08); b.position.y = 0; const s = Math.sin(t * 2.8) * 0.02; b.scale.set(1 + s, 1 - s, 1 + s); return 0; },
  shiver: (b, t, m) => { b.position.x = Math.sin(t * 45) * (m ? 0.018 : 0.008); b.position.y = 0; const s = Math.sin(t * 2.4) * 0.02; b.scale.set(1 + s, 1 - s, 1 + s); return 0; },
  stretch: (b, t, m) => { const s = Math.sin(t * (m ? 3.5 : 1.4)) * (m ? 0.14 : 0.04); b.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.5); b.position.y = 0; return Math.max(0, s * 4); },
};

export const LISTS = { shapes: Object.keys(SHAPES).concat(['ring', 'stack', 'stack3', 'cluster']), eyes: Object.keys(EYES), mouths: Object.keys(MOUTHS), add: Object.keys(ADD).concat(Object.keys(PRE)), inside: Object.keys(INSIDE), fx: Object.keys(FX), moves: Object.keys(MOVES), stands: Object.keys(STAND_LIFT) };
