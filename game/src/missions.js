// missions.js — three sorties with different goals: a timed ring course, a
// take-off-to-landing delivery run on a fuel budget, and free flight.

export const MISSIONS = [
  {
    id: 'rings', name: 'Ring Course', rings: 10, fuelBurn: true, airborne: true,
    blurb: ['Ten golden rings over the bay,', 'the lighthouse and the ridge.', 'Fast and centred scores most.', 'Finish by landing on Runway 36.'],
  },
  {
    id: 'delivery', name: 'Coastal Delivery', rings: 6, fuelBurn: true, airborne: false,
    blurb: ['Take off from Runway 36, thread', 'six rings to the lighthouse and', 'back, then land gently.', 'Fuel is tight — throttle discipline.'],
  },
  {
    id: 'free', name: 'Free Flight', rings: 0, fuelBurn: false, airborne: true,
    blurb: ['No clock, no rings, full tank.', 'Buzz the turbines, chase the', 'boats, practise your landings.', 'Press C for the cockpit.'],
  },
];

// Score one ring pass: centre and speed both pay.
export function ringScore(offsetRatio, speed) {
  const centreBonus = Math.round(600 * Math.max(0, 1 - offsetRatio));
  return 400 + centreBonus + Math.round(speed * 2.2);
}

// Grade the sortie from score, time, fuel left and how the landing felt.
export function gradeSortie(state) {
  const { score, plane, mission, elapsed } = state;
  if (plane.crashed) return '—';
  let points = score / 100;
  if (mission.rings) points += Math.max(0, 26 - elapsed / 14);
  points += plane.fuel * 0.12 - plane.damage * 0.35;
  if (plane.landed) points += Math.max(0, 16 - plane.touchdownRate * 3.2);
  if (points >= 128) return 'S';
  if (points >= 104) return 'A';
  if (points >= 80) return 'B';
  if (points >= 54) return 'C';
  return 'D';
}
