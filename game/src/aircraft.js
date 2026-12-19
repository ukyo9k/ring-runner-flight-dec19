// aircraft.js — the aeroplane itself: a built-looking low-wing tourer drawn
// from the chase camera (wings, canopy, spinning prop, nav lights, ground
// shadow) and the cockpit you sit in when you press C.

import { project, VIEW } from './render3d.js';
import { terrainHeight } from './world.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Soft shadow blob on the ground beneath the aeroplane — height you can read.
export function drawShadow(ctx, cam, plane) {
  const groundY = Math.max(terrainHeight(plane.x, plane.z), 0);
  const p = project(cam, plane.x, groundY + 0.8, plane.z);
  if (!p) return;
  const height = plane.y - groundY;
  const w = clamp(p.scale * 15, 6, 190);
  ctx.fillStyle = `rgba(10,26,18,${clamp(0.42 - height / 900, 0.06, 0.42)})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, w, w * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(p.x - w * 0.14, p.y - w * 0.3, w * 0.28, w * 0.6);
}

// The chase-view aeroplane, centred low in frame, banking with the pilot.
export function drawChasePlane(ctx, plane, time) {
  const cx = VIEW.w / 2;
  const cy = VIEW.h * 0.615 - plane.pitch * 90;
  const span = 470;                                   // wingspan on screen, px
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.82);
  const bob = Math.sin(time * 7) * 1.6;
  ctx.translate(0, bob);

  // Tailplane and fin first, behind the fuselage.
  ctx.fillStyle = '#c73e36';
  ctx.beginPath();
  ctx.moveTo(-span * 0.21, 58); ctx.lineTo(-span * 0.055, 40);
  ctx.lineTo(span * 0.055, 40); ctx.lineTo(span * 0.21, 58);
  ctx.lineTo(span * 0.19, 74); ctx.lineTo(-span * 0.19, 74);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8eef2';
  ctx.beginPath();
  ctx.moveTo(-7, 52); ctx.lineTo(0, -6); ctx.lineTo(9, 50); ctx.lineTo(4, 66); ctx.lineTo(-5, 66);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c73e36';
  ctx.beginPath();
  ctx.moveTo(-6, 30); ctx.lineTo(1, -4); ctx.lineTo(8, 28); ctx.lineTo(6, 40); ctx.lineTo(-4, 40);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#17324a';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RR-7', 1, 58);

  // Main wings with dihedral, aileron hinge lines and red tips.
  for (const side of [-1, 1]) {
    const wing = ctx.createLinearGradient(0, 0, side * span / 2, 0);
    wing.addColorStop(0, '#f2f5f7');
    wing.addColorStop(0.78, '#dde6ec');
    wing.addColorStop(1, '#c73e36');
    ctx.fillStyle = wing;
    ctx.beginPath();
    ctx.moveTo(side * 26, 6);
    ctx.lineTo(side * span / 2, -34);                 // leading edge sweeps up with dihedral
    ctx.lineTo(side * span / 2, -12);
    ctx.lineTo(side * 30, 34);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,70,95,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(side * span * 0.30, -6);
    ctx.lineTo(side * span * 0.47, -26);
    ctx.stroke();
    ctx.fillStyle = '#17324a';
    ctx.fillRect(side > 0 ? span * 0.30 : -span * 0.335, -4, span * 0.035, 15);
    // Navigation lights: red left, green right, strobing white at the tips.
    const blink = (time * 1.4 + (side > 0 ? 0.5 : 0)) % 1 < 0.12;
    ctx.fillStyle = side < 0 ? '#ff4747' : '#37e08b';
    ctx.beginPath(); ctx.arc(side * span / 2, -23, blink ? 7 : 4.5, 0, Math.PI * 2); ctx.fill();
    if (blink) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.arc(side * span / 2, -23, 13, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Fuselage: tapered body with a cheatline stripe.
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, '#b9c9d4');
  body.addColorStop(0.5, '#f7fafc');
  body.addColorStop(1, '#aebfcc');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.bezierCurveTo(30, -96, 36, -30, 30, 26);
  ctx.bezierCurveTo(26, 58, 12, 78, 0, 80);
  ctx.bezierCurveTo(-12, 78, -26, 58, -30, 26);
  ctx.bezierCurveTo(-36, -30, -30, -96, 0, -118);
  ctx.fill();
  ctx.fillStyle = '#c73e36';
  ctx.beginPath();
  ctx.moveTo(-31, 8); ctx.quadraticCurveTo(0, 22, 31, 8);
  ctx.lineTo(29, 24); ctx.quadraticCurveTo(0, 38, -29, 24);
  ctx.closePath(); ctx.fill();

  // Bubble canopy with sky reflection and the pilot's helmet inside.
  const glass = ctx.createLinearGradient(0, -96, 0, -18);
  glass.addColorStop(0, 'rgba(150,215,245,0.95)');
  glass.addColorStop(0.55, 'rgba(70,140,190,0.92)');
  glass.addColorStop(1, 'rgba(36,84,128,0.95)');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(0, -98);
  ctx.bezierCurveTo(24, -88, 27, -44, 20, -16);
  ctx.quadraticCurveTo(0, -6, -20, -16);
  ctx.bezierCurveTo(-27, -44, -24, -88, 0, -98);
  ctx.fill();
  ctx.fillStyle = '#f2f5f7';                          // helmet
  ctx.beginPath(); ctx.arc(0, -46, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c73e36';
  ctx.fillRect(-13, -52, 26, 5);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-14, -86); ctx.quadraticCurveTo(-19, -56, -13, -30); ctx.stroke();

  // Propeller: blurred disc, two blades caught mid-spin, spinner cone.
  const propY = -124;
  ctx.fillStyle = 'rgba(30,42,54,0.20)';
  ctx.beginPath(); ctx.ellipse(0, propY, 96, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(30,42,54,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, propY, 96, 15, 0, 0, Math.PI * 2); ctx.stroke();
  const bladeAngle = time * (14 + plane.throttle * 46);
  ctx.strokeStyle = 'rgba(24,34,44,0.8)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (const off of [0, Math.PI]) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(bladeAngle + off) * 12, propY + Math.sin(bladeAngle + off) * 3);
    ctx.lineTo(Math.cos(bladeAngle + off) * 92, propY + Math.sin(bladeAngle + off) * 14);
    ctx.stroke();
  }
  ctx.fillStyle = '#c73e36';
  ctx.beginPath(); ctx.ellipse(0, propY, 13, 9, 0, 0, Math.PI * 2); ctx.fill();

  // Exhaust puffs at high throttle, landing gear when it is down.
  if (plane.gearDown) {
    ctx.strokeStyle = '#46586a'; ctx.lineWidth = 6;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 44, 22); ctx.lineTo(side * 58, 62); ctx.stroke();
      ctx.fillStyle = '#1d2731';
      ctx.beginPath(); ctx.ellipse(side * 58, 70, 11, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8fa5b5';
      ctx.beginPath(); ctx.arc(side * 58, 70, 4.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();

  // Speed streaks at the frame edges when fast.
  if (plane.speed > 74) {
    ctx.strokeStyle = `rgba(255,255,255,${clamp((plane.speed - 74) / 90, 0, 0.4)})`;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + Math.sin(time * 3 + i) * 0.2;
      const r0 = 430 + ((time * 900 + i * 173) % 260);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, VIEW.h / 2 + Math.sin(a) * r0 * 0.55);
      ctx.lineTo(cx + Math.cos(a) * (r0 + 74), VIEW.h / 2 + Math.sin(a) * (r0 + 74) * 0.55);
      ctx.stroke();
    }
  }
}

// Cockpit view: glareshield, six lit instruments, stick and throttle quadrant.
export function drawCockpit(ctx, plane, time, gauges) {
  const { w, h } = VIEW;
  // Windshield pillars and nose.
  ctx.fillStyle = '#22303e';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(150, 0); ctx.lineTo(268, h * 0.62); ctx.lineTo(0, h * 0.78);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, 0); ctx.lineTo(w - 150, 0); ctx.lineTo(w - 268, h * 0.62); ctx.lineTo(w, h * 0.78);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, w, 44);
  const nose = ctx.createLinearGradient(0, h * 0.52, 0, h * 0.72);
  nose.addColorStop(0, '#eef3f6'); nose.addColorStop(1, '#b7c8d4');
  ctx.fillStyle = nose;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 120, h * 0.70);
  ctx.quadraticCurveTo(w / 2, h * 0.50, w / 2 + 120, h * 0.70);
  ctx.lineTo(w / 2 + 150, h * 0.74); ctx.lineTo(w / 2 - 150, h * 0.74);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c73e36';
  ctx.fillRect(w / 2 - 128, h * 0.685, 256, 9);
  // Prop blur ahead of the nose.
  ctx.fillStyle = 'rgba(30,42,54,0.05)';
  ctx.beginPath(); ctx.ellipse(w / 2, h * 0.545, 155, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(30,42,54,0.16)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(w / 2, h * 0.545, 155, 17, 0, 0, Math.PI * 2); ctx.stroke();

  // Instrument panel.
  const panelY = h * 0.715;
  const panel = ctx.createLinearGradient(0, panelY, 0, h);
  panel.addColorStop(0, '#33465a'); panel.addColorStop(0.12, '#243444'); panel.addColorStop(1, '#16222e');
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(70, h); ctx.lineTo(150, panelY); ctx.quadraticCurveTo(w / 2, panelY - 34, w - 150, panelY);
  ctx.lineTo(w - 70, h); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(140,190,225,0.35)'; ctx.lineWidth = 2; ctx.stroke();

  const gy = panelY + 92;
  gauges.forEach((g, i) => drawGauge(ctx, 268 + i * 149, gy, 62, g, plane, time));

  // Throttle quadrant and stick, moving with the pilot's hands.
  const qx = w - 168, qy = h - 58;
  ctx.fillStyle = '#101a24';
  ctx.beginPath(); ctx.roundRect(qx - 42, qy - 96, 84, 112, 12); ctx.fill();
  ctx.strokeStyle = '#5d7d96'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(qx, qy); ctx.lineTo(qx, qy - 30 - plane.throttle * 52); ctx.stroke();
  ctx.fillStyle = '#c73e36';
  ctx.beginPath(); ctx.arc(qx, qy - 34 - plane.throttle * 52, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#cfe2ef'; ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('THR', qx, qy + 12);
  const sx = w / 2 + plane.roll * 66, sy = h - 26;
  ctx.strokeStyle = '#0e161f'; ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(w / 2, h + 6); ctx.lineTo(sx, sy - 58 + plane.pitch * 42); ctx.stroke();
  ctx.fillStyle = '#1b2a38';
  ctx.beginPath(); ctx.roundRect(sx - 17, sy - 104 + plane.pitch * 42, 34, 54, 12); ctx.fill();
  ctx.fillStyle = '#e0483e';
  ctx.beginPath(); ctx.arc(sx, sy - 88 + plane.pitch * 42, 6, 0, Math.PI * 2); ctx.fill();
}

// One round gauge: bezel, tick ring, needle, digital readout under the glass.
function drawGauge(ctx, x, y, r, g, plane, time) {
  ctx.fillStyle = '#0b141d';
  ctx.beginPath(); ctx.arc(x, y, r + 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7e9db4'; ctx.lineWidth = 3; ctx.stroke();
  if (g.kind === 'horizon') {
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
    ctx.translate(x, y); ctx.rotate(-plane.roll);
    const off = plane.pitch * r * 1.5;
    ctx.fillStyle = '#3f8fd2'; ctx.fillRect(-r - 8, -r - 8 + off, (r + 8) * 2, r + 8);
    ctx.fillStyle = '#8a6238'; ctx.fillRect(-r - 8, off, (r + 8) * 2, r + 8);
    ctx.fillStyle = '#fff'; ctx.fillRect(-r, off - 1.5, r * 2, 3);
    ctx.restore();
    ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.2, y); ctx.lineTo(x, y + 9);
    ctx.lineTo(x + r * 0.2, y); ctx.lineTo(x + r * 0.62, y);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#12222f';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      const big = i % 5 === 0;
      ctx.strokeStyle = i >= 9 && g.danger ? '#ff5a4e' : '#d7e7f2';
      ctx.lineWidth = big ? 3.5 : 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (r - (big ? 15 : 10)), y + Math.sin(a) * (r - (big ? 15 : 10)));
      ctx.lineTo(x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4));
      ctx.stroke();
    }
    const t = clamp((g.value - g.min) / (g.max - g.min), 0, 1);
    const a = Math.PI * 0.75 + t * Math.PI * 1.5;
    ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * (r - 13), y + Math.sin(a) * (r - 13)); ctx.stroke();
    ctx.fillStyle = '#e8f2f8';
    ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#9fd0ee';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(g.label, x, y + r + 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText(g.readout, x, y + r * 0.62);
  void time;
}
