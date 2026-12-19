// render3d.js — a small software 3D renderer on a 2D canvas: sky and sun,
// the island heightfield in fog, runway, rings, landmarks and clouds.
// Everything is projected through one camera built from the aeroplane.

import { terrainHeight, groundColour, isWater, coastX, RUNWAY, RINGS,
         LIGHTHOUSE, TURBINES, BOATS, SCATTER, CLOUDS, hash2 } from './world.js';

export const VIEW = { w: 1280, h: 720 };
const FOCAL = 760;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mix = (a, b, t) => a + (b - a) * t;

// Camera sits behind and above the aeroplane in chase view, at the pilot's
// eye in cockpit view; it borrows only part of the roll so it never fights.
export function makeCamera(plane, cockpit) {
  const back = cockpit ? 0 : 46;
  const up = cockpit ? 1.6 : 13;
  const camPitch = plane.pitch * (cockpit ? 1 : 0.72) - (cockpit ? 0 : 0.055);
  const camRoll = plane.roll * (cockpit ? 1 : 0.45);
  const fh = { x: Math.sin(plane.heading), z: Math.cos(plane.heading) };
  const eye = {
    x: plane.x - fh.x * back * Math.cos(plane.pitch),
    y: plane.y + up - Math.sin(plane.pitch) * back * 0.55,
    z: plane.z - fh.z * back * Math.cos(plane.pitch),
  };
  const fwd = { x: fh.x * Math.cos(camPitch), y: Math.sin(camPitch), z: fh.z * Math.cos(camPitch) };
  let right = { x: fwd.z, y: 0, z: -fwd.x };
  const rl = Math.hypot(right.x, right.z) || 1; right = { x: right.x / rl, y: 0, z: right.z / rl };
  let upV = { x: fwd.y * right.z - fwd.z * right.y, y: fwd.z * right.x - fwd.x * right.z, z: fwd.x * right.y - fwd.y * right.x };
  const cr = Math.cos(camRoll), sr = Math.sin(camRoll);
  const rightR = { x: right.x * cr + upV.x * sr, y: right.y * cr + upV.y * sr, z: right.z * cr + upV.z * sr };
  const upR = { x: upV.x * cr - right.x * sr, y: upV.y * cr - right.y * sr, z: upV.z * cr - right.z * sr };
  return { eye, fwd, right: rightR, up: upR, cockpit };
}

// Project a world point; returns null behind the camera.
export function project(cam, x, y, z) {
  const dx = x - cam.eye.x, dy = y - cam.eye.y, dz = z - cam.eye.z;
  const cz = dx * cam.fwd.x + dy * cam.fwd.y + dz * cam.fwd.z;
  if (cz < 4) return null;
  const cx = dx * cam.right.x + dy * cam.right.y + dz * cam.right.z;
  const cy = dx * cam.up.x + dy * cam.up.y + dz * cam.up.z;
  return { x: VIEW.w / 2 + FOCAL * cx / cz, y: VIEW.h / 2 - FOCAL * cy / cz, depth: cz, scale: FOCAL / cz };
}

function fogColour(depth) {
  const t = clamp((depth - 900) / 5200, 0, 0.88);
  return t;
}
function shade(rgb, depth, light = 1) {
  const t = fogColour(depth);
  const r = mix(rgb[0] * light, 196, t), g = mix(rgb[1] * light, 222, t), b = mix(rgb[2] * light, 238, t);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

export function drawSky(ctx, cam, plane, time) {
  const horizonY = VIEW.h / 2 + Math.tan(-plane.pitch * 0.72) * FOCAL * 0.55;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, '#2e6fb8');
  grad.addColorStop(clamp(horizonY / VIEW.h - 0.12, 0.05, 0.9), '#7db9e2');
  grad.addColorStop(clamp(horizonY / VIEW.h + 0.02, 0.1, 0.98), '#cfe8f4');
  grad.addColorStop(1, '#b9d9e8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Sun with a soft halo, placed in the south-west sky.
  const sun = project(cam, cam.eye.x - 5200, cam.eye.y + 2600, cam.eye.z + 6800);
  if (sun) {
    const halo = ctx.createRadialGradient(sun.x, sun.y, 8, sun.x, sun.y, 190);
    halo.addColorStop(0, 'rgba(255,244,196,0.95)');
    halo.addColorStop(0.25, 'rgba(255,232,160,0.45)');
    halo.addColorStop(1, 'rgba(255,232,160,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sun.x - 200, sun.y - 200, 400, 400);
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 34, 0, Math.PI * 2); ctx.fill();
  }
  void time;
}

// The island: a grid of quads centred on the camera, far cells first.
export function drawTerrain(ctx, cam) {
  const CELL = 95, HALF = 30;
  const cx = Math.round(cam.eye.x / CELL) * CELL;
  const cz = Math.round(cam.eye.z / CELL) * CELL;
  const verts = [];
  for (let j = -HALF; j <= HALF; j++) {
    verts.push([]);
    for (let i = -HALF; i <= HALF; i++) {
      const x = cx + i * CELL, z = cz + j * CELL;
      const h = isWater(x, z) ? 0 : terrainHeight(x, z);
      verts[j + HALF].push({ x, z, h, p: project(cam, x, h, z) });
    }
  }
  const quads = [];
  for (let j = 0; j < HALF * 2; j++) {
    for (let i = 0; i < HALF * 2; i++) {
      const a = verts[j][i], b = verts[j][i + 1], c = verts[j + 1][i + 1], d = verts[j + 1][i];
      if (!a.p || !b.p || !c.p || !d.p) continue;
      const depth = (a.p.depth + c.p.depth) / 2;
      if (depth > 6400) continue;
      if (Math.max(a.p.x, b.p.x, c.p.x, d.p.x) < -80 || Math.min(a.p.x, b.p.x, c.p.x, d.p.x) > VIEW.w + 80) continue;
      if (Math.max(a.p.y, b.p.y, c.p.y, d.p.y) < -80 || Math.min(a.p.y, b.p.y, c.p.y, d.p.y) > VIEW.h + 80) continue;
      quads.push({ a, b, c, d, depth });
    }
  }
  quads.sort((p, q) => q.depth - p.depth);
  for (const q of quads) {
    const mx = (q.a.x + q.c.x) / 2, mz = (q.a.z + q.c.z) / 2;
    const mh = (q.a.h + q.b.h + q.c.h + q.d.h) / 4;
    const slope = Math.max(Math.abs(q.b.h - q.a.h), Math.abs(q.d.h - q.a.h)) / CELL;
    // Sun from the south-west lights west faces; simple slope shading.
    const light = clamp(1.06 - (q.b.h - q.a.h) / CELL * 0.55 - slope * 0.22, 0.62, 1.18);
    ctx.fillStyle = shade(groundColour(mx, mz, mh, slope), q.depth, light);
    ctx.beginPath();
    ctx.moveTo(q.a.p.x, q.a.p.y); ctx.lineTo(q.b.p.x, q.b.p.y);
    ctx.lineTo(q.c.p.x, q.c.p.y); ctx.lineTo(q.d.p.x, q.d.p.y);
    ctx.closePath(); ctx.fill();
  }
}

function poly(ctx, cam, points, fill) {
  const ps = points.map(([x, y, z]) => project(cam, x, y, z));
  if (ps.some((p) => !p)) return null;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ps.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath(); ctx.fill();
  return ps;
}

// Runway 36: asphalt strip, threshold piano keys, centreline, edge lights,
// the little terminal and hangars beside it, and a windsock.
export function drawAirfield(ctx, cam, time) {
  const { x, z, length: L, width: W } = RUNWAY;
  const y = terrainHeight(x, z) + 1.3;
  const hw = W / 2, hl = L / 2;
  poly(ctx, cam, [[x - hw - 14, y - 0.2, z - hl - 26], [x + hw + 14, y - 0.2, z - hl - 26],
                  [x + hw + 14, y - 0.2, z + hl + 26], [x - hw - 14, y - 0.2, z + hl + 26]], shade([96, 150, 84], 900));
  poly(ctx, cam, [[x - hw, y, z - hl], [x + hw, y, z - hl], [x + hw, y, z + hl], [x - hw, y, z + hl]], shade([52, 56, 62], 700));
  for (const end of [-1, 1]) {                                    // threshold stripes
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      const sx = x + i * 8.4, sz = z + end * (hl - 34);
      poly(ctx, cam, [[sx - 2.6, y + 0.15, sz - 20], [sx + 2.6, y + 0.15, sz - 20],
                      [sx + 2.6, y + 0.15, sz + 20], [sx - 2.6, y + 0.15, sz + 20]], 'rgba(245,248,250,0.92)');
    }
  }
  for (let d = -hl + 90; d < hl - 70; d += 64) {                  // centreline dashes
    poly(ctx, cam, [[x - 1.4, y + 0.15, z + d], [x + 1.4, y + 0.15, z + d],
                    [x + 1.4, y + 0.15, z + d + 34], [x - 1.4, y + 0.15, z + d + 34]], 'rgba(250,250,246,0.9)');
  }
  for (let d = -hl; d <= hl; d += 78) {                           // edge lights
    for (const side of [-1, 1]) {
      const p = project(cam, x + side * (hw + 5), y + 1.4, z + d);
      if (!p) continue;
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(2.4 * p.scale * 0.14, 1.2, 4.5), 0, Math.PI * 2); ctx.fill();
    }
  }
  // Terminal, hangar and control tower east of the strip.
  drawBuilding(ctx, cam, x + 150, z - 60, 74, 30, 15, '#d8cfc0', '#8a4f3a');
  drawBuilding(ctx, cam, x + 168, z + 130, 58, 40, 17, '#b9c4c9', '#5d707c');
  drawBuilding(ctx, cam, x + 132, z + 300, 26, 26, 34, '#e6e0d2', '#37505e');
  // Windsock, streaming with the sea breeze.
  const sockBase = project(cam, x - 86, terrainHeight(x - 86, z - 180), z - 180);
  const sockTop = project(cam, x - 86, terrainHeight(x - 86, z - 180) + 11, z - 180);
  if (sockBase && sockTop) {
    ctx.strokeStyle = '#e8ecee'; ctx.lineWidth = Math.max(1.5, sockTop.scale * 0.16);
    ctx.beginPath(); ctx.moveTo(sockBase.x, sockBase.y); ctx.lineTo(sockTop.x, sockTop.y); ctx.stroke();
    const flap = Math.sin(time * 5) * 3 * sockTop.scale * 0.1;
    ctx.fillStyle = '#f2762e';
    ctx.beginPath();
    ctx.moveTo(sockTop.x, sockTop.y);
    ctx.lineTo(sockTop.x + 11 * sockTop.scale * 0.32, sockTop.y + flap);
    ctx.lineTo(sockTop.x, sockTop.y + 3.4 * sockTop.scale * 0.32);
    ctx.closePath(); ctx.fill();
  }
}

function drawBuilding(ctx, cam, x, z, w, d, h, wall, roof) {
  const y = terrainHeight(x, z);
  const corners = [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
  // All four walls, sun-lit from the south-west, then the roof.
  const wallShade = [0.92, 0.78, 1.02, 1.1];
  for (let i = 0; i < 4; i++) {
    const a = corners[i], b = corners[(i + 1) % 4];
    poly(ctx, cam, [[a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]]],
         shade(hex(wall), 900, wallShade[i]));
  }
  poly(ctx, cam, corners.map(([cx, cz]) => [cx, y + h, cz]), shade(hex(roof), 900));
}
function hex(s) { return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)]; }

// One ring of the course: a glowing hoop facing along the circuit.
export function drawRing(ctx, cam, ring, state, time) {
  const right = { x: Math.cos(ring.face), z: -Math.sin(ring.face) };
  const pts = [];
  for (let i = 0; i <= 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const px = ring.x + right.x * Math.cos(a) * ring.r;
    const py = ring.y + Math.sin(a) * ring.r;
    const pz = ring.z + right.z * Math.cos(a) * ring.r;
    pts.push(project(cam, px, py, pz));
  }
  if (pts.some((p) => !p)) return;
  const centre = project(cam, ring.x, ring.y, ring.z);
  const width = clamp(centre.scale * 2.6, 2, 26);
  const colours = { next: '#ffc93c', done: '#3ddc84', todo: 'rgba(94,205,255,0.75)' };
  ctx.lineCap = 'round';
  ctx.strokeStyle = state === 'next' ? 'rgba(255,180,40,0.35)' : 'rgba(20,60,90,0.25)';
  ctx.lineWidth = width * 2.1;
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
  ctx.strokeStyle = colours[state];
  ctx.lineWidth = width;
  ctx.setLineDash(state === 'todo' ? [width * 1.6, width * 1.1] : []);
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
  ctx.setLineDash([]);
  if (state === 'next') {                                        // pulsing beacon + number
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    ctx.fillStyle = `rgba(255,220,120,${0.10 + pulse * 0.10})`;
    ctx.beginPath(); ctx.arc(centre.x, centre.y, ring.r * centre.scale * 0.92, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff7dd';
    ctx.font = `800 ${clamp(centre.scale * 17, 15, 54)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(ring.index + 1), centre.x, centre.y - ring.r * centre.scale - width * 1.7);
  }
}

// Trees, houses, lighthouse, turbines, boats and clouds, far to near.
export function drawLandmarks(ctx, cam, time) {
  const items = [];
  for (const s of SCATTER) {
    const d = Math.hypot(s.x - cam.eye.x, s.z - cam.eye.z);
    if (d < 2900) items.push({ ...s, d });
  }
  items.sort((a, b) => b.d - a.d);
  for (const s of items) {
    if (s.kind === 'tree') drawTree(ctx, cam, s);
    else drawHouse(ctx, cam, s);
  }
  drawLighthouse(ctx, cam, time);
  for (const t of TURBINES) drawTurbine(ctx, cam, t, time);
  for (const b of BOATS) drawBoat(ctx, cam, b, time);
}

function drawTree(ctx, cam, s) {
  const base = project(cam, s.x, s.h, s.z);
  const top = project(cam, s.x, s.h + 13 + s.seed * 7, s.z);
  if (!base || !top) return;
  const w = clamp(base.scale * (4.6 + s.seed * 2.4), 1.5, 60);
  ctx.fillStyle = shade([52, 104, 52], base.depth, 0.85 + s.seed * 0.3);
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(base.x + w, base.y);
  ctx.lineTo(base.x - w, base.y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade([70, 128, 62], base.depth, 0.95);
  ctx.beginPath();
  ctx.moveTo(top.x, top.y + (base.y - top.y) * 0.34);
  ctx.lineTo(base.x + w * 0.72, base.y - (base.y - top.y) * 0.3);
  ctx.lineTo(base.x - w * 0.72, base.y - (base.y - top.y) * 0.3);
  ctx.closePath(); ctx.fill();
}

function drawHouse(ctx, cam, s) {
  const w = 15 + s.seed * 9, d = 13 + s.seed * 7, h = 8 + s.seed * 4;
  const walls = ['#efe6d4', '#e3d3b8', '#d9e2e6', '#f0ddd0'][Math.floor(s.seed * 4) % 4];
  const roofs = ['#9c4a34', '#6e5648', '#54626e', '#7d3b2e'][Math.floor(s.seed * 7) % 4];
  drawBuilding(ctx, cam, s.x, s.z, w, d, h, walls, roofs);
}

function drawLighthouse(ctx, cam, time) {
  const { x, z } = LIGHTHOUSE;
  const y = Math.max(terrainHeight(x, z), 2);
  const bands = ['#f4f1e8', '#d64541', '#f4f1e8', '#d64541', '#f4f1e8'];
  bands.forEach((colour, i) => {
    const y0 = y + i * 11, y1 = y0 + 11, r0 = 8.5 - i * 0.8, r1 = 8.5 - (i + 1) * 0.8;
    poly(ctx, cam, [[x - r0, y0, z], [x + r0, y0, z], [x + r1, y1, z], [x - r1, y1, z]], shade(hex(colour), 1400));
  });
  const lamp = project(cam, x, y + 59, z);
  if (lamp) {
    const glow = 0.55 + 0.45 * Math.sin(time * 1.7);
    const g = ctx.createRadialGradient(lamp.x, lamp.y, 2, lamp.x, lamp.y, 46 * lamp.scale * 0.24 + 14);
    g.addColorStop(0, `rgba(255,240,170,${0.85 * glow})`);
    g.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = g;
    ctx.fillRect(lamp.x - 60, lamp.y - 60, 120, 120);
    ctx.fillStyle = '#2c3e4a';
    const s = clamp(lamp.scale * 3.4, 2, 22);
    ctx.fillRect(lamp.x - s, lamp.y - s * 0.8, s * 2, s * 1.6);
    ctx.fillStyle = '#ffe98a';
    ctx.beginPath(); ctx.arc(lamp.x, lamp.y, s * 0.55, 0, Math.PI * 2); ctx.fill();
  }
}

function drawTurbine(ctx, cam, t, time) {
  const y = terrainHeight(t.x, t.z);
  const base = project(cam, t.x, y, t.z);
  const hub = project(cam, t.x, y + 74, t.z);
  if (!base || !hub) return;
  ctx.strokeStyle = shade([232, 238, 240], base.depth);
  ctx.lineWidth = clamp(base.scale * 1.5, 1.2, 9);
  ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(hub.x, hub.y); ctx.stroke();
  ctx.lineWidth = clamp(base.scale * 0.9, 1, 6);
  for (let i = 0; i < 3; i++) {
    const a = time * 1.15 + i * (Math.PI * 2 / 3) + t.z;
    ctx.beginPath();
    ctx.moveTo(hub.x, hub.y);
    ctx.lineTo(hub.x + Math.cos(a) * 34 * hub.scale * 0.32, hub.y + Math.sin(a) * 34 * hub.scale * 0.32);
    ctx.stroke();
  }
}

function drawBoat(ctx, cam, b, time) {
  const bob = Math.sin(time * 0.9 + b.x) * 0.7;
  const fx = Math.sin(b.heading), fz = Math.cos(b.heading);
  const rx = fz, rz = -fx;
  const hull = [[-26, -7], [26, -7], [36, 0], [26, 7], [-26, 7]].map(([a, c]) =>
    [b.x + fx * a + rx * c, 1.6 + bob, b.z + fz * a + rz * c]);
  poly(ctx, cam, hull, shade([238, 240, 242], 2200));
  const mastTop = project(cam, b.x, 30 + bob, b.z);
  const mastBase = project(cam, b.x, 2 + bob, b.z);
  if (mastTop && mastBase) {
    ctx.strokeStyle = 'rgba(240,244,246,0.9)';
    ctx.lineWidth = clamp(mastBase.scale * 0.5, 1, 4);
    ctx.beginPath(); ctx.moveTo(mastBase.x, mastBase.y); ctx.lineTo(mastTop.x, mastTop.y); ctx.stroke();
    ctx.fillStyle = 'rgba(252,252,248,0.94)';
    ctx.beginPath();
    ctx.moveTo(mastTop.x, mastTop.y);
    ctx.lineTo(mastBase.x + 17 * mastBase.scale * 0.3, mastBase.y - 3);
    ctx.lineTo(mastBase.x, mastBase.y - 3);
    ctx.closePath(); ctx.fill();
  }
}

export function drawClouds(ctx, cam, time) {
  const sorted = CLOUDS
    .map((c) => ({ c, d: Math.hypot(c.x - cam.eye.x, c.z - cam.eye.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { c } of sorted) {
    const drift = ((time * 6 + c.seed * 900) % 1600) - 800;
    const p = project(cam, c.x + drift * 0.24, c.y, c.z);
    if (!p) continue;
    const w = c.scale * p.scale * 0.5;
    if (w < 14 || p.x < -w * 2 || p.x > VIEW.w + w * 2) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    for (let i = 0; i < 5; i++) {
      const ox = (hash2(c.seed * 91, i) - 0.5) * w * 1.5;
      const oy = (hash2(i, c.seed * 57) - 0.5) * w * 0.22;
      const r = w * (0.34 + hash2(i, c.seed * 31) * 0.3);
      ctx.beginPath(); ctx.ellipse(p.x + ox, p.y + oy, r, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(214,230,242,0.55)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + w * 0.13, w * 0.95, w * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  }
}

export { RINGS, coastX };
