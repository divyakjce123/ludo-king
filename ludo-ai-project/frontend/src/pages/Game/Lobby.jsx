// src/pages/Game/Lobby.jsx
// ============================================================
// Game lobby — create or join rooms, select difficulty, etc.
// ============================================================

import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import toast from "react-hot-toast";
import { gameApi } from "../../services/api";

const DIFFICULTIES = [
  { id: "easy",   label: "Easy",   desc: "Great for beginners",          color: "border-green-700  text-green-400"  },
  { id: "medium", label: "Medium", desc: "A balanced challenge",         color: "border-yellow-700 text-yellow-400" },
  { id: "hard",   label: "Hard",   desc: "Depth-3 Minimax search",       color: "border-orange-700 text-orange-400" },
  { id: "expert", label: "Expert", desc: "Full α-β pruning depth-4",     color: "border-red-700    text-red-400"    },
];

export default function Lobby() {
  const navigate          = useNavigate();
  const [params]          = useSearchParams();
  const defaultMode       = params.get("mode") || "pvc";

  const [gameMode,   setGameMode]   = useState(defaultMode);
  const [difficulty, setDifficulty] = useState("hard");
  const [roomInput,  setRoomInput]  = useState("");
  const [loading,    setLoading]    = useState(false);

  const createGame = async () => {
    setLoading(true);
    try {
      const { data } = await gameApi.createGame(gameMode, difficulty);
      navigate(`/game/${data.room_id}`);
    } catch (e) {
      toast.error(e.response?.data?.detail || "Could not create game");
    } finally {
      setLoading(false);
    }
  };

  const joinGame = () => {
    const id = roomInput.trim();
    if (!id) { toast.error("Enter a room ID"); return; }
    navigate(`/game/${id}`);
  };

  return (
    <div className="min-h-screen bg-gray-950 pt-24 pb-12 px-4">
      <div className="max-w-2xl mx-auto">
        <motion.h1
          initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }}
          className="text-3xl font-bold text-white mb-8 text-center"
        >
          Game Lobby
        </motion.h1>

        {/* ── Mode selector ── */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 mb-5">
          <p className="text-slate-400 text-xs font-semibold mb-3 uppercase tracking-wider">Game mode</p>
          <div className="grid grid-cols-3 gap-3">
            {[
              { id: "pvc",   label: "vs Computer", emoji: "🤖" },
              { id: "pvp",   label: "Online",       emoji: "🌐" },
              { id: "local", label: "Local",        emoji: "👥" },
            ].map(m => (
              <button
                key={m.id}
                onClick={() => setGameMode(m.id)}
                className={`py-3 rounded-xl border text-sm font-semibold transition-all ${
                  gameMode === m.id
                    ? "bg-indigo-600 border-indigo-500 text-white"
                    : "bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600"
                }`}
              >
                <span className="text-lg block mb-0.5">{m.emoji}</span>
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* ── Difficulty (pvc only) ── */}
        {gameMode === "pvc" && (
          <motion.div
            initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}
            className="bg-slate-900 border border-slate-800 rounded-2xl p-6 mb-5"
          >
            <p className="text-slate-400 text-xs font-semibold mb-3 uppercase tracking-wider">AI difficulty</p>
            <div className="grid grid-cols-2 gap-3">
              {DIFFICULTIES.map(d => (
                <button
                  key={d.id}
                  onClick={() => setDifficulty(d.id)}
                  className={`text-left p-3 rounded-xl border transition-all ${
                    difficulty === d.id
                      ? `bg-slate-800 ${d.color}`
                      : "border-slate-800 text-slate-500 hover:border-slate-700"
                  }`}
                >
                  <p className="font-semibold text-sm">{d.label}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{d.desc}</p>
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {/* ── Create game ── */}
        <motion.button
          whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
          onClick={createGame}
          disabled={loading}
          className="w-full py-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold text-lg transition-colors shadow-xl shadow-indigo-900/40 mb-4"
        >
          {loading ? "Creating…" : "Create Game"}
        </motion.button>

        {/* ── Join existing room ── */}
        {gameMode === "pvp" && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <p className="text-slate-400 text-xs font-semibold mb-3 uppercase tracking-wider">Join a room</p>
            <div className="flex gap-3">
              <input
                type="text"
                value={roomInput}
                onChange={e => setRoomInput(e.target.value)}
                placeholder="Paste room ID here…"
                className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 outline-none focus:border-indigo-500 transition-colors text-sm font-mono"
              />
              <button
                onClick={joinGame}
                className="px-5 py-3 bg-slate-700 hover:bg-slate-600 rounded-xl text-white font-semibold text-sm transition-colors"
              >
                Join
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
