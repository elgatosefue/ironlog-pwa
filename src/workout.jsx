import React, { useState, useEffect, useCallback } from "react";
import { Plus, Check, Trash2, Play, Timer } from "lucide-react";
import { SET_TYPES } from "./constants.js";
import { PROGRAM } from "./program.js";
import { DayEditor, programDays } from "./editor.jsx";
import { uid, num, toUnit, toKg, fmtWeight, fmtVolume, fmtClock, fmtDate, isAssisted, setVolume, workoutVolume, sessionsFor, records, matchPrevious, blankSet, newEntry } from "./lib.js";
import { unlockAudio, beep, useWakeLock, useNow } from "./platform.js";
import { card, btn, primary, secondary, Sheet, Stat, ExerciseBrowser } from "./ui.jsx";

/* =========================================================
   5. WORKOUT TAB
   ========================================================= */
export function SetRow({ set, index, label, prev, unit, onChange, onToggle, onMenu, onCopy }) {
  const input = "h-12 w-full min-w-0 rounded-lg border text-center text-base font-bold tabular-nums focus:outline-none focus:border-orange-600 " +
    (set.done ? "bg-orange-950 border-orange-700" : "bg-neutral-800 border-neutral-700");
  const hintKg = prev?.kg ?? set.tKg;
  const hintReps = set.tReps ?? prev?.reps;
  const clean = (v, decimals) => (decimals ? v.replace(",", ".").replace(/[^\d.]/g, "") : v.replace(/\D/g, "")).slice(0, 7);
  const bind = (key, decimals) => ({
    value: set[key], inputMode: decimals ? "decimal" : "numeric", autoComplete: "off",
    onFocus: (e) => e.target.select(),
    onChange: (e) => onChange({ [key]: clean(e.target.value, decimals) }),
  });
  return (
    <div className="set-grid">
      <button aria-label={`Set ${index + 1} options`} onClick={onMenu} className={`h-12 rounded-lg text-sm font-bold ${SET_TYPES[set.type].cls}`}>{label}</button>
      <button aria-label="Use previous values" disabled={!prev} onClick={onCopy} className="h-12 min-w-0 text-xs leading-tight text-neutral-400 tabular-nums">
        {prev ? <>{prev.kg === null ? "BW" : toUnit(prev.kg, unit)}<br />× {prev.reps}</> : "–"}
      </button>
      <input id={`w-${set.id}`} aria-label={`Weight in ${unit}`} className={input} placeholder={hintKg === null || hintKg === undefined ? "" : String(toUnit(hintKg, unit))} {...bind("weight", true)} />
      <input id={`r-${set.id}`} aria-label="Reps" className={input} placeholder={hintReps ?? ""} {...bind("reps", false)} />
      <input id={`p-${set.id}`} aria-label="RPE, optional" className={input} {...bind("rpe", true)} />
      <button aria-label={set.done ? "Mark set not done" : "Mark set done"} aria-pressed={set.done} onClick={onToggle}
        className={`h-12 rounded-lg grid place-items-center ${set.done ? "bg-orange-600 text-black" : "bg-neutral-800 text-neutral-500 border border-neutral-600"}`}>
        <Check size={24} strokeWidth={3} />
      </button>
    </div>
  );
}

export function ActiveWorkout({ data, update, exercises, addExercise, toast, confirm, onFinished }) {
  const { active, settings, workouts } = data;
  const unit = settings.unit;
  const [picking, setPicking] = useState(false);
  const [newSets, setNewSets] = useState(3);
  const [swapping, setSwapping] = useState(null); // entry key
  const [menu, setMenu] = useState(null); // { entry, set }
  const now = useNow(true);
  useWakeLock(settings.awake);

  const edit = useCallback((fn) => update((d) => (d.active ? { ...d, active: fn(d.active) } : d)), [update]);
  const editEntry = (key, fn) => edit((a) => ({ ...a, entries: a.entries.map((e) => (e.key === key ? fn(e) : e)) }));
  const editSet = (key, setId, patch) => editEntry(key, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }));

  const doneSets = active.entries.flatMap((e) => e.sets.filter((s) => s.done));
  const volume = active.entries.reduce((a, e) => a + e.sets.filter((s) => s.done)
    .reduce((b, s) => b + setVolume({ type: s.type, kg: toKg(num(s.weight), unit), reps: num(s.reps) || 0 }, e.exId), 0), 0);

  const toggle = (entry, set, prev) => {
    if (set.done) return editSet(entry.key, set.id, { done: false });
    const hintKg = prev?.kg ?? set.tKg;
    const weight = set.weight !== "" ? set.weight : hintKg === null || hintKg === undefined ? "" : String(toUnit(hintKg, unit));
    const reps = set.reps !== "" ? set.reps : String(set.tReps ?? prev?.reps ?? "");
    if (!num(reps)) return toast("Enter the reps first.");
    unlockAudio();
    const rest = entry.rest ?? settings.rest;
    edit((a) => ({
      ...a,
      restEnd: rest ? Date.now() + rest * 1000 : null,
      restTotal: rest || null,
      entries: a.entries.map((e) => (e.key !== entry.key ? e : { ...e, sets: e.sets.map((s) => (s.id === set.id ? { ...s, weight, reps, done: true } : s)) })),
    }));
  };

  const quit = () => confirm(
    doneSets.length ? "Quit this workout? Your ticked sets will not be saved." : "Quit this workout? Nothing will be saved.",
    "Quit workout", () => update((d) => ({ ...d, active: null })));

  /* Ticked sets stay with the old exercise; the rest move to the new one. */
  const swap = (key, ex) => {
    edit((a) => ({
      ...a,
      entries: a.entries.flatMap((e) => {
        if (e.key !== key) return [e];
        const done = e.sets.filter((s) => s.done);
        const open = e.sets.filter((s) => !s.done);
        const moved = (open.length ? open : [blankSet()]).map((s) => ({ ...s, weight: "", tKg: null }));
        const replacement = { ...newEntry(ex, moved), rest: e.rest };
        return done.length ? [{ ...e, sets: done }, replacement] : [replacement];
      }),
    }));
    setSwapping(null);
  };

  const finish = () => {
    const entries = active.entries
      .map((e) => ({
        exId: e.exId, name: e.name, rest: e.rest,
        sets: e.sets.filter((s) => s.done && num(s.reps)).map((s) => ({
          type: s.type, kg: toKg(num(s.weight), unit), reps: num(s.reps), rpe: num(s.rpe) === null ? null : Math.min(10, num(s.rpe)),
        })),
      }))
      .filter((e) => e.sets.length);
    if (!entries.length) return quit();
    const unticked = active.entries.flatMap((e) => e.sets).filter((s) => !s.done && (s.weight || s.reps)).length;
    const save = () => {
      const workout = { id: uid(), ref: active.ref || null, name: active.name.trim() || "Workout", start: active.start, end: Date.now(), entries };
      const prs = [];
      [...new Set(entries.map((e) => e.exId))].forEach((id) => {
        const before = sessionsFor(workouts, id);
        if (!before.length) return;
        const old = records(before), fresh = records(sessionsFor([workout], id));
        const name = entries.find((e) => e.exId === id).name;
        if (fresh.weight > old.weight + 0.01) prs.push(`${name}: heaviest weight ${fmtWeight(fresh.weight, unit)}`);
        else if (fresh.orm > old.orm + 0.01) prs.push(`${name}: estimated 1RM ${fmtWeight(fresh.orm, unit)}`);
        else if (!fresh.weight && fresh.reps > old.reps) prs.push(`${name}: ${fresh.reps} reps`);
      });
      update((d) => ({ ...d, active: null, workouts: [workout, ...d.workouts] }));
      onFinished(workout, prs);
    };
    if (unticked) confirm(`${unticked} set${unticked > 1 ? "s have" : " has"} values but no tick. Only ticked sets are saved.`, "Finish workout", save);
    else save();
  };

  const menuEntry = menu && active.entries.find((e) => e.key === menu.entry);
  const menuSet = menuEntry?.sets.find((s) => s.id === menu.set);

  return (
    <div className="space-y-3">
      <div className="sticky-head -mx-4 px-4 py-2 bg-black border-b border-neutral-800">
        <div className="flex items-center gap-2">
          <input id="workout-name" aria-label="Workout name" className="flex-1 min-w-0 bg-transparent text-xl font-bold focus:outline-none" value={active.name} onChange={(e) => edit((a) => ({ ...a, name: e.target.value }))} />
          <button className={secondary} onClick={quit}>Quit</button>
          <button className={primary} onClick={finish}>Finish</button>
        </div>
        <div className="flex gap-4 text-sm text-neutral-400 tabular-nums">
          <span>Time <b className="text-white">{fmtClock((now - active.start) / 1000)}</b></span>
          <span>Volume <b className="text-white">{fmtVolume(volume, unit)}</b></span>
          <span>Sets <b className="text-white">{doneSets.length}</b></span>
        </div>
      </div>

      {!active.entries.length && <p className="py-8 text-center text-neutral-400">Add your first exercise to start logging.</p>}

      {active.entries.map((entry) => {
        const history = sessionsFor(workouts, entry.exId);
        const prevSets = history.length ? history[history.length - 1].sets : [];
        let working = 0;
        return (
          <section key={entry.key} className={`${card} p-2 space-y-2`}>
            <div className="flex items-center gap-2">
              <h3 className="flex-1 min-w-0 font-bold text-orange-600">{entry.name}</h3>
              <label className="flex items-center text-neutral-400">
                <Timer size={16} />
                <select id={`rest-${entry.key}`} aria-label={`Rest time for ${entry.name}`} className="h-11 bg-neutral-900 text-sm" value={entry.rest ?? ""}
                  onChange={(e) => editEntry(entry.key, (x) => ({ ...x, rest: e.target.value === "" ? null : Number(e.target.value) }))}>
                  <option value="">Default</option>
                  <option value="0">Off</option>
                  {[30, 60, 90, 120, 150, 180, 240, 300].map((s) => <option key={s} value={s}>{fmtClock(s)}</option>)}
                </select>
              </label>
              <button aria-label={`Remove ${entry.name}`} className="h-11 w-11 grid place-items-center text-neutral-500"
                onClick={() => confirm(`Remove ${entry.name} and its sets from this workout?`, "Remove", () => edit((a) => ({ ...a, entries: a.entries.filter((x) => x.key !== entry.key) })))}>
                <Trash2 size={18} />
              </button>
            </div>
            <div className="set-grid text-xs text-neutral-500 text-center">
              <span>Set</span><span>Last</span><span>{isAssisted(entry.exId) ? `help ${unit}` : unit}</span><span>Reps</span><span>RPE</span><span />
            </div>
            {entry.sets.map((set, i) => {
              const prev = matchPrevious(prevSets, entry.sets, i);
              if (set.type !== "warmup") working += 1;
              return (
                <SetRow key={set.id} set={set} index={i} prev={prev} unit={unit}
                  label={SET_TYPES[set.type].short || working}
                  onChange={(patch) => editSet(entry.key, set.id, patch)}
                  onCopy={() => editSet(entry.key, set.id, { weight: prev.kg === null ? "" : String(toUnit(prev.kg, unit)), reps: String(prev.reps) })}
                  onToggle={() => toggle(entry, set, prev)}
                  onMenu={() => setMenu({ entry: entry.key, set: set.id })} />
              );
            })}
            <div className="grid grid-cols-2 gap-2">
              <button className={secondary} onClick={() => editEntry(entry.key, (e) => {
              const last = e.sets[e.sets.length - 1];
              return { ...e, sets: [...e.sets, { ...blankSet(last?.type === "warmup" ? "normal" : last?.type, { kg: last?.tKg, reps: last?.tReps }), weight: last?.weight || "" }] };
            })}><Plus size={18} />Add set</button>
              <button className={secondary} aria-label={`Remove set from ${entry.name}`} disabled={!entry.sets.length}
                onClick={() => {
                  const last = [...entry.sets].reverse().find((s) => !s.done);
                  const target = last || entry.sets[entry.sets.length - 1];
                  const drop = () => editEntry(entry.key, (e) => ({ ...e, sets: e.sets.filter((s) => s.id !== target.id) }));
                  if (target.done) confirm("That set is ticked. Remove it anyway?", "Remove set", drop);
                  else drop();
                }}><Trash2 size={18} />Remove set</button>
            </div>
            <button className={`${btn} w-full bg-neutral-800 text-white`} aria-label={`Swap ${entry.name}`} onClick={() => setSwapping(entry.key)}>Swap exercise</button>
          </section>
        );
      })}

      <button className={`${primary} w-full`} onClick={() => setPicking(true)}><Plus size={18} />Add exercise</button>
      <button className={`${btn} w-full text-red-400`} onClick={quit}>Quit workout</button>

      {picking && (
        <Sheet title="Add exercise" onClose={() => setPicking(false)}>
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold">Sets to add</span>
            <span className="flex items-center gap-3">
              <button aria-label="Fewer sets" className={secondary} onClick={() => setNewSets(Math.max(1, newSets - 1))}>−</button>
              <b className="text-xl tabular-nums">{newSets}</b>
              <button aria-label="More sets" className={secondary} onClick={() => setNewSets(Math.min(10, newSets + 1))}>+</button>
            </span>
          </div>
          <ExerciseBrowser exercises={exercises} onCreate={addExercise}
            onPick={(ex) => { edit((a) => ({ ...a, entries: [...a.entries, newEntry(ex, Array.from({ length: newSets }, () => blankSet()))] })); setPicking(false); }} />
        </Sheet>
      )}
      {swapping && (
        <Sheet title="Swap exercise" onClose={() => setSwapping(null)}>
          <ExerciseBrowser exercises={exercises} onCreate={addExercise} onPick={(ex) => swap(swapping, ex)} />
        </Sheet>
      )}
      {menuSet && (
        <Sheet title="Set type" onClose={() => setMenu(null)}>
          {Object.entries(SET_TYPES).map(([key, t]) => (
            <button key={key} className={`${btn} w-full ${menuSet.type === key ? t.cls : "bg-neutral-800 text-white"}`} onClick={() => { editSet(menu.entry, menu.set, { type: key }); setMenu(null); }}>{t.label}</button>
          ))}
          <button className={`${btn} w-full text-red-400`} onClick={() => { editEntry(menu.entry, (e) => ({ ...e, sets: e.sets.filter((s) => s.id !== menu.set) })); setMenu(null); }}><Trash2 size={18} />Delete set</button>
        </Sheet>
      )}
    </div>
  );
}

export function ProgramCard({ data, update, begin, exercises, addExercise, confirm }) {
  const [editing, setEditing] = useState(null);
  const days = programDays(data);
  const since = data.settings.programSince;
  const done = new Set(data.workouts.filter((w) => w.ref && w.start >= since).map((w) => w.ref));
  const finished = days.filter((d) => done.has(d.ref)).length;
  const next = days.find((d) => !done.has(d.ref));
  const [week, setWeek] = useState(null);
  const shownWeek = week ?? next?.week ?? 1;
  const [open, setOpen] = useState(false);
  const exName = (id) => exercises.find((x) => x.id === id)?.name;
  return (
    <section className={`${card} p-3 space-y-3`}>
      <div>
        <h2 className="text-lg font-bold">{PROGRAM.name}</h2>
        <p className="text-sm text-neutral-400">{finished} of {PROGRAM.days.length} workouts done</p>
        <div className="h-2 mt-2 rounded-full bg-neutral-800 overflow-hidden"><div className="h-full bg-orange-600" style={{ width: `${(finished / PROGRAM.days.length) * 100}%` }} /></div>
      </div>
      {next
        ? <button className={`${primary} w-full`} onClick={() => begin(next)}><Play size={18} />Start {next.name}</button>
        : <p className="font-semibold text-orange-600">Program complete.</p>}
      {next && <button className={`${secondary} w-full`} onClick={() => setEditing(next.ref)}>Edit {next.name}</button>}
      {editing && <DayEditor dayRef={editing} data={data} update={update} exercises={exercises} addExercise={addExercise} confirm={confirm} onClose={() => setEditing(null)} />}
      <button className={`${secondary} w-full`} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Hide all weeks" : "Show all weeks"}</button>
      {open && (
        <div className="space-y-2">
          <div className="grid grid-cols-4 gap-2">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <button key={n} aria-pressed={shownWeek === n} onClick={() => setWeek(n)}
                className={`h-11 rounded-lg font-semibold ${shownWeek === n ? "bg-orange-600 text-black" : "bg-neutral-800"}`}>Wk {n}</button>
            ))}
          </div>
          {days.filter((d) => d.week === shownWeek).map((d) => (
            <div key={d.ref} data-day={d.ref} className="rounded-lg bg-neutral-800 p-3">
              <span className="flex items-center justify-between gap-2 font-bold">{d.name}{done.has(d.ref) && <Check size={20} className="text-orange-600 shrink-0" aria-label="Done" />}</span>
              {d.entries.map((e, i) => (
                <span key={i} className="flex justify-between gap-3 text-sm text-neutral-300">
                  <span className="min-w-0">{exName(e.exId)}</span>
                  <span className="shrink-0 tabular-nums">{e.sets[0].reps === null ? `${e.sets.length} set` : `${e.sets.reduce((a, s) => a + s.reps, 0)} reps / ${e.sets.length}`}</span>
                </span>
              ))}
              <span className="grid grid-cols-2 gap-2 pt-3">
                <button className={`${btn} bg-neutral-900 text-white`} aria-label={`Edit ${d.name}`} onClick={() => setEditing(d.ref)}>Edit</button>
                <button className={primary} aria-label={`Do ${d.name}`} onClick={() => begin(d)}>Start</button>
              </span>
            </div>
          ))}
          {finished > 0 && <button className={`${btn} w-full text-neutral-400`} onClick={() => confirm("Start the program again from week 1? Your history is kept.", "Restart", () => update((x) => ({ ...x, settings: { ...x.settings, programSince: Date.now() } })))}>Restart program</button>}
        </div>
      )}
    </section>
  );
}

export function LastWorkout({ data }) {
  const unit = data.settings.unit;
  const last = data.workouts.reduce((a, w) => (!a || w.start > a.start ? w : a), null);
  if (!last) return null;
  return (
    <section className={`${card} p-3 space-y-2`}>
      <div>
        <h2 className="text-lg font-bold">Last workout</h2>
        <p className="font-semibold text-orange-600">{last.name}</p>
        <p className="text-sm text-neutral-400 tabular-nums">{fmtDate(last.start)} · {Math.max(1, Math.round((last.end - last.start) / 60000))} min · {fmtVolume(workoutVolume(last), unit)}</p>
      </div>
      {last.entries.map((e, i) => (
        <div key={i}>
          <div className="text-sm font-semibold">{e.name}</div>
          <div className="text-sm text-neutral-400 tabular-nums">{e.sets.map((s) => `${s.kg === null ? "BW" : toUnit(s.kg, unit)} × ${s.reps}`).join(",  ")}</div>
        </div>
      ))}
    </section>
  );
}

export function StartScreen({ data, update, exercises, addExercise, confirm }) {
  const begin = (template) => {
    unlockAudio();
    const entries = (template?.entries || []).map((te) => {
      const ex = exercises.find((e) => e.id === te.exId);
      if (!ex) return null;
      const sets = te.sets.map((s) => blankSet(s.type, s));
      return { ...newEntry(ex, sets), rest: te.rest };
    }).filter(Boolean);
    update((d) => ({ ...d, active: { ref: template?.ref || null, name: template?.name || "Workout", start: Date.now(), restEnd: null, restTotal: null, entries } }));
  };
  const weekAgo = Date.now() - 7 * 86400000;
  const recent = data.workouts.filter((w) => w.start >= weekAgo);
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-black tracking-tight pt-4">IronLog</h1>
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Workouts, last 7 days" value={recent.length} />
        <Stat label="Volume, last 7 days" value={fmtVolume(recent.reduce((a, w) => a + workoutVolume(w), 0), data.settings.unit)} />
      </div>
      <button className={`${primary} w-full h-16 text-lg`} onClick={() => begin(null)}><Play size={22} />Start empty workout</button>
      <ProgramCard data={data} update={update} begin={begin} exercises={exercises} addExercise={addExercise} confirm={confirm} />
      <LastWorkout data={data} />
      <h2 className="text-lg font-bold pt-2">Routines</h2>
      {!data.templates.length && <p className="text-neutral-400">No routines. Save one from any workout in History.</p>}
      {data.templates.map((t) => (
        <div key={t.id} className={`${card} flex items-stretch`}>
          <button className="flex-1 min-w-0 text-left p-4" onClick={() => begin(t)}>
            <span className="block font-bold">{t.name}</span>
            <span className="block text-sm text-neutral-400">{t.entries.map((e) => exercises.find((x) => x.id === e.exId)?.name).filter(Boolean).join(", ")}</span>
          </button>
          <button aria-label={`Delete routine ${t.name}`} className="w-12 grid place-items-center text-neutral-500"
            onClick={() => confirm(`Delete the routine “${t.name}”?`, "Delete", () => update((d) => ({ ...d, templates: d.templates.filter((x) => x.id !== t.id) })))}>
            <Trash2 size={18} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function RestBar({ data, update }) {
  const { active, settings } = data;
  const end = active?.restEnd;
  const now = useNow(!!end);
  const left = end ? (end - now) / 1000 : 0;
  const [over, setOver] = useState(false);
  const set = useCallback((patch) => update((d) => (d.active ? { ...d, active: { ...d.active, ...patch } } : d)), [update]);

  useEffect(() => {
    if (!end) return;
    if (Date.now() < end) { setOver(false); return; }
    if (Date.now() - end < 30000) { // stay quiet if the app was closed long ago
      if (settings.sound) beep();
      if (settings.vibrate) { try { navigator.vibrate?.([300, 150, 300, 150, 500]); } catch (e) { /* unsupported */ } }
      setOver(true);
    }
    set({ restEnd: null });
  }, [now, end, settings.sound, settings.vibrate, set]);
  useEffect(() => {
    if (!over) return;
    const id = setTimeout(() => setOver(false), 5000);
    return () => clearTimeout(id);
  }, [over]);

  if (!active || (!end && !over)) return null;
  if (!end) return <button role="status" className="w-full h-16 bg-orange-600 text-black text-lg font-black" onClick={() => setOver(false)}>Rest over. Start your set.</button>;
  const pct = Math.min(100, Math.max(0, (left / (active.restTotal || 1)) * 100));
  const shift = (s) => set({ restEnd: Math.max(Date.now(), end + s * 1000), restTotal: Math.max(active.restTotal + s, 1) });
  return (
    <div className="bg-neutral-800 border-t border-neutral-700">
      <div className="h-1 bg-orange-600" style={{ width: `${pct}%` }} />
      <div className="flex items-center gap-2 px-4 py-2">
        <div className="flex-1"><div className="text-xs text-neutral-400">Rest</div><div className="text-3xl font-black tabular-nums" role="timer">{fmtClock(Math.ceil(left))}</div></div>
        <button className={`${btn} bg-neutral-700`} onClick={() => shift(-15)}>−15s</button>
        <button className={`${btn} bg-neutral-700`} onClick={() => shift(15)}>+15s</button>
        <button className={primary} onClick={() => set({ restEnd: null })}>Skip</button>
      </div>
    </div>
  );
}
