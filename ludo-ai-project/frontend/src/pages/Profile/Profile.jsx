// src/pages/Profile/Profile.jsx

import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "../../store/AuthContext";
import api from "../../services/api";

export default function Profile() {
  const { userId }        = useParams();
  const { user: me }      = useAuth();
  const [profile, setProfile] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const isOwnProfile = !userId || parseInt(userId) === me?.id;

  useEffect(() => {
    Promise.all([
      isOwnProfile ? Promise.resolve({ data: me }) : api.get(`/auth/profile/${userId}`),
      api.get("/game/history"),
    ])
      .then(([profileRes, histRes]) => {
        setProfile(profileRes.data);
        setHistory(histRes.data);
      })
      .finally(() => setLoading(false));
  }, [userId]);

  if (loading) return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <div className="animate-spin w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full"/>
    </div>
  );

  if (!profile) return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center text-slate-400">
      Profile not found
    </div>
  );

  const winRate = profile.total_games > 0
    ? ((profile.wins / profile.total_games) * 100).toFixed(1)
    : 0;

  return (
    <div className="min-h-screen bg-gray-950 pt-24 pb-12 px-4">
      <div className="max-w-2xl mx-auto space-y-5">

        {/* ── Profile card ── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
          className="bg-slate-900 border border-slate-800 rounded-2xl p-8"
        >
          <div className="flex items-center gap-5 mb-6">
            <div className="w-16 h-16 rounded-full bg-indigo-600 flex items-center justify-center text-white text-2xl font-bold shrink-0">
              {profile.username[0].toUpperCase()}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">{profile.username}</h1>
              <p className="text-slate-400 text-sm mt-0.5">
                Member since {new Date(profile.created_at).toLocaleDateString()}
              </p>
            </div>
            <div className="ml-auto text-right">
              <p className="text-2xl font-bold text-indigo-400">{Math.round(profile.rating)}</p>
              <p className="text-slate-500 text-xs">Elo rating</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 text-center">
            {[
              { label: "Games played", value: profile.total_games },
              { label: "Wins",         value: profile.wins        },
              { label: "Win rate",     value: `${winRate}%`       },
            ].map(s => (
              <div key={s.label} className="bg-slate-800 rounded-xl py-4">
                <p className="text-2xl font-bold text-white">{s.value}</p>
                <p className="text-slate-500 text-xs mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* ── Match history ── */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-800">
            <h2 className="text-sm font-semibold text-white">Recent games</h2>
          </div>
          {history.length === 0 ? (
            <p className="text-center text-slate-500 text-sm py-10">No games yet — go play!</p>
          ) : (
            history.map((g, i) => (
              <motion.div
                key={g.room_id}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                transition={{ delay: i * 0.04 }}
                className="flex items-center justify-between px-5 py-4 border-b border-slate-800/50 last:border-0 hover:bg-slate-800/30 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className={`w-2 h-2 rounded-full ${g.won ? "bg-green-400" : "bg-red-400"}`}/>
                  <div>
                    <p className="text-white text-sm font-medium capitalize">{g.game_mode}</p>
                    <p className="text-slate-500 text-xs">{new Date(g.started_at).toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-400">
                  <span>{g.move_count} moves</span>
                  <span>{Math.floor(g.duration_sec / 60)}m {g.duration_sec % 60}s</span>
                  <span className={`font-semibold ${g.won ? "text-green-400" : "text-red-400"}`}>
                    {g.won ? "Win" : "Loss"}
                  </span>
                </div>
              </motion.div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
