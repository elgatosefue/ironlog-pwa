import React, { useState } from "react";
import { Trash2, ChevronLeft, ChevronRight, Copy } from "lucide-react";
import { SET_TYPES } from "./constants.js";
import { uid, fmtWeight, fmtVolume, fmtDate, dayKey, workoutVolume, setCount, records } from "./lib.js";
import { card, field, primary, secondary, Sheet, Chips } from "./ui.jsx";

/* =========================================================
   7. HISTORY TAB
   ========================================================= */
export function Calendar({ workouts, selected, onSelect }) {
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const trained = new Set(workouts.map((w) => dayKey(w.start)));
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const lead = (month.getDay() + 6) % 7; // weeks start on Monday
  const move = (n) => { setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1)); onSelect(null); };
  return (
    <div className={`${card} p-2`}>
      <div className="flex items-center justify-between">
        <button aria-label="Previous month" className="h-12 w-12 grid place-items-center" onClick={() => move(-1)}><ChevronLeft /></button>
        <b>{month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</b>
        <button aria-label="Next month" className="h-12 w-12 grid place-items-center" onClick={() => move(1)}><ChevronRight /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-sm">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i} className="text-neutral-500 text-xs">{d}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={"b" + i} />)}
        {Array.from({ length: days }, (_, i) => {
          const k = dayKey(new Date(month.getFullYear(), month.getMonth(), i + 1));
          const has = trained.has(k);
          return (
            <button key={k} disabled={!has} onClick={() => onSelect(selected === k ? null : k)}
              className={`h-11 rounded-full ${selected === k ? "bg-white text-black font-bold" : has ? "bg-accent text-on-accent font-bold" : "text-neutral-400"}`}>{i + 1}</button>
          );
        })}
      </div>
    </div>
  );
}

export function HistoryTab({ data, update, confirm, toast }) {
  const unit = data.settings.unit;
  const [view, setView] = useState("List");
  const [day, setDay] = useState(null);
  const [open, setOpen] = useState(null);
  const [naming, setNaming] = useState(null); // { workout, name }
  const [limit, setLimit] = useState(30);
  const sorted = [...data.workouts].sort((a, b) => b.start - a.start);
  const filtered = view === "Calendar" && day ? sorted.filter((w) => dayKey(w.start) === day) : sorted;
  const saveTemplate = () => {
    const t = {
      id: uid(),
      name: naming.name.trim() || naming.workout.name,
      entries: naming.workout.entries.map((e) => ({ exId: e.exId, rest: e.rest ?? null, ss: e.ss ?? null, sets: e.sets.map((s) => ({ type: s.type, kg: s.kg, reps: s.reps })) })),
    };
    update((d) => ({ ...d, templates: [...d.templates, t] }));
    setNaming(null);
    toast("Routine saved. Find it on the Workout tab.");
  };
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-black pt-4">History</h1>
      <Chips options={["List", "Calendar"]} value={view} onChange={(v) => { setView(v); setDay(null); }} />
      {view === "Calendar" && <Calendar workouts={data.workouts} selected={day} onSelect={setDay} />}
      {!sorted.length && <p className="py-8 text-center text-neutral-400">Finished workouts appear here.</p>}
      {filtered.slice(0, limit).map((w) => (
        <article key={w.id} className={card}>
          <button className="w-full text-left p-4 flex gap-4" aria-expanded={open === w.id} onClick={() => setOpen(open === w.id ? null : w.id)}>
            <span className="h-14 w-14 shrink-0 rounded-2xl bg-neutral-800 flex flex-col items-center justify-center leading-none">
              <span className="text-xl font-black">{new Date(w.start).getDate()}</span>
              <span className="text-xs font-bold text-accent-text mt-1">{new Date(w.start).toLocaleDateString(undefined, { month: "short" })}</span>
            </span>
            <span className="flex-1 min-w-0">
              <span className="block font-bold">{w.name}</span>
              <span className="block text-sm text-neutral-400">{fmtDate(w.start)}</span>
              <span className="block text-sm tabular-nums">{Math.max(1, Math.round((w.end - w.start) / 60000))} min · {fmtVolume(workoutVolume(w), unit)} · {setCount(w)} {setCount(w) === 1 ? "set" : "sets"}</span>
            </span>
          </button>
          {open === w.id && (
            <div className="px-4 pb-4 space-y-3">
              {w.entries.map((e, i) => (
                <div key={i}>
                  <h3 className="font-semibold text-accent-text">{e.name}{e.ss && <span className="text-neutral-400 font-normal"> · superset</span>}</h3>
                  <ul className="text-sm tabular-nums">
                    {e.sets.map((s, k) => (
                      <li key={k}>{k + 1}. {s.kg === null ? "BW" : fmtWeight(s.kg, unit)} × {s.reps}{s.rpe !== null && s.rpe !== undefined ? ` @ RPE ${s.rpe}` : ""}{s.type !== "normal" ? ` (${SET_TYPES[s.type].label})` : ""}</li>
                    ))}
                  </ul>
                </div>
              ))}
              <div className="grid grid-cols-2 gap-2">
                <button className={`${secondary} text-sm whitespace-nowrap`} onClick={() => setNaming({ workout: w, name: w.name })}><Copy size={18} />Save as routine</button>
                <button className={`${secondary} text-red-400`} onClick={() => confirm("Delete this workout? Its records and chart points go with it.", "Delete", () => update((d) => ({ ...d, workouts: d.workouts.filter((x) => x.id !== w.id) })))}><Trash2 size={18} />Delete</button>
              </div>
            </div>
          )}
        </article>
      ))}
      {filtered.length > limit && <button className={`${secondary} w-full`} onClick={() => setLimit(limit + 30)}>Show older workouts</button>}
      {naming && (
        <Sheet title="Save as routine" onClose={() => setNaming(null)}>
          <input id="routine-name" aria-label="Routine name" className={field} value={naming.name} maxLength={60} onChange={(e) => setNaming({ ...naming, name: e.target.value })} />
          <button className={`${primary} w-full`} onClick={saveTemplate}>Save routine</button>
        </Sheet>
      )}
    </div>
  );
}
