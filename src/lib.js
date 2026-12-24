import { LB_PER_KG, MUSCLES, EQUIPMENT, SET_TYPES, DEFAULT_SETTINGS, BODY_FIELDS } from "./constants.js";

/* =========================================================
   2. PURE HELPERS
   ========================================================= */
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const num = (v) => {
  if (v === null || v === undefined || String(v).trim() === "") return null;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : null;
};
export const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
export const toUnit = (kg, unit) => (kg === null ? null : round(unit === "lbs" ? kg * LB_PER_KG : kg));
export const toKg = (v, unit) => (v === null ? null : unit === "lbs" ? v / LB_PER_KG : v);
export const fmtWeight = (kg, unit) => `${toUnit(kg || 0, unit)} ${unit}`;
export const fmtVolume = (kg, unit) => `${Math.round(toUnit(kg, unit)).toLocaleString()} ${unit}`;
export const fmtClock = (sec) => {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
};
export const fmtDate = (t) => new Date(t).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
export const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };

/* On assisted machines the weight is help, so it is not load lifted. */
export const isAssisted = (exId) => exId === "assisted-dip";
export const setVolume = (s, exId) => (s.type === "warmup" || isAssisted(exId) ? 0 : (s.kg || 0) * s.reps);
export const workoutVolume = (w) => w.entries.reduce((a, e) => a + e.sets.reduce((b, s) => b + setVolume(s, e.exId), 0), 0);
export const setCount = (w) => w.entries.reduce((a, e) => a + e.sets.length, 0);
/* Epley formula. Only meaningful for 1-12 reps. */
export const oneRM = (kg, reps) => (!kg || reps < 1 || reps > 12 ? 0 : reps === 1 ? kg : kg * (1 + reps / 30));

/* Sessions for one exercise, oldest first. */
export function sessionsFor(workouts, exId) {
  return workouts
    .map((w) => ({ date: w.start, exId, sets: w.entries.filter((e) => e.exId === exId).flatMap((e) => e.sets) }))
    .filter((s) => s.sets.length)
    .sort((a, b) => a.date - b.date);
}
export function sessionStats(sets, exId) {
  const assisted = isAssisted(exId);
  const work = sets.filter((s) => s.type !== "warmup");
  return {
    weight: assisted ? 0 : Math.max(0, ...work.map((s) => s.kg || 0)),
    assist: assisted ? Math.min(Infinity, ...work.filter((s) => s.kg > 0).map((s) => s.kg)) : Infinity,
    orm: assisted ? 0 : Math.max(0, ...work.map((s) => oneRM(s.kg, s.reps))),
    volume: work.reduce((a, s) => a + setVolume(s, exId), 0),
    setVol: Math.max(0, ...work.map((s) => setVolume(s, exId))),
    reps: Math.max(0, ...work.map((s) => s.reps)),
  };
}
export function records(sessions) {
  const best = { weight: 0, orm: 0, volume: 0, setVol: 0, reps: 0 };
  let assist = Infinity;
  sessions.forEach((s) => {
    const st = sessionStats(s.sets, s.exId);
    assist = Math.min(assist, st.assist);
    Object.keys(best).forEach((k) => (best[k] = Math.max(best[k], st[k])));
  });
  return { ...best, assist };
}
/* The k-th warm-up matches the k-th warm-up last time; same for working sets. */
export function matchPrevious(prevSets, sets, i) {
  const warm = sets[i].type === "warmup";
  const k = sets.slice(0, i).filter((s) => (s.type === "warmup") === warm).length;
  return prevSets.filter((s) => (s.type === "warmup") === warm)[k] || null;
}

export const blankSet = (type = "normal", target = {}) => ({
  id: uid(), type, weight: "", reps: "", rpe: "", done: false, tKg: target.kg ?? null, tReps: target.reps ?? null,
});
export const newEntry = (ex, sets) => ({ key: uid(), exId: ex.id, name: ex.name, rest: null, sets: sets || [blankSet(), blankSet(), blankSet()] });

/* ---------- import validation: never trust a file ---------- */
export const isObj = (o) => o && typeof o === "object" && !Array.isArray(o);
export const list = (a) => (Array.isArray(a) ? a.filter(isObj) : []);
export const text = (v, fallback) => (typeof v === "string" && v.trim() ? v.slice(0, 80) : fallback);
export const cleanType = (t) => (Object.prototype.hasOwnProperty.call(SET_TYPES, t) ? t : "normal");
export const restValue = (v) => (num(v) === null ? null : Math.min(900, num(v)));

export function sanitize(raw) {
  if (!isObj(raw) || !Array.isArray(raw.workouts)) throw new Error("This file is not an IronLog backup.");
  const s = isObj(raw.settings) ? raw.settings : {};
  const workouts = list(raw.workouts).map((w) => ({
    id: text(w.id, uid()),
    name: text(w.name, "Workout"),
    ref: text(w.ref, null),
    start: num(w.start) || Date.now(),
    end: num(w.end) || num(w.start) || Date.now(),
    entries: list(w.entries).map((e) => ({
      exId: text(e.exId, "unknown"),
      name: text(e.name, "Exercise"),
      rest: restValue(e.rest), ss: text(e.ss, null),
      sets: list(e.sets).filter((x) => num(x.reps)).map((x) => ({ type: cleanType(x.type), kg: num(x.kg), reps: num(x.reps), rpe: num(x.rpe) })),
    })),
  }));
  const templates = list(raw.templates).map((t) => ({
    id: text(t.id, uid()),
    name: text(t.name, "Routine"),
    entries: list(t.entries).map((e) => ({
      exId: text(e.exId, "unknown"),
      rest: restValue(e.rest), ss: text(e.ss, null),
      sets: list(e.sets).map((x) => ({ type: cleanType(x.type), kg: num(x.kg), reps: num(x.reps) })),
    })),
  }));
  const custom = list(raw.custom).map((c) => ({
    id: text(c.id, uid()), name: text(c.name, "Exercise"),
    muscle: MUSCLES.includes(c.muscle) ? c.muscle : "Core",
    equipment: EQUIPMENT.includes(c.equipment) ? c.equipment : "Other",
  }));
  const planEntries = (entries) => list(entries).map((e) => ({
    exId: text(e.exId, "unknown"), rest: restValue(e.rest), ss: text(e.ss, null),
    sets: list(e.sets).slice(0, 20).map((x) => ({ type: cleanType(x.type), kg: num(x.kg), reps: num(x.reps) })),
  }));
  const programEdits = {};
  Object.entries(isObj(raw.programEdits) ? raw.programEdits : {}).forEach(([ref, entries]) => {
    if (/^main-2month:w[1-8]d[1-4]$/.test(ref)) programEdits[ref] = planEntries(entries);
  });
  const programs = list(raw.programs).map((p) => ({
    id: text(p.id, uid()), name: text(p.name, "Program"), since: num(p.since) || 0,
    days: list(p.days).slice(0, 7 * MAX_WEEKS).map((d) => ({
      ref: text(d.ref, uid()), week: Math.min(MAX_WEEKS, Math.max(1, num(d.week) || 1)), name: text(d.name, "Day"), entries: planEntries(d.entries),
    })),
  }));
  const body = list(raw.body).map((m) => {
    const out = { id: text(m.id, uid()), date: num(m.date) || Date.now() };
    BODY_FIELDS.forEach(([k]) => { if (num(m[k])) out[k] = num(m[k]); });
    return out;
  });
  let active = null;
  if (isObj(raw.active)) {
    active = {
      name: text(raw.active.name, "Workout"),
      ref: text(raw.active.ref, null),
      start: num(raw.active.start) || Date.now(),
      restEnd: num(raw.active.restEnd),
      restTotal: num(raw.active.restTotal),
      entries: list(raw.active.entries).map((e) => ({
        key: text(e.key, uid()), exId: text(e.exId, "unknown"), name: text(e.name, "Exercise"), rest: restValue(e.rest), ss: text(e.ss, null), offset: num(e.offset) || 0,
        sets: list(e.sets).map((x) => ({
          id: text(x.id, uid()), type: cleanType(x.type), done: x.done === true,
          weight: String(x.weight ?? ""), reps: String(x.reps ?? ""), rpe: String(x.rpe ?? ""),
          tKg: num(x.tKg), tReps: num(x.tReps),
        })),
      })),
    };
  }
  return {
    settings: {
      unit: s.unit === "lbs" ? "lbs" : "kg",
      rest: restValue(s.rest) ?? DEFAULT_SETTINGS.rest,
      sound: s.sound !== false, vibrate: s.vibrate !== false, awake: s.awake !== false, programSince: num(s.programSince) || 0,
      accent: ["orange", "blue", "teal", "green", "purple", "black", "mono"].includes(s.accent) ? s.accent : "orange",
      exRest: Object.fromEntries(Object.entries(isObj(s.exRest) ? s.exRest : {}).filter(([, v]) => restValue(v) !== null).map(([k, v]) => [k, restValue(v)])),
      lengthUnit: s.lengthUnit === "in" ? "in" : "cm",
      programName: text(s.programName, ""),
      font: ["system", "opensans", "sourcesans", "lora", "dmsans", "montserrat", "roboto", "firasans", "bitter", "manga"].includes(s.font) ? s.font : "system",
      textSize: ["normal", "large", "xl"].includes(s.textSize) ? s.textSize : "normal",
      notify: s.notify === true, keepAlive: s.keepAlive !== false,
      bar: { kg: num(s.bar?.kg) ?? 20, lbs: num(s.bar?.lbs) ?? 45 },
      platesOff: (Array.isArray(s.platesOff) ? s.platesOff : []).filter((x) => typeof x === "string").slice(0, 30),
    },
    custom, programEdits, programs, workouts, templates, body, active,
  };
}

export function toCSV(workouts, unit) {
  const cell = (v) => {
    let s = String(v ?? "");
    if (/^[=+\-@]/.test(s)) s = "'" + s; // stop spreadsheets running names as formulas
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = [["Date", "Workout", "Duration (min)", "Exercise", "Set", "Type", `Weight (${unit})`, "Reps", "RPE", `Volume (${unit})`]];
  [...workouts].sort((a, b) => a.start - b.start).forEach((w) =>
    w.entries.forEach((e) =>
      e.sets.forEach((s, i) =>
        rows.push([new Date(w.start).toISOString(), w.name, Math.round((w.end - w.start) / 60000), e.name, i + 1,
          SET_TYPES[s.type].label, s.kg === null ? "" : toUnit(s.kg, unit), s.reps, s.rpe ?? "", toUnit(setVolume(s, e.exId), unit)]))));
  return rows.map((r) => r.map(cell).join(",")).join("\r\n");
}

export const restFor = (entry, settings) => settings.exRest[entry.exId] ?? entry.rest ?? settings.rest;

export const toLength = (cm, unit) => round(unit === "in" ? cm / 2.54 : cm, 1);
export const fromLength = (v, unit) => (unit === "in" ? v * 2.54 : v);
export function bodyCSV(body, unit, lengthUnit) {
  const head = ["Date", ...BODY_FIELDS.map(([, label, kind]) => `${label} (${kind === "weight" ? unit : kind === "length" ? lengthUnit : "%"})`)];
  const rows = [...body].sort((a, b) => a.date - b.date).map((m) => [new Date(m.date).toISOString().slice(0, 10),
    ...BODY_FIELDS.map(([k, , kind]) => (!m[k] ? "" : kind === "weight" ? toUnit(m[k], unit) : kind === "length" ? toLength(m[k], lengthUnit) : m[k]))]);
  return [head, ...rows].map((r) => r.join(",")).join("\r\n");
}

/* A superset is a run of neighbouring entries that share the same group id. */
export function groupEntries(entries) {
  const groups = [];
  entries.forEach((e) => {
    const last = groups[groups.length - 1];
    if (last && e.ss && last[0].ss === e.ss) last.push(e);
    else groups.push([e]);
  });
  return groups;
}

export const MAX_WEEKS = 16;
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
/* An empty program: every chosen weekday, repeated for each week. */
export function newProgram(name, weeks, weekdays) {
  const id = "p-" + uid();
  const picked = WEEKDAYS.filter((d) => weekdays.includes(d));
  return {
    id, name, since: 0,
    days: Array.from({ length: weeks }, (_, w) => picked.map((day, d) => ({
      ref: `${id}:w${w + 1}d${d + 1}`, week: w + 1, name: `Week ${w + 1} ${day}`, entries: [],
    }))).flat(),
  };
}
