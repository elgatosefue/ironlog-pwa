import React, { useState } from "react";
import { Plus, X, Search, ChevronRight } from "lucide-react";
import { MUSCLES, EQUIPMENT, REST_CHOICES } from "./constants.js";
import { uid, round, fmtDate, fmtClock, text } from "./lib.js";
import { useBack } from "./platform.js";

/* =========================================================
   4. SHARED UI
   ========================================================= */
export const card = "rounded-2xl bg-neutral-900";
export const field = "w-full h-12 rounded-xl bg-neutral-800 border border-transparent px-4 text-base text-white placeholder-neutral-500 focus:outline-none focus:border-accent-text";
export const btn = "h-12 px-4 rounded-full font-bold inline-flex items-center justify-center gap-2 active:opacity-70";
export const primary = `${btn} bg-accent text-on-accent`;
export const secondary = `${btn} bg-neutral-800 text-white`;

export function Sheet({ title, onClose, children }) {
  useBack(onClose);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70" onClick={onClose}>
      <div role="dialog" aria-label={title} className="w-full max-w-md max-h-full flex flex-col sheet rounded-t-3xl bg-neutral-900" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-neutral-600" />
        <div className="flex items-center justify-between pl-5 pr-3 py-2">
          <h2 className="text-lg font-bold">{title}</h2>
          <button aria-label="Close" className="h-11 w-11 shrink-0 rounded-full bg-neutral-800 grid place-items-center text-neutral-200" onClick={onClose}><X size={22} /></button>
        </div>
        <div className="overflow-y-auto p-4 space-y-3 pb-8">{children}</div>
      </div>
    </div>
  );
}
export function Stat({ label, value, sub }) {
  return (
    <div className={`${card} p-3 min-w-0`}>
      <div className="text-xs text-neutral-400">{label}</div>
      <div className="text-xl font-bold tabular-nums truncate">{value}</div>
      {sub && <div className="text-xs text-neutral-500">{sub}</div>}
    </div>
  );
}
export function RestSelect({ id, label, exId, entryRest, settings, onChange }) {
  return (
    <select id={id} aria-label={label} className="h-9 rounded-full bg-neutral-800 px-2 text-sm ml-1" value={settings.exRest[exId] ?? entryRest ?? ""}
      onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}>
      <option value="">Default {settings.rest ? fmtClock(settings.rest) : "off"}</option>
      <option value="0">Off</option>
      {REST_CHOICES.map((s) => <option key={s} value={s}>{fmtClock(s)}</option>)}
    </select>
  );
}
/* The chosen rest belongs to the exercise, so it applies in every workout. */
export const withExRest = (settings, exId, seconds) => {
  const exRest = { ...settings.exRest };
  if (seconds === null) delete exRest[exId];
  else exRest[exId] = seconds;
  return { ...settings, exRest };
};
export function Chips({ options, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o} onClick={() => onChange(o)} aria-pressed={value === o}
          className={`h-11 px-4 rounded-full text-sm font-semibold ${value === o ? "bg-accent text-on-accent" : "bg-neutral-800 text-neutral-200"}`}>{o}</button>
      ))}
    </div>
  );
}

export function ExerciseBrowser({ exercises, onPick, onCreate }) {
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState("All");
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: "", muscle: "Chest", equipment: "Barbell" });
  const [error, setError] = useState("");
  const shown = exercises
    .filter((e) => (muscle === "All" || e.muscle === muscle) && e.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  const create = () => {
    const name = form.name.trim();
    if (!name) return setError("Give the exercise a name.");
    if (exercises.some((e) => e.name.toLowerCase() === name.toLowerCase())) return setError("An exercise with that name already exists.");
    const ex = { ...form, name, id: "c-" + uid() };
    onCreate(ex);
    setCreating(false); setForm({ ...form, name: "" }); setError("");
    onPick(ex);
  };
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search size={18} className="absolute left-3 top-4 text-neutral-500" />
        <input id="ex-search" className={`${field} pl-10`} placeholder="Search exercises" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Chips options={["All", ...MUSCLES]} value={muscle} onChange={setMuscle} />
      {!creating ? (
        <button className={`${primary} w-full`} onClick={() => { setCreating(true); setForm({ ...form, name: q.trim() }); }}><Plus size={18} />New exercise</button>
      ) : (
        <div className={`${card} p-3 space-y-2`}>
          <input id="ex-name" className={field} placeholder="Exercise name" maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <select id="ex-muscle" aria-label="Muscle group" className={field} value={form.muscle} onChange={(e) => setForm({ ...form, muscle: e.target.value })}>{MUSCLES.map((m) => <option key={m}>{m}</option>)}</select>
            <select id="ex-equipment" aria-label="Equipment" className={field} value={form.equipment} onChange={(e) => setForm({ ...form, equipment: e.target.value })}>{EQUIPMENT.map((m) => <option key={m}>{m}</option>)}</select>
          </div>
          {error && <p className="text-sm text-red-400">{error}</p>}
          <div className="grid grid-cols-2 gap-2">
            <button className={secondary} onClick={() => { setCreating(false); setError(""); }}>Cancel</button>
            <button className={primary} onClick={create}>Save exercise</button>
          </div>
        </div>
      )}
      <ul className="space-y-2">
        {shown.map((e) => (
          <li key={e.id}>
            <button className={`w-full flex items-center gap-3 p-3 text-left rounded-2xl ${"bg-neutral-800/60"}`} onClick={() => onPick(e)}>
              <span aria-hidden="true" className="h-11 w-11 shrink-0 rounded-full bg-neutral-800 text-accent-text grid place-items-center font-black">{e.muscle[0]}</span>
              <span className="flex-1 min-w-0"><span className="block font-bold">{e.name}</span><span className="block text-sm text-neutral-400">{e.muscle} · {e.equipment}</span></span>
              <ChevronRight size={18} className="text-neutral-500 shrink-0" />
            </button>
          </li>
        ))}
        {!shown.length && <li className="py-6 text-center text-neutral-400">No match. Create it above.</li>}
      </ul>
    </div>
  );
}

export function LineChart({ points, unit }) {
  const [sel, setSel] = useState(null);
  if (!points.length) return <p className="py-10 text-center text-neutral-400">Finish a workout with this exercise to see progress.</p>;
  const W = 340, H = 180, L = 44, R = 12, T = 14, B = 26;
  const values = points.map((p) => p.v);
  let lo = Math.min(...values), hi = Math.max(...values);
  if (lo === hi) { lo = Math.max(0, lo - 5); hi += 5; }
  const x = (i) => (points.length === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (points.length - 1));
  const y = (v) => T + ((hi - v) * (H - T - B)) / (hi - lo);
  const i = sel === null || sel >= points.length ? points.length - 1 : sel;
  const day = (t) => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return (
    <div>
      <p className="text-sm text-neutral-300 mb-1 tabular-nums">{fmtDate(points[i].date)}: <b>{round(points[i].v, 1)} {unit}</b></p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Progress over time">
        {[lo, (lo + hi) / 2, hi].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--color-neutral-800)" />
            <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--color-neutral-400)">{round(v, 1)}</text>
          </g>
        ))}
        <polyline fill="none" stroke="var(--color-accent-text)" strokeWidth="2.5" points={points.map((p, k) => `${x(k)},${y(p.v)}`).join(" ")} />
        {points.map((p, k) => (
          <g key={k} onClick={() => setSel(k)}>
            <circle cx={x(k)} cy={y(p.v)} r="14" fill="transparent" />
            <circle cx={x(k)} cy={y(p.v)} r={k === i ? 5.5 : 3.5} fill="var(--color-accent-text)" />
          </g>
        ))}
        <text x={L} y={H - 6} fontSize="11" fill="var(--color-neutral-400)">{day(points[0].date)}</text>
        {points.length > 1 && <text x={W - R} y={H - 6} textAnchor="end" fontSize="11" fill="var(--color-neutral-400)">{day(points[points.length - 1].date)}</text>}
      </svg>
    </div>
  );
}

export function IconButton({ label, className = "", children, ...props }) {
  return <button aria-label={label} className={`h-11 w-11 shrink-0 rounded-full bg-neutral-800 grid place-items-center text-neutral-200 ${className}`} {...props}>{children}</button>;
}
/* Two-column summary of a workout's exercises. */
export function ExerciseGrid({ items }) {
  return (
    <span className="grid grid-cols-2 gap-x-3 gap-y-3">
      {items.map((it, i) => (
        <span key={i} className="block min-w-0">
          <span className="block font-bold leading-snug break-words">{it.name}</span>
          <span className="block text-sm text-neutral-400 tabular-nums">{it.detail}</span>
        </span>
      ))}
    </span>
  );
}
export const planDetail = (sets) => {
  const n = `${sets.length} ${sets.length === 1 ? "set" : "sets"}`;
  return sets.length && sets[0].reps !== null ? `${sets.reduce((a, s) => a + (s.reps || 0), 0)} reps in ${n}` : n;
};
