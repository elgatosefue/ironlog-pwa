import React, { useState } from "react";
import { num, round } from "./lib.js";
import { card, field, Chips } from "./ui.jsx";

const PLATES = { kg: [25, 20, 15, 10, 5, 2.5, 1.25], lbs: [45, 35, 25, 10, 5, 2.5] };
const BARS = { kg: [20, 15, 10, 0], lbs: [45, 35, 15, 0] };

/* Fewest plates for one side. If the weight can't be made exactly, the closest below it. */
export function platesPerSide(perSide, plates) {
  const target = Math.min(100000, Math.floor(perSide * 100 + 1e-6));
  const count = new Array(target + 1).fill(Infinity), used = new Array(target + 1).fill(0);
  count[0] = 0;
  for (let w = 1; w <= target; w++) {
    for (const p of plates) {
      const v = Math.round(p * 100);
      if (v <= w && count[w - v] + 1 < count[w]) { count[w] = count[w - v] + 1; used[w] = v; }
    }
  }
  let best = target;
  while (best > 0 && count[best] === Infinity) best--;
  const out = [];
  for (let w = best; w > 0; w -= used[w]) out.push(used[w] / 100);
  return out.sort((a, b) => b - a);
}

export function PlateCalculator({ settings, change }) {
  const unit = settings.unit;
  const [target, setTarget] = useState("");
  const bar = settings.bar[unit];
  const off = (p) => settings.platesOff.includes(`${unit}:${p}`);
  const total = Math.min(num(target) || 0, 2000);
  const side = total >= bar ? platesPerSide((total - bar) / 2, PLATES[unit].filter((p) => !off(p))) : [];
  const loaded = round(bar + 2 * side.reduce((a, p) => a + p, 0));
  return (
    <section className={`${card} p-4 space-y-3`}>
      <h2 className="font-bold">Plate calculator</h2>
      <input id="plate-target" aria-label={`Target weight in ${unit}`} className={`${field} text-center text-xl font-bold`} inputMode="decimal" autoComplete="off"
        placeholder={`Total weight (${unit})`} value={target} onFocus={(e) => e.target.select()}
        onChange={(e) => setTarget(e.target.value.replace(",", ".").replace(/[^\d.]/g, "").slice(0, 7))} />
      <div className="text-sm text-neutral-400">Bar ({unit}). Choose 0 for plates only.</div>
      <Chips options={BARS[unit]} value={bar} onChange={(b) => change({ bar: { ...settings.bar, [unit]: b } })} />
      <div className="text-sm text-neutral-400">Plates your gym has</div>
      <div className="flex flex-wrap gap-2">
        {PLATES[unit].map((p) => (
          <button key={p} aria-pressed={!off(p)} aria-label={`${p} ${unit} plate`}
            className={`h-11 min-w-12 px-3 rounded-full font-semibold ${off(p) ? "bg-neutral-800 text-neutral-500 line-through" : "bg-accent text-on-accent"}`}
            onClick={() => change({ platesOff: off(p) ? settings.platesOff.filter((x) => x !== `${unit}:${p}`) : [...settings.platesOff, `${unit}:${p}`] })}>{p}</button>
        ))}
      </div>
      {total > 0 && (total < bar
        ? <p role="status">That is less than the bar.</p>
        : (
          <div role="status" className="space-y-2">
            <div className="text-sm text-neutral-400">Put on each side</div>
            <div className="text-2xl font-black tabular-nums">{side.length ? side.join(" + ") : "Nothing"}</div>
            {loaded !== total && <p className="text-accent-text">These plates can't make {total}. This loads {loaded} {unit}.</p>}
          </div>
        ))}
    </section>
  );
}
