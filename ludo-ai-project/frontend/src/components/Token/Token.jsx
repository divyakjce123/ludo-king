// src/components/Token/Token.jsx
// ============================================================
// Animated Ludo token rendered inside the SVG canvas.
// Uses Framer Motion's `motion.g` to smoothly animate position
// changes as `x` and `y` props update.
// ============================================================

import React from "react";
import { motion } from "framer-motion";

const RADIUS = 12;

export default function Token({
  x, y,
  player, tokenIndex,
  color,
  isMovable,
  isHome,
  onClick,
}) {
  const { fill, text, light, dark } = color;

  return (
    <motion.g
      key={`token-${player}-${tokenIndex}`}
      // Animate position changes
      animate={{ x, y }}
      initial={false}
      transition={{ type: "spring", stiffness: 260, damping: 22 }}
      onClick={onClick}
      style={{ cursor: isMovable ? "pointer" : "default" }}
    >
      {/* Pulse ring when token is movable */}
      {isMovable && (
        <motion.circle
          r={RADIUS + 5}
          fill="none"
          stroke={light}
          strokeWidth={2}
          animate={{ r: [RADIUS + 4, RADIUS + 9, RADIUS + 4], opacity: [0.8, 0.2, 0.8] }}
          transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
        />
      )}

      {/* Shadow */}
      <circle r={RADIUS} cy={3} fill={dark} opacity={0.4} />

      {/* Main token body */}
      <motion.circle
        r={RADIUS}
        fill={fill}
        stroke={isMovable ? "#fff" : dark}
        strokeWidth={isMovable ? 2 : 1.5}
        animate={{ scale: isMovable ? [1, 1.1, 1] : 1 }}
        transition={isMovable ? { duration: 1, repeat: Infinity } : {}}
      />

      {/* Inner detail ring */}
      <circle r={RADIUS * 0.55} fill="none" stroke={text === "#fff" ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.2)"} strokeWidth={1} />

      {/* Token number */}
      <text
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={8}
        fontWeight="bold"
        fill={text}
        style={{ pointerEvents: "none", userSelect: "none" }}
      >
        {tokenIndex + 1}
      </text>

      {/* Crown for home tokens */}
      {isHome && (
        <text textAnchor="middle" dominantBaseline="central" y={-RADIUS - 6} fontSize={10}>
          ★
        </text>
      )}
    </motion.g>
  );
}
