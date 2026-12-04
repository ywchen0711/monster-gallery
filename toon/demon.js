// The demon family in cartoon 3D, built from the paintings in the hero style.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, outline, flat, INK, part, G, eye, arc, slab, smoothShape, hop, waddle, blink } from '../toonkit.js';

// ---- local helpers ----
const V3 = (a) => new THREE.Vector3(...a);
const UP = new THREE.Vector3(0, 1, 0);
const BOX = new RoundedBoxGeometry(1, 1, 1, 2, 0.12);
// a thin flat shape with smoothed normals, so its outline stays unbroken
function sslab(points, depth = 0.04) {
  let g = slab(points, depth); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); g.computeVertexNormals(); return g;
}
// a tube along points that tapers from r0 to r1
function taper(parent, pts, r0, r1, color, { segs = 24, rad = 10, ol = true } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(V3));
  const g = new THREE.TubeGeometry(curve, segs, 1, rad, false);
  const pa = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    curve.getPointAt(i / segs, c); const r = r0 + (r1 - r0) * i / segs;
    for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; v.fromBufferAttribute(pa, k).sub(c).multiplyScalar(r).add(c); pa.setXYZ(k, v.x, v.y, v.z); }
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, toon(color)); m.castShadow = true; if (ol) outline(m, 0.02); parent.add(m); return m;
}
// a straight rod from a to b
function limb(parent, a, b, r, color, ol = 0.5) {
  const A = V3(a), B = V3(b), d = B.clone().sub(A), L = d.length();
  const m = part(parent, G.cyl, color, { p: A.clone().lerp(B, 0.5).toArray(), s: [r, L, r], ol });
  m.quaternion.setFromUnitVectors(UP, d.normalize()); return m;
}
// a jointed limb in its own group (for swinging): rods through the points with ball joints
function chain(parent, pos, pts, r0, r1, color, jc) {
  const g = new THREE.Group(); g.position.set(...pos); parent.add(g);
  const all = [[0, 0, 0], ...pts];
  for (let i = 0; i < all.length - 1; i++) {
    const r = r0 + (r1 - r0) * i / Math.max(1, all.length - 2);
    limb(g, all[i], all[i + 1], r, color);
    part(g, G.ballLo, jc || color, { p: all[i], s: [r * 1.4, r * 1.4, r * 1.4], ol: 0.3 });
  }
  return g;
}
// a sharp, angled almond eye with a small pupil (blinkable group)
function sharpEye(parent, x, y, z, s, iris = '#f2c843', { tilt = 0.35, ry = 0.25, rx = 0, white = '#ffffff', pupil = INK } = {}) {
  const side = Math.sign(x) || 1;
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(rx, side * ry, side * tilt); parent.add(g);
  part(g, G.ballLo, white, { s: [s, s * 0.6, s * 0.3], ol: 0.3 });
  part(g, G.ballLo, iris, { p: [-side * s * 0.22, -s * 0.04, s * 0.2], s: [s * 0.42, s * 0.5, s * 0.15], ol: 0, unlit: true });
  part(g, G.ballLo, pupil, { p: [-side * s * 0.24, -s * 0.04, s * 0.3], s: [s * 0.17, s * 0.32, s * 0.08], ol: 0, unlit: true });
  return g;
}
function brow(parent, x, y, z, w, { tilt = 0.45, th = 0.035, color = INK, ry = 0.25 } = {}) {
  const side = Math.sign(x) || 1;
  return part(parent, BOX, color, { p: [x, y, z], r: [0, side * ry, side * tilt], s: [w, th, th * 1.2], ol: 0 });
}
// a cocky crescent grin full of teeth, bent to sit on a round face of radius R
function grin(parent, { p, w, h, R = 0, rx = 0, ry = 0, rz = 0, top = 6, bot = 5, inside = '#5c1a1e', teeth = '#ffffff', up = 0.35, tl = 1.8 }) {
  const g = new THREE.Group(); g.position.set(...p); g.rotation.set(rx, ry, rz); parent.add(g);
  const N = 16, pts = [];
  const yt = (x) => up * h * (x / w) ** 2, yb = (x) => up * h * (x / w) ** 2 - h * (1 - (x / w) ** 2);
  for (let i = 0; i <= N; i++) { const x = -w + 2 * w * i / N; pts.push([x, yt(x)]); }
  for (let i = N - 1; i > 0; i--) { const x = -w + 2 * w * i / N; pts.push([x, yb(x)]); }
  const bend = (x) => R ? -(x * x) / (2 * R) : 0;
  const geo = sslab(pts, 0.02), pa = geo.attributes.position;
  for (let i = 0; i < pa.count; i++) pa.setZ(i, pa.getZ(i) + bend(pa.getX(i)));
  geo.computeVertexNormals();
  part(g, geo, inside, { ol: 0.3, unlit: true });
  const tw = w / Math.max(top, 1) * 0.95;
  for (let i = 0; i < top; i++) { const x = (-1 + (2 * i + 1) / top) * w * 0.86; part(g, G.cone, teeth, { p: [x, yt(x) - tw * tl * 0.45, 0.03 + bend(x)], r: [Math.PI, 0, 0], s: [tw * 0.55, tw * tl, tw * 0.3], ol: 0, unlit: true }); }
  for (let i = 0; i < bot; i++) { const x = (-1 + (2 * i + 1) / bot) * w * 0.66; part(g, G.cone, teeth, { p: [x, yb(x) + tw * tl * 0.4, 0.03 + bend(x)], s: [tw * 0.5, tw * tl * 0.85, tw * 0.3], ol: 0, unlit: true }); }
  return g;
}
// a two-tone flame, crossed so it reads from every side; scale.y flickers it
const FL = [[0, 0], [0.2, 0.07], [0.28, 0.28], [0.2, 0.5], [0.26, 0.74], [0.08, 0.64], [0, 1], [-0.1, 0.72], [-0.25, 0.58], [-0.19, 0.38], [-0.27, 0.2], [-0.16, 0.05]];
function flame(parent, p, s, { r = [0, 0, 0], c1 = '#ee6a2a', c2 = '#f9cd4c', cross = true } = {}) {
  const g = new THREE.Group(); g.position.set(...p); g.rotation.set(...r); parent.add(g);
  const d = 0.02 + 0.03 * s;
  const outer = sslab(smoothShape(FL.map(([x, y]) => [x * s, y * s]), 5), d);
  const inner = sslab(smoothShape(FL.map(([x, y]) => [x * s * 0.55, y * s * 0.62]), 5), 0.01);
  for (const ry of cross ? [0, Math.PI / 2] : [0]) {
    const k = new THREE.Group(); k.rotation.y = ry; g.add(k);
    part(k, outer, c1, { ol: 0.3 });
    for (const z of [-1, 1]) part(k, inner, c2, { p: [0, s * 0.02, z * (d / 2 + 0.02)], ol: 0, unlit: true });
  }
  return g;
}
const lathe = (pts, n = 36) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
const claws = (parent, p, n, len, color, { spread = 0.045, r = [Math.PI / 2, 0, 0] } = {}) => {
  for (let i = 0; i < n; i++) part(parent, G.cone, color, { p: [p[0] + (i - (n - 1) / 2) * spread, p[1], p[2]], r, s: [len * 0.3, len, len * 0.3], ol: 0.3 });
};

// a flail chain: torus links along a curve, alternate links turned a quarter
function links(parent, pts, n, r, color) {
  const curve = new THREE.CatmullRomCurve3(pts.map(V3)), geo = new THREE.TorusGeometry(r, r * 0.3, 6, 14);
  const X = new THREE.Vector3(1, 0, 0), tg = new THREE.Vector3(), q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, m = part(parent, geo, color, { p: curve.getPointAt(u).toArray(), s: [1.5, 1, 1], ol: 0.3 });
    curve.getTangentAt(u, tg); m.quaternion.setFromUnitVectors(X, tg);
    if (i % 2) m.quaternion.premultiply(q.setFromAxisAngle(tg, Math.PI / 2));
  }
  return curve;
}
const BAT = smoothShape([[0, 0], [0.3, 0.3], [0.62, 0.48], [0.75, 0.42], [0.66, 0.2], [0.55, 0.22], [0.5, 0.02], [0.36, 0.1], [0.28, -0.12], [0.14, -0.04]], 6);
function batWing(parent, p, s, side, color, { ry = -0.4, rz = 0.2 } = {}) {
  const w = new THREE.Group(); w.position.set(...p); w.rotation.set(0, side * ry, side * rz); parent.add(w);
  part(w, sslab(BAT.map(([x, y]) => [x * s, y * s]), 0.035), color, { s: [side, 1, 1], ol: 0.1 });
  return w;
}

const D = {};

// ---- Cinder Imp: a crimson floating imp with a blazing flame crest, bat wings, a pitchfork and a curling tail ----
D.cinder_imp = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); root.scale.setScalar(0.87);
  const RED = '#b8344a', RED_D = '#8e2639', BELLY = '#ece4e2', WING = '#a8402e', FORK = '#e0642a';
  const fl = new THREE.Group(); body.add(fl);
  part(fl, G.ball, RED, { p: [0, 0.85, 0], s: [0.26, 0.3, 0.23], ol: 0.06 });
  part(fl, G.ball, BELLY, { p: [0, 0.8, 0.09], s: [0.19, 0.22, 0.16], ol: 0 });
  const head = new THREE.Group(); head.position.set(0, 1.25, 0.06); fl.add(head);
  part(head, G.ball, RED, { s: [0.29, 0.26, 0.27], ol: 0.08 });
  part(head, G.ball, RED, { p: [0, -0.08, 0.14], s: [0.18, 0.12, 0.14], ol: 0.12 });
  for (const s of [-1, 1]) {
    part(head, G.cone, RED, { p: [s * 0.32, 0.06, -0.02], r: [0, 0, s * -1.15], s: [0.09, 0.3, 0.05], ol: 0.2 });
    part(head, G.cone, RED_D, { p: [s * 0.31, 0.055, 0.015], r: [0, 0, s * -1.15], s: [0.05, 0.2, 0.02], ol: 0 });
    part(head, G.cone, RED_D, { p: [s * 0.13, 0.25, 0.02], r: [0, 0, s * -0.3], s: [0.05, 0.14, 0.05], ol: 0.2 });
  }
  const eyes = [sharpEye(head, -0.12, 0.04, 0.22, 0.11, '#f8f0c4', { white: '#f8f0c4', tilt: 0.35 }), sharpEye(head, 0.12, 0.04, 0.22, 0.11, '#f8f0c4', { white: '#f8f0c4', tilt: 0.35 })];
  brow(head, -0.12, 0.13, 0.23, 0.15, { th: 0.04, color: RED_D }); brow(head, 0.12, 0.13, 0.23, 0.15, { th: 0.04, color: RED_D });
  grin(head, { p: [0, -0.1, 0.27], w: 0.16, h: 0.08, R: 0.25, top: 8, bot: 7, inside: '#4a1018' });
  const crest = flame(head, [0, 0.18, -0.06], 0.62, { r: [-0.55, 0, 0] });
  // bat wings and the long curling tail
  const wings = [-1, 1].map((s) => batWing(fl, [s * 0.18, 0.95, -0.15], 0.85, s, WING));
  const tail = new THREE.Group(); tail.position.set(0, 0.62, -0.05); fl.add(tail);
  taper(tail, [[0, 0, 0], [0, -0.25, -0.2], [0.25, -0.45, -0.35], [0.48, -0.5, -0.15], [0.45, -0.42, 0.02], [0.33, -0.4, -0.02]], 0.1, 0.02, RED);
  // arms gripping the pitchfork
  const fork = new THREE.Group(); fork.position.set(-0.3, 0.88, 0.28); fork.rotation.z = 0.22; fl.add(fork);
  limb(fork, [0, -0.82, 0], [0, 0.66, 0], 0.025, FORK);
  part(fork, G.cone, FORK, { p: [0, -0.86, 0], r: [Math.PI, 0, 0], s: [0.045, 0.1, 0.045], ol: 0.3 });
  part(fork, BOX, FORK, { p: [0, 0.68, 0], s: [0.3, 0.045, 0.045], ol: 0.2 });
  for (const x of [-0.13, 0, 0.13]) { limb(fork, [x, 0.68, 0], [x, 0.9, 0], 0.02, FORK); part(fork, G.cone, FORK, { p: [x, 0.95, 0], s: [0.035, 0.1, 0.03], ol: 0.3 }); }
  chain(fl, [-0.2, 1.0, 0.05], [[-0.08, -0.08, 0.2]], 0.045, 0.045, RED);
  part(fl, G.ball, RED, { p: [-0.29, 0.92, 0.26], s: [0.07, 0.07, 0.07], ol: 0.2 });
  chain(fl, [0.2, 0.98, 0.05], [[-0.32, -0.25, 0.22]], 0.045, 0.045, RED);
  part(fl, G.ball, RED, { p: [-0.13, 0.73, 0.28], s: [0.07, 0.07, 0.07], ol: 0.2 });
  return { root, update(t, moving) {
    fl.position.y = Math.sin(t * 2.6) * 0.06;
    fl.rotation.x = moving ? 0.15 : 0; fl.rotation.z = Math.sin(t * 1.3) * 0.05;
    const f = Math.sin(t * (moving ? 13 : 7)); wings[0].rotation.y = 0.4 + f * 0.5; wings[1].rotation.y = -0.4 - f * 0.5;
    fork.position.z = 0.28 + (moving ? Math.max(0, Math.sin(t * 4)) * 0.1 : 0);
    tail.rotation.y = Math.sin(t * 2.2) * 0.3; tail.rotation.z = Math.sin(t * 1.7) * 0.1;
    crest.scale.y = 1 + 0.18 * Math.sin(t * 12); crest.scale.x = 1 - 0.06 * Math.sin(t * 9);
    blink(t, eyes, 3.2, 0.5);
  } };
};

// ---- Murk Imp: a navy and cyan water imp with a fin hood, a sly look, a trident with a blue blade, dripping ----
D.murk_imp = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const CYAN = '#52c6d6', NAVY = '#3d3f8c', NAVY_D = '#2c2d6a', BLADE = '#3a6ad0';
  const legs = [-1, 1].map((s) => {
    const L = chain(body, [s * 0.12, 0.45, 0], [[s * 0.08, -0.22, 0.08], [-s * 0.02, -0.4, -0.02]], 0.06, 0.05, CYAN);
    part(L, G.ball, CYAN, { p: [s * 0.06, -0.42, 0.04], s: [0.08, 0.04, 0.12], ol: 0.2 });
    claws(L, [s * 0.06, -0.43, 0.15], 3, 0.06, CYAN, { spread: 0.035 });
    return L;
  });
  part(body, G.ball, NAVY, { p: [0, 0.66, 0], s: [0.24, 0.26, 0.2], ol: 0.06 });
  for (const [x, y, z, r] of [[0.1, 0.75, 0.16, 0.06], [-0.13, 0.6, 0.14, 0.05], [0.05, 0.52, 0.17, 0.04]]) part(body, G.ballLo, CYAN, { p: [x, y, z], s: [r, r, 0.03], ol: 0 });
  for (let i = 0; i < 3; i++) part(body, G.cone, CYAN, { p: [0, 0.82 - i * 0.12, -0.18 - i * 0.01], r: [-1.9, 0, 0], s: [0.05, 0.14, 0.03], ol: 0.2 });
  const head = new THREE.Group(); head.position.set(0, 1.07, 0.04); body.add(head);
  part(head, G.ball, NAVY, { s: [0.26, 0.24, 0.24], ol: 0.08 });
  part(head, G.ballLo, CYAN, { p: [0.03, 0.13, 0.19], s: [0.07, 0.06, 0.03], ol: 0 });
  for (const s of [-1, 1]) part(head, G.cone, CYAN, { p: [s * 0.27, -0.04, 0], r: [0, 0, s * -1.3], s: [0.07, 0.2, 0.04], ol: 0.2 });
  // the fin hood arching over the head
  const hood = new THREE.Group(); hood.position.set(0, 0.06, -0.12); head.add(hood);
  part(hood, new THREE.TorusGeometry(0.31, 0.085, 10, 28, Math.PI * 1.2), CYAN, { r: [0, 0, -Math.PI * 0.1], s: [1, 1.08, 0.55], ol: 0.08 });
  part(hood, G.cone, CYAN, { p: [0.02, 0.45, -0.04], r: [-0.4, 0, -0.15], s: [0.09, 0.26, 0.04], ol: 0.2 });
  for (const a of [0.5, 1.2, 1.9, 2.6]) part(hood, G.cone, CYAN, { p: [Math.cos(a) * 0.4, Math.sin(a) * 0.42, 0], r: [0, 0, a - Math.PI / 2], s: [0.04, 0.1, 0.025], ol: 0.3 });
  const eyes = [sharpEye(head, -0.1, 0.0, 0.21, 0.085, '#52c6d6', { tilt: 0.25 }), sharpEye(head, 0.1, 0.0, 0.21, 0.085, '#52c6d6', { tilt: 0.25 })];
  for (const s of [-1, 1]) part(head, BOX, NAVY_D, { p: [s * 0.1, 0.035, 0.23], r: [0, s * 0.25, s * 0.25], s: [0.19, 0.04, 0.04], ol: 0 });
  grin(head, { p: [0, -0.1, 0.22], w: 0.12, h: 0.06, R: 0.22, top: 6, bot: 4, inside: '#1a1840' });
  part(head, G.cone, '#ffffff', { p: [0.05, -0.14, 0.235], r: [Math.PI, 0, 0], s: [0.02, 0.06, 0.015], ol: 0 });
  // arms and the trident
  const arms = new THREE.Group(); body.add(arms);
  chain(arms, [-0.2, 0.78, 0.02], [[-0.08, -0.12, 0.18]], 0.045, 0.045, CYAN);
  chain(arms, [0.2, 0.78, 0.02], [[-0.06, -0.06, 0.28]], 0.045, 0.045, CYAN);
  part(arms, G.ball, CYAN, { p: [-0.28, 0.66, 0.2], s: [0.06, 0.06, 0.06], ol: 0.2 });
  part(arms, G.ball, CYAN, { p: [0.14, 0.72, 0.3], s: [0.06, 0.06, 0.06], ol: 0.2 });
  const tri = new THREE.Group(); tri.position.set(-0.08, 0.68, 0.3); tri.rotation.z = -1.0; arms.add(tri);
  limb(tri, [0, -0.75, 0], [0, 0.6, 0], 0.024, CYAN);
  part(tri, BOX, CYAN, { p: [0, 0.6, 0], s: [0.24, 0.04, 0.04], ol: 0.2 });
  for (const x of [-0.11, 0, 0.11]) part(tri, G.cone, CYAN, { p: [x, 0.7 + (x ? 0 : 0.04), 0], s: [0.04, 0.2, 0.03], ol: 0.2 });
  part(tri, G.cone, BLADE, { p: [0, -0.88, 0], r: [Math.PI, 0, 0], s: [0.06, 0.28, 0.02], ol: 0.2 });
  part(tri, BOX, '#9fb2c8', { p: [0, -0.8, 0.012], s: [0.02, 0.12, 0.01], ol: 0, unlit: true });
  // falling drips
  const drips = [0, 1, 2].map(() => part(body, G.ballLo, '#a8eef4', { s: [0.03, 0.045, 0.03], ol: 0.3 }));
  const dripFrom = [[-0.28, 0.6, 0.2], [0.0, 0.92, 0.25], [0.2, 0.55, 0.12]];
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 2.4, roll: 0.1, bob: 0.06 });
    const s = moving ? Math.sin(t * Math.PI * 2.4) : 0;
    legs[0].rotation.x = s * 0.5; legs[1].rotation.x = -s * 0.5;
    arms.rotation.x = moving ? Math.sin(t * Math.PI * 2.4) * 0.08 : Math.sin(t * 1.4) * 0.04;
    hood.rotation.x = Math.sin(t * 2) * 0.06;
    for (let i = 0; i < 3; i++) { const ph = (t * 0.8 + i * 0.33) % 1, [x, y, z] = dripFrom[i]; drips[i].position.set(x, y - ph * ph * y, z); drips[i].visible = ph < 0.95; }
    blink(t, eyes, 3.6, 0.2);
  } };
};

// ---- Thorn Imp: a chubby green imp with orange eyes in dark sockets, thorny vine horns and a vine whip looped overhead ----
D.thorn_imp = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GREEN = '#7cc27a', GREEN_L = '#9ed69a', VINE = '#b48c50', VINE_D = '#7a5a30';
  const legs = [-1, 1].map((s) => {
    const L = new THREE.Group(); L.position.set(s * 0.16, 0.3, 0); body.add(L);
    limb(L, [0, 0, 0], [s * 0.03, -0.22, 0.02], 0.09, GREEN);
    part(L, G.ball, GREEN, { p: [s * 0.03, -0.25, 0.06], s: [0.11, 0.06, 0.14], ol: 0.2 });
    return L;
  });
  part(body, G.ball, GREEN, { p: [0, 0.58, 0], s: [0.34, 0.34, 0.3], ol: 0.06 });
  part(body, G.ball, GREEN_L, { p: [0, 0.54, 0.12], s: [0.24, 0.24, 0.2], ol: 0 });
  const head = new THREE.Group(); head.position.set(0, 1.08, 0.02); body.add(head);
  part(head, G.ball, GREEN, { s: [0.36, 0.33, 0.32], ol: 0.08 });
  part(head, G.cone, GREEN, { p: [0.02, 0.38, -0.04], r: [-0.2, 0, -0.1], s: [0.18, 0.26, 0.16], ol: 0.1 });
  for (const s of [-1, 1]) part(head, G.cone, GREEN, { p: [s * 0.36, 0.08, -0.02], r: [0, 0, s * -0.9], s: [0.1, 0.22, 0.06], ol: 0.2 });
  const eyes = [sharpEye(head, -0.14, 0.02, 0.27, 0.13, '#f2a52a', { white: '#1a1a14', tilt: 0.4 }), sharpEye(head, 0.14, 0.02, 0.27, 0.13, '#f2a52a', { white: '#1a1a14', tilt: 0.4 })];
  grin(head, { p: [0, -0.14, 0.29], w: 0.17, h: 0.075, R: 0.3, top: 8, bot: 7, inside: '#2a3a20' });
  for (const s of [-1, 1]) {
    taper(head, [[s * 0.08, 0.16, 0.26], [s * 0.15, 0.36, 0.2], [s * 0.26, 0.5, 0.02], [s * 0.34, 0.5, -0.15]], 0.04, 0.012, VINE);
    for (const [x, y, z, a] of [[0.14, 0.34, 0.21, -0.6], [0.24, 0.48, 0.06, -1.2]]) part(head, G.cone, VINE_D, { p: [s * x, y, z], r: [0.4, 0, s * a], s: [0.02, 0.07, 0.02], ol: 0.3 });
  }
  // the vine whip held overhead in a loop, and a vine round its belly
  const up = new THREE.Group(); up.position.set(0, 0.78, 0.04); body.add(up);
  for (const s of [-1, 1]) { chain(up, [s * 0.3, 0, 0], [[s * 0.2, 0.18, 0.06]], 0.06, 0.06, GREEN); part(up, G.ball, GREEN, { p: [s * 0.52, 0.2, 0.06], s: [0.08, 0.08, 0.08], ol: 0.2 }); }
  const loop = [[-0.52, 0.2, 0.06], [-0.6, 0.6, 0.0], [-0.38, 1.0, -0.08], [0, 1.1, -0.12], [0.38, 1.0, -0.08], [0.6, 0.6, 0.0], [0.52, 0.2, 0.06]];
  taper(up, loop, 0.035, 0.035, VINE, { segs: 48 });
  taper(up, loop.map(([x, y, z]) => [x * 0.98, y + 0.02, z + 0.025]), 0.018, 0.018, VINE_D, { segs: 48, ol: false });
  taper(up, [[0.52, 0.2, 0.06], [0.58, 0.0, 0.12], [0.5, -0.3, 0.2], [0.6, -0.55, 0.15]], 0.03, 0.015, VINE);
  const belt = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2; belt.push([Math.sin(a) * 0.35, 0.48 + 0.12 * Math.sin(a + 0.7), Math.cos(a) * 0.31]); }
  taper(body, belt, 0.03, 0.03, VINE, { segs: 48 });
  const tail = new THREE.Group(); tail.position.set(0, 0.4, -0.25); body.add(tail);
  taper(tail, [[0, 0, 0], [0.15, -0.1, -0.2], [0.35, -0.05, -0.3], [0.5, 0.1, -0.25]], 0.07, 0.02, GREEN);
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 2.4, roll: 0.12, bob: 0.07 });
    const s = moving ? Math.sin(t * Math.PI * 2.4) : 0;
    legs[0].rotation.x = s * 0.5; legs[1].rotation.x = -s * 0.5;
    up.rotation.x = moving ? -0.1 + Math.sin(t * 5) * 0.25 : Math.sin(t * 1.6) * 0.08;
    tail.rotation.y = Math.sin(t * 2.6) * 0.35;
    blink(t, eyes, 3.4, 1.1);
  } };
};

// ---- Gargoyle: a grey stone gargoyle with red eyes and a fanged grin, crouched on its pedestal, stone wings raised ----
D.gargoyle = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const STONE = '#a9a9a6', STONE_L = '#c4c4c0', STONE_D = '#86868a', MEMB = '#a88b62', PED = '#c9bfae';
  part(body, lathe([[0, 0], [0.48, 0], [0.48, 0.1], [0.42, 0.13], [0.34, 0.18], [0.28, 0.24], [0.28, 0.4], [0.34, 0.45], [0.44, 0.5], [0.48, 0.53], [0.48, 0.6], [0, 0.6]]), PED, { ol: 0.05 });
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; part(body, BOX, '#8a8070', { p: [Math.sin(a) * 0.285, 0.32, Math.cos(a) * 0.285], r: [0, a, 0], s: [0.012, 0.14, 0.01], ol: 0, unlit: true }); }
  const gar = new THREE.Group(); gar.position.y = 0.6; body.add(gar);
  part(gar, G.ball, STONE, { p: [0, 0.38, -0.02], s: [0.34, 0.3, 0.28], ol: 0.06 });
  for (const s of [-1, 1]) part(gar, G.ball, STONE_L, { p: [s * 0.13, 0.48, 0.18], s: [0.15, 0.11, 0.1], ol: 0.12 });
  for (const y of [0.3, 0.22]) for (const s of [-1, 1]) part(gar, G.ball, STONE_L, { p: [s * 0.06, y, 0.22], s: [0.06, 0.04, 0.04], ol: 0 });
  const head = new THREE.Group(); head.position.set(0, 0.74, 0.1); gar.add(head);
  part(head, G.ball, STONE, { s: [0.24, 0.21, 0.22], ol: 0.08 });
  part(head, G.ball, STONE, { p: [0, -0.07, 0.13], s: [0.16, 0.11, 0.13], ol: 0.12 });
  for (const s of [-1, 1]) {
    part(head, G.cone, STONE, { p: [s * 0.24, 0.17, -0.04], r: [-0.1, 0, s * -0.75], s: [0.09, 0.32, 0.06], ol: 0.2 });
    part(head, G.cone, STONE_D, { p: [s * 0.235, 0.165, -0.01], r: [-0.1, 0, s * -0.75], s: [0.05, 0.22, 0.02], ol: 0 });
  }
  for (const [x, a] of [[-0.08, 0.3], [0, 0], [0.08, -0.3]]) part(head, G.cone, STONE, { p: [x, 0.22, -0.02], r: [-0.4, 0, a], s: [0.05, 0.14, 0.05], ol: 0.2 });
  const eyes = [sharpEye(head, -0.09, 0.02, 0.19, 0.075, '#e8402a', { tilt: 0.45 }), sharpEye(head, 0.09, 0.02, 0.19, 0.075, '#e8402a', { tilt: 0.45 })];
  brow(head, -0.09, 0.08, 0.2, 0.13, { th: 0.04, color: STONE_D, tilt: 0.55 }); brow(head, 0.09, 0.08, 0.2, 0.13, { th: 0.04, color: STONE_D, tilt: 0.55 });
  grin(head, { p: [0, -0.09, 0.245], w: 0.14, h: 0.075, R: 0.18, top: 7, bot: 6, inside: '#3a2a2a' });
  // arms gripping the edge, crouched legs
  for (const s of [-1, 1]) {
    part(gar, G.ball, STONE, { p: [s * 0.3, 0.52, 0.04], s: [0.14, 0.14, 0.14], ol: 0.2 });
    limb(gar, [s * 0.32, 0.5, 0.06], [s * 0.3, 0.12, 0.26], 0.085, STONE);
    part(gar, G.ball, STONE_L, { p: [s * 0.3, 0.05, 0.3], s: [0.1, 0.06, 0.12], ol: 0.2 });
    claws(gar, [s * 0.3, 0.02, 0.43], 3, 0.07, STONE_L, { r: [Math.PI / 2 + 0.6, 0, 0], spread: 0.05 });
    part(gar, G.ball, STONE, { p: [s * 0.32, 0.17, -0.06], s: [0.15, 0.14, 0.2], ol: 0.2 });
    part(gar, G.ball, STONE_D, { p: [s * 0.36, 0.04, 0.1], s: [0.09, 0.05, 0.12], ol: 0.2 });
  }
  // the wings: a stone frame over a tan membrane
  const WING = smoothShape([[0, 0], [0.12, 0.35], [0.35, 0.75], [0.5, 0.95], [0.6, 0.62], [0.7, 0.2], [0.55, 0.26], [0.47, -0.02], [0.32, 0.08], [0.2, -0.18]], 6);
  const FRAME = smoothShape([[0, 0], [0.12, 0.35], [0.35, 0.75], [0.5, 0.95], [0.58, 0.66], [0.4, 0.5], [0.22, 0.2]], 6);
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group(); w.position.set(s * 0.22, 0.55, -0.2); w.rotation.set(0, s * -0.55, s * -0.15); gar.add(w);
    part(w, sslab(WING.map(([x, y]) => [x * 0.85, y * 0.85]), 0.035), MEMB, { s: [s, 1, 1], ol: 0.1 });
    part(w, sslab(FRAME.map(([x, y]) => [x * 0.85, y * 0.85]), 0.05), STONE, { p: [0, 0, 0.02], s: [s, 1, 1], ol: 0.1 });
    return w;
  });
  const tail = new THREE.Group(); tail.position.set(0, 0.2, -0.25); gar.add(tail);
  taper(tail, [[0, 0, 0], [0.1, -0.1, -0.2], [0.3, -0.18, -0.25], [0.42, -0.3, -0.12]], 0.06, 0.015, STONE);
  return { root, update(t, moving) {
    const h = hop(gar, t, moving, { rate: 1.2, height: 0.18, squash: 0.1 });
    gar.position.y = 0.6 + h * 0.18;
    const f = moving ? Math.sin(t * 9) : Math.sin(t * 1.2) * 0.2;
    wings[0].rotation.y = 0.55 + f * 0.35; wings[1].rotation.y = -0.55 - f * 0.35;
    head.rotation.y = Math.sin(t * 0.7) * 0.15;
    tail.rotation.y = Math.sin(t * 1.8) * 0.2;
    blink(t, eyes, 4.2, 0.5);
  } };
};

// ---- Iron Fiend: a golden armoured demon soldier, spiked horned helm with green eyes, swinging a chain flail ----
D.iron_fiend = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GOLD = '#cfae4c', GOLD_L = '#ecd68c', GOLD_D = '#8e6c22', DARK = '#3a3540';
  const legs = [-1, 1].map((s) => {
    const L = new THREE.Group(); L.position.set(s * 0.14, 0.72, 0); body.add(L);
    limb(L, [0, 0, 0], [s * 0.03, -0.32, 0.04], 0.085, GOLD);
    part(L, G.ball, GOLD_L, { p: [s * 0.03, -0.32, 0.06], s: [0.08, 0.08, 0.08], ol: 0.2 });
    part(L, G.cone, GOLD, { p: [s * 0.03, -0.3, 0.14], r: [Math.PI / 2, 0, 0], s: [0.04, 0.12, 0.04], ol: 0.3 });
    limb(L, [s * 0.03, -0.32, 0.04], [s * 0.03, -0.62, 0], 0.09, GOLD);
    part(L, G.cone, GOLD_D, { p: [s * 0.03, -0.66, 0.1], r: [Math.PI / 2, 0, 0], s: [0.07, 0.3, 0.05], ol: 0.2 });
    part(L, G.ball, GOLD_D, { p: [s * 0.03, -0.66, 0], s: [0.09, 0.06, 0.1], ol: 0.2 });
    return L;
  });
  part(body, BOX, DARK, { p: [0, 0.76, 0], s: [0.34, 0.14, 0.22], ol: 0.1 });
  part(body, G.cone, GOLD, { p: [0, 0.66, 0.1], r: [Math.PI, 0, 0], s: [0.12, 0.2, 0.04], ol: 0.2 });
  part(body, new RoundedBoxGeometry(0.5, 0.42, 0.32, 3, 0.1), GOLD, { p: [0, 1.04, 0], ol: 0.05 });
  part(body, G.cone, GOLD_L, { p: [0, 1.06, 0.165], r: [Math.PI / 2 + Math.PI, 0, Math.PI], s: [0.14, 0.2, 0.02], ol: 0.2 });
  for (const y of [0.92, 0.85]) part(body, BOX, GOLD_D, { p: [0, y, 0.14], s: [0.3, 0.025, 0.04], ol: 0 });
  for (const s of [-1, 1]) {
    part(body, G.ball, GOLD, { p: [s * 0.32, 1.2, 0], s: [0.16, 0.12, 0.16], ol: 0.12 });
    part(body, G.cone, GOLD_L, { p: [s * 0.4, 1.32, 0], r: [0, 0, s * -0.7], s: [0.05, 0.22, 0.05], ol: 0.2 });
    part(body, G.cone, GOLD_L, { p: [s * 0.3, 1.33, -0.02], r: [0, 0, s * -0.25], s: [0.04, 0.16, 0.04], ol: 0.2 });
  }
  const head = new THREE.Group(); head.position.set(0, 1.42, 0.03); body.add(head);
  part(head, G.ball, GOLD, { s: [0.2, 0.21, 0.21], ol: 0.08 });
  part(head, G.ball, DARK, { p: [0, -0.05, 0.08], s: [0.15, 0.12, 0.15], ol: 0 });
  part(head, G.cone, GOLD, { p: [0, 0.04, 0.2], r: [Math.PI + 0.25, 0, 0], s: [0.07, 0.22, 0.04], ol: 0.2 });
  part(head, G.cone, GOLD_L, { p: [0, 0.2, 0.06], r: [-0.5, 0, 0], s: [0.06, 0.25, 0.05], ol: 0.2 });
  for (const s of [-1, 1]) {
    part(head, G.cone, GOLD, { p: [s * 0.2, 0.18, -0.02], r: [-0.2, 0, s * -0.55], s: [0.06, 0.36, 0.05], ol: 0.2 });
    part(head, G.cone, GOLD_L, { p: [s * 0.28, 0.0, -0.02], r: [0, 0, s * -1.45], s: [0.05, 0.28, 0.04], ol: 0.2 });
  }
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.07, -0.02, 0.2); e.rotation.set(0, s * 0.3, s * 0.4); head.add(e); eyes.push(e);
    part(e, G.ballLo, '#3ce8b0', { s: [0.05, 0.022, 0.02], ol: 0, unlit: true });
    part(e, G.ballLo, '#d8fff0', { s: [0.025, 0.01, 0.024], ol: 0, unlit: true });
  }
  grin(head, { p: [0, -0.1, 0.205], w: 0.1, h: 0.045, R: 0.18, top: 6, bot: 5, inside: '#120e14' });
  // arms: a fist, and the flail
  const armR = chain(body, [-0.33, 1.13, 0.02], [[-0.08, -0.25, 0.08], [-0.04, -0.48, 0.12]], 0.065, 0.06, GOLD, DARK);
  part(armR, G.ball, GOLD_D, { p: [-0.04, -0.5, 0.13], s: [0.08, 0.08, 0.08], ol: 0.2 });
  part(armR, G.cone, GOLD_L, { p: [-0.1, -0.3, 0.08], r: [0, 0, 1.3], s: [0.04, 0.14, 0.04], ol: 0.3 });
  const armL = chain(body, [0.33, 1.13, 0.02], [[0.1, -0.22, 0.14], [0.1, -0.38, 0.32]], 0.065, 0.06, GOLD, DARK);
  part(armL, G.ball, GOLD_D, { p: [0.1, -0.4, 0.34], s: [0.08, 0.08, 0.08], ol: 0.2 });
  limb(armL, [0.1, -0.4, 0.34], [0.1, -0.4, 0.58], 0.035, '#6a5030');
  const flail = new THREE.Group(); flail.position.set(0.1, -0.4, 0.6); armL.add(flail);
  links(flail, [[0, 0, 0], [0.02, -0.2, 0.02], [0, -0.42, 0]], 7, 0.03, GOLD_D);
  const mace = new THREE.Group(); mace.position.set(0, -0.52, 0); flail.add(mace);
  part(mace, G.ball, GOLD, { s: [0.12, 0.12, 0.12], ol: 0.12 });
  for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0.6, 0.6, 0.5], [-0.6, 0.6, -0.5], [0.6, -0.6, -0.5], [-0.6, -0.6, 0.5]]) {
    const v = V3(d).normalize(), m = part(mace, G.cone, GOLD_L, { p: v.clone().multiplyScalar(0.14).toArray(), s: [0.035, 0.1, 0.035], ol: 0.3 });
    m.quaternion.setFromUnitVectors(UP, v);
  }
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2) : 0;
    body.position.y = moving ? Math.abs(s) * 0.04 : 0;
    legs[0].rotation.x = s * 0.5; legs[1].rotation.x = -s * 0.5;
    armR.rotation.x = -s * 0.4;
    armL.rotation.x = moving ? 0.1 + s * 0.2 : Math.sin(t * 1.2) * 0.05;
    flail.rotation.x = Math.sin(t * (moving ? 5 : 2)) * (moving ? 0.9 : 0.25);
    flail.rotation.z = Math.cos(t * (moving ? 5 : 2)) * (moving ? 0.5 : 0.1);
    mace.rotation.y = t * 2;
    head.rotation.y = Math.sin(t * 0.9) * 0.12;
    for (const e of eyes) e.scale.y = ((t + 0.7) % 3.9) < 0.12 ? 0.2 : 1;
  } };
};

// ---- Gust Devil: a purple devil with long feather ears, a teal whirlwind coiled round its body, riding the wind ----
D.gust_devil = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const PURPLE = '#9a5bb8', PURPLE_D = '#6c3e90', TEAL = '#2fc6b2', TEAL_L = '#a6ecd2', RED = '#e8705a';
  const legs = [-1, 1].map((s) => {
    const L = chain(body, [s * 0.13, 0.45, 0], [[s * 0.06, -0.2, 0.07], [s * 0.03, -0.4, -0.03]], 0.06, 0.05, TEAL);
    part(L, G.ball, TEAL, { p: [s * 0.03, -0.42, 0.03], s: [0.08, 0.04, 0.12], ol: 0.2 });
    claws(L, [s * 0.03, -0.43, 0.15], 3, 0.08, TEAL, { spread: 0.04 });
    return L;
  });
  part(body, G.ball, PURPLE, { p: [0, 0.7, 0], s: [0.27, 0.32, 0.25], ol: 0.06 });
  part(body, G.ball, '#c08ad6', { p: [0, 0.66, 0.1], s: [0.18, 0.22, 0.16], ol: 0 });
  const coil = new THREE.Group(); coil.position.y = 0.42; body.add(coil);
  const hel = []; for (let i = 0; i <= 60; i++) { const u = i / 60, a = u * Math.PI * 5; hel.push([Math.sin(a) * (0.33 - u * 0.08), u * 0.5, Math.cos(a) * (0.3 - u * 0.07)]); }
  taper(coil, hel, 0.05, 0.065, TEAL, { segs: 120 });
  const head = new THREE.Group(); head.position.set(0, 1.12, 0.04); body.add(head);
  part(head, G.ball, PURPLE, { s: [0.25, 0.23, 0.23], ol: 0.08 });
  part(head, G.ball, PURPLE, { p: [0, -0.08, 0.13], s: [0.15, 0.1, 0.12], ol: 0.12 });
  for (const s of [-1, 1]) part(head, G.cone, TEAL, { p: [s * 0.22, -0.08, 0.04], r: [0, 0, s * -1.9], s: [0.06, 0.18, 0.04], ol: 0.2 });
  const EAR = smoothShape([[0, 0], [0.09, 0.22], [0.1, 0.55], [0.03, 0.85], [-0.04, 0.6], [-0.07, 0.25]], 6);
  const EARIN = smoothShape([[0, 0.05], [0.04, 0.3], [0.03, 0.6], [-0.02, 0.35]], 6);
  const ears = [-1, 1].map((s) => {
    const e = new THREE.Group(); e.position.set(s * 0.12, 0.14, -0.04); e.rotation.set(-0.35, 0, s * -0.5); head.add(e);
    part(e, sslab(EAR, 0.035), TEAL, { ol: 0.1 });
    part(e, sslab(EARIN, 0.01), RED, { p: [0, 0, 0.03], ol: 0 });
    return e;
  });
  for (const s of [-1, 1]) part(head, G.cone, PURPLE_D, { p: [s * 0.07, 0.22, 0.05], r: [0, 0, s * -0.3], s: [0.035, 0.1, 0.035], ol: 0.3 });
  const eyes = [sharpEye(head, -0.1, 0.02, 0.2, 0.085, '#2fc6b2', { white: '#f8f2c0', tilt: 0.4 }), sharpEye(head, 0.1, 0.02, 0.2, 0.085, '#2fc6b2', { white: '#f8f2c0', tilt: 0.4 })];
  brow(head, -0.1, 0.08, 0.21, 0.12, { th: 0.035, color: PURPLE_D }); brow(head, 0.1, 0.08, 0.21, 0.12, { th: 0.035, color: PURPLE_D });
  grin(head, { p: [0, -0.1, 0.245], w: 0.11, h: 0.055, R: 0.16, top: 6, bot: 5, inside: '#3a1a40' });
  // a long streamer, and a tail ending in a feather tuft
  const ribbon = new THREE.Group(); ribbon.position.set(-0.12, 0.1, -0.12); head.add(ribbon);
  taper(ribbon, [[0, 0, 0], [-0.3, 0.1, -0.15], [-0.5, -0.2, -0.2], [-0.5, -0.6, -0.1], [-0.35, -0.85, 0.05]], 0.035, 0.012, TEAL);
  const tail = new THREE.Group(); tail.position.set(0, 0.6, -0.22); body.add(tail);
  taper(tail, [[0, 0, 0], [0.08, -0.05, -0.25], [0.2, 0.08, -0.48], [0.25, 0.3, -0.6]], 0.1, 0.04, PURPLE);
  const tuft = flame(tail, [0.25, 0.28, -0.6], 0.38, { c1: TEAL, c2: TEAL_L, r: [-0.7, 0, -0.2] }); tuft.children.forEach((k) => k.scale.x = 1.6);
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.7, height: 0.3, squash: 0.12 });
    const s = moving ? Math.sin(t * Math.PI * 1.7 * 2) : 0;
    legs[0].rotation.x = s * 0.3; legs[1].rotation.x = -s * 0.3;
    coil.rotation.y = t * (moving ? 7 : 3);
    ears[0].rotation.z = 0.5 + Math.sin(t * 6) * 0.08; ears[1].rotation.z = -0.5 - Math.sin(t * 6 + 1) * 0.08;
    ribbon.rotation.z = Math.sin(t * 3) * 0.2; ribbon.rotation.x = Math.sin(t * 2.3) * 0.15;
    tail.rotation.y = Math.sin(t * 2.5) * 0.3; tuft.scale.y = 1 + Math.sin(t * 8) * 0.12;
    blink(t, eyes, 3.3, 0.9);
  } };
};

// ---- Blaze Ogre: a hulking red ogre with a mane of fire, back spikes, a raised fist and a gold-banded spiked club ----
D.blaze_ogre = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const RED = '#c8473a', RED_L = '#dc6450', RED_D = '#94302c', CLUB = '#7a4a2a', GOLD = '#d8a040', SPIKE = '#ece0c4';
  const legs = [-1, 1].map((s) => {
    const L = new THREE.Group(); L.position.set(s * 0.26, 0.42, 0); body.add(L);
    part(L, G.ball, RED, { s: [0.17, 0.2, 0.18], ol: 0.12 });
    limb(L, [0, 0, 0], [s * 0.04, -0.32, 0.06], 0.1, RED);
    part(L, G.ball, RED_D, { p: [s * 0.04, -0.36, 0.12], s: [0.13, 0.07, 0.17], ol: 0.2 });
    claws(L, [s * 0.04, -0.38, 0.28], 3, 0.07, SPIKE, { spread: 0.06 });
    return L;
  });
  part(body, G.ball, RED, { p: [0, 0.82, 0], s: [0.46, 0.42, 0.38], ol: 0.06 });
  for (const s of [-1, 1]) part(body, G.ball, RED_L, { p: [s * 0.17, 0.95, 0.24], s: [0.2, 0.15, 0.13], ol: 0.12 });
  for (const y of [0.74, 0.62]) for (const s of [-1, 1]) part(body, G.ball, RED_L, { p: [s * 0.08, y, 0.32], s: [0.08, 0.05, 0.05], ol: 0 });
  for (const [x, y, z, a] of [[0, 1.12, -0.25, -0.7], [0.18, 1.02, -0.3, -0.9], [-0.18, 1.02, -0.3, -0.9], [0, 0.9, -0.36, -1.2]]) part(body, G.cone, SPIKE, { p: [x, y, z], r: [a, 0, -x], s: [0.06, 0.2, 0.06], ol: 0.2 });
  // the mane of fire behind the head and shoulders
  const flames = [];
  for (let i = 0; i < 7; i++) { const a = -1.3 + i * (2.6 / 6); flames.push(flame(body, [Math.sin(a) * 0.4, 1.12 + Math.cos(a) * 0.12, -0.12 - Math.abs(Math.sin(a)) * 0.05], 0.48 + (i % 2) * 0.1, { r: [-0.25, 0, -a * 0.55] })); }
  const head = new THREE.Group(); head.position.set(0, 1.2, 0.24); body.add(head);
  part(head, G.ball, RED, { s: [0.25, 0.23, 0.23], ol: 0.08 });
  part(head, G.ball, RED, { p: [0, -0.07, 0.12], s: [0.18, 0.12, 0.14], ol: 0.12 });
  part(head, G.ballLo, RED_D, { p: [0, -0.02, 0.24], s: [0.05, 0.035, 0.03], ol: 0.3 });
  for (const s of [-1, 1]) part(head, G.cone, RED, { p: [s * 0.25, 0.12, -0.04], r: [0, 0, s * -0.85], s: [0.08, 0.28, 0.05], ol: 0.2 });
  part(head, G.cone, SPIKE, { p: [0.02, 0.27, 0.0], r: [-0.2, 0, -0.1], s: [0.045, 0.18, 0.045], ol: 0.2 });
  const eyes = [sharpEye(head, -0.1, 0.05, 0.2, 0.08, '#f2b62a', { tilt: 0.4 }), sharpEye(head, 0.1, 0.05, 0.2, 0.08, '#f2b62a', { tilt: 0.4 })];
  brow(head, -0.1, 0.11, 0.21, 0.13, { th: 0.045, color: RED_D, tilt: 0.5 }); brow(head, 0.1, 0.11, 0.21, 0.13, { th: 0.045, color: RED_D, tilt: 0.5 });
  grin(head, { p: [0, -0.1, 0.25], w: 0.16, h: 0.08, R: 0.2, top: 8, bot: 7, inside: '#3a0e10' });
  // the raised fist and the club arm
  const armR = chain(body, [-0.42, 1.0, 0.05], [[-0.2, 0.18, 0.2], [0.05, 0.38, 0.12]], 0.1, 0.09, RED);
  part(armR, G.ball, RED, { p: [0.05, 0.4, 0.12], s: [0.13, 0.13, 0.13], ol: 0.12 });
  const armL = chain(body, [0.42, 0.98, 0.05], [[0.14, -0.25, 0.12], [0.16, -0.45, 0.3]], 0.1, 0.09, RED);
  part(armL, G.ball, RED, { p: [0.16, -0.46, 0.32], s: [0.11, 0.11, 0.11], ol: 0.12 });
  const club = new THREE.Group(); club.position.set(0.16, -0.46, 0.32); club.quaternion.setFromUnitVectors(UP, V3([0.75, -0.35, 0.55]).normalize()); armL.add(club);
  part(club, G.cyl, CLUB, { p: [0, 0.15, 0], s: [0.04, 0.45, 0.04], ol: 0.2 });
  part(club, new THREE.CylinderGeometry(0.11, 0.07, 0.5, 18), CLUB, { p: [0, 0.6, 0], ol: 0.1 });
  for (const y of [0.42, 0.78]) part(club, G.cyl, GOLD, { p: [0, y, 0], s: [0.1 + (y - 0.35) * 0.06, 0.05, 0.1 + (y - 0.35) * 0.06], ol: 0.2 });
  for (let i = 0; i < 8; i++) { const a = i * 2.4, y = 0.5 + (i % 4) * 0.08, v = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)); const m = part(club, G.cone, SPIKE, { p: [v.x * 0.11, y, v.z * 0.11], s: [0.03, 0.09, 0.03], ol: 0.3 }); m.quaternion.setFromUnitVectors(UP, v); }
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 1.8, roll: 0.08, bob: 0.06 });
    const s = moving ? Math.sin(t * Math.PI * 1.8) : 0;
    legs[0].rotation.x = s * 0.4; legs[1].rotation.x = -s * 0.4;
    armL.rotation.x = moving ? -0.3 + Math.max(0, Math.sin(t * 3.6)) * 0.9 - 0.3 : Math.sin(t * 1.3) * 0.06;
    armR.rotation.z = Math.sin(t * (moving ? 6 : 1.5)) * (moving ? 0.15 : 0.05);
    for (let i = 0; i < flames.length; i++) { flames[i].scale.y = 1 + 0.2 * Math.sin(t * 10 + i * 1.3); flames[i].scale.x = 1 - 0.07 * Math.sin(t * 8 + i); }
    blink(t, eyes, 3.6, 0.4);
  } };
};

// ---- Snow Demon: a fluffy white quadruped with cyan stripes, curled horns and ice-crystal horns, a fanged grin ----
D.snow_demon = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const WHITE = '#eef3f4', SHADE = '#a9c0c6', CYAN = '#3cc6d2', ICE = '#9eeef2', HORN = '#6a5a5e';
  const ICEG = new THREE.ConeGeometry(1, 1, 6);
  part(body, G.ball, WHITE, { p: [0, 0.68, -0.15], s: [0.46, 0.4, 0.58], ol: 0.06 });
  part(body, G.ball, WHITE, { p: [0, 0.72, 0.25], s: [0.38, 0.38, 0.3], ol: 0.06 });
  for (let i = 0; i < 12; i++) { const a = -1.3 + (i % 6) * 0.52, side = i < 6 ? 1 : -1; const v = new THREE.Vector3(side * Math.cos(a) * 0.6, Math.sin(a) * 0.5 - 0.3, 0).normalize(); const m = part(body, G.cone, WHITE, { p: [side * (0.36 + Math.cos(a) * 0.08), 0.62 + Math.sin(a) * 0.25, -0.35 + (i % 3) * 0.3], s: [0.08, 0.2, 0.08], ol: 0.12 }); m.quaternion.setFromUnitVectors(UP, v); }
  for (let i = 0; i < 5; i++) part(body, G.cone, WHITE, { p: [-0.24 + i * 0.12, 0.42, 0.4], r: [Math.PI - 0.3, 0, (i - 2) * 0.15], s: [0.07, 0.18, 0.06], ol: 0.12 });
  for (const [x, y, z, rz] of [[0.44, 0.75, -0.2, -0.4], [0.42, 0.62, 0.0, -0.6], [-0.44, 0.75, -0.2, 0.4], [-0.42, 0.62, 0.0, 0.6], [0.3, 0.95, -0.45, -0.3], [-0.3, 0.95, -0.45, 0.3]]) part(body, G.ball, CYAN, { p: [x, y, z], r: [0, Math.sign(x) * 1.3, rz], s: [0.14, 0.03, 0.02], ol: 0 });
  for (const [z, h] of [[0.0, 0.32], [-0.25, 0.26], [-0.5, 0.2]]) part(body, ICEG, ICE, { p: [0, 1.06 - z * 0.1, z], r: [-0.3, 0, 0], s: [0.06, h, 0.06], ol: 0.2 });
  // the head with mane, curled horns and ice horns
  const head = new THREE.Group(); head.position.set(0, 1.02, 0.45); body.add(head);
  part(head, G.ball, WHITE, { s: [0.24, 0.22, 0.24], ol: 0.08 });
  part(head, G.ball, WHITE, { p: [0, -0.07, 0.19], s: [0.15, 0.11, 0.13], ol: 0.12 });
  for (let i = 0; i < 7; i++) { const a = -1.4 + i * 0.47; part(head, G.cone, WHITE, { p: [Math.sin(a) * 0.24, Math.cos(a) * 0.18 - 0.04, -0.1], r: [-1.2, 0, -a * 0.9], s: [0.07, 0.2, 0.06], ol: 0.12 }); }
  for (const s of [-1, 1]) {
    taper(head, [[s * 0.15, 0.12, -0.02], [s * 0.28, 0.18, -0.1], [s * 0.33, 0.02, -0.14], [s * 0.26, -0.08, -0.04], [s * 0.22, -0.02, 0.04]], 0.05, 0.015, HORN);
    part(head, ICEG, ICE, { p: [s * 0.1, 0.32, -0.04], r: [-0.25, 0, s * -0.35], s: [0.05, 0.32, 0.05], ol: 0.2 });
    part(head, ICEG, ICE, { p: [s * 0.2, 0.22, -0.06], r: [-0.3, 0, s * -0.8], s: [0.035, 0.2, 0.035], ol: 0.2 });
  }
  const eyes = [sharpEye(head, -0.1, 0.04, 0.2, 0.075, CYAN, { tilt: 0.45 }), sharpEye(head, 0.1, 0.04, 0.2, 0.075, CYAN, { tilt: 0.45 })];
  brow(head, -0.1, 0.1, 0.21, 0.12, { th: 0.035, color: SHADE, tilt: 0.55 }); brow(head, 0.1, 0.1, 0.21, 0.12, { th: 0.035, color: SHADE, tilt: 0.55 });
  grin(head, { p: [0, -0.1, 0.31], w: 0.13, h: 0.065, R: 0.16, top: 7, bot: 6, inside: '#2a3a48' });
  // four thick legs with ice claws
  const legs = [];
  for (const [x, z] of [[-1, 0.28], [1, 0.28], [-1, -0.5], [1, -0.5]]) {
    const L = new THREE.Group(); L.position.set(x * 0.27, 0.5, z); body.add(L); legs.push(L);
    part(L, G.ball, WHITE, { s: [0.16, 0.18, 0.18], ol: 0.12 });
    limb(L, [0, 0, 0], [x * 0.04, -0.4, 0.04], 0.1, SHADE);
    part(L, G.ball, SHADE, { p: [x * 0.04, -0.43, 0.08], s: [0.12, 0.06, 0.15], ol: 0.2 });
    claws(L, [x * 0.04, -0.44, 0.22], 3, 0.09, CYAN, { spread: 0.06 });
  }
  // the big fluffy curled tail
  const tail = new THREE.Group(); tail.position.set(0, 0.8, -0.65); body.add(tail);
  const tc = new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0.15, -0.3], [0, 0.5, -0.4], [0, 0.8, -0.25], [0, 0.85, 0.0]].map(V3));
  for (let i = 0; i < 8; i++) { const u = i / 7, r = 0.13 + Math.sin(u * Math.PI) * 0.1; part(tail, G.ball, i % 3 === 2 ? '#d6eef2' : WHITE, { p: tc.getPointAt(u).toArray(), s: [r, r, r], ol: 0.1 }); }
  for (const u of [0.3, 0.65]) part(tail, G.ball, CYAN, { p: tc.getPointAt(u).toArray(), s: [0.2, 0.04, 0.2], r: [0.6, 0, 0], ol: 0 });
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2) : 0;
    body.position.y = moving ? Math.abs(s) * 0.05 : Math.sin(t * 2) * 0.01;
    legs[0].rotation.x = legs[3].rotation.x = s * 0.45; legs[1].rotation.x = legs[2].rotation.x = -s * 0.45;
    tail.rotation.z = Math.sin(t * 2) * 0.15; tail.rotation.x = Math.sin(t * 1.6) * 0.06;
    head.rotation.y = Math.sin(t * 0.8) * 0.15; head.rotation.x = moving ? s * 0.05 : 0;
    blink(t, eyes, 3.8, 0.3);
  } };
};

// ---- Dream Imp: a round purple imp in a teal nightcap, star eyes and a toothy grin, hugging its pillow, bat wings ----
D.dream_imp = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const PURPLE = '#9356b4', PURPLE_D = '#6c3e8a', CAP = '#2fbca8', WHITE = '#f4f4f2', STAR = '#f2d56a', PILLOW = '#3aa59e', MOON = '#e9a95a', MEMB = '#5b4a6e';
  const legs = [-1, 1].map((s) => {
    const L = new THREE.Group(); L.position.set(s * 0.15, 0.28, 0); body.add(L);
    limb(L, [0, 0, 0], [s * 0.02, -0.2, 0.02], 0.08, PURPLE);
    part(L, G.ball, PURPLE, { p: [s * 0.02, -0.23, 0.06], s: [0.1, 0.06, 0.13], ol: 0.2 });
    return L;
  });
  part(body, G.ball, PURPLE, { p: [0, 0.58, 0], s: [0.37, 0.38, 0.33], ol: 0.06 });
  const head = new THREE.Group(); head.position.set(0, 1.08, 0.04); body.add(head);
  part(head, G.ball, PURPLE, { s: [0.33, 0.29, 0.3], ol: 0.08 });
  // star eyes and a toothy grin
  const STARP = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.045 : 0.1; STARP.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const starG = sslab(STARP, 0.02);
  const eyes = [-1, 1].map((s) => { const e = new THREE.Group(); e.position.set(s * 0.13, 0.04, 0.27); e.rotation.set(-0.1, s * 0.4, s * -0.15); head.add(e); part(e, starG, STAR, { ol: 0.3 }); return e; });
  grin(head, { p: [0, -0.1, 0.285], w: 0.15, h: 0.08, R: 0.3, top: 6, bot: 5, inside: '#3a1a40' });
  // the nightcap with its brim and pompom
  const cap = new THREE.Group(); cap.position.set(0, 0.16, -0.02); cap.rotation.z = 0.2; head.add(cap);
  part(cap, new THREE.TorusGeometry(0.27, 0.075, 12, 32), WHITE, { r: [Math.PI / 2 - 0.15, 0, 0], ol: 0.08 });
  taper(cap, [[0, 0.0, 0], [0.02, 0.25, -0.03], [-0.1, 0.45, -0.06], [-0.3, 0.45, -0.08], [-0.42, 0.28, -0.08]], 0.27, 0.05, CAP, { segs: 32, rad: 16 });
  const pom = part(cap, G.ball, WHITE, { p: [-0.43, 0.24, -0.08], s: [0.1, 0.1, 0.1], ol: 0.12 });
  // the pillow hugged in front, a crescent moon cushion behind
  const pillow = new THREE.Group(); pillow.position.set(0.02, 0.62, 0.33); pillow.rotation.set(0.1, 0, -0.35); body.add(pillow);
  part(pillow, new RoundedBoxGeometry(0.46, 0.38, 0.16, 4, 0.08), PILLOW, { ol: 0.06 });
  for (const [x, y] of [[-0.23, 0.19], [0.23, -0.19], [0.23, 0.19], [-0.23, -0.19]]) part(pillow, G.ballLo, PILLOW, { p: [x, y, 0], s: [0.05, 0.05, 0.05], ol: 0.3 });
  const MOONP = smoothShape([[0, 0.3], [0.2, 0.22], [0.3, 0], [0.2, -0.22], [0, -0.3], [0.1, -0.15], [0.14, 0], [0.1, 0.15]], 6);
  part(body, sslab(MOONP, 0.08), MOON, { p: [-0.36, 0.6, 0.15], r: [0, -0.5, 0.2], s: [-1, 1, 1], ol: 0.08 });
  for (const s of [-1, 1]) { chain(body, [s * 0.3, 0.78, 0.05], [[-s * 0.12, -0.08, 0.32]], 0.06, 0.06, PURPLE); part(body, G.ball, PURPLE, { p: [s * 0.18, 0.7, 0.4], s: [0.07, 0.07, 0.07], ol: 0.2 }); }
  // bat wings and a devil tail
  const wings = [-1, 1].map((s) => batWing(body, [s * 0.25, 0.75, -0.18], 0.75, s, MEMB));
  const tail = new THREE.Group(); tail.position.set(0, 0.35, -0.28); body.add(tail);
  taper(tail, [[0, 0, 0], [0.1, -0.15, -0.2], [0.3, -0.18, -0.35], [0.45, -0.1, -0.4]], 0.05, 0.025, PURPLE);
  part(tail, sslab([[0, 0.08], [0.15, 0], [0, -0.08], [0.04, 0]], 0.03), PURPLE, { p: [0.45, -0.1, -0.4], r: [Math.PI / 2, 0, 0.3], ol: 0.2 });
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.4, height: 0.25, squash: 0.15 });
    const s = moving ? Math.sin(t * Math.PI * 2.8) : 0;
    legs[0].rotation.x = s * 0.4; legs[1].rotation.x = -s * 0.4;
    const f = Math.sin(t * (moving ? 10 : 4)); wings[0].rotation.y = 0.4 + f * 0.4; wings[1].rotation.y = -0.4 - f * 0.4;
    cap.rotation.z = 0.2 + Math.sin(t * 2.2) * 0.08; pom.position.y = 0.24 + Math.sin(t * 2.2 + 0.5) * 0.03;
    pillow.scale.set(1 + Math.sin(t * 2.4) * 0.03, 1 - Math.sin(t * 2.4) * 0.03, 1);
    head.rotation.z = Math.sin(t * 1.1) * 0.08;
    tail.rotation.y = Math.sin(t * 2.6) * 0.35;
    for (const e of eyes) e.rotation.z = Math.sin(t * 1.5) * 0.25;
  } };
};

// ---- Chain Wraith: a dark serpent demon in gold armour with a green eye glow, spiked chains with blades coiling round it ----
D.chain_wraith = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const DARK = '#3a1c28', DARK2 = '#5a2434', RED = '#c02e3e', GOLD = '#dcc68a', GOLD_D = '#9a8048', PURP = '#4a3a7a';
  const fl = new THREE.Group(); body.add(fl);
  part(fl, G.ball, DARK, { p: [0, 1.0, 0], s: [0.23, 0.3, 0.19], ol: 0.06 });
  for (let i = 0; i < 4; i++) part(fl, new THREE.TorusGeometry(0.2 - i * 0.015, 0.022, 6, 20, Math.PI), GOLD, { p: [0, 1.12 - i * 0.1, 0.02], r: [Math.PI / 2 - 0.2, 0, Math.PI], s: [1, 0.85, 1], ol: 0.2 });
  const tail = new THREE.Group(); tail.position.set(0, 0.78, 0); fl.add(tail);
  const tailPts = [[0, 0, 0], [0.05, -0.3, -0.1], [0.3, -0.55, -0.2], [0.52, -0.62, 0.05], [0.35, -0.65, 0.3], [0.05, -0.62, 0.32]];
  taper(tail, tailPts, 0.17, 0.02, DARK, { segs: 40 });
  const tcv = new THREE.CatmullRomCurve3(tailPts.map(V3));
  for (let i = 1; i < 7; i++) { const u = i / 8, m = part(tail, G.cone, i % 2 ? GOLD : RED, { p: tcv.getPointAt(u).toArray(), s: [0.035, 0.1, 0.035], ol: 0.3 }); m.position.y += 0.15 - u * 0.13; }
  // the armoured head
  const head = new THREE.Group(); head.position.set(0, 1.4, 0.08); fl.add(head);
  part(head, G.ball, GOLD, { s: [0.18, 0.18, 0.21], ol: 0.08 });
  part(head, G.cone, GOLD, { p: [0, -0.08, 0.19], r: [Math.PI / 2 + 0.6, 0, 0], s: [0.1, 0.2, 0.07], ol: 0.12 });
  part(head, G.ball, DARK, { p: [0, -0.12, 0.13], s: [0.1, 0.06, 0.1], ol: 0 });
  part(head, new THREE.OctahedronGeometry(1, 0), RED, { p: [0, 0.07, 0.19], s: [0.03, 0.05, 0.02], ol: 0.3 });
  for (const s of [-1, 1]) {
    part(head, G.cone, GOLD, { p: [s * 0.12, 0.22, -0.04], r: [-0.3, 0, s * -0.35], s: [0.05, 0.36, 0.05], ol: 0.2 });
    part(head, G.cone, GOLD_D, { p: [s * 0.22, 0.05, -0.04], r: [-0.2, 0, s * -1.2], s: [0.04, 0.26, 0.04], ol: 0.2 });
  }
  part(head, G.cone, GOLD_D, { p: [0, 0.12, -0.2], r: [-1.9, 0, 0], s: [0.05, 0.25, 0.05], ol: 0.2 });
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.075, 0.0, 0.18); e.rotation.set(0, s * 0.4, s * 0.45); head.add(e); eyes.push(e);
    part(e, G.ballLo, '#4af06a', { s: [0.045, 0.02, 0.02], ol: 0, unlit: true });
    part(e, G.ballLo, '#e0ffe0', { s: [0.02, 0.01, 0.024], ol: 0, unlit: true });
  }
  for (let i = 0; i < 5; i++) part(head, G.cone, '#ffffff', { p: [-0.05 + i * 0.025, -0.11, 0.2], r: [Math.PI, 0, 0], s: [0.008, 0.025, 0.008], ol: 0, unlit: true });
  // shoulders and thin armoured arms
  for (const s of [-1, 1]) {
    part(fl, G.ball, GOLD, { p: [s * 0.22, 1.18, 0], s: [0.11, 0.08, 0.11], ol: 0.2 });
    part(fl, G.cone, GOLD, { p: [s * 0.3, 1.26, 0], r: [0, 0, s * -0.9], s: [0.04, 0.18, 0.04], ol: 0.3 });
  }
  const arms = [-1, 1].map((s) => {
    const A = chain(fl, [s * 0.24, 1.14, 0.02], [[s * 0.14, -0.2, 0.08], [s * 0.1, -0.38, 0.18]], 0.035, 0.03, DARK2, PURP);
    limb(A, [s * 0.14, -0.2, 0.08], [s * 0.12, -0.3, 0.13], 0.045, GOLD);
    claws(A, [s * 0.1, -0.42, 0.2], 3, 0.06, GOLD_D, { r: [Math.PI, 0, 0], spread: 0.025 });
    return A;
  });
  // two chains with blades swinging round it
  const blade = (parent, p, dir) => {
    const g = new THREE.Group(); g.position.set(...p); parent.add(g);
    const m = part(g, G.cone, GOLD, { s: [0.06, 0.26, 0.02], ol: 0.2 }); m.quaternion.setFromUnitVectors(UP, V3(dir).normalize()); m.position.copy(V3(dir).normalize().multiplyScalar(0.12));
    part(g, G.cyl, RED, { s: [0.035, 0.05, 0.035], ol: 0.3 });
  };
  const chains = [-1, 1].map((s) => {
    const c = new THREE.Group(); c.position.set(s * 0.34, 0.74, 0.2); fl.add(c);
    const pts = [[0, 0, 0], [s * 0.2, 0.15, 0.1], [s * 0.42, 0.05, 0.05], [s * 0.5, -0.25, 0.15], [s * 0.38, -0.45, 0.3]];
    const cv = links(c, pts, 12, 0.025, GOLD_D);
    for (const u of [0.3, 0.7]) part(c, G.cyl, RED, { p: cv.getPointAt(u).toArray(), s: [0.035, 0.04, 0.035], ol: 0.3 });
    blade(c, pts[4], [-s * 0.3, -0.6, 0.4]);
    return c;
  });
  return { root, update(t, moving) {
    fl.position.y = Math.sin(t * 2.2) * 0.06;
    fl.rotation.x = moving ? 0.12 : 0;
    tail.rotation.y = Math.sin(t * 1.8) * 0.3; tail.rotation.z = Math.sin(t * 2.3) * 0.08;
    chains[0].rotation.set(Math.sin(t * 2.4) * 0.25, Math.sin(t * 1.7) * 0.3, Math.sin(t * 2) * 0.15);
    chains[1].rotation.set(Math.sin(t * 2.4 + 1.5) * 0.25, Math.sin(t * 1.7 + 1) * 0.3, Math.sin(t * 2 + 2) * 0.15);
    arms[0].rotation.x = Math.sin(t * 2) * 0.15; arms[1].rotation.x = Math.sin(t * 2 + 1.5) * 0.15;
    head.rotation.y = Math.sin(t * 0.9) * 0.15;
    for (const e of eyes) e.scale.x = 1 + Math.sin(t * 6) * 0.15;
  } };
};

// ---- Spider Demon: a purple-chested spider demon with a lime crest helmet, long orange horns and eight brown legs ----
D.spider_demon = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BROWN = '#8a6244', BROWN_D = '#5e3f2c', PURPLE = '#8a3c9c', PURPLE_D = '#5e2470', LIME = '#bcd877', HORN = '#c0733a';
  part(body, G.ball, BROWN, { p: [0, 0.68, -0.42], s: [0.36, 0.3, 0.4], ol: 0.06 });
  for (const z of [-0.3, -0.45, -0.6]) part(body, G.ball, PURPLE, { p: [0, 0.94 - Math.abs(z + 0.45) * 0.35, z], r: [0.2, 0, 0], s: [0.18 - Math.abs(z + 0.45) * 0.3, 0.04, 0.06], ol: 0 });
  part(body, G.ball, PURPLE, { p: [0, 0.86, 0.08], s: [0.21, 0.27, 0.17], ol: 0.06 });
  for (let i = 0; i < 5; i++) part(body, BOX, PURPLE_D, { p: [0, 0.94 - i * 0.07, 0.235 - i * 0.004], r: [0, 0, 0], s: [0.22 - i * 0.02, 0.018, 0.02], ol: 0 });
  part(body, G.cone, LIME, { p: [0, 1.02, 0.2], r: [Math.PI + 0.3, 0, 0], s: [0.12, 0.18, 0.03], ol: 0.2 });
  // the head with its lime helmet, flaps and horns
  const head = new THREE.Group(); head.position.set(0, 1.2, 0.14); body.add(head);
  part(head, G.ball, PURPLE, { s: [0.16, 0.16, 0.16], ol: 0.08 });
  part(head, new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), LIME, { p: [0, 0.03, -0.02], r: [-0.25, 0, 0], s: [0.19, 0.17, 0.2], ol: 0.08 });
  part(head, G.cone, LIME, { p: [0, 0.06, 0.15], r: [Math.PI + 0.35, 0, 0], s: [0.06, 0.16, 0.04], ol: 0.2 });
  const FLAP = smoothShape([[0, 0], [0.18, 0.1], [0.4, 0.06], [0.28, -0.04], [0.12, -0.08]], 6);
  for (const s of [-1, 1]) part(head, sslab(FLAP, 0.04), LIME, { p: [s * 0.13, 0.06, -0.02], r: [0, s * 0.5, s * 0.35], s: [s, 1, 1], ol: 0.1 });
  for (const s of [-1, 1]) taper(head, [[s * 0.06, 0.15, 0.04], [s * 0.1, 0.36, 0.0], [s * 0.18, 0.52, -0.12], [s * 0.3, 0.56, -0.2]], 0.04, 0.008, HORN);
  const eyes = [sharpEye(head, -0.07, -0.02, 0.135, 0.06, '#f2d24a', { white: '#f2d24a', tilt: 0.45 }), sharpEye(head, 0.07, -0.02, 0.135, 0.06, '#f2d24a', { white: '#f2d24a', tilt: 0.45 })];
  for (const s of [-1, 1]) part(head, G.ballLo, '#f2d24a', { p: [s * 0.035, 0.05, 0.15], s: [0.015, 0.015, 0.01], ol: 0, unlit: true });
  grin(head, { p: [0, -0.09, 0.145], w: 0.08, h: 0.035, R: 0.15, top: 5, bot: 4, inside: '#2a0e30' });
  // eight long jointed legs, purple at the claws
  const legs = [];
  [0.18, 0.04, -0.12, -0.3].forEach((z, i) => {
    for (const s of [-1, 1]) {
      const L = new THREE.Group(); L.position.set(s * 0.18, 0.86, z); L.rotation.y = s * (-0.95 + i * 0.65); body.add(L);
      const knee = [s * 0.42, 0.34, 0], foot = [s * 0.78, -0.84, 0];
      limb(L, [0, 0, 0], knee, 0.045, BROWN);
      part(L, G.ballLo, BROWN_D, { p: knee, s: [0.06, 0.06, 0.06], ol: 0.3 });
      limb(L, knee, [s * 0.7, -0.6, 0], 0.04, BROWN);
      limb(L, [s * 0.7, -0.6, 0], foot, 0.03, PURPLE);
      part(L, G.ballLo, PURPLE, { p: [s * 0.7, -0.6, 0], s: [0.045, 0.045, 0.045], ol: 0.3 });
      legs.push(L);
    }
  });
  return { root, update(t, moving) {
    const r = moving ? 9 : 1.5;
    body.position.y = moving ? Math.abs(Math.sin(t * r)) * 0.03 : Math.sin(t * 2) * 0.01;
    for (let i = 0; i < 8; i++) {
      const ph = t * r + (i % 2 === (i >> 1) % 2 ? 0 : Math.PI), s = i % 2 ? 1 : -1;
      legs[i].rotation.z = s * Math.max(0, Math.sin(ph)) * (moving ? 0.2 : 0.03);
      legs[i].rotation.x = Math.cos(ph) * (moving ? 0.15 : 0.02);
    }
    head.rotation.y = Math.sin(t * 0.8) * 0.15;
    blink(t, eyes, 3.5, 0.6);
  } };
};


// ---- Sand Djinn: a hulking purple djinn with one swept horn and a toothy grin, arms crossed, in a sand robe, a swirl of sand for a tail ----
D.sand_djinn = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const PURP = '#9a8aa0', PURP_L = '#b2a4b8', PURP_D = '#76687e', SAND = '#cdb07a', SAND_L = '#e2c894', SAND_D = '#a88a58';
  // the sand puddle
  for (const [x, z, r] of [[0, 0.05, 0.6], [-0.55, 0.3, 0.18], [0.45, -0.3, 0.3]]) part(root, G.ball, SAND_L, { p: [x, 0, z], s: [r, 0.03, r * 0.7], ol: 0.1 });
  // baggy trousers and purple feet
  const legs = [-1, 1].map((s) => {
    const L = new THREE.Group(); L.position.set(s * 0.2, 0.62, 0); body.add(L);
    part(L, G.ball, SAND, { p: [s * 0.04, -0.2, 0.02], s: [0.16, 0.24, 0.16], ol: 0.12 });
    part(L, G.cyl, SAND_D, { p: [s * 0.05, -0.44, 0.03], s: [0.11, 0.06, 0.11], ol: 0.2 });
    part(L, G.ball, PURP, { p: [s * 0.06, -0.55, 0.1], s: [0.13, 0.07, 0.19], ol: 0.12 });
    return L;
  });
  // the robe
  part(body, G.cyl, SAND, { p: [0, 0.75, 0], s: [0.3, 0.3, 0.24], ol: 0.08 });
  part(body, G.cone, SAND, { p: [0, 0.6, 0.18], r: [Math.PI, 0, 0], s: [0.22, 0.32, 0.05], ol: 0.12 });
  part(body, G.ball, SAND, { p: [0, 1.08, 0], s: [0.4, 0.34, 0.28], ol: 0.06 });
  part(body, G.cyl, SAND_D, { p: [0, 0.88, 0], s: [0.35, 0.05, 0.26], ol: 0.1 });
  part(body, new THREE.TorusGeometry(0.2, 0.07, 10, 24), SAND_L, { p: [0, 1.32, 0], r: [Math.PI / 2 + 0.2, 0, 0], s: [1.2, 1, 1], ol: 0.1 });
  // the head with one swept horn
  const head = new THREE.Group(); head.position.set(0, 1.45, 0.06); body.add(head);
  part(head, G.ball, PURP, { s: [0.18, 0.17, 0.18], ol: 0.08 });
  part(head, G.ball, PURP, { p: [0, -0.07, 0.08], s: [0.14, 0.09, 0.12], ol: 0.12 });
  taper(head, [[0, 0.12, 0.0], [0.03, 0.3, -0.05], [0.12, 0.44, -0.18], [0.24, 0.5, -0.3]], 0.08, 0.008, PURP);
  const eyes = [sharpEye(head, -0.07, 0.03, 0.155, 0.055, '#f2d24a', { white: '#f2d24a', tilt: 0.45 }), sharpEye(head, 0.07, 0.03, 0.155, 0.055, '#f2d24a', { white: '#f2d24a', tilt: 0.45 })];
  brow(head, -0.07, 0.07, 0.16, 0.1, { th: 0.035, color: PURP_D, tilt: 0.55 }); brow(head, 0.07, 0.07, 0.16, 0.1, { th: 0.035, color: PURP_D, tilt: 0.55 });
  grin(head, { p: [0, -0.08, 0.195], w: 0.11, h: 0.06, R: 0.14, top: 6, bot: 5, inside: '#3a1a2a' });
  // big shoulders and crossed arms
  const arms = new THREE.Group(); body.add(arms);
  for (const s of [-1, 1]) {
    part(arms, G.ball, PURP, { p: [s * 0.4, 1.18, 0.02], s: [0.2, 0.19, 0.2], ol: 0.1 });
    part(arms, G.ball, PURP, { p: [s * 0.44, 0.98, 0.14], s: [0.16, 0.2, 0.16], ol: 0.1 });
    part(arms, G.ball, PURP_L, { p: [s * 0.44, 1.18, 0.15], s: [0.1, 0.07, 0.06], ol: 0 });
  }
  part(arms, G.cap, PURP, { p: [0, 0.98, 0.3], r: [0, 0, Math.PI / 2 - 0.12], s: [0.24, 0.34, 0.22], ol: 0.1 });
  part(arms, G.cap, PURP, { p: [0, 1.05, 0.36], r: [0, 0, Math.PI / 2 + 0.12], s: [0.22, 0.32, 0.2], ol: 0.1 });
  for (const s of [-1, 1]) part(arms, G.ball, PURP_D, { p: [s * 0.36, s > 0 ? 0.96 : 1.08, 0.38], s: [0.1, 0.1, 0.09], ol: 0.12 });
  // the swirl of sand for a tail
  const tail = new THREE.Group(); tail.position.set(0.15, 0.8, -0.2); body.add(tail);
  taper(tail, [[0, 0, 0], [0.35, 0.15, -0.25], [0.55, 0.55, -0.3], [0.4, 0.85, -0.3], [0.1, 0.75, -0.35]], 0.2, 0.05, SAND, { segs: 40 });
  part(tail, G.ballLo, SAND, { p: [0.1, 0.75, -0.35], s: [0.05, 0.05, 0.05], ol: 0 });
  taper(tail, [[0, 0, 0], [-0.3, -0.25, -0.2], [-0.55, -0.6, -0.1], [-0.75, -0.78, 0.15]], 0.15, 0.03, SAND, { segs: 30 });
  const grains = [0, 1, 2, 3, 4].map(() => part(root, G.ballLo, SAND_L, { s: [0.03, 0.03, 0.03], ol: 0.3 }));
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 1.8) : 0;
    body.position.y = moving ? Math.abs(s) * 0.04 : 0;
    body.rotation.z = moving ? s * 0.04 : 0;
    legs[0].rotation.x = s * 0.4; legs[1].rotation.x = -s * 0.4;
    arms.position.y = Math.sin(t * 2) * 0.01;
    head.rotation.y = Math.sin(t * 0.8) * 0.15; head.rotation.x = -0.05 + Math.sin(t * 1.6) * 0.03;
    tail.rotation.y = Math.sin(t * 1.5) * 0.15; tail.rotation.z = Math.sin(t * 2) * 0.05;
    for (let i = 0; i < 5; i++) { const ph = (t * 0.5 + i / 5) % 1, a = i * 1.26 + t; grains[i].position.set(0.7 + Math.cos(a) * 0.2, 0.1 + ph * 1.2, -0.4 + Math.sin(a) * 0.2); grains[i].scale.setScalar(0.03 * (1 - ph)); }
    blink(t, eyes, 3.7, 0.2);
  } };
};

export default D;
