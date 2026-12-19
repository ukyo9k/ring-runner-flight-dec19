// hud.js — everything the pilot reads: compass tape, speed and altitude
// tapes, throttle/fuel/damage bars, the next-ring pointer, warnings, and
// the menu / results / crash cards. Big type, readable shrunk to a thumbnail.

import { VIEW, project } from './render3d.js';
import { knots, feet, headingDeg, altitudeAgl, STALL_SPEED } from './flight.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const CARDINAL = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

function panel(ctx, x, y, w, h, alpha = 0.55) {
  ctx.fillStyle = `rgba(8,24,38,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(150,210,245,0.4)'; ctx.lineWidth = 1.6; ctx.stroke();
}

export function drawHud(ctx, state, cam) {
  const { plane, mission, time } = state;
  const { w } = VIEW;
  drawCompass(ctx, plane);
  drawTape(ctx, 26, 'SPEED', knots(plane), 'kt', 0, 230, knots(plane) < STALL_SPEED * 1.944 + 6 && !plane.onGround);
  drawTape(ctx, w - 122, 'ALTITUDE', feet(plane.y), 'ft', 0, 4000, false);
  drawMissionCard(ctx, state);
  drawBars(ctx, state);
  drawTargetPointer(ctx, state, cam);
  drawWarnings(ctx, state);
  if (state.message && time < state.messageUntil) {
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,24,38,0.55)';
    const tw = ctx.measureText(state.message).width + 56;
    ctx.beginPath(); ctx.roundRect(w / 2 - tw / 2, 118, tw, 62, 16); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(state.message, w / 2, 162);
  }
}

function drawCompass(ctx, plane) {
  const { w } = VIEW;
  const hdg = headingDeg(plane);
  panel(ctx, w / 2 - 230, 16, 460, 58);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(w / 2 - 230, 16, 460, 58, 14); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 5) {
    const deg = ((Math.round(hdg / 5) * 5 + d) % 360 + 360) % 360;
    const x = w / 2 + (deg - hdg + (deg - hdg > 180 ? -360 : deg - hdg < -180 ? 360 : 0)) * 3.4;
    if (deg % 45 === 0) {
      ctx.fillStyle = deg === 0 ? '#ffd23c' : '#eaf5fc';
      ctx.font = '800 24px system-ui, sans-serif';
      ctx.fillText(CARDINAL[deg / 45], x, 52);
    } else if (deg % 30 === 0) {
      ctx.fillStyle = '#bcdcf2';
      ctx.font = '700 17px system-ui, sans-serif';
      ctx.fillText(String(deg / 10).padStart(2, '0'), x, 50);
    } else {
      ctx.fillStyle = 'rgba(190,220,242,0.7)';
      ctx.fillRect(x - 1, 54, 2, 10);
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 10, 16); ctx.lineTo(w / 2 + 10, 16); ctx.lineTo(w / 2, 32);
  ctx.closePath(); ctx.fill();
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${String(Math.round(hdg)).padStart(3, '0')}°`, w / 2 + 248, 54);
}

function drawTape(ctx, x, label, value, unit, min, max, danger) {
  const y = 150, h = 330;
  panel(ctx, x, y, 96, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fd0ee';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(label, x + 48, y + 28);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 40, 88, h - 118, 8); ctx.clip();
  const span = (max - min) / 4;
  for (let i = -4; i <= 4; i++) {
    const v = Math.round((value + i * span / 2) / (span / 2)) * (span / 2);
    const yy = y + h / 2 - (v - value) / span * (h - 130);
    if (v < min || v > max) continue;
    ctx.fillStyle = 'rgba(190,220,242,0.85)';
    ctx.font = '700 17px system-ui, sans-serif';
    if (Math.abs(yy - (y + h / 2)) > 40 && yy > y + 54 && yy < y + h - 46) ctx.fillText(String(Math.round(v)), x + 48, yy + 6);
    ctx.fillRect(x + 8, yy - 1, 14, 2);
    ctx.fillRect(x + 74, yy - 1, 14, 2);
  }
  ctx.restore();
  ctx.fillStyle = danger ? '#c0392b' : '#123a56';
  ctx.beginPath(); ctx.roundRect(x + 8, y + h / 2 - 27, 80, 54, 10); ctx.fill();
  ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(String(Math.round(value)), x + 48, y + h / 2 + 4);
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = '#bcdcf2';
  ctx.fillText(unit, x + 48, y + h / 2 + 24);
}

function drawMissionCard(ctx, state) {
  const { mission, ringIndex, score, elapsed } = state;
  panel(ctx, 26, 16, 300, 108);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23c';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(mission.name.toUpperCase(), 46, 50);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 27px system-ui, sans-serif';
  const rings = mission.rings ? `RING ${Math.min(ringIndex + 1, mission.rings)}/${mission.rings}` : 'FREE FLIGHT';
  ctx.fillText(rings, 46, 86);
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillStyle = '#bcdcf2';
  const mins = Math.floor(elapsed / 60), secs = Math.floor(elapsed % 60);
  ctx.fillText(`${mins}:${String(secs).padStart(2, '0')}   SCORE ${score}`, 46, 114);
}

function drawBars(ctx, state) {
  const { plane } = state;
  const x = VIEW.w - 326, y = 16;
  panel(ctx, x, y, 300, 108);
  const rows = [
    ['THROTTLE', plane.throttle, '#ffd23c', `${Math.round(plane.throttle * 100)}%`],
    ['FUEL', plane.fuel / 100, plane.fuel < 22 ? '#ff5a4e' : '#3ddc84', `${Math.round(plane.fuel)}%`],
    ['AIRFRAME', 1 - plane.damage / 100, plane.damage > 55 ? '#ff5a4e' : '#5ecdf5', `${100 - Math.round(plane.damage)}%`],
  ];
  ctx.textAlign = 'left';
  rows.forEach(([label, t, colour, text], i) => {
    const yy = y + 22 + i * 32;
    ctx.fillStyle = '#bcdcf2';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(label, x + 18, yy + 6);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.roundRect(x + 112, yy - 8, 118, 17, 8); ctx.fill();
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.roundRect(x + 112, yy - 8, 118 * clamp(t, 0, 1), 17, 8); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(text, x + 240, yy + 6);
  });
}

// Arrow + distance to the next ring, pinned to the ring when it is on screen.
function drawTargetPointer(ctx, state, cam) {
  const ring = state.nextRing;
  if (!ring) return;
  const p = project(cam, ring.x, ring.y, ring.z);
  const dist = Math.hypot(ring.x - state.plane.x, ring.y - state.plane.y, ring.z - state.plane.z);
  ctx.textAlign = 'center';
  if (p && p.x > 60 && p.x < VIEW.w - 60 && p.y > 90 && p.y < VIEW.h - 90) {
    ctx.fillStyle = '#ffd23c';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText(`▼ ${Math.round(dist)} m`, p.x, p.y - ring.r * p.scale - 34);
    return;
  }
  const bearing = Math.atan2(ring.x - state.plane.x, ring.z - state.plane.z);
  let rel = bearing - state.plane.heading;
  rel = Math.atan2(Math.sin(rel), Math.cos(rel));
  const x = VIEW.w / 2 + Math.sin(rel) * 330;
  const y = 210 + (Math.cos(rel) < 0 ? 60 : 0);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rel);
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath();
  ctx.moveTo(0, -30); ctx.lineTo(19, 16); ctx.lineTo(0, 6); ctx.lineTo(-19, 16);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(`RING ${ring.index + 1} · ${Math.round(dist)} m`, x, y + 52);
}

function drawWarnings(ctx, state) {
  const { plane, time } = state;
  const warnings = [];
  if (!plane.onGround && plane.speed < STALL_SPEED + 3) warnings.push('STALL');
  if (!plane.onGround && altitudeAgl(plane) < 42 && plane.verticalSpeed < -4) warnings.push('TERRAIN — PULL UP');
  if (plane.fuel < 18 && state.mission.fuelBurn) warnings.push('LOW FUEL');
  if (!plane.gearDown && altitudeAgl(plane) < 90 && plane.verticalSpeed < -2) warnings.push('GEAR UP');
  warnings.forEach((text, i) => {
    if (Math.floor(time * 2.4) % 2 === 0 && text === 'STALL') return;   // flashing stall lamp
    const y = VIEW.h - 168 - i * 56;
    ctx.font = '800 30px system-ui, sans-serif';
    const tw = ctx.measureText(text).width + 48;
    ctx.fillStyle = 'rgba(160,32,24,0.88)';
    ctx.beginPath(); ctx.roundRect(VIEW.w / 2 - tw / 2, y, tw, 48, 12); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(text, VIEW.w / 2, y + 34);
  });
}

// ---- Full-screen cards -----------------------------------------------------

export function drawMenu(ctx, state) {
  const { w, h } = VIEW;
  ctx.fillStyle = 'rgba(6,20,34,0.42)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23c';
  ctx.font = '900 86px system-ui, sans-serif';
  ctx.fillText('RING RUNNER', w / 2, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText('C O A S T A L   S O R T I E', w / 2, 176);
  ctx.font = '600 21px system-ui, sans-serif';
  ctx.fillStyle = '#d7ecf9';
  ctx.fillText('Thread the golden rings over the bay, the lighthouse and the ridge — then bring her home to Runway 36.', w / 2, 214);

  state.missions.forEach((m, i) => {
    const x = 120 + i * 360, y = 262, cw = 320, ch = 238;
    const selected = state.menuIndex === i;
    ctx.fillStyle = selected ? 'rgba(18,64,102,0.94)' : 'rgba(10,32,52,0.86)';
    ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 20); ctx.fill();
    ctx.strokeStyle = selected ? '#ffd23c' : 'rgba(150,210,245,0.45)';
    ctx.lineWidth = selected ? 4 : 2;
    ctx.stroke();
    ctx.fillStyle = '#ffd23c';
    ctx.font = '900 25px system-ui, sans-serif';
    ctx.fillText(`${i + 1} · ${m.name.toUpperCase()}`, x + cw / 2, y + 48);
    ctx.fillStyle = '#eaf5fc';
    ctx.font = '600 19px system-ui, sans-serif';
    m.blurb.forEach((line, j) => ctx.fillText(line, x + cw / 2, y + 92 + j * 29));
    ctx.fillStyle = selected ? '#ffd23c' : '#9fd0ee';
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.fillText(selected ? '▶  ENTER TO FLY' : `PRESS ${i + 1}`, x + cw / 2, y + ch - 26);
  });

  panel(ctx, 190, 536, w - 380, 128, 0.72);
  ctx.fillStyle = '#eaf5fc';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('↑ ↓ pitch      ← → bank & turn      A / D rudder      SHIFT / CTRL throttle', w / 2, 578);
  ctx.fillText('Mouse steers · wheel = throttle · F flaps · G gear · C cockpit · P pause · M sound', w / 2, 612);
  ctx.fillStyle = '#9fd0ee';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('Slow flight stalls. Fuel burns. A gentle touchdown on Runway 36 is worth more than a fast one.', w / 2, 644);
}

export function drawResults(ctx, state) {
  const { w, h } = VIEW;
  ctx.fillStyle = 'rgba(6,20,34,0.5)';
  ctx.fillRect(0, 0, w, h);
  const x = w / 2 - 330, y = 78, cw = 660, ch = 552;
  ctx.fillStyle = 'rgba(10,34,56,0.95)';
  ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 24); ctx.fill();
  ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23c';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText(state.plane.crashed ? 'SORTIE LOST' : 'SORTIE COMPLETE', w / 2, y + 74);
  ctx.fillStyle = '#d7ecf9';
  ctx.font = '700 23px system-ui, sans-serif';
  ctx.fillText(state.plane.crashed ? state.plane.crashReason : state.finishLine, w / 2, y + 114);

  const rows = state.resultRows;
  ctx.textAlign = 'left';
  rows.forEach(([label, value], i) => {
    const yy = y + 168 + i * 42;
    ctx.fillStyle = '#9fd0ee';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText(label, x + 64, yy);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(value, x + cw - 64, yy);
    ctx.textAlign = 'left';
    if (i < rows.length - 1) {
      ctx.strokeStyle = 'rgba(150,210,245,0.22)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x + 64, yy + 16); ctx.lineTo(x + cw - 64, yy + 16); ctx.stroke();
    }
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23c';
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillText(`GRADE ${state.grade}`, w / 2, y + ch - 66);
  ctx.fillStyle = '#eaf5fc';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText('ENTER — fly again        ESC — back to the hangar', w / 2, y + ch - 34);
  void h;
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6,20,34,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.w / 2, VIEW.h / 2 - 10);
  ctx.font = '700 23px system-ui, sans-serif';
  ctx.fillStyle = '#d7ecf9';
  ctx.fillText('P — resume · ESC — hangar', VIEW.w / 2, VIEW.h / 2 + 38);
}
