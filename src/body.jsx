import React, { useState } from "react";
import { Trash2 } from "lucide-react";
import { BODY_FIELDS } from "./constants.js";
import { uid, num, toUnit, toKg, round, fmtDate, toLength, fromLength } from "./lib.js";
import { card, field, primary, Chips, LineChart } from "./ui.jsx";

const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

export function BodyPanel({ data, update, confirm, toast }) {
  const { unit, lengthUnit } = data.settings;
  const [date, setDate] = useState(today);
  const [form, setForm] = useState({});
  const [chosen, setChosen] = useState("Body weight");
  const suffix = (kind) => (kind === "weight" ? unit : kind === "length" ? lengthUnit : "%");
  const shown = (v, kind) => (kind === "weight" ? toUnit(v, unit) : kind === "length" ? toLength(v, lengthUnit) : round(v, 1));
  const entries = [...data.body].sort((a, b) => a.date - b.date);
  const tracked = BODY_FIELDS.filter(([k]) => entries.some((m) => m[k]));
  const [key, label, kind] = tracked.find(([, l]) => l === chosen) || tracked[0] || BODY_FIELDS[0];
  const points = entries.filter((m) => m[key]).map((m) => ({ date: m.date, v: shown(m[key], kind) }));
  const change = points.length > 1 ? round(points[points.length - 1].v - points[0].v, 1) : null;

  const save = () => {
    const values = {};
    BODY_FIELDS.forEach(([k, , type]) => {
      const v = num(form[k]);
      if (v) values[k] = type === "weight" ? toKg(v, unit) : type === "length" ? fromLength(v, lengthUnit) : v;
    });
    const when = new Date(`${date}T12:00:00`).getTime();
    if (!when) return toast("Choose a date.");
    if (!Object.keys(values).length) return toast("Enter at least one measurement.");
    update((d) => {
      // one record per day: new values are added to that day
      const same = d.body.find((m) => m.date === when);
      return { ...d, body: same ? d.body.map((m) => (m === same ? { ...m, ...values } : m)) : [...d.body, { id: uid(), date: when, ...values }] };
    });
    setForm({});
    toast("Measurements saved.");
  };

  return (
    <>
      <section className={`${card} p-3 space-y-3`}>
        <h2 className="font-bold">Add measurements</h2>
        <input type="date" aria-label="Date" className={field} value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm text-neutral-400">Tape units</span>
          <Chips options={["cm", "in"]} value={lengthUnit} onChange={(v) => { setForm({}); update((d) => ({ ...d, settings: { ...d.settings, lengthUnit: v } })); }} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          {BODY_FIELDS.map(([k, name, type]) => (
            <label key={k} className="min-w-0 text-xs text-neutral-400">{name} ({suffix(type)})
              <input inputMode="decimal" autoComplete="off" aria-label={name} className={`${field} mt-1`} value={form[k] || ""}
                onChange={(e) => setForm({ ...form, [k]: e.target.value.replace(",", ".").replace(/[^\d.]/g, "").slice(0, 6) })} />
            </label>
          ))}
        </div>
        <button className={`${primary} w-full`} onClick={save}>Save measurements</button>
      </section>
      {!entries.length && <p className="py-4 text-center text-neutral-400">Your measurements and charts appear here.</p>}
      {tracked.length > 0 && (
        <section className={`${card} p-3 space-y-2`}>
          <Chips options={tracked.map(([, l]) => l)} value={label} onChange={setChosen} />
          {change !== null && <p className="text-sm font-bold">{change > 0 ? `▲ +${change}` : change < 0 ? `▼ ${change}` : "No change"} {change ? suffix(kind) : ""} since {fmtDate(points[0].date)}</p>}
          <LineChart points={points} unit={suffix(kind)} />
        </section>
      )}
      {[...entries].reverse().map((m) => (
        <article key={m.id} className={`${card} p-3 flex gap-2`}>
          <div className="flex-1 min-w-0">
            <h3 className="font-bold">{fmtDate(m.date)}</h3>
            <p className="text-sm text-neutral-300 tabular-nums">{BODY_FIELDS.filter(([k]) => m[k]).map(([k, name, type]) => `${name} ${shown(m[k], type)} ${suffix(type)}`).join(" · ")}</p>
          </div>
          <button aria-label={`Delete measurements from ${fmtDate(m.date)}`} className="h-11 w-11 shrink-0 grid place-items-center text-neutral-500"
            onClick={() => confirm("Delete these measurements?", "Delete", () => update((d) => ({ ...d, body: d.body.filter((x) => x.id !== m.id) })))}><Trash2 size={18} /></button>
        </article>
      ))}
    </>
  );
}
