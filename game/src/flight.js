// flight.js — the aeroplane: throttle, pitch, roll and rudder answered at
// every speed, stall and terrain warnings, fuel and damage turning a sortie
// into decisions, and landings judged on how gently the wheels meet ground.

import { terrainHeight, isWater, RUNWAY, FIELD_ELEVATION } from './world.js';

export const STALL_SPEED = 26;        // m/s, about 50 knots
export const MAX_SPEED = 118;

export function newPlane() {
  return {
    x: 0, y: FIELD_ELEVATION + 2, z: -RUNWAY.length / 2 + 60,
    heading: 0, pitch: 0, roll: 0, speed: 0, throttle: 0,
    verticalSpeed: 0, onGround: true, gearDown: true, flaps: 0,
    fuel: 100, damage: 0, crashed: false, landed: false, touchdownRate: 0,
  };
}

// Airborne start for the ring course and free flight.
export function airbornePlane() {
  const p = newPlane();
  Object.assign(p, { x: -120, y: 165, z: 330, heading: -0.22, speed: 58, throttle: 0.72, onGround: false });
  return p;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Advance the aeroplane one step. `ctl` carries the pilot's current inputs:
// pitch/roll/yaw in -1..1, throttleDelta, brake and flap toggles handled by caller.
export function stepFlight(p, ctl, dt, mission) {
  if (p.crashed) return;
  p.throttle = clamp(p.throttle + ctl.throttleDelta * dt * 0.55, 0, 1);
  if (mission.fuelBurn) p.fuel = Math.max(0, p.fuel - dt * (0.22 + p.throttle * 0.85));
  const power = p.fuel > 0 ? p.throttle : 0;

  // Control authority grows with airflow; a slow wing answers sluggishly.
  const authority = clamp(p.speed / 46, 0.25, 1.15);
  const stalled = !p.onGround && p.speed < STALL_SPEED;

  if (!p.onGround) {
    p.roll += ctl.roll * dt * 1.9 * authority;
    p.roll += -p.roll * dt * (ctl.roll === 0 ? 1.6 : 0.25);        // wings level themselves
    p.roll = clamp(p.roll, -1.25, 1.25);
    p.pitch += ctl.pitch * dt * 0.85 * authority;
    p.pitch = clamp(p.pitch, -0.72, 0.62);
    if (stalled) p.pitch -= dt * 0.55;                             // nose drops in the stall
    // Banked lift turns the aeroplane; the rudder adds a nudge of yaw.
    p.heading += (Math.tan(p.roll) * 9.81 / Math.max(p.speed, 18)) * dt * 0.92;
    p.heading += ctl.yaw * dt * 0.38 * authority;
  } else {
    p.roll *= Math.max(0, 1 - dt * 6);
    p.pitch = ctl.pitch > 0.3 && p.speed > STALL_SPEED + 4 ? Math.min(0.24, p.pitch + dt * 0.5) : Math.max(0, p.pitch - dt * 0.8);
    p.heading += ctl.yaw * dt * clamp(p.speed / 22, 0, 1) * 0.5;   // nose-wheel steering
  }

  // Energy: thrust against drag, gravity trading speed for height.
  const drag = 0.00042 * p.speed * p.speed + p.flaps * 0.012 * p.speed + (p.gearDown ? 0.35 : 0);
  const thrust = power * 13.5;
  p.speed += (thrust - drag - Math.sin(p.pitch) * 9.81 * (p.onGround ? 0.25 : 1)) * dt;
  if (p.onGround && ctl.brake) p.speed -= dt * 14;
  p.speed = clamp(p.speed, 0, MAX_SPEED);

  const climb = Math.sin(p.pitch) * p.speed - (stalled ? 7.5 : 0) - (p.speed < STALL_SPEED && !p.onGround ? 3 : 0);
  p.verticalSpeed = p.onGround ? 0 : climb;
  p.x += Math.sin(p.heading) * Math.cos(p.pitch) * p.speed * dt;
  p.z += Math.cos(p.heading) * Math.cos(p.pitch) * p.speed * dt;
  if (!p.onGround || p.pitch > 0.05) p.y += climb * dt;

  // Ground contact: runway, field, hillside or sea — each reads differently.
  const ground = Math.max(terrainHeight(p.x, p.z), isWater(p.x, p.z) ? 0 : -10);
  const wheelHeight = p.y - ground;
  if (wheelHeight <= 2.2 && p.verticalSpeed <= 0.5) {
    const onRunway = Math.abs(p.x - RUNWAY.x) < RUNWAY.width / 2 + 6
      && Math.abs(p.z - RUNWAY.z) < RUNWAY.length / 2
      && Math.abs(Math.sin(p.heading)) < 0.35;
    const sink = -p.verticalSpeed;
    if (!p.onGround) {
      p.touchdownRate = sink;
      if (sink > 6.5 || Math.abs(p.roll) > 0.55 || (isWater(p.x, p.z) && p.speed > 22)) {
        p.crashed = true; p.damage = 100; p.crashReason = isWater(p.x, p.z) ? 'Ditched in the sea' : 'Hit the ground too hard';
        return;
      }
      if (sink > 3.4) p.damage = Math.min(100, p.damage + 22);     // a firm arrival bends things
      if (!onRunway && p.speed > 34) p.damage = Math.min(100, p.damage + 14);
      p.landed = onRunway;
    }
    p.onGround = true;
    p.y = ground + 2.2;
    if (p.pitch > 0.06 && p.speed > STALL_SPEED + 6) { p.onGround = false; p.y += 1.5; }  // lift off
    if (p.speed < 2 && power < 0.05) p.speed = 0;
  } else if (wheelHeight > 4) {
    p.onGround = false;
  }
  if (p.damage >= 100 && !p.crashed) { p.crashed = true; p.crashReason = 'Airframe gave up'; }
}

export function altitudeAgl(p) { return p.y - Math.max(terrainHeight(p.x, p.z), 0); }
export function headingDeg(p) { return ((p.heading * 180 / Math.PI) % 360 + 360) % 360; }
export function knots(p) { return p.speed * 1.944; }
export function feet(metres) { return metres * 3.281; }
