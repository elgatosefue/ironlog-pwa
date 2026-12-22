import React, { useState } from "react";
import { Plus, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import { PROGRAM } from "./program.js";
import { card, field, btn, primary, secondary, Sheet, Chips, ExerciseBrowser } from "./ui.jsx";

export const programDays = (data) => PROGRAM.days.map((d) => (data.programEdits[d.ref] ? { ...d, entries: data.programEdits[d.ref] } : d));

const plainSets = (n, reps) => Array.from({ length: n }, () => ({ type: "normal", kg: null, reps }));

export function DayEditor({ program, dayRef, data, update, exercises, addExercise, confirm, onClose }) {
  const custom = program.id !== PROGRAM.id;
  const [scope, setScope] = useState(custom ? "This and later weeks" : "This week");
  const [picking, setPicking] = useState(null); // { swap: exId } or { add: true }
  const daysOf = (d) => (custom ? d.programs.find((p) => p.id === program.id)?.days || [] : programDays(d));
  const day = daysOf(data).find((d) => d.ref === dayRef);
  const nameOf = (id) => exercises.find((x) => x.id === id)?.name || "Deleted exercise";

  /* Apply one change to this day, or to this weekday in this and all later weeks. */
  const apply = (change) => update((d) => {
    const weekday = dayRef.split("d").pop();
    const changed = {};
    daysOf(d)
      .filter((x) => x.ref === dayRef || (scope === "This and later weeks" && x.week > day.week && x.ref.endsWith("d" + weekday)))
      .forEach((x) => {
        const next = change(x.entries);
        if (next !== x.entries) changed[x.ref] = next;
      });
    if (!custom) return { ...d, programEdits: { ...d.programEdits, ...changed } };
    return { ...d, programs: d.programs.map((p) => (p.id !== program.id ? p : { ...p, days: p.days.map((x) => (changed[x.ref] ? { ...x, entries: changed[x.ref] } : x)) })) };
  });
  const move = (exId, step) => apply((entries) => {
    const i = entries.findIndex((e) => e.exId === exId);
    if (i < 0 || !entries[i + step]) return entries;
    const next = [...entries];
    [next[i], next[i + step]] = [next[i + step], next[i]];
    return next;
  });
  const onEntry = (exId, fn) => apply((entries) => (entries.some((e) => e.exId === exId) ? entries.map((e) => (e.exId === exId ? fn(e) : e)) : entries));

  const pick = (ex) => {
    if (picking.swap) onEntry(picking.swap, (e) => ({ ...e, exId: ex.id, sets: e.sets.map((s) => ({ ...s, kg: null })) }));
    else apply((entries) => (entries.some((e) => e.exId === ex.id) ? entries : [...entries, { exId: ex.id, rest: null, sets: plainSets(3, 10) }]));
    setPicking(null);
  };
  const resize = (e, n) => ({ ...e, sets: n > e.sets.length ? [...e.sets, ...Array(n - e.sets.length).fill(e.sets[e.sets.length - 1] || plainSets(1, 10)[0])] : e.sets.slice(0, n) });

  return (
    <Sheet title={`Edit ${day.name}`} onClose={onClose}>
      <p className="text-sm text-neutral-400">Changes apply to:</p>
      <Chips options={["This week", "This and later weeks"]} value={scope} onChange={setScope} />
      {day.entries.map((e, i) => {
        const reps = e.sets.map((s) => s.reps);
        const same = reps.every((r) => r === reps[0]);
        return (
          <div key={`${e.exId}-${i}`} className={`${card} p-3 space-y-2`}>
            <div className="flex items-center gap-2">
              <span className="flex-1 min-w-0 font-bold">{nameOf(e.exId)}</span>
              <button aria-label={`Move ${nameOf(e.exId)} up`} className={secondary} disabled={i === 0} onClick={() => move(e.exId, -1)}><ArrowUp size={18} /></button>
              <button aria-label={`Move ${nameOf(e.exId)} down`} className={secondary} disabled={i === day.entries.length - 1} onClick={() => move(e.exId, 1)}><ArrowDown size={18} /></button>
            </div>
            <div className="flex items-center gap-2">
              <button aria-label={`One set less of ${nameOf(e.exId)}`} className={secondary} disabled={e.sets.length <= 1} onClick={() => onEntry(e.exId, (x) => resize(x, x.sets.length - 1))}>−</button>
              <span className="text-sm whitespace-nowrap">{e.sets.length} sets</span>
              <button aria-label={`One set more of ${nameOf(e.exId)}`} className={secondary} disabled={e.sets.length >= 20} onClick={() => onEntry(e.exId, (x) => resize(x, x.sets.length + 1))}>+</button>
              <input aria-label={`Reps per set of ${nameOf(e.exId)}`} inputMode="numeric" className={`${field} text-center`}
                value={same ? reps[0] ?? "" : ""} placeholder={same ? "reps" : reps.join("/")}
                onChange={(ev) => {
                  const v = ev.target.value.replace(/\D/g, "").slice(0, 3);
                  onEntry(e.exId, (x) => ({ ...x, sets: x.sets.map((s) => ({ ...s, reps: v ? Number(v) : null })) }));
                }} />
              <span className="text-sm text-neutral-400">reps</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button className={secondary} aria-label={`Swap ${nameOf(e.exId)}`} onClick={() => setPicking({ swap: e.exId })}>Swap</button>
              <button className={`${secondary} text-red-400`} aria-label={`Remove ${nameOf(e.exId)}`} onClick={() => apply((entries) => (entries.some((x) => x.exId === e.exId) ? entries.filter((x) => x.exId !== e.exId) : entries))}><Trash2 size={18} />Remove</button>
            </div>
          </div>
        );
      })}
      <button className={`${secondary} w-full`} onClick={() => setPicking({ add: true })}><Plus size={18} />Add exercise to this day</button>
      <button className={`${primary} w-full`} onClick={onClose}>Done</button>
      {!custom && data.programEdits[dayRef] && (
        <button className={`${btn} w-full text-neutral-400`} onClick={() => confirm(`Put ${day.name} back to the original plan?`, "Reset", () => update((d) => { const edits = { ...d.programEdits }; delete edits[dayRef]; return { ...d, programEdits: edits }; }))}>Reset this day</button>
      )}
      {picking && (
        <Sheet title={picking.swap ? `Swap ${nameOf(picking.swap)}` : "Add exercise"} onClose={() => setPicking(null)}>
          <ExerciseBrowser exercises={exercises} onCreate={addExercise} onPick={pick} />
        </Sheet>
      )}
    </Sheet>
  );
}
