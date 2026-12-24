import React, { useState } from "react";
import { ChevronRight } from "lucide-react";
import { toUnit, round, fmtDate, isAssisted, sessionsFor, sessionStats } from "./lib.js";
import { card, Stat, Chips } from "./ui.jsx";
import { BodyPanel } from "./body.jsx";

/* Compares the heaviest working set of the last two sessions of each exercise.
   Less help counts as progress on assisted machines; bodyweight moves compare reps. */
export function progressRows(workouts, unit) {
  const names = new Map();
  [...workouts].sort((a, b) => a.start - b.start).forEach((w) => w.entries.forEach((e) => names.set(e.exId, e.name)));
  return [...names].map(([id, name]) => {
    const sessions = sessionsFor(workouts, id).filter((s) => s.sets.some((x) => x.type !== "warmup"));
    if (!sessions.length) return null;
    const stats = sessions.map((s) => ({ date: s.date, ...sessionStats(s.sets, id) }));
    const assisted = isAssisted(id);
    const key = assisted && stats.some((s) => s.assist < Infinity) ? "assist" : stats.some((s) => s.weight > 0) ? "weight" : "reps";
    const value = (s) => (key === "reps" ? s.reps : s[key] < Infinity ? toUnit(s[key], unit) : 0);
    const now = value(stats[stats.length - 1]);
    const before = stats.length > 1 ? value(stats[stats.length - 2]) : null;
    const change = before === null ? null : round(now - before, 1);
    const better = change === null ? 0 : Math.sign(change) * (key === "assist" ? -1 : 1);
    return { id, name, key, now: round(now, 1), first: round(value(stats[0]), 1), change, better, date: stats[stats.length - 1].date, sessions: stats.length };
  }).filter(Boolean).sort((a, b) => b.better - a.better || b.date - a.date);
}

export function ProgressTab({ data, update, confirm, toast, onPick }) {
  const [view, setView] = useState("Lifts");
  const top = (
    <>
      <h1 className="text-2xl font-black pt-4">Progress</h1>
      <Chips options={["Lifts", "Body"]} value={view} onChange={setView} />
    </>
  );
  const unit = data.settings.unit;
  const rows = progressRows(data.workouts, unit);
  const count = (n) => rows.filter((r) => r.change !== null && r.better === n).length;
  const label = (r) => (r.key === "reps" ? "reps" : r.key === "assist" ? `${unit} help` : unit);
  if (view === "Body") return <div className="space-y-3">{top}<BodyPanel data={data} update={update} confirm={confirm} toast={toast} /></div>;
  return (
    <div className="space-y-3">
      {top}
      <p className="text-sm text-neutral-400">Heaviest set, last session against the one before.</p>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Went up" value={count(1)} />
        <Stat label="Same" value={count(0)} />
        <Stat label="Went down" value={count(-1)} />
      </div>
      {!rows.length && <p className="py-8 text-center text-neutral-400">Finish a workout to start tracking progress.</p>}
      {rows.map((r) => (
        <button key={r.id} className={`${card} w-full p-3 flex items-center gap-3 text-left`} onClick={() => onPick(r.id)}>
          <span className="flex-1 min-w-0">
            <span className="block font-bold">{r.name}</span>
            <span className="block text-sm text-neutral-400 tabular-nums">{r.sessions > 1 ? `Started ${r.first}, now ${r.now} ${label(r)}` : `${r.now} ${label(r)}, first session`}</span>
            <span className="block text-xs text-neutral-500">{fmtDate(r.date)}</span>
          </span>
          <span className={`shrink-0 font-black tabular-nums ${r.better > 0 ? "text-accent-text" : "text-neutral-400"}`}>
            {r.change === null ? "New" : r.change === 0 ? "Same" : `${r.change > 0 ? "▲ +" : "▼ "}${r.change}`}
          </span>
          <ChevronRight size={18} className="text-neutral-500 shrink-0" />
        </button>
      ))}
    </div>
  );
}
