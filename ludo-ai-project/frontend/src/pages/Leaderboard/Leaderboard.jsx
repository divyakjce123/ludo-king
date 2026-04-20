// src/pages/Leaderboard/Leaderboard.jsx

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { leaderboardApi } from "../../services/api";

const RANK_BADGES = {
  1: "🥇", 2: "🥈", 3: "🥉",
};

export default function Leaderboard() {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [page,    setPage]    = useState(1);

  useEffect(() => {
    setLoading(true);
    leaderboardApi.get(page)
      .then(r => setData(r.data))
      .finally(() => setLoading(false));
  }, [page]);

  return (
    <div className="min-h-screen bg-gray-950 pt-24 pb-12 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">🏆 Leaderboard</h1>
          <p className="text-slate-400 text-sm">Ranked by Elo rating — updated after every game</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          {/* Table header */}
          <div className="grid grid-cols-[48px_1fr_100px_80px_80px] gap-4 px-5 py-3 border-b border-slate-800">
            {["Rank", "Player", "Rating", "Wins", "Win %"].map(h => (
              <span key={h} className="text-slate-500 text-xs font-semibold uppercase tracking-wider">{h}</span>
            ))}
          </div>

          {/* Rows */}
          {loading ? (
            <div className="py-16 text-center text-slate-500 text-sm">Loading…</div>
          ) : (
            data?.players.map((p, i) => (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.03 }}
                className="grid grid-cols-[48px_1fr_100px_80px_80px] gap-4 px-5 py-4 border-b border-slate-800/50 hover:bg-slate-800/40 transition-colors"
              >
                <span className="text-lg font-bold text-center">
                  {RANK_BADGES[p.rank] || <span className="text-slate-400 text-sm">{p.rank}</span>}
                </span>
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-white text-xs font-bold shrink-0">
                    {p.username[0].toUpperCase()}
                  </div>
                  <span className="text-white font-medium truncate">{p.username}</span>
                </div>
                <span className="text-indigo-400 font-bold">{p.rating}</span>
                <span className="text-slate-300">{p.wins}</span>
                <span className="text-green-400">{p.win_rate}%</span>
              </motion.div>
            ))
          )}
        </div>

        {/* Pagination */}
        {data && data.total > 50 && (
          <div className="flex justify-center gap-3 mt-6">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-sm disabled:opacity-40 hover:bg-slate-700 transition-colors"
            >
              ← Prev
            </button>
            <span className="flex items-center text-slate-400 text-sm">Page {page}</span>
            <button
              onClick={() => setPage(p => p + 1)}
              disabled={data.players.length < 50}
              className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-sm disabled:opacity-40 hover:bg-slate-700 transition-colors"
            >
              Next →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
