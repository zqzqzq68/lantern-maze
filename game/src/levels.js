// The six descents. Each level grows the maze and adds a reason to plan:
// more keys, tighter oil, cracked walls worth breaking, snares in the dark,
// and gloom wisps that patrol the corridors on the deep levels.
export const LEVELS = [
  {
    name: "The Shallows", cols: 15, rows: 11, seed: 1201, keys: 1,
    oil: 150, flasks: 2, flares: 3, picks: 1, cracked: 2, snares: 0, wisps: 0,
    braid: 0.10, note: "A small maze, one key, plenty of oil. Learn the lantern.",
  },
  {
    name: "Cracked Galleries", cols: 19, rows: 13, seed: 2407, keys: 2,
    oil: 175, flasks: 3, flares: 3, picks: 2, cracked: 5, snares: 2, wisps: 0,
    braid: 0.08, note: "Two keys. Cracked walls hide shortcuts — your pick opens them.",
  },
  {
    name: "The Snare Garden", cols: 21, rows: 15, seed: 3613, keys: 2,
    oil: 185, flasks: 3, flares: 4, picks: 2, cracked: 6, snares: 6, wisps: 1,
    braid: 0.07, note: "Snares spill your oil. A gloom wisp patrols — do not let it touch you.",
  },
  {
    name: "Twin Vaults", cols: 25, rows: 17, seed: 4829, keys: 3,
    oil: 210, flasks: 4, flares: 4, picks: 3, cracked: 8, snares: 7, wisps: 2,
    braid: 0.06, note: "Three keys in three far corners. Flares chart what your feet cannot.",
  },
  {
    name: "The Drowned Stair", cols: 29, rows: 19, seed: 6041, keys: 3,
    oil: 230, flasks: 5, flares: 5, picks: 3, cracked: 10, snares: 10, wisps: 3,
    braid: 0.05, note: "Oil burns faster in the damp. Sprint the straights, chalk the forks.",
  },
  {
    name: "Heart of the Sunken Deep", cols: 33, rows: 21, seed: 7253, keys: 4,
    oil: 260, flasks: 6, flares: 6, picks: 4, cracked: 12, snares: 12, wisps: 4,
    braid: 0.05, note: "Four keys, four wisps, one gate. Bring the lantern home.",
  },
];

export function levelConfig(index) {
  return LEVELS[Math.min(index, LEVELS.length - 1)];
}
