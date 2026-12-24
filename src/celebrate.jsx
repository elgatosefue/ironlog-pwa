import React from "react";
import { Trophy } from "lucide-react";

const COLOURS = ["#facc15", "#38bdf8", "#f472b6", "#4ade80", "#fb923c"];

export function Celebration({ record, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-8 overflow-hidden pointer-events-none">
      {Array.from({ length: 36 }, (_, i) => (
        <span key={i} className="confetti" style={{ left: `${(i * 37) % 100}%`, background: COLOURS[i % COLOURS.length], animationDelay: `${(i % 9) * 0.09}s` }} />
      ))}
      <button role="status" onClick={onClose} className="pr-pop pointer-events-auto w-full max-w-xs rounded-3xl bg-neutral-900 border-2 border-yellow-400 p-6 text-center shadow-2xl">
        <Trophy size={56} className="mx-auto text-yellow-400" />
        <span className="block text-3xl font-black mt-3">Lifted higher!</span>
        <span className="block font-bold mt-2">{record.name}</span>
        <span className="block text-2xl font-black tabular-nums">{record.value}</span>
        <span className="block text-sm text-neutral-400 mt-1">Previous best: {record.before}</span>
      </button>
    </div>
  );
}
