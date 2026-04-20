// src/pages/Home/Home.jsx
// ============================================================
// Landing page — hero section + game mode selector.
// Authenticated users go straight to lobby; guests see login CTA.
// ============================================================

import React from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "../../store/AuthContext";

const MODES = [
  {
    id:    "pvc",
    emoji: "🤖",
    title: "vs Computer",
    desc:  "Challenge the Minimax AI at your chosen difficulty",
    color: "from-purple-900/60 to-indigo-900/60 border-purple-700/50 hover:border-purple-500",
    badge: "Minimax AI",
  },
  {
    id:    "pvp",
    emoji: "🌐",
    title: "Online Multiplayer",
    desc:  "Play with friends in real-time via WebSockets",
    color: "from-blue-900/60 to-cyan-900/60 border-blue-700/50 hover:border-blue-500",
    badge: "Real-time",
  },
  {
    id:    "local",
    emoji: "👥",
    title: "Local Multiplayer",
    desc:  "Pass the device and play with up to 4 players",
    color: "from-green-900/60 to-teal-900/60 border-green-700/50 hover:border-green-500",
    badge: "2-4 players",
  },
];

const container = { hidden: {}, show: { transition: { staggerChildren: 0.1 } } };
const item      = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } };

export default function Home() {
  const navigate  = useNavigate();
  const { user }  = useAuth();

  const handleModeSelect = (modeId) => {
    if (!user) { navigate("/login"); return; }
    navigate(`/lobby?mode=${modeId}`);
  };

  return (
    <div className="min-h-screen bg-gray-950 pt-20">
      {/* ── Hero ── */}
      <section className="relative text-center py-24 px-4 overflow-hidden">
        {/* Background glow blobs */}
        <div className="absolute top-1/4 left-1/3 w-96 h-96 bg-purple-600/10 rounded-full blur-3xl -z-10"/>
        <div className="absolute top-1/3 right-1/4 w-80 h-80 bg-indigo-600/10 rounded-full blur-3xl -z-10"/>

        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <span className="inline-block px-4 py-1.5 rounded-full bg-indigo-900/50 border border-indigo-700/50 text-indigo-300 text-xs font-semibold tracking-widest uppercase mb-6">
            Final Year Project · Ludo AI
          </span>
          <h1 className="text-6xl md:text-7xl font-extrabold text-white mb-6 tracking-tight">
            Ludo <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">Reimagined</span>
          </h1>
          <p className="text-xl text-slate-400 max-w-xl mx-auto mb-10">
            The classic board game with a Minimax AI opponent, real-time multiplayer,
            and a modern interface.
          </p>
          <div className="flex gap-4 justify-center flex-wrap">
            <motion.button
              whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}
              onClick={() => handleModeSelect("pvc")}
              className="px-8 py-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-lg shadow-xl shadow-indigo-900/50 transition-colors"
            >
              Play Now
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}
              onClick={() => navigate("/leaderboard")}
              className="px-8 py-4 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-lg transition-colors"
            >
              Leaderboard
            </motion.button>
          </div>
        </motion.div>
      </section>

      {/* ── Game Mode Cards ── */}
      <section className="max-w-5xl mx-auto px-4 pb-20">
        <h2 className="text-2xl font-bold text-white text-center mb-8">Choose your game mode</h2>
        <motion.div
          variants={container} initial="hidden" animate="show"
          className="grid grid-cols-1 md:grid-cols-3 gap-5"
        >
          {MODES.map(mode => (
            <motion.div
              key={mode.id}
              variants={item}
              whileHover={{ y: -4, scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => handleModeSelect(mode.id)}
              className={`cursor-pointer bg-gradient-to-br ${mode.color} border rounded-2xl p-6 transition-all duration-200`}
            >
              <div className="text-4xl mb-4">{mode.emoji}</div>
              <div className="flex items-center gap-2 mb-2">
                <h3 className="text-lg font-bold text-white">{mode.title}</h3>
                <span className="text-[10px] bg-white/10 text-slate-300 px-2 py-0.5 rounded-full">{mode.badge}</span>
              </div>
              <p className="text-slate-400 text-sm leading-relaxed">{mode.desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </section>

      {/* ── Feature highlights ── */}
      <section className="max-w-4xl mx-auto px-4 pb-24 grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
        {[
          { icon: "🧠", label: "Minimax AI",      sub: "Alpha-Beta pruning" },
          { icon: "⚡", label: "Real-time WS",    sub: "WebSocket multiplayer" },
          { icon: "📊", label: "Leaderboard",     sub: "Elo rating system" },
          { icon: "🎬", label: "Game replay",     sub: "Full move history" },
        ].map(f => (
          <div key={f.label} className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
            <div className="text-3xl mb-2">{f.icon}</div>
            <p className="text-white text-sm font-semibold">{f.label}</p>
            <p className="text-slate-500 text-xs mt-0.5">{f.sub}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
