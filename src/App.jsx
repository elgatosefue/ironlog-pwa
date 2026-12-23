import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { Dumbbell, ListChecks, History, Settings, Trophy, TrendingUp } from "lucide-react";
import { ProgressTab } from "./progress.jsx";
import { STORAGE_KEY, BUILT_IN } from "./constants.js";
import { toUnit, workoutVolume, setCount } from "./lib.js";
import { loadData } from "./platform.js";
import { primary, secondary, Sheet, Stat, ExerciseBrowser } from "./ui.jsx";
import { ActiveWorkout, StartScreen, RestBar } from "./workout.jsx";
import { ExerciseDetail } from "./exercises.jsx";
import { HistoryTab } from "./history.jsx";
import { SettingsTab } from "./settings.jsx";

/* =========================================================
   9. APP SHELL
   ========================================================= */
export const TABS = [["Workout", Dumbbell], ["Exercises", ListChecks], ["Progress", TrendingUp], ["History", History], ["Settings", Settings]];

export default function App() {
  const [initial] = useState(loadData);
  const [data, setData] = useState(initial.data);
  const [problem, setProblem] = useState(initial.problem);
  const [tab, setTab] = useState("Workout");
  const [detail, setDetail] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [summary, setSummary] = useState(null);
  const [message, setMessage] = useState("");
  const mainRef = useRef(null);
  const update = useCallback((fn) => setData(fn), []);
  const toast = useCallback((m) => setMessage(m), []);
  const confirm = useCallback((body, action, onYes) => setDialog({ body, action, onYes }), []);
  const exercises = useMemo(() => [...BUILT_IN, ...data.custom], [data.custom]);
  const addExercise = (ex) => update((d) => ({ ...d, custom: [...d.custom, ex] }));

  useEffect(() => { // save after every change
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
    catch (e) { setProblem("Could not save. Storage is full or blocked. Export a backup from Settings."); }
  }, [data]);
  useEffect(() => { navigator.storage?.persist?.().catch(() => {}); }, []);
  const { font, textSize, accent } = data.settings;
  useEffect(() => {
    document.documentElement.dataset.font = font;
    document.documentElement.dataset.accent = accent;
    document.documentElement.style.fontSize = { large: "17.5px", xl: "19px" }[textSize] || "";
  }, [font, textSize, accent]);
  useEffect(() => {
    if (!message) return;
    const id = setTimeout(() => setMessage(""), 3000);
    return () => clearTimeout(id);
  }, [message]);
  useEffect(() => { mainRef.current?.scrollTo(0, 0); }, [tab, detail]);

  const exercise = exercises.find((e) => e.id === detail);
  const used = (id) => data.templates.some((t) => t.entries.some((e) => e.exId === id)) || data.active?.entries.some((e) => e.exId === id) || data.programs.some((p) => p.days.some((d) => d.entries.some((e) => e.exId === id))) || Object.values(data.programEdits).some((day) => day.some((e) => e.exId === id));

  return (
    <div className="app-shell mx-auto max-w-md flex flex-col bg-black text-white">
      <main ref={mainRef} className="flex-1 min-h-0 overflow-y-auto px-4 pb-6">
        {problem && <p role="alert" className="my-2 p-3 rounded-lg bg-red-950 text-red-200 text-sm">{problem}</p>}
        {tab === "Workout" && (data.active
          ? <ActiveWorkout data={data} update={update} exercises={exercises} addExercise={addExercise} toast={toast} confirm={confirm}
              onFinished={(workout, prs) => setSummary({ workout, prs })} />
          : <StartScreen data={data} update={update} exercises={exercises} addExercise={addExercise} confirm={confirm} />)}
        {tab === "Exercises" && (exercise
          ? <ExerciseDetail exercise={exercise} data={data} onBack={() => setDetail(null)}
              onDelete={data.custom.some((c) => c.id === exercise.id) ? () => {
                if (used(exercise.id)) return toast("Remove it from routines and the current workout first.");
                confirm(`Delete ${exercise.name}? Past workouts keep it.`, "Delete", () => { setDetail(null); update((d) => ({ ...d, custom: d.custom.filter((c) => c.id !== exercise.id) })); });
              } : null} />
          : <div className="space-y-3"><h1 className="text-2xl font-black pt-4">Exercises</h1><ExerciseBrowser exercises={exercises} onCreate={addExercise} onPick={(e) => setDetail(e.id)} /></div>)}
        {tab === "Progress" && (exercise
          ? <ExerciseDetail exercise={exercise} data={data} backLabel="Progress" onBack={() => setDetail(null)} />
          : <ProgressTab data={data} onPick={(id) => (exercises.some((e) => e.id === id) ? setDetail(id) : toast("That exercise was deleted."))} />)}
        {tab === "History" && <HistoryTab data={data} update={update} confirm={confirm} toast={toast} />}
        {tab === "Settings" && <SettingsTab data={data} update={update} confirm={confirm} toast={toast} />}
      </main>

      {message && <div role="status" className="mx-4 mb-2 p-3 rounded-lg bg-white text-black font-semibold text-center">{message}</div>}
      <RestBar data={data} update={update} />
      <nav className="grid grid-cols-5 bg-neutral-900 rounded-t-3xl px-1">
        {TABS.map(([name, Icon]) => (
          <button key={name} aria-current={tab === name ? "page" : undefined} onClick={() => { setTab(name); setDetail(null); }}
            className={`h-16 flex flex-col items-center justify-center gap-1 text-xs font-bold ${tab === name ? "text-accent-text" : "text-neutral-500"}`}>
            <span className={`h-7 w-12 rounded-full grid place-items-center ${tab === name ? "bg-accent-text/20" : ""}`}><Icon size={21} /></span>{name}
          </button>
        ))}
      </nav>

      {summary && (
        <Sheet title="Workout saved" onClose={() => setSummary(null)}>
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Minutes" value={Math.max(1, Math.round((summary.workout.end - summary.workout.start) / 60000))} />
            <Stat label="Sets" value={setCount(summary.workout)} />
            <Stat label={`Volume, ${data.settings.unit}`} value={Math.round(toUnit(workoutVolume(summary.workout), data.settings.unit)).toLocaleString()} />
          </div>
          {summary.prs.map((p) => <p key={p} className="flex gap-2"><Trophy size={18} className="text-accent-text shrink-0" />{p}</p>)}
          <button className={`${primary} w-full`} onClick={() => setSummary(null)}>Done</button>
        </Sheet>
      )}
      {dialog && (
        <Sheet title="Are you sure?" onClose={() => setDialog(null)}>
          <p>{dialog.body}</p>
          <div className="grid grid-cols-2 gap-2">
            <button className={secondary} onClick={() => setDialog(null)}>Cancel</button>
            <button className={primary} onClick={() => { dialog.onYes(); setDialog(null); }}>{dialog.action}</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
