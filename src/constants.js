

/* =========================================================
   1. CONSTANTS
   ========================================================= */
export const STORAGE_KEY = "ironlog:v1";
export const LB_PER_KG = 2.2046226218;
export const MUSCLES = ["Chest", "Back", "Legs", "Shoulders", "Arms", "Core"];
export const EQUIPMENT = ["Barbell", "Dumbbell", "Machine", "Cable", "Bodyweight", "Other"];
export const SET_TYPES = {
  normal: { label: "Normal", short: "", cls: "bg-neutral-700 text-white" },
  warmup: { label: "Warm-up", short: "W", cls: "bg-sky-500 text-black" },
  drop: { label: "Drop set", short: "D", cls: "bg-fuchsia-500 text-black" },
  failure: { label: "Failure", short: "F", cls: "bg-red-500 text-black" },
};

export const BUILT_IN = [
  ["Barbell Bench Press", "Chest", "Barbell"],
  ["Incline Dumbbell Press", "Chest", "Dumbbell"],
  ["Machine Chest Fly", "Chest", "Machine"],
  ["Push-Up", "Chest", "Bodyweight"],
  ["Deadlift", "Back", "Barbell"],
  ["Barbell Row", "Back", "Barbell"],
  ["Lat Pulldown", "Back", "Cable"],
  ["Seated Cable Row", "Back", "Cable"],
  ["Pull-Up", "Back", "Bodyweight"],
  ["Barbell Back Squat", "Legs", "Barbell"],
  ["Romanian Deadlift", "Legs", "Barbell"],
  ["Leg Press", "Legs", "Machine"],
  ["Leg Extension", "Legs", "Machine"],
  ["Lying Leg Curl", "Legs", "Machine"],
  ["Walking Lunge", "Legs", "Dumbbell"],
  ["Standing Calf Raise", "Legs", "Machine"],
  ["Overhead Press", "Shoulders", "Barbell"],
  ["Dumbbell Shoulder Press", "Shoulders", "Dumbbell"],
  ["Lateral Raise", "Shoulders", "Dumbbell"],
  ["Face Pull", "Shoulders", "Cable"],
  ["Barbell Curl", "Arms", "Barbell"],
  ["Hammer Curl", "Arms", "Dumbbell"],
  ["Triceps Pushdown", "Arms", "Cable"],
  ["Dip", "Arms", "Bodyweight"],
  ["Hanging Leg Raise", "Core", "Bodyweight"],
  ["Cable Crunch", "Core", "Cable"],
  ["Sit-Up", "Core", "Bodyweight"],
  ["Hip Thrust Machine", "Legs", "Machine"],
  ["Seated Leg Curl", "Legs", "Machine"],
  ["Hip Abduction Machine", "Legs", "Machine"],
  ["Hip Adduction Machine", "Legs", "Machine"],
  ["Bulgarian Split Squat", "Legs", "Dumbbell"],
  ["Goblet Squat", "Legs", "Dumbbell"],
  ["Calf Raise - Leg Press", "Legs", "Machine"],
  ["Decline Bench - Abs", "Core", "Bodyweight"],
  ["Roman Chair - Leg Raise - Abs", "Core", "Bodyweight"],
  ["Dumbbell Row", "Back", "Dumbbell"],
  ["Cable Close-Grip Seated Row", "Back", "Cable"],
  ["Neutral-grip Pulldown", "Back", "Cable"],
  ["Dumbbell Chest Fly", "Chest", "Dumbbell"],
  ["Independent Chest Press", "Chest", "Machine"],
  ["Cable Lateral Raise", "Shoulders", "Cable"],
  ["Pec Deck - Rear Delt", "Shoulders", "Machine"],
  ["Dumbbell Curl", "Arms", "Dumbbell"],
  ["Cable Curl With Rope", "Arms", "Cable"],
  ["Overhead Cable Triceps Extension", "Arms", "Cable"],
  ["Skull Crusher - Dumbbell", "Arms", "Dumbbell"],
  ["Assisted Dip", "Arms", "Machine"],
].map(([name, muscle, equipment]) => ({
  id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), name, muscle, equipment,
}));

export const starter = (id, name, ids) => ({
  id, name,
  entries: ids.map((exId) => ({ exId, rest: null, sets: [1, 2, 3].map(() => ({ type: "normal", kg: null, reps: null })) })),
});
export const STARTER_TEMPLATES = [
  starter("t-push", "Push day", ["barbell-bench-press", "overhead-press", "incline-dumbbell-press", "triceps-pushdown"]),
  starter("t-pull", "Pull day", ["deadlift", "barbell-row", "lat-pulldown", "barbell-curl"]),
  starter("t-legs", "Leg day", ["barbell-back-squat", "romanian-deadlift", "leg-press", "standing-calf-raise"]),
];

export const REST_CHOICES = [30, 60, 90, 120, 150, 180, 240, 300, 360];
/* Body measurements: weight is stored in kg, lengths in cm. */
export const BODY_FIELDS = [
  ["weight", "Body weight", "weight"], ["fat", "Body fat", "percent"], ["neck", "Neck", "length"], ["shoulders", "Shoulders", "length"],
  ["chest", "Chest", "length"], ["arm", "Arm", "length"], ["waist", "Waist", "length"], ["hips", "Hips", "length"],
  ["thigh", "Thigh", "length"], ["calf", "Calf", "length"],
];
export const DEFAULT_SETTINGS = { unit: "kg", rest: 90, sound: true, vibrate: true, awake: true, programSince: 0, font: "system", accent: "orange", programName: "", exRest: {}, lengthUnit: "cm", textSize: "normal", notify: false, keepAlive: true, bar: { kg: 20, lbs: 45 }, platesOff: [] };
export const freshData = () => ({ settings: { ...DEFAULT_SETTINGS }, custom: [], programEdits: {}, programs: [], workouts: [], templates: STARTER_TEMPLATES, body: [], active: null });
