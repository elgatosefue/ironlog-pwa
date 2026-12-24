import React, { useState, useEffect, useCallback } from "react";
import { Plus, Minus, X, Repeat, Pencil, CalendarDays, Check, Trash2, Play, Timer, ArrowUp, ArrowDown, ArrowUpDown, Link } from "lucide-react";
import { SET_TYPES } from "./constants.js";
import { PROGRAM } from "./program.js";
import { DayEditor, programDays } from "./editor.jsx";
import { uid, num, toUnit, toKg, fmtWeight, fmtVolume, fmtClock, fmtDate, isAssisted, setVolume, workoutVolume, sessionsFor, records, matchPrevious, blankSet, newEntry, groupEntries, restFor, newProgram, MAX_WEEKS, WEEKDAYS } from "./lib.js";
import { unlockAudio, beep, useWakeLock, useNow, useKeepAlive, showRestNotification } from "./platform.js";
import { card, field, btn, primary, secondary, Sheet, IconButton, ExerciseGrid, planDetail, ExerciseBrowser, RestSelect, withExRest } from "./ui.jsx";

/* =========================================================
   5. WORKOUT TAB
   ========================================================= */
export function SetRow({ set, index, label, prev, unit, onChange, onToggle, onMenu, onCopy }) {
  const input = "h-12 w-full min-w-0 rounded-xl border text-center text-base font-bold tabular-nums focus:outline-none focus:border-accent-text " +
    (set.done ? "bg-transparent border-transparent" : "bg-neutral-800 border-transparent");
  const hintKg = prev?.kg ?? set.tKg;
  const hintReps = set.tReps ?? prev?.reps;
  const clean = (v, decimals) => (decimals ? v.replace(",", ".").replace(/[^\d.]/g, "") : v.replace(/\D/g, "")).slice(0, 7);
  const bind = (key, decimals) => ({
    value: set[key], inputMode: decimals ? "decimal" : "numeric", autoComplete: "off",
    onFocus: (e) => e.target.select(),
    onChange: (e) => onChange({ [key]: clean(e.target.value, decimals) }),
  });
  return (
    <div className={`set-grid rounded-xl ${set.done ? "bg-accent-text/15" : ""}`}>
      <button aria-label={`Set ${index + 1} options`} onClick={onMenu} className={`h-9 w-9 rounded-full text-sm font-bold ${SET_TYPES[set.type].cls}`}>{label}</button>
      <button aria-label="Use previous values" disabled={!prev} onClick={onCopy} className="h-12 min-w-0 text-xs leading-tight text-neutral-400 tabular-nums">
        {prev ? <>{prev.kg === null ? "BW" : toUnit(prev.kg, unit)}<br />× {prev.reps}</> : "–"}
      </button>
      <input id={`w-${set.id}`} aria-label={`Weight in ${unit}`} className={input} placeholder={hintKg === null || hintKg === undefined ? "" : String(toUnit(hintKg, unit))} {...bind("weight", true)} />
      <input id={`r-${set.id}`} aria-label="Reps" className={input} placeholder={hintReps ?? ""} {...bind("reps", false)} />
      <input id={`p-${set.id}`} aria-label="RPE, optional" className={input} {...bind("rpe", true)} />
      <button aria-label={set.done ? "Mark set not done" : "Mark set done"} aria-pressed={set.done} onClick={onToggle}
        className={`h-11 w-11 justify-self-center rounded-full grid place-items-center ${set.done ? "bg-accent text-on-accent" : "bg-neutral-800 text-neutral-500"}`}>
        <Check size={24} strokeWidth={3} />
      </button>
    </div>
  );
}

const tile = "flex-1 min-w-0 h-14 rounded-xl flex flex-col items-center justify-center gap-1 text-xs font-semibold text-neutral-300 bg-neutral-800/60";

export function ActiveWorkout({ data, update, exercises, addExercise, toast, confirm, onFinished, onRecord }) {
  const { active, settings, workouts } = data;
  const unit = settings.unit;
  const [picking, setPicking] = useState(false);
  const [newSets, setNewSets] = useState(3);
  const [swapping, setSwapping] = useState(null); // entry key
  const [menu, setMenu] = useState(null); // { entry, set }
  const [ordering, setOrdering] = useState(false);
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
    const group = groupEntries(active.entries).find((g) => g.some((e) => e.key === entry.key));
    const count = (e) => (e.offset || 0) + e.sets.filter((s) => s.done).length;
    const round = count(entry) + 1;
    const waiting = group.find((e) => e.key !== entry.key && count(e) < Math.min(round, (e.offset || 0) + e.sets.length));
    const rest = waiting ? 0 : restFor(group[group.length - 1], settings);
    if (waiting) toast(`Superset: now ${waiting.name}`);
    const record = brokenRecord(entry, set, num(weight), num(reps));
    if (record) onRecord(record);
    edit((a) => ({
      ...a,
      restEnd: rest ? Date.now() + rest * 1000 : null,
      restTotal: rest || null,
      entries: a.entries.map((e) => (e.key !== entry.key ? e : { ...e, sets: e.sets.map((s) => (s.id === set.id ? { ...s, weight, reps, done: true } : s)) })),
    }));
  };

  /* A record needs an earlier session to beat; warm-ups never count. */
  const brokenRecord = (entry, set, typed, reps) => {
    const past = sessionsFor(workouts, entry.exId);
    if (set.type === "warmup" || !past.length) return null;
    const here = active.entries.filter((e) => e.exId === entry.exId).flatMap((e) => e.sets)
      .filter((s) => s.done && s.id !== set.id && s.type !== "warmup")
      .map((s) => ({ type: s.type, kg: toKg(num(s.weight), unit), reps: num(s.reps) || 0 }));
    const old = records([...past, { exId: entry.exId, sets: here }]);
    const kg = toKg(typed, unit);
    if (isAssisted(entry.exId)) {
      return kg > 0 && old.assist < Infinity && kg < old.assist - 0.01
        ? { name: entry.name, value: `${fmtWeight(kg, unit)} help × ${reps}`, before: `${fmtWeight(old.assist, unit)} help` } : null;
    }
    if (kg > 0 && old.weight > 0 && kg > old.weight + 0.01) return { name: entry.name, value: `${fmtWeight(kg, unit)} × ${reps}`, before: fmtWeight(old.weight, unit) };
    if (!kg && !old.weight && reps > old.reps) return { name: entry.name, value: `${reps} reps`, before: `${old.reps} reps` };
    return null;
  };

  /* Start the rest timer by hand, without ticking a set. */
  const startTimer = (seconds) => {
    unlockAudio();
    edit((a) => ({ ...a, restEnd: Date.now() + seconds * 1000, restTotal: seconds }));
  };

  const quit = () => confirm(
    doneSets.length ? "Quit this workout? Your ticked sets will not be saved." : "Quit this workout? Nothing will be saved.",
    "Quit workout", () => update((d) => ({ ...d, active: null })));

  /* Ticked sets stay with the old exercise; the rest move to the new one. */
  const swap = (key, ex) => {
    edit((a) => {
      const at = a.entries.findIndex((e) => e.key === key);
      if (at < 0) return a;
      const e = a.entries[at];
      const done = e.sets.filter((s) => s.done);
      const open = e.sets.filter((s) => !s.done);
      const moved = (open.length ? open : [blankSet()]).map((s) => ({ ...s, weight: "", tKg: null }));
      const entries = [...a.entries];
      entries[at] = { ...newEntry(ex, moved), rest: e.rest, ss: e.ss, offset: (e.offset || 0) + done.length };
      if (done.length) {
        // the finished part goes above the superset, so the superset stays together
        const start = e.ss ? entries.findIndex((x) => x.ss === e.ss) : at;
        entries.splice(start, 0, { ...e, ss: null, sets: done });
      }
      return { ...a, entries };
    });
    setSwapping(null);
  };

  const moveGroup = (index, step) => edit((a) => {
    const groups = groupEntries(a.entries);
    const [g] = groups.splice(index, 1);
    groups.splice(index + step, 0, g);
    return { ...a, entries: groups.flat() };
  });
  /* Join this exercise (or its superset) with the one below it. */
  const linkNext = (key) => edit((a) => {
    const groups = groupEntries(a.entries);
    const i = groups.findIndex((g) => g.some((e) => e.key === key));
    if (i < 0 || !groups[i + 1]) return a;
    const id = uid();
    const joined = new Set([...groups[i], ...groups[i + 1]].map((e) => e.key));
    return { ...a, restEnd: null, entries: a.entries.map((e) => (joined.has(e.key) ? { ...e, ss: id } : e)) };
  });
  const unlink = (ss) => edit((a) => ({ ...a, entries: a.entries.map((e) => (e.ss === ss ? { ...e, ss: null } : e)) }));

  const finish = () => {
    const entries = active.entries
      .map((e) => ({
        exId: e.exId, name: e.name, rest: e.rest, ss: e.ss || null,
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
      <div className="sticky-head -mx-4 px-4 pt-3 pb-2 bg-black">
        <div className="flex items-center gap-3">
          <IconButton label="Quit" onClick={quit}><X size={22} /></IconButton>
          <input id="workout-name" aria-label="Workout name" className="flex-1 min-w-0 bg-transparent text-base font-bold text-ellipsis focus:outline-none" value={active.name} onChange={(e) => edit((a) => ({ ...a, name: e.target.value }))} />
          <button className={`${primary} h-11 px-5`} onClick={finish}>Finish</button>
        </div>
        <div className="grid grid-cols-3 text-center mt-3 rounded-2xl bg-neutral-900 py-2 tabular-nums">
          {[["Time", fmtClock((now - active.start) / 1000)], ["Volume", fmtVolume(volume, unit)], ["Sets", doneSets.length]].map(([label, value]) => (
            <div key={label} className="min-w-0"><div className="text-lg font-black leading-tight truncate">{value}</div><div className="text-xs text-neutral-400">{label}</div></div>
          ))}
        </div>
      </div>

      {!active.entries.length && <p className="py-8 text-center text-neutral-400">Add your first exercise to start logging.</p>}

      {active.entries.length > 1 && <button className={`${secondary} w-full`} onClick={() => setOrdering(true)}><ArrowUpDown size={18} />Reorder exercises</button>}

      {groupEntries(active.entries).map((group, gi, groups) => (
        <div key={group[0].key} data-group={group.length} className={group.length > 1 ? "rounded-3xl border border-accent-text p-1 space-y-1" : ""}>
          {group.length > 1 && (
            <div className="flex items-center justify-between pl-2">
              <span className="font-bold text-accent-text">Superset</span>
              <button className="h-11 px-3 text-sm text-neutral-300" onClick={() => unlink(group[0].ss)}>Split superset</button>
            </div>
          )}
          {group.map((entry, ei) => {
        const history = sessionsFor(workouts, entry.exId);
        const prevSets = history.length ? history[history.length - 1].sets : [];
        let working = 0;
        return (
          <section key={entry.key} className={`${card} p-2 space-y-2`}>
            <div className="flex items-center gap-2">
              <h3 className="flex-1 min-w-0 pl-1 text-lg font-bold leading-snug">{entry.name}</h3>
              <label className="flex items-center text-neutral-400">
                <Timer size={16} />
                <RestSelect id={`rest-${entry.key}`} label={`Rest time for ${entry.name}`} exId={entry.exId} entryRest={entry.rest} settings={settings}
                  onChange={(v) => update((d) => ({ ...d, settings: withExRest(d.settings, entry.exId, v),
                    active: d.active && { ...d.active, entries: d.active.entries.map((x) => (x.exId === entry.exId ? { ...x, rest: null } : x)) } }))} />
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
            <div className="flex gap-1 pt-1">
              <button className={tile} aria-label="Add set" onClick={() => editEntry(entry.key, (e) => {
                const last = e.sets[e.sets.length - 1];
                return { ...e, sets: [...e.sets, { ...blankSet(last?.type === "warmup" ? "normal" : last?.type, { kg: last?.tKg, reps: last?.tReps }), weight: last?.weight || "" }] };
              })}><Plus size={20} />Add set</button>
              <button className={tile} aria-label={`Remove set from ${entry.name}`} disabled={!entry.sets.length}
                onClick={() => {
                  const last = [...entry.sets].reverse().find((s) => !s.done);
                  const target = last || entry.sets[entry.sets.length - 1];
                  const drop = () => editEntry(entry.key, (e) => ({ ...e, sets: e.sets.filter((s) => s.id !== target.id) }));
                  if (target.done) confirm("That set is ticked. Remove it anyway?", "Remove set", drop);
                  else drop();
                }}><Minus size={20} />Remove set</button>
              <button className={tile} aria-label={`Swap ${entry.name}`} onClick={() => setSwapping(entry.key)}><Repeat size={20} />Swap</button>
              {ei === group.length - 1 && gi < groups.length - 1 && (
                <button className={tile} aria-label={`Superset ${entry.name} with next`} onClick={() => linkNext(entry.key)}><Link size={20} />Superset</button>
              )}
            </div>
          </section>
        );
      })}
        </div>
      ))}

      <button className={`${primary} w-full`} onClick={() => setPicking(true)}><Plus size={18} />Add exercise</button>
      <section className={`${card} p-3 space-y-2`} aria-label="Rest timer">
        <h2 className="flex items-center gap-2 text-sm font-bold text-neutral-400"><Timer size={16} />Rest timer</h2>
        <div className="grid grid-cols-5 gap-1">
          <button aria-label={`Start timer ${fmtClock(settings.rest || 90)}`} className="h-12 rounded-full bg-accent text-on-accent grid place-items-center" onClick={() => startTimer(settings.rest || 90)}><Play size={18} /></button>
          {[60, 120, 180, 300].map((s) => <button key={s} aria-label={`Start ${fmtClock(s)} timer`} className="h-12 rounded-full bg-neutral-800 font-bold tabular-nums" onClick={() => startTimer(s)}>{fmtClock(s)}</button>)}
        </div>
      </section>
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
      {ordering && (
        <Sheet title="Reorder exercises" onClose={() => setOrdering(false)}>
          {groupEntries(active.entries).map((g, i, all) => (
            <div key={g[0].key} data-order className={`${card} p-2 flex items-center gap-2`}>
              <span className="flex-1 min-w-0">
                {g.length > 1 && <span className="block text-xs text-accent-text font-bold">Superset</span>}
                {g.map((e) => <span key={e.key} className="block font-semibold">{e.name}</span>)}
              </span>
              <button aria-label={`Move ${g[0].name} up`} className={secondary} disabled={i === 0} onClick={() => moveGroup(i, -1)}><ArrowUp size={20} /></button>
              <button aria-label={`Move ${g[0].name} down`} className={secondary} disabled={i === all.length - 1} onClick={() => moveGroup(i, 1)}><ArrowDown size={20} /></button>
            </div>
          ))}
          <button className={`${primary} w-full`} onClick={() => setOrdering(false)}>Done</button>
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

export function ProgramCard({ program, data, update, begin, exercises, addExercise, confirm }) {
  const custom = program.id !== PROGRAM.id;
  const [editing, setEditing] = useState(null);
  const days = custom ? program.days : programDays(data);
  const title = custom ? program.name : data.settings.programName || program.name;
  const [renaming, setRenaming] = useState(null);
  const rename = () => {
    const name = renaming.trim();
    if (!name) return;
    update((x) => (custom
      ? { ...x, programs: x.programs.map((p) => (p.id === program.id ? { ...p, name } : p)) }
      : { ...x, settings: { ...x.settings, programName: name } }));
    setRenaming(null);
  };
  const weeks = [...new Set(days.map((d) => d.week))];
  const since = custom ? program.since : data.settings.programSince;
  const done = new Set(data.workouts.filter((w) => w.ref && w.start >= since).map((w) => w.ref));
  const finished = days.filter((d) => done.has(d.ref)).length;
  const next = days.find((d) => !done.has(d.ref));
  const [week, setWeek] = useState(null);
  const shownWeek = week ?? next?.week ?? 1;
  const [open, setOpen] = useState(false);
  const exName = (id) => exercises.find((x) => x.id === id)?.name;
  const items = (d) => d.entries.map((e) => ({ name: exName(e.exId) || "Deleted exercise", detail: planDetail(e.sets) }));
  const pill = "h-11 rounded-full bg-neutral-800 text-sm font-bold inline-flex items-center justify-center gap-2";
  return (
    <section className="space-y-3">
      <div className="px-1">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-xl font-black break-words">{title}</h2>
            <p className="text-xs text-neutral-400 tabular-nums">{finished} of {days.length} workouts done</p>
          </div>
          <IconButton aria-label={`Rename ${title}`} onClick={() => setRenaming(title)}><Pencil size={16} /></IconButton>
        </div>
        <div className="h-1 mt-2 rounded-full bg-neutral-800 overflow-hidden"><div className="h-full rounded-full bg-accent" style={{ width: `${(finished / days.length) * 100}%` }} /></div>
      </div>
      <div className={`${card} p-4 space-y-4`}>
        {!next && <p className="font-bold text-accent-text">Program complete.</p>}
        {next && (
          <>
            <div><div className="text-xs font-bold text-accent-text">Up next</div><h3 className="text-lg font-bold">{next.name}</h3></div>
            {next.entries.length
              ? <button aria-label={`Start ${next.name}`} className={`${primary} w-full`} onClick={() => begin(next)}><Play size={18} />Start workout</button>
              : <button aria-label={`Add exercises to ${next.name}`} className={`${primary} w-full`} onClick={() => setEditing(next.ref)}><Plus size={18} />Add exercises</button>}
            {next.entries.length ? <ExerciseGrid items={items(next)} /> : <p className="text-sm text-neutral-400">No exercises yet.</p>}
          </>
        )}
        <div className="flex gap-2">
          {next && next.entries.length > 0 && <button aria-label={`Edit ${next.name}`} className={`${pill} flex-1`} onClick={() => setEditing(next.ref)}><Pencil size={16} />Edit</button>}
          <button aria-label={open ? "Hide all weeks" : "Show all weeks"} aria-expanded={open} className={`${pill} flex-1`} onClick={() => setOpen(!open)}><CalendarDays size={16} />{open ? "Hide weeks" : "All weeks"}</button>
        </div>
      </div>
      {renaming !== null && (
        <Sheet title="Rename program" onClose={() => setRenaming(null)}>
          <input aria-label="New program name" className={field} maxLength={60} value={renaming} onChange={(e) => setRenaming(e.target.value)} onKeyDown={(e) => e.key === "Enter" && rename()} />
          <button className={`${primary} w-full`} disabled={!renaming.trim()} onClick={rename}>Save name</button>
        </Sheet>
      )}
      {editing && <DayEditor program={program} dayRef={editing} data={data} update={update} exercises={exercises} addExercise={addExercise} confirm={confirm} onClose={() => setEditing(null)} />}
      {open && (
        <div className="space-y-3">
          <div className="no-scrollbar flex gap-2 overflow-x-auto -mx-4 px-4">
            {weeks.map((n) => (
              <button key={n} aria-label={`Wk ${n}`} aria-pressed={shownWeek === n} onClick={() => setWeek(n)}
                className={`h-11 shrink-0 px-5 rounded-full text-sm font-bold ${shownWeek === n ? "bg-accent text-on-accent" : "bg-neutral-800"}`}>Week {n}</button>
            ))}
          </div>
          {days.filter((d) => d.week === shownWeek).map((d) => (
            <div key={d.ref} data-day={d.ref} className="space-y-2">
              <div className="flex items-center justify-between gap-3 px-1">
                <h3 className="min-w-0 font-bold">{d.name}</h3>
                <span className="shrink-0 flex items-center gap-1 text-neutral-400 font-bold tabular-nums">
                  {done.has(d.ref) && <Check size={20} strokeWidth={3} className="text-accent-text" aria-label="Done" />}
                  × {d.entries.reduce((a, e) => a + e.sets.length, 0)}
                </span>
              </div>
              <div className={`${card} p-4 space-y-4`}>
                {d.entries.length ? <ExerciseGrid items={items(d)} /> : <p className="text-sm text-neutral-400">No exercises yet.</p>}
                <div className="flex justify-end gap-2">
                  <IconButton label={`Edit ${d.name}`} onClick={() => setEditing(d.ref)}><Pencil size={18} /></IconButton>
                  <button className={`${primary} h-11 px-6`} disabled={!d.entries.length} aria-label={`Do ${d.name}`} onClick={() => begin(d)}><Play size={16} />Start</button>
                </div>
              </div>
            </div>
          ))}
          {finished > 0 && <button className={`${btn} w-full text-neutral-400`} onClick={() => confirm("Start the program again from week 1? Your history is kept.", "Restart", () => update((x) => (custom
            ? { ...x, programs: x.programs.map((p) => (p.id === program.id ? { ...p, since: Date.now() } : p)) }
            : { ...x, settings: { ...x.settings, programSince: Date.now() } })))}>Restart program</button>}
          {custom && <button className={`${btn} w-full text-red-400`} onClick={() => confirm(`Delete the program “${title}”? Your workout history is kept.`, "Delete program", () => update((x) => ({ ...x, programs: x.programs.filter((p) => p.id !== program.id) })))}><Trash2 size={18} />Delete program</button>}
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
        <p className="font-semibold text-accent-text">{last.name}</p>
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

export function NewProgram({ update, onClose }) {
  const [name, setName] = useState("");
  const [weeks, setWeeks] = useState(4);
  const [picked, setPicked] = useState(["Monday", "Wednesday", "Friday"]);
  const [error, setError] = useState("");
  const create = () => {
    if (!name.trim()) return setError("Give your program a name.");
    if (!picked.length) return setError("Pick at least one day.");
    const program = newProgram(name.trim(), weeks, picked);
    update((d) => ({ ...d, programs: [...d.programs, program] }));
    onClose();
  };
  return (
    <Sheet title="New program" onClose={onClose}>
      <input id="program-name" aria-label="Program name" className={field} placeholder="Program name" maxLength={60} value={name} onChange={(e) => { setName(e.target.value); setError(""); }} />
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold">Weeks</span>
        <span className="flex items-center gap-3">
          <button aria-label="Fewer weeks" className={secondary} onClick={() => setWeeks(Math.max(1, weeks - 1))}>−</button>
          <b className="text-xl tabular-nums w-8 text-center">{weeks}</b>
          <button aria-label="More weeks" className={secondary} onClick={() => setWeeks(Math.min(MAX_WEEKS, weeks + 1))}>+</button>
        </span>
      </div>
      <div className="font-semibold">Training days</div>
      <div className="grid grid-cols-4 gap-2">
        {WEEKDAYS.map((d) => {
          const on = picked.includes(d);
          return (
            <button key={d} aria-label={d} aria-pressed={on} className={`h-12 rounded-lg font-semibold ${on ? "bg-accent text-on-accent" : "bg-neutral-800 text-white"}`}
              onClick={() => setPicked(on ? picked.filter((x) => x !== d) : [...picked, d])}>{d.slice(0, 3)}</button>
          );
        })}
      </div>
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      <button className={`${primary} w-full`} onClick={create}>Create program</button>
    </Sheet>
  );
}

export function StartScreen({ data, update, exercises, addExercise, confirm }) {
  const [creating, setCreating] = useState(false);
  const begin = (template) => {
    unlockAudio();
    const entries = (template?.entries || []).map((te) => {
      const ex = exercises.find((e) => e.id === te.exId);
      if (!ex) return null;
      const sets = te.sets.map((s) => blankSet(s.type, s));
      return { ...newEntry(ex, sets), rest: te.rest, ss: te.ss || null };
    }).filter(Boolean);
    update((d) => ({ ...d, active: { ref: template?.ref || null, name: template?.name || "Workout", start: Date.now(), restEnd: null, restTotal: null, entries } }));
  };
  const weekAgo = Date.now() - 7 * 86400000;
  const recent = data.workouts.filter((w) => w.start >= weekAgo);
  return (
    <div className="space-y-4">
      <header className="pt-5 px-1">
        <p className="text-sm font-semibold text-neutral-400">{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p>
        <h1 className="text-3xl font-black tracking-tight">IronLog</h1>
      </header>
      <div className={`${card} grid grid-cols-2 divide-x divide-neutral-800 py-3 text-center tabular-nums`}>
        <div><div className="text-2xl font-black">{recent.length}</div><div className="text-xs text-neutral-400">Workouts, last 7 days</div></div>
        <div className="min-w-0"><div className="text-2xl font-black truncate">{fmtVolume(recent.reduce((a, w) => a + workoutVolume(w), 0), data.settings.unit)}</div><div className="text-xs text-neutral-400">Volume, last 7 days</div></div>
      </div>
      <button className={`${primary} w-full h-14 text-lg`} onClick={() => begin(null)}><Plus size={22} />Start empty workout</button>
      {[PROGRAM, ...data.programs].map((p) => <ProgramCard key={p.id} program={p} data={data} update={update} begin={begin} exercises={exercises} addExercise={addExercise} confirm={confirm} />)}
      <button className={`${secondary} w-full`} onClick={() => setCreating(true)}><Plus size={18} />New program</button>
      {creating && <NewProgram update={update} onClose={() => setCreating(false)} />}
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

  useKeepAlive(!!end && settings.notify && settings.keepAlive);
  /* One long timeout: hidden pages slow down repeating timers much more than single ones. */
  const [, wake] = useState(0);
  useEffect(() => {
    if (!end) return;
    const id = setTimeout(() => wake((n) => n + 1), Math.max(0, end - Date.now()) + 20);
    return () => clearTimeout(id);
  }, [end]);
  useEffect(() => {
    if (!end) return;
    if (Date.now() < end) { setOver(false); return; }
    if (Date.now() - end < 30000) { // stay quiet if the app was closed long ago
      if (settings.sound) beep();
      if (settings.vibrate) { try { navigator.vibrate?.([300, 150, 300, 150, 500]); } catch (e) { /* unsupported */ } }
      setOver(true);
      if (settings.notify && document.visibilityState !== "visible") showRestNotification();
    }
    set({ restEnd: null });
  });
  useEffect(() => {
    if (!over) return;
    const id = setTimeout(() => setOver(false), 5000);
    return () => clearTimeout(id);
  }, [over]);

  if (!active || (!end && !over)) return null;
  if (!end) return <button role="status" className="w-full h-16 bg-accent text-on-accent text-lg font-black" onClick={() => setOver(false)}>Rest over. Start your set.</button>;
  const pct = Math.min(100, Math.max(0, (left / (active.restTotal || 1)) * 100));
  const shift = (s) => set({ restEnd: Math.max(Date.now(), end + s * 1000), restTotal: Math.max(active.restTotal + s, 1) });
  return (
    <div className="bg-neutral-800 border-t border-neutral-700">
      <div className="h-1 bg-accent" style={{ width: `${pct}%` }} />
      <div className="flex items-center gap-2 px-4 py-2">
        <div className="flex-1"><div className="text-xs text-neutral-400">Rest</div><div className="text-3xl font-black tabular-nums" role="timer">{fmtClock(Math.ceil(left))}</div></div>
        <button className={`${btn} bg-neutral-700`} onClick={() => shift(-15)}>−15s</button>
        <button className={`${btn} bg-neutral-700`} onClick={() => shift(15)}>+15s</button>
        <button className={primary} onClick={() => set({ restEnd: null })}>Skip</button>
      </div>
    </div>
  );
}
