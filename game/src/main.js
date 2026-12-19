// main.js — Ring Runner: Coastal Sortie. Boots the game, owns the state
// machine (hangar menu, flying, paused, results), runs the frame loop and
// judges ring passes and landings. Rendering lives in render3d/aircraft/hud.

import { RINGS } from './world.js';
import { newPlane, airbornePlane, stepFlight, knots, feet, headingDeg } from './flight.js';
import { makeCamera, drawSky, drawTerrain, drawAirfield, drawRing, drawLandmarks, drawClouds, VIEW } from './render3d.js';
import { drawChasePlane, drawCockpit, drawShadow } from './aircraft.js';
import { drawHud, drawMenu, drawResults, drawPaused } from './hud.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { MISSIONS, ringScore, gradeSortie } from './missions.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const audio = makeAudio();
const shot = new URLSearchParams(location.search).get('shot');

const state = {
  mode: 'menu', menuIndex: 0, missions: MISSIONS, mission: MISSIONS[0],
  plane: airbornePlane(), cockpit: false, time: 0, elapsed: 0,
  ringIndex: 0, ringsPassed: 0, score: 0, message: '', messageUntil: 0,
  finishLine: '', resultRows: [], grade: '—', prevRingSide: null, stallBeepAt: 0,
};
Object.defineProperty(state, 'nextRing', {
  get() { return this.mission.rings && this.ringIndex < this.mission.rings ? RINGS[this.ringIndex] : null; },
});

function startMission(index) {
  state.mission = MISSIONS[index];
  state.menuIndex = index;
  state.plane = state.mission.airborne ? airbornePlane() : newPlane();
  state.mode = 'flying';
  state.elapsed = 0; state.ringIndex = 0; state.ringsPassed = 0; state.score = 0;
  state.prevRingSide = null;
  say(state.mission.airborne ? 'Thread the golden ring!' : 'Throttle up — rotate at 55 kt', 3.4);
  audio.unlock();
}

function say(text, seconds = 2.4) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

function finishSortie(line) {
  const { plane, mission, elapsed } = state;
  state.mode = 'results';
  state.finishLine = line;
  const mins = Math.floor(elapsed / 60), secs = Math.floor(elapsed % 60);
  const landing = plane.crashed ? '—'
    : plane.landed ? (plane.touchdownRate < 1.2 ? 'Greased it' : plane.touchdownRate < 2.6 ? 'Firm but fair' : 'Heavy arrival')
    : 'Still airborne';
  state.resultRows = [
    ['Mission', mission.name],
    ['Rings threaded', mission.rings ? `${state.ringsPassed} / ${mission.rings}` : '—'],
    ['Sortie time', `${mins}:${String(secs).padStart(2, '0')}`],
    ['Fuel remaining', `${Math.round(plane.fuel)}%`],
    ['Airframe', `${100 - Math.round(plane.damage)}%`],
    ['Landing', landing],
    ['Final score', String(state.score)],
  ];
  state.grade = gradeSortie(state);
  if (plane.crashed) audio.crash(); else audio.fanfare();
}

// A ring counts when the aeroplane crosses its plane inside the hoop.
function judgeRingPass(prev) {
  const ring = state.nextRing;
  if (!ring) { state.prevRingSide = null; return; }
  const nx = Math.sin(ring.face), nz = Math.cos(ring.face);
  const side = (p) => (p.x - ring.x) * nx + (p.z - ring.z) * nz;
  const before = side(prev), after = side(state.plane);
  if (before < 0 && after >= 0) {
    const rx = Math.cos(ring.face), rz = -Math.sin(ring.face);
    const lateral = (state.plane.x - ring.x) * rx + (state.plane.z - ring.z) * rz;
    const vertical = state.plane.y - ring.y;
    const offset = Math.hypot(lateral, vertical);
    if (offset <= ring.r) {
      const gained = ringScore(offset / ring.r, state.plane.speed);
      state.score += gained;
      state.ringsPassed++;
      state.ringIndex++;
      audio.ringChime();
      say(offset < ring.r * 0.3 ? `Dead centre! +${gained}` : `Ring ${ring.index + 1} threaded  +${gained}`);
      if (!state.nextRing) say('All rings! Bring her home to Runway 36', 4);
    } else if (offset <= ring.r * 1.35) {
      state.plane.damage = Math.min(100, state.plane.damage + 9);
      say('Clipped the ring — airframe damaged', 2.8);
      audio.warningBeep();
    }
  }
}

function update(dt) {
  state.time += dt;
  if (state.mode === 'menu') {
    // The hangar backdrop: a slow orbit over the bay.
    const p = state.plane;
    p.heading += dt * 0.055;
    p.x += Math.sin(p.heading) * 34 * dt;
    p.z += Math.cos(p.heading) * 34 * dt;
    p.y = 210 + Math.sin(state.time * 0.24) * 26;
    p.roll = -0.32; p.pitch = 0.02; p.speed = 56; p.throttle = 0.7;
    return;
  }
  if (state.mode !== 'flying') return;
  state.elapsed += dt;
  const prev = { ...state.plane };
  const wasAirborne = !state.plane.onGround;
  stepFlight(state.plane, readControls(), dt, state.mission);
  judgeRingPass(prev);
  const p = state.plane;
  if (p.crashed) { finishSortie(''); return; }
  if (wasAirborne && p.onGround && p.landed) {
    audio.touchdown();
    const allRings = !state.mission.rings || state.ringIndex >= state.mission.rings;
    if (allRings && state.elapsed > 12) {
      state.score += Math.round(Math.max(0, 900 - p.touchdownRate * 180) + p.fuel * 6);
      finishSortie('Wheels down on Runway 36. Welcome home, pilot.');
      return;
    }
    say('Touchdown! Roll out, then take off again', 3);
  }
  if (!p.onGround && p.speed < 29 && state.time > state.stallBeepAt) {
    state.stallBeepAt = state.time + 0.9;
    audio.warningBeep();
  }
  audio.update(p, true);
}

function render() {
  const { plane } = state;
  const cam = makeCamera(plane, state.cockpit && state.mode !== 'menu');
  drawSky(ctx, cam, plane, state.time);
  drawClouds(ctx, cam, state.time);
  drawTerrain(ctx, cam);
  drawAirfield(ctx, cam, state.time);
  drawLandmarks(ctx, cam, state.time);
  if (state.mission.rings) {
    for (let i = 0; i < state.mission.rings; i++) {
      const ringState = i < state.ringIndex ? 'done' : i === state.ringIndex ? 'next' : 'todo';
      if (ringState !== 'done' || state.mode === 'menu') drawRing(ctx, cam, RINGS[i], ringState, state.time);
    }
  }
  drawShadow(ctx, cam, plane);
  if (state.mode === 'menu') { drawMenu(ctx, state); return; }
  if (cam.cockpit) {
    drawCockpit(ctx, plane, state.time, cockpitGauges(plane));
  } else {
    drawChasePlane(ctx, plane, state.time);
  }
  drawHud(ctx, state, cam);
  if (state.mode === 'paused') drawPaused(ctx);
  if (state.mode === 'results') drawResults(ctx, state);
}

function cockpitGauges(p) {
  return [
    { label: 'AIRSPEED KT', value: knots(p), min: 0, max: 230, readout: String(Math.round(knots(p))), danger: true },
    { label: 'ATTITUDE', kind: 'horizon', value: 0, min: 0, max: 1, readout: '' },
    { label: 'ALTITUDE FT', value: feet(p.y), min: 0, max: 4000, readout: String(Math.round(feet(p.y))) },
    { label: 'HEADING', value: headingDeg(p), min: 0, max: 360, readout: `${String(Math.round(headingDeg(p))).padStart(3, '0')}°` },
    { label: 'VERT SPEED', value: p.verticalSpeed * 197, min: -2000, max: 2000, readout: String(Math.round(p.verticalSpeed * 197)) },
    { label: 'FUEL %', value: p.fuel, min: 0, max: 100, readout: String(Math.round(p.fuel)), danger: true },
  ];
}

const readControls = makeInput(canvas, (code) => {
  audio.unlock();
  if (state.mode === 'menu') {
    if (code === 'Digit1') startMission(0);
    else if (code === 'Digit2') startMission(1);
    else if (code === 'Digit3') startMission(2);
    else if (code === 'ArrowRight') state.menuIndex = (state.menuIndex + 1) % 3;
    else if (code === 'ArrowLeft') state.menuIndex = (state.menuIndex + 2) % 3;
    else if (code === 'Enter') startMission(state.menuIndex);
    return;
  }
  if (code === 'KeyC') { state.cockpit = !state.cockpit; say(state.cockpit ? 'Cockpit view' : 'Chase view', 1.4); }
  else if (code === 'KeyF') { state.plane.flaps = state.plane.flaps ? 0 : 1; say(state.plane.flaps ? 'Flaps down' : 'Flaps up', 1.4); }
  else if (code === 'KeyG') { state.plane.gearDown = !state.plane.gearDown; say(state.plane.gearDown ? 'Gear down' : 'Gear up', 1.4); }
  else if (code === 'KeyM') say(audio.toggleMute() ? 'Sound off' : 'Sound on', 1.4);
  else if (code === 'KeyP' && (state.mode === 'flying' || state.mode === 'paused')) {
    state.mode = state.mode === 'flying' ? 'paused' : 'flying';
  } else if (code === 'Escape') {
    state.mode = 'menu'; state.plane = airbornePlane(); state.cockpit = false;
  } else if (code === 'Enter' && state.mode === 'results') {
    startMission(state.menuIndex);
  }
});
canvas.addEventListener('pointerdown', () => {
  audio.unlock();
  if (state.mode === 'menu') startMission(state.menuIndex);
});

// Screenshot scenes (?shot=cover|cockpit|ring|results): real game states,
// posed mid-sortie so the maker can photograph the game as it plays.
function poseForShot(name) {
  startMission(0);
  const p = state.plane;
  state.time = 42.35;
  if (name === 'cover') {
    Object.assign(p, { x: -238, y: 156, z: 905, heading: -0.30, pitch: 0.03, roll: -0.16, speed: 63, throttle: 0.78, fuel: 86 });
    state.elapsed = 38; state.score = 0; state.ringIndex = 0;
    say('Thread the golden ring!', 99);
  } else if (name === 'cockpit') {
    Object.assign(p, { x: -980, y: 212, z: 2830, heading: -0.72, pitch: 0.05, roll: 0.22, speed: 71, throttle: 0.84, fuel: 74, gearDown: false });
    state.cockpit = true; state.elapsed = 96; state.ringIndex = 2; state.ringsPassed = 2; state.score = 2310;
  } else if (name === 'ring') {
    Object.assign(p, { x: 1690, y: 402, z: 2810, heading: 2.44, pitch: -0.04, roll: 0.48, speed: 82, throttle: 0.9, fuel: 63, gearDown: false });
    state.elapsed = 171; state.ringIndex = 6; state.ringsPassed = 6; state.score = 6940;
    say('Dead centre! +1,142', 99);
  } else if (name === 'results') {
    Object.assign(p, { x: 0, y: 18, z: -210, heading: 0.01, pitch: 0.01, roll: 0, speed: 24, throttle: 0.12, fuel: 41, damage: 9, onGround: true, landed: true, touchdownRate: 0.9 });
    state.elapsed = 264; state.ringIndex = 10; state.ringsPassed = 10; state.score = 11280;
    finishSortie('Wheels down on Runway 36. Welcome home, pilot.');
  }
}

if (shot) {
  poseForShot(shot);
  render();
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state.mode !== 'paused') update(dt);
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

void VIEW;
