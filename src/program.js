

/* =========================================================
   1b. PROGRAM: "main workout 2month"
   Each item is code:totalReps/sets. A bare /1 means one set, no rep target.
   ========================================================= */
export const CODES = {
  sq: "barbell-back-squat", rdl: "romanian-deadlift", dl: "deadlift", htm: "hip-thrust-machine",
  le: "leg-extension", slc: "seated-leg-curl", abd: "hip-abduction-machine", add: "hip-adduction-machine",
  bss: "bulgarian-split-squat", gob: "goblet-squat", lp: "leg-press", calf: "calf-raise-leg-press",
  pu: "pull-up", dec: "decline-bench-abs", roman: "roman-chair-leg-raise-abs",
  lat: "lat-pulldown", ngp: "neutral-grip-pulldown", dbrow: "dumbbell-row", bbrow: "barbell-row",
  cgr: "cable-close-grip-seated-row", face: "face-pull",
  bench: "barbell-bench-press", inc: "incline-dumbbell-press", fly: "dumbbell-chest-fly", icp: "independent-chest-press",
  ohp: "overhead-press", sdp: "dumbbell-shoulder-press", dblr: "lateral-raise", clr: "cable-lateral-raise", pec: "pec-deck-rear-delt",
  dbc: "dumbbell-curl", bbc: "barbell-curl", ham: "hammer-curl", rope: "cable-curl-with-rope",
  oct: "overhead-cable-triceps-extension", skull: "skull-crusher-dumbbell", dip: "assisted-dip",
};
export const DAY_NAMES = ["Monday Lower", "Tuesday Upper", "Thursday Lower", "Friday Upper"];
/* Weeks 7 and 8 are identical. */
export const W7 = [
  "rdl:36/3 sq:24/3 lp:36/3 htm:30/3 slc:36/3 calf:50/5 pu:15/3 dec:60/4 roman:45/3",
  "bench:15/3 lat:30/3 sdp:36/3 dbrow:36/3 bbc:36/3 face:45/3 dip:18/3",
  "rdl:39/3 sq:12/2 htm:24/3 slc:39/3 pu:15/3 dec:60/4 roman:45/3",
  "inc:30/3 ngp:24/3 ohp:18/3 cgr:39/3 clr:45/3 pec:36/3 rope:45/3 roman:45/3 dec:60/4",
];
export const WEEKS = [
  [
    "sq:24/4 rdl:30/3 htm:30/3 le:36/3 slc:36/3 abd:18/3 pu:15/3 dec:60/4",
    "lat:30/3 ohp:30/3 dbrow:36/3 dbc:36/3 fly:50/6 oct:30/3 pu:15/3",
    "dl:24/3 bss:32/2 le:45/3 slc:45/3 add:45/3 pu:15/3",
    "inc:24/3 lat:24/3 dip:30/3 bbrow:36/3 dblr:45/3 face:45/3 ham:24/3 calf:50/5 dec:/1",
  ],
  [
    "sq:18/3 rdl:30/3 slc:39/3 le:39/3 htm:39/3 abd:45/3 calf:50/5 pu:15/3",
    "bench:15/3 lat:33/3 ohp:33/3 dbrow:39/3 fly:39/3 dbc:33/3 oct:33/3 calf:50/5 pu:15/3 dec:45/3",
    "dl:24/3 bss:33/3 le:45/3 slc:36/3 abd:45/3 calf:55/5 pu:15/3",
    "inc:30/3 lat:36/3 cgr:39/3 dblr:45/3 face:48/3 ham:30/3 dip:33/3 pu:15/3",
  ],
  [
    "sq:18/3 rdl:33/3 htm:39/3 slc:39/3 le:39/3 abd:24/3 calf:55/5 pu:15/3",
    "bench:18/3 lat:36/3 ohp:33/3 dbrow:42/3 fly:42/3 dbc:36/3 skull:36/3 calf:60/5 pu:15/3",
    "dl:16/2 bss:36/3 le:48/3 slc:39/3 abd:48/3 calf:60/5 pu:15/3",
    "inc:30/3 lat:30/3 dip:33/3 bbrow:39/3 dblr:48/3 face:36/3 ham:30/3 calf:50/5 pu:15/3",
  ],
  [
    "rdl:30/3 gob:36/3 lp:36/3 htm:30/3 slc:36/3 calf:50/5 pu:15/3 dec:60/4 roman:45/3",
    "bench:15/3 lat:30/3 sdp:36/3 dbrow:36/3 bbc:36/3 face:45/3 dip:18/3 calf:50/5",
    "rdl:36/3 sq:16/2 htm:24/3 slc:45/3 calf:50/5 pu:15/3 dec:60/4 roman:45/3",
    "inc:30/3 lat:24/3 ohp:18/3 cgr:36/3 clr:45/3 pec:36/3 rope:45/3 calf:50/5 roman:45/3 dec:60/4",
  ],
  [
    "rdl:36/3 sq:24/3 lp:36/3 slc:36/3 htm:30/3 pu:15/3 dec:60/4 roman:45/3",
    "bench:24/3 lat:30/3 sdp:36/3 dbrow:36/3 dip:18/3 face:45/3 bbc:36/3 dec:60/4",
    "rdl:39/3 sq:24/3 htm:24/3 slc:39/3 pu:15/3 dec:60/4 roman:45/3",
    "ohp:18/3 ngp:24/3 inc:30/3 cgr:39/3 clr:45/3 pec:36/3 rope:45/3 roman:45/3 dec:60/4",
  ],
  [
    "rdl:36/3 sq:24/3 lp:39/3 htm:39/3 slc:42/3 pu:15/3 dec:60/4 roman:45/3",
    "lat:39/3 sdp:42/3 dbrow:39/3 dip:18/3 face:45/3 bbc:42/3 fly:36/3 icp:39/3",
    "sq:12/2 htm:36/3 rdl:39/3 slc:39/3 add:36/3 dec:60/4 roman:45/3",
    "ohp:21/3 ngp:27/3 inc:33/3 cgr:42/3 clr:45/3 pec:39/3 rope:45/3 dec:45/3",
  ],
  W7,
  W7,
];
export function parseDay(spec) {
  return spec.split(" ").map((item) => {
    const [code, scheme] = item.split(":");
    const [total, count] = scheme.split("/").map((x) => (x === "" ? null : Number(x)));
    const sets = Array.from({ length: count }, (_, i) => ({
      type: "normal", kg: null,
      reps: total === null ? null : Math.floor(total / count) + (i < total % count ? 1 : 0),
    }));
    return { exId: CODES[code], rest: null, sets };
  });
}
export const PROGRAM = {
  id: "main-2month",
  name: "main workout 2month",
  days: WEEKS.flatMap((week, w) => week.map((spec, d) => ({
    ref: `main-2month:w${w + 1}d${d + 1}`, week: w + 1, name: `Week ${w + 1} ${DAY_NAMES[d]}`, entries: parseDay(spec),
  }))),
};
