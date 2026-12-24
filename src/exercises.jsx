import React, { useState, useMemo } from "react";
import { Trash2, ChevronLeft, Trophy } from "lucide-react";
import { round, toUnit, fmtWeight, fmtVolume, isAssisted, sessionsFor, sessionStats, records } from "./lib.js";
import { useBack } from "./platform.js";
import { card, btn, Stat, Chips, LineChart, RestSelect, withExRest } from "./ui.jsx";

/* =========================================================
   6. EXERCISES TAB
   ========================================================= */
export function ExerciseDetail({ exercise, data, update, onBack, onDelete, backLabel = "Exercises" }) {
  useBack(onBack);
  const unit = data.settings.unit;
  const sessions = useMemo(() => sessionsFor(data.workouts, exercise.id), [data.workouts, exercise.id]);
  const best = records(sessions);
  const assisted = isAssisted(exercise.id);
  const weighted = best.weight > 0;
  const metrics = assisted ? { "Least help": "assist", "Max reps": "reps" } : weighted ? { "Est. 1RM": "orm", "Max weight": "weight", Volume: "volume" } : { "Max reps": "reps" };
  const [chosen, setChosen] = useState(assisted ? "Least help" : "Est. 1RM");
  const metric = metrics[chosen] ? chosen : Object.keys(metrics)[0];
  const key = metrics[metric];
  const points = sessions.map((s) => ({ date: s.date, v: sessionStats(s.sets, exercise.id)[key] })).filter((p) => p.v > 0 && p.v < Infinity)
    .map((p) => ({ ...p, v: key === "reps" ? p.v : toUnit(p.v, unit) }));
  const show = (v, f) => (v ? f(v, unit) : "–");
  return (
    <div className="space-y-3">
      <button className={`${btn} -ml-4 text-accent-text`} onClick={onBack}><ChevronLeft size={20} />{backLabel}</button>
      <div><h1 className="text-2xl font-black">{exercise.name}</h1><p className="text-neutral-400">{exercise.muscle} · {exercise.equipment}</p></div>
      <label className={`${card} p-3 flex items-center justify-between font-bold`}>Rest timer for this exercise
        <RestSelect id="ex-rest" label={`Rest timer for ${exercise.name}`} exId={exercise.id} settings={data.settings}
          onChange={(v) => update((d) => ({ ...d, settings: withExRest(d.settings, exercise.id, v) }))} />
      </label>
      <h2 className="font-bold flex items-center gap-2"><Trophy size={18} className="text-accent-text" />Personal records</h2>
      <div className="grid grid-cols-2 gap-2">
        {assisted && <Stat label="Least help" value={best.assist < Infinity ? fmtWeight(best.assist, unit) : "–"} />}
        <Stat label="Max weight" value={show(best.weight, fmtWeight)} />
        <Stat label="Estimated 1RM" value={show(best.orm, (v, u) => `${round(toUnit(v, u), 1)} ${u}`)} sub="Epley, up to 12 reps" />
        <Stat label="Best session volume" value={show(best.volume, fmtVolume)} />
        <Stat label="Best set volume" value={show(best.setVol, fmtVolume)} />
        <Stat label="Most reps in a set" value={best.reps || "–"} />
        <Stat label="Sessions" value={sessions.length} />
      </div>
      <div className={`${card} p-3 space-y-2`}>
        <Chips options={Object.keys(metrics)} value={metric} onChange={setChosen} />
        <LineChart points={points} unit={key === "reps" ? "reps" : unit} />
      </div>
      {onDelete && <button className={`${btn} w-full text-red-400`} onClick={onDelete}><Trash2 size={18} />Delete custom exercise</button>}
    </div>
  );
}
