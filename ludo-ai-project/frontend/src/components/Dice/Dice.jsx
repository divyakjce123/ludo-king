// src/components/Dice/Dice.jsx
// ============================================================
// Animated dice component.
// While `isRolling` is true, it shows a rapid-cycling animation.
// When settled, it renders the correct pip layout for `value`.
// ============================================================

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

// Pip positions for each face [1-6], as [col, row] on a 3×3 grid
const PIP_LAYOUTS = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
};

function DieFace({ value, size = 72 }) {
  const pips = PIP_LAYOUTS[value] || [];
  const pad  = size * 0.15;
  const cell = (size - pad * 2) / 3;
  const r    = size * 0.065;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {/* Die body */}
      <rect
        x={1} y={1} width={size - 2} height={size - 2}
        rx={size * 0.18}
        fill="#1e293b"
        stroke="#6366f1"
        strokeWidth={2}
        filter="url(#glow)"
      />
      <defs>
        <filter id="glow">
          <feGaussianBlur stdDeviation="2" result="blur"/>
          <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      {/* Inner gradient sheen */}
      <rect
        x={3} y={3} width={size - 6} height={size / 2}
        rx={size * 0.15}
        fill="white" opacity={0.04}
      />
      {/* Pips */}
      {pips.map(([c, r_], i) => (
        <circle
          key={i}
          cx={pad + c * cell + cell / 2}
          cy={pad + r_ * cell + cell / 2}
          r={r}
          fill="#818cf8"
          filter="url(#glow)"
        />
      ))}
    </svg>
  );
}

export default function Dice({
  value = 1,
  isRolling = false,
  canRoll   = true,
  onRoll,
}) {
  const [displayValue, setDisplayValue] = useState(value);

  // Animate through random values while rolling
  useEffect(() => {
    if (!isRolling) {
      setDisplayValue(value);
      return;
    }
    const interval = setInterval(() => {
      setDisplayValue(Math.ceil(Math.random() * 6));
    }, 80);
    return () => clearInterval(interval);
  }, [isRolling, value]);

  return (
    <div className="flex flex-col items-center gap-3">
      {/* Die */}
      <motion.div
        className="relative cursor-pointer select-none"
        animate={isRolling ? { rotate: [0, 15, -15, 20, -20, 0], scale: [1, 1.1, 0.95, 1.08, 0.97, 1] } : {}}
        transition={isRolling ? { duration: 0.5, repeat: Infinity } : {}}
        whileHover={canRoll && !isRolling ? { scale: 1.08 } : {}}
        whileTap={canRoll && !isRolling ? { scale: 0.94 } : {}}
        onClick={canRoll && !isRolling ? onRoll : undefined}
        title={canRoll ? "Click to roll" : ""}
      >
        {/* Glow backdrop */}
        <motion.div
          className="absolute inset-0 rounded-2xl bg-indigo-500/30 blur-lg"
          animate={isRolling ? { opacity: [0.3, 0.8, 0.3] } : { opacity: 0.2 }}
          transition={isRolling ? { duration: 0.5, repeat: Infinity } : {}}
        />
        <AnimatePresence mode="popLayout">
          <motion.div
            key={displayValue}
            initial={{ rotateX: -90, opacity: 0 }}
            animate={{ rotateX: 0,   opacity: 1 }}
            exit={{    rotateX:  90, opacity: 0 }}
            transition={{ duration: 0.08 }}
          >
            <DieFace value={displayValue} size={80} />
          </motion.div>
        </AnimatePresence>
      </motion.div>

      {/* Roll button */}
      {canRoll && !isRolling && (
        <motion.button
          className="px-6 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold tracking-wide transition-colors shadow-lg shadow-indigo-900/50"
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          onClick={onRoll}
        >
          Roll Dice
        </motion.button>
      )}

      {isRolling && (
        <p className="text-indigo-400 text-sm font-medium animate-pulse">Rolling…</p>
      )}

      {!isRolling && value > 0 && !canRoll && (
        <p className="text-slate-400 text-xs">Rolled: <span className="text-white font-bold">{value}</span></p>
      )}
    </div>
  );
}
