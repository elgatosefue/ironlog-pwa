import React, { useState, useRef } from "react";
import { Trash2, Download, Upload, Copy } from "lucide-react";
import { freshData } from "./constants.js";
import { num, toUnit, toKg, fmtClock, text, sanitize, toCSV, bodyCSV } from "./lib.js";
import { saveFile, unlockAudio, beep, canNotify, askNotify, showRestNotification, startKeepAlive } from "./platform.js";
import { PlateCalculator } from "./plates.jsx";
import { card, field, btn, primary, secondary, Chips } from "./ui.jsx";

/* =========================================================
   8. SETTINGS TAB
   ========================================================= */
const FONTS = { system: "Phone default", opensans: "Open Sans", sourcesans: "Source Sans", lora: "Lora", dmsans: "DM Sans", montserrat: "Montserrat", roboto: "Roboto", firasans: "Fira Sans", bitter: "Bitter", manga: "Manga" };
const ACCENTS = { blue: "Dark blue", teal: "Teal", green: "Green", purple: "Purple", orange: "Orange", black: "Black", mono: "Black & white" };
const SIZES = { normal: "Normal", large: "Large", xl: "Extra large" };

export function SettingsTab({ data, update, confirm, toast }) {
  const s = data.settings;
  const [backup, setBackup] = useState("");
  const fileRef = useRef(null);
  const change = (patch) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } }));

  const changeUnit = (unit) => {
    if (unit === s.unit) return;
    update((d) => {
      // weights typed in the running workout are converted too
      const convert = (w) => (num(w) === null ? w : String(toUnit(toKg(num(w), d.settings.unit), unit)));
      const active = d.active && { ...d.active, entries: d.active.entries.map((e) => ({ ...e, sets: e.sets.map((x) => ({ ...x, weight: convert(x.weight) })) })) };
      return { ...d, active, settings: { ...d.settings, unit } };
    });
  };
  const exportFile = async (kind) => {
    const stamp = new Date().toISOString().slice(0, 10);
    const content = kind === "body" ? bodyCSV(data.body, s.unit, s.lengthUnit) : kind === "json" ? JSON.stringify({ app: "IronLog", version: 1, exported: new Date().toISOString(), ...data }, null, 2) : toCSV(data.workouts, s.unit);
    const result = await saveFile(`ironlog-${kind === "body" ? "body-" : ""}${stamp}.${kind === "body" ? "csv" : kind}`, content, kind === "json" ? "application/json" : "text/csv");
    if (result === "saved") toast(`${kind === "json" ? "Backup" : "CSV"} exported.`);
    if (result === "failed") { setBackup(content); toast("This view can't save files. Copy the text below."); }
  };
  const importText = (raw) => {
    let next;
    try { next = sanitize(JSON.parse(raw)); }
    catch (e) { return toast(e instanceof SyntaxError ? "That file is not valid JSON." : e.message); }
    confirm(`Replace everything here with this backup (${next.workouts.length} workouts, ${next.templates.length} routines)?`, "Replace data", () => {
      update(() => next);
      toast("Backup restored.");
    });
  };
  const onFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => importText(String(reader.result));
    reader.onerror = () => toast("Could not read that file.");
    reader.readAsText(file);
  };
  const copy = () => navigator.clipboard?.writeText(backup).then(() => toast("Copied.")).catch(() => toast("Select the text and copy it."));
  const toggle = (key, label, onClick) => (
    <button className="w-full flex items-center justify-between h-12" role="switch" aria-checked={s[key]} onClick={onClick || (() => change({ [key]: !s[key] }))}>
      <span>{label}</span>
      <span className={`w-14 h-8 rounded-full p-1 flex ${s[key] ? "bg-accent justify-end" : "bg-neutral-700 justify-start"}`}><span className="w-6 h-6 rounded-full" style={{ background: s[key] ? "var(--color-on-accent)" : "#fff", boxShadow: "0 0 0 1px rgba(0,0,0,.25)" }} /></span>
    </button>
  );
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-black pt-4">Settings</h1>
      <p className="text-sm text-neutral-400">IronLog version 8</p>
      <PlateCalculator settings={s} change={change} />
      <section className={`${card} p-4 space-y-3`}>
        <h2 className="font-bold">Colour theme</h2>
        <Chips options={Object.values(ACCENTS)} value={ACCENTS[s.accent]} onChange={(v) => change({ accent: Object.keys(ACCENTS).find((k) => ACCENTS[k] === v) })} />
        <h2 className="font-bold pt-2">Font</h2>
        <Chips options={Object.values(FONTS)} value={FONTS[s.font]} onChange={(v) => change({ font: Object.keys(FONTS).find((k) => FONTS[k] === v) })} />
        <h2 className="font-bold pt-2">Text size</h2>
        <Chips options={Object.values(SIZES)} value={SIZES[s.textSize]} onChange={(v) => change({ textSize: Object.keys(SIZES).find((k) => SIZES[k] === v) })} />
      </section>
      <section className={`${card} p-4 space-y-3`}>
        <h2 className="font-bold">Background alerts</h2>
        {canNotify() ? (
          <>
            {toggle("notify", "Notify me when rest ends", async () => {
              if (s.notify) return change({ notify: false });
              if (await askNotify()) change({ notify: true });
              else toast("Notifications are blocked. Allow them for this site in Chrome.");
            })}
            {s.notify && toggle("keepAlive", "Keep timer running when hidden")}
            {s.notify && <p className="text-sm text-neutral-400">Plays a very faint tone during rest so Android doesn't pause the app. Turn it off if it disturbs your music.</p>}
            {s.notify && <button className={`${secondary} w-full`} onClick={() => {
              unlockAudio();
              const stop = s.keepAlive ? startKeepAlive() : () => {};
              toast("Now leave the app. A notification is due in 90 seconds.");
              setTimeout(() => { stop(); showRestNotification(); }, 90000);
            }}>Test in 90 seconds</button>}
          </>
        ) : <p className="text-sm text-neutral-400">Notifications work in the installed app, not in this preview.</p>}
      </section>
      <section className={`${card} p-4 space-y-3`}>
        <h2 className="font-bold">Units</h2>
        <Chips options={["kg", "lbs"]} value={s.unit} onChange={changeUnit} />
        <h2 className="font-bold pt-2">Default rest timer</h2>
        <div className="flex items-center gap-2">
          <button className={secondary} onClick={() => change({ rest: Math.max(0, s.rest - 15) })}>−15s</button>
          <div className="flex-1 text-center text-2xl font-black tabular-nums">{s.rest ? fmtClock(s.rest) : "Off"}</div>
          <button className={secondary} onClick={() => change({ rest: Math.min(900, s.rest + 15) })}>+15s</button>
        </div>
        {toggle("sound", "Sound when rest ends")}
        {toggle("vibrate", "Vibrate when rest ends")}
        {toggle("awake", "Keep screen on during workouts")}
        <button className={`${secondary} w-full`} onClick={() => {
          unlockAudio();
          if (s.sound) setTimeout(beep, 50);
          if (s.vibrate) { try { navigator.vibrate?.(300); } catch (e) { /* unsupported */ } }
        }}>Test alert</button>
      </section>
      <section className={`${card} p-4 space-y-2`}>
        <h2 className="font-bold">Data management</h2>
        <p className="text-sm text-neutral-400">Your data is stored only in this browser on this device. Clearing site data erases it, so export a backup regularly.</p>
        <button className={`${primary} w-full`} onClick={() => exportFile("json")}><Download size={18} />Export backup (JSON)</button>
        <button className={`${secondary} w-full`} onClick={() => exportFile("csv")}><Download size={18} />Export sets (CSV)</button>
        {data.body.length > 0 && <button className={`${secondary} w-full`} onClick={() => exportFile("body")}><Download size={18} />Export measurements (CSV)</button>}
        <button className={`${secondary} w-full`} onClick={() => fileRef.current.click()}><Upload size={18} />Import backup (JSON)</button>
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={onFile} />
        {backup && (
          <div className="space-y-2">
            <textarea id="backup-text" readOnly aria-label="Exported text" className={`${field} h-32 text-xs`} value={backup} onFocus={(e) => e.target.select()} />
            <button className={`${secondary} w-full`} onClick={copy}><Copy size={18} />Copy text</button>
          </div>
        )}
        <button className={`${btn} w-full text-red-400`} onClick={() => confirm("Erase all workouts, routines and custom exercises on this device? This can't be undone.", "Erase everything", () => { update(() => freshData()); toast("All data erased."); })}><Trash2 size={18} />Erase all data</button>
      </section>
    </div>
  );
}
