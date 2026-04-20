// src/components/UI/LoadingScreen.jsx
import React from "react";
import { motion } from "framer-motion";

export default function LoadingScreen() {
  return (
    <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center gap-4">
      <motion.div
        className="text-5xl"
        animate={{ rotate: 360 }}
        transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
      >
        🎲
      </motion.div>
      <p className="text-slate-500 text-sm animate-pulse">Loading…</p>
    </div>
  );
}
