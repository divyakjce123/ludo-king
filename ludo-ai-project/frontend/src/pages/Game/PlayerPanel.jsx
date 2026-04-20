// src/pages/Game/PlayerPanel.jsx
import React from "react";
import { motion } from "framer-motion";

const NAMES  = ["Red", "Green", "Yellow", "Blue"];
const COLORS = {
  0: { bg: "bg-red-900/30",    border: "border-red-700",    text: "text-red-400",    dot: "bg-red-500"    },
  1: { bg: "bg-green-900/30",  border: "border-green-700",  text: "text-green-400",  dot: "bg-green-500"  },
  2: { bg: "bg-yellow-900/30", border: "border-yellow-700", text: "text-yellow-400", dot: "bg-yellow-500" },
  3: { bg: "bg-blue-900/30",   border: "border-blue-700",   text: "text-blue-400",   dot: "bg-blue-500"   },
};

export function PlayerPanel({ player, tokens = [], isActive, isAi }) {
  const c    = COLORS[player];
  const home = tokens.filter(t => t.pos === 62).length;
  const yard = tokens.filter(t => t.pos === -1).length;
  const live = 4 - home - yard;

  return (
    <motion.div
      animate={isActive ? { scale: 1.02 } : { scale: 1 }}
      className={`rounded-xl p-3 border transition-all ${c.bg} ${isActive ? c.border : "border-slate-800"}`}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <span className={`w-2.5 h-2.5 rounded-full ${c.dot}`}/>
          <span className={`text-xs font-semibold ${c.text}`}>{NAMES[player]}</span>
        </div>
        {isAi && <span className="text-[10px] bg-indigo-900/60 text-indigo-300 px-1.5 py-0.5 rounded-full">AI</span>}
        {isActive && <span className="text-[10px] text-white bg-white/10 px-1.5 py-0.5 rounded-full">Turn</span>}
      </div>
      <div className="flex justify-between text-[10px] text-slate-400">
        <span>🏠 Home: <b className="text-white">{home}</b></span>
        <span>🏃 Live: <b className="text-white">{live}</b></span>
        <span>⏳ Yard: <b className="text-white">{yard}</b></span>
      </div>
      {/* Progress bar */}
      <div className="mt-2 h-1.5 bg-slate-800 rounded-full overflow-hidden">
        <motion.div
          className={`h-full rounded-full ${c.dot}`}
          animate={{ width: `${(home / 4) * 100}%` }}
          transition={{ type: "spring", stiffness: 100 }}
        />
      </div>
    </motion.div>
  );
}

export default PlayerPanel;


// ── AiExplainer ────────────────────────────────────────────────────────────
// src/pages/Game/AiExplainer.jsx — show as named export in same file for brevity
export function AiExplainer({ explanation, analytics }) {
  if (!explanation) return null;
  return (
    <div className="bg-slate-900/80 border border-indigo-900/50 rounded-2xl p-4">
      <p className="text-xs font-semibold text-indigo-400 mb-2">🤖 AI Reasoning</p>
      <p className="text-slate-300 text-xs leading-relaxed">{explanation}</p>
      {analytics && (
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[
            { label: "Nodes", value: analytics.nodes_visited?.toLocaleString() },
            { label: "Pruned", value: analytics.prune_count?.toLocaleString() },
            { label: "ms", value: analytics.time_ms },
          ].map(({ label, value }) => (
            <div key={label} className="bg-slate-800 rounded-lg py-2">
              <p className="text-white text-sm font-bold">{value ?? "—"}</p>
              <p className="text-slate-500 text-[10px]">{label}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}


// ── MoveHistory ─────────────────────────────────────────────────────────────
const NAMES_SHORT  = ["R", "G", "Y", "B"];
const COLOR_BADGES = ["bg-red-900/50 text-red-300", "bg-green-900/50 text-green-300",
                      "bg-yellow-900/50 text-yellow-300", "bg-blue-900/50 text-blue-300"];

export function MoveHistory({ history = [] }) {
  const recent = [...history].reverse().slice(0, 8);
  if (!recent.length) return null;
  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4">
      <p className="text-xs font-semibold text-slate-400 mb-3">Move history</p>
      <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
        {recent.map((m, i) => (
          <div key={i} className="flex items-center gap-2 text-xs text-slate-400">
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${COLOR_BADGES[m.player]}`}>
              {NAMES_SHORT[m.player]}
            </span>
            <span>Token {m.token + 1}</span>
            <span className="text-slate-600">→</span>
            <span className="text-slate-300">
              {m.to === 62 ? "🏆 HOME" : m.to === -1 ? "Yard" : `sq. ${m.to}`}
            </span>
            <span className="text-slate-600 ml-auto">[{m.dice}]</span>
            {m.captured && <span className="text-red-400 text-[10px]">⚔ kill</span>}
          </div>
        ))}
      </div>
    </div>
  );
}


// ── WinModal ────────────────────────────────────────────────────────────────
const WIN_NAMES   = ["Red", "Green", "Yellow", "Blue"];
const WIN_EMOJIS  = ["🔴", "🟢", "🟡", "🔵"];

export function WinModal({ winner, onRematch, onHome }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{    opacity: 0 }}
      className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50 px-4"
    >
      <motion.div
        initial={{ scale: 0.8, y: 40 }}
        animate={{ scale: 1, y: 0 }}
        exit={{    scale: 0.8, y: 40 }}
        transition={{ type: "spring", stiffness: 300, damping: 25 }}
        className="bg-slate-900 border border-slate-700 rounded-3xl p-8 max-w-sm w-full text-center shadow-2xl"
      >
        <div className="text-7xl mb-4">{WIN_EMOJIS[winner]} 🏆</div>
        <h2 className="text-3xl font-bold text-white mb-2">
          {WIN_NAMES[winner]} Wins!
        </h2>
        <p className="text-slate-400 text-sm mb-8">
          Congratulations — all tokens made it home!
        </p>
        <div className="flex gap-3">
          <button
            onClick={onRematch}
            className="flex-1 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition-colors"
          >
            Play again
          </button>
          <button
            onClick={onHome}
            className="flex-1 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold transition-colors"
          >
            Home
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
