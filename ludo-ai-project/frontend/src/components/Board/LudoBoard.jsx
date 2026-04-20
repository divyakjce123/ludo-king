// src/components/Board/LudoBoard.jsx
// ============================================================
// Pixel-perfect 15×15 Ludo board matching Ludo King style.
//
// TRACK (52 cells, going clockwise):
//   Side 1 (RED  enters): [6,1]→[6,6]→[5,6]→[0,6]→[0,7]          (pos 0–12)
//   Side 2 (GREEN enters): [0,8]→[5,8]→[6,8]→[6,13]→[7,13]        (pos 13–25)
//   Side 3 (YELLOW enters): [8,13]→[8,8]→[9,8]→[14,8]→[14,7]      (pos 26–38)
//   Side 4 (BLUE  enters): [14,6]→[9,6]→[8,6]→[8,1]→[7,0]         (pos 39–51)
//
// YARD POSITIONS (corners, 6×6 each):
//   RED    → top-left    rows 0-5  cols 0-5
//   GREEN  → top-right   rows 0-5  cols 9-14
//   YELLOW → bottom-right rows 9-14 cols 9-14
//   BLUE   → bottom-left  rows 9-14 cols 0-5
//
// HOME COLUMNS (6 cells each, toward centre [7,7]):
//   RED    → row 7 cols 1-6 (going right)
//   GREEN  → col 7 rows 1-6 (going down)
//   YELLOW → row 7 cols 8-13 (going left, index 0=col8)
//   BLUE   → col 7 rows 8-13 (going up,  index 0=row13)
// ============================================================

import React, { useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";

const CELL = 44;         // pixels per cell
const N    = 15;         // 15×15 grid
const SIZE = CELL * N;   // 660px

// ── Colour palette – Ludo King style ─────────────────────────────────────
const PC = {
  0: { name:"Green",  bg:"#16a34a", light:"#86efac", mid:"#22c55e", dark:"#14532d", text:"#fff" },
  1: { name:"Yellow", bg:"#d97706", light:"#fde68a", mid:"#f59e0b", dark:"#92400e", text:"#000" },
  2: { name:"Blue",   bg:"#2563eb", light:"#93c5fd", mid:"#3b82f6", dark:"#1e3a8a", text:"#fff" },
  3: { name:"Red",    bg:"#e11d48", light:"#fda4af", mid:"#f43f5e", dark:"#9f1239", text:"#fff" },
};
// ── 52-cell main track [row, col] ─────────────────────────────────────────
const TRACK = [
  // GREEN start → top middle going DOWN
  [0,7],[1,7],[2,7],[3,7],[4,7],[5,7],
  [6,7],[6,8],[6,9],[6,10],[6,11],[6,12],[6,13],

  // RIGHT side
  [7,13],[8,13],
  [8,12],[8,11],[8,10],[8,9],[8,8],
  [9,8],[10,8],[11,8],[12,8],[13,8],[14,8],

  // BOTTOM
  [14,7],[13,7],[12,7],[11,7],[10,7],[9,7],
  [8,7],[8,6],[8,5],[8,4],[8,3],[8,2],[8,1],

  // LEFT side
  [7,1],[6,1],
  [6,2],[6,3],[6,4],[6,5],[6,6],
  [5,6],[4,6],[3,6],[2,6],[1,6],[0,6],
];

// Safe squares (purple star, no capture)
// Based on traditional Ludo reference image:
// RED section: pos 1 (first outside yard), pos 10 (on vertical before corner)
// GREEN section: pos 14 (in green column), pos 22 (on horizontal right)
// YELLOW section: pos 27 (on horizontal right), pos 35 (on vertical right)
// BLUE section: pos 40 (in blue column), pos 48 (on vertical left)
const SAFE = new Set([
  0,   // green start
  8,
  13,  // yellow start
  21,
  26,  // blue start
  34,
  39,  // red start
  47
]);

// Player start squares on track
const P_START = {
  0: 0,   // GREEN (top)
  1: 13,  // YELLOW (right)
  2: 26,  // BLUE (bottom)
  3: 39   // RED (left)
};

// Home column visual cells [row,col], index 0 = closest to track entry
const HOME_COL = {
  0: [[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]],   // RED   → row 7 left→right
  1: [[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]],    // GREEN → col 7 top→bottom
  2: [[7,12],[7,11],[7,10],[7,9],[7,8],[7,7]],  // YELLOW→ row 7 right→left toward centre
  3: [[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]], // BLUE  → col 7 bottom→top
};

// Yard inner token slots
const YARD_SLOTS = {
  0: [[2,2],[2,3],[3,2],[3,3]],         // RED    top-left
  1: [[2,11],[2,12],[3,11],[3,12]],     // GREEN  top-right
  2: [[11,11],[11,12],[12,11],[12,12]], // YELLOW bottom-right
  3: [[11,2],[11,3],[12,2],[12,3]],     // BLUE   bottom-left
};

// Yard quadrant corners [startRow, startCol]
const YARD_ORIGIN = { 0:[0,0], 1:[0,9], 2:[9,9], 3:[9,0] };

// Centre cell
const CENTRE = [7, 7];

// ── Helpers ───────────────────────────────────────────────────────────────
const px = (col) => col * CELL;
const py = (row) => row * CELL;
const cx = (col) => col * CELL + CELL / 2;
const cy = (row) => row * CELL + CELL / 2;

// Build fast lookup sets
const TRACK_SET = new Set(TRACK.map(([r,c]) => `${r},${c}`));
const HOME_SET  = {};
[0,1,2,3].forEach(p => {
  HOME_COL[p].forEach(([r,c], idx) => {
    HOME_SET[`${r},${c}`] = { player: p, idx };
  });
});

function isYard(r, c) {
  if (r<=5 && c<=5)   return 0; // RED
  if (r<=5 && c>=9)   return 1; // GREEN
  if (r>=9 && c>=9)   return 2; // YELLOW
  if (r>=9 && c<=5)   return 3; // BLUE
  return -1;
}

// ── Token visual position ─────────────────────────────────────────────────
function tokenPos(player, token, tokenIdx) {
  if (token.pos === 62) {
    // Cluster 4 tokens around centre
    const off = [[-8,-8],[8,-8],[-8,8],[8,8]][tokenIdx] || [0,0];
    return { x: cx(CENTRE[1]) + off[1], y: cy(CENTRE[0]) + off[0] };
  }
  if (token.pos === -1) {
    const [r,c] = YARD_SLOTS[player][tokenIdx] || [1,1];
    return { x: cx(c), y: cy(r) };
  }
  if (token.pos >= 56 && token.pos <= 61) {
    const [r,c] = HOME_COL[player][token.pos - 56] || [7,7];
    return { x: cx(c), y: cy(r) };
  }
  const cell = TRACK[token.pos % 52];
  return cell ? { x: cx(cell[1]), y: cy(cell[0]) } : { x: cx(7), y: cy(7) };
}

// ── Main component ─────────────────────────────────────────────────────────
export default function LudoBoard({ tokens, validMoves=[], onTokenClick, currentPlayer }) {
  const movableTokens = useMemo(() => {
    if (!tokens || !validMoves) return new Map();
    const map = new Map();
    validMoves.forEach(([ti, newPos]) => {
      map.set(ti, newPos);
    });
    return map;
  }, [validMoves, tokens]);

  // ── Draw board background cells ──────────────────────────────────────────
  function drawBoardCells() {
    const cells = [];
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const key  = `${r},${c}`;
        const x    = px(c), y = py(r), s = CELL - 1;

        // Centre
        if (r === 7 && c === 7) continue; // drawn separately

        // Yard cells
        const yp = isYard(r, c);
        if (yp !== -1) {
          cells.push(
            <rect key={key} x={x} y={y} width={CELL} height={CELL}
              fill={PC[yp].bg} />
          );
          continue;
        }

        // Home column cells
        const hc = HOME_SET[key];
        if (hc !== undefined) {
          const isFinal = hc.idx === 5; // closest to centre
          cells.push(
            <rect key={key} x={x+1} y={y+1} width={s} height={s}
              fill={isFinal ? PC[hc.player].mid : PC[hc.player].light}
              rx={2} opacity={0.9} />
          );
          continue;
        }

        // Track cells
        if (TRACK_SET.has(key)) {
          const key = `${r},${c}`;
          const tIdx = TRACK.findIndex(([tr,tc]) => `${tr},${tc}` === key);
          const isSafe = tIdx !== -1 && SAFE.has(tIdx % 52);
          const isStart = tIdx !== -1 && Object.values(P_START).includes(tIdx);
          const startPlayer = Object.entries(P_START).find(([p,s]) => s === tIdx)?.[0];
  

          cells.push(
            <g key={key}>
              <rect x={x+1} y={y+1} width={s} height={s}
                fill={isSafe ? "#f5f0ff" : "#ffffff"}
                stroke={isSafe ? "#a855f7" : "#d1d5db"}
                strokeWidth={isSafe ? 1 : 0.5}
                rx={2} />
              {isSafe && (
                <text x={cx(c)} y={cy(r)+1} textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={CELL*0.44} fill="#a855f7" opacity={0.85}>★</text>
              )}
              {isStart && !isSafe && (
                // Coloured arrow triangle pointing in direction of movement
                <text x={cx(c)} y={cy(r)+1} textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={CELL*0.38}
                  fill={PC[Number(startPlayer)].mid}
                  opacity={0.7}>
                  {["▶","▼","◀","▲"][Number(startPlayer)]}
                </text>
              )}
            </g>
          );
          continue;
        }

        // Corner gap cells — render as white (prevents visual gaps)
        // These are [6,0],[6,14],[8,0],[8,14] and similar boundary cells
        cells.push(
          <rect key={key} x={x} y={y} width={CELL} height={CELL}
            fill="#ffffff" />
        );
      }
    }
    return cells;
  }

  // ── Draw yard decorations (inner circles + token slots) ─────────────────
  function drawYards() {
    return [0,1,2,3].map(p => {
      const [sr,sc] = YARD_ORIGIN[p];
      const { bg, dark, light } = PC[p];
      const W = CELL*6, H = CELL*6;
      const ox = sc*CELL, oy = sr*CELL;
      return (
        <g key={`yard-${p}`}>
          {/* Inner white housing circle */}
          <circle
            cx={ox + W/2} cy={oy + H/2}
            r={W * 0.38}
            fill="white" opacity={0.22}
          />
          <circle
            cx={ox + W/2} cy={oy + H/2}
            r={W * 0.38}
            fill="none" stroke={dark} strokeWidth={2} opacity={0.4}
          />
          {/* Yard border */}
          <rect x={ox+1} y={oy+1} width={W-2} height={H-2}
            fill="none" stroke={dark} strokeWidth={2} rx={6} opacity={0.5}/>
          {/* 4 token slot circles */}
          {YARD_SLOTS[p].map(([r,c], i) => (
            <g key={i}>
              <circle cx={cx(c)} cy={cy(r)} r={CELL*0.36}
                fill="white" opacity={0.3} />
              <circle cx={cx(c)} cy={cy(r)} r={CELL*0.33}
                fill="none" stroke={light} strokeWidth={2} opacity={0.8} />
            </g>
          ))}
        </g>
      );
    });
  }

  // ── Home column direction arrow overlays ─────────────────────────────────
  function drawHomeArrows() {
    // Semi-transparent triangle arrows pointing toward centre from each side
    const triangles = [
      // RED: row 7 left side → point right
      `${cx(0)},${cy(7)-CELL/2+2} ${cx(6)+CELL/2},${cy(7)} ${cx(0)},${cy(7)+CELL/2-2}`,
      // GREEN: col 7 top → point down
      `${cx(7)-CELL/2+2},${cy(0)} ${cx(7)},${cy(6)+CELL/2} ${cx(7)+CELL/2-2},${cy(0)}`,
      // YELLOW: row 7 right side → point left
      `${cx(14)},${cy(7)-CELL/2+2} ${cx(8)-CELL/2},${cy(7)} ${cx(14)},${cy(7)+CELL/2-2}`,
      // BLUE: col 7 bottom → point up
      `${cx(7)-CELL/2+2},${cy(14)} ${cx(7)},${cy(8)-CELL/2} ${cx(7)+CELL/2-2},${cy(14)}`,
    ];
    return triangles.map((pts, p) => (
      <polygon key={`arrow-${p}`} points={pts}
        fill={PC[p].mid} opacity={0.2} />
    ));
  }

  // ── Centre finishing area ─────────────────────────────────────────────────
  function drawCentre() {
    const x = CENTRE[1]*CELL, y = CENTRE[0]*CELL, S = CELL;
    const mx = x+S/2, my = y+S/2;
    return (
      <g>
        {/* 4 coloured triangles */}
        <polygon points={`${x},${y} ${x+S},${y} ${mx},${my}`}             fill={PC[1].mid} opacity={0.9}/>
        <polygon points={`${x+S},${y} ${x+S},${y+S} ${mx},${my}`}         fill={PC[2].mid} opacity={0.9}/>
        <polygon points={`${x+S},${y+S} ${x},${y+S} ${mx},${my}`}         fill={PC[3].mid} opacity={0.9}/>
        <polygon points={`${x},${y+S} ${x},${y} ${mx},${my}`}             fill={PC[0].mid} opacity={0.9}/>
        {/* Centre star circle */}
        <circle cx={mx} cy={my} r={S*0.3} fill="white" opacity={0.95}/>
        <text x={mx} y={my+1} textAnchor="middle" dominantBaseline="central"
          fontSize={S*0.38} fill="#f59e0b">★</text>
      </g>
    );
  }

  // ── Grid lines ───────────────────────────────────────────────────────────
  function drawGrid() {
    const lines = [];
    for (let i = 0; i <= N; i++) {
      lines.push(
        <line key={`v${i}`} x1={i*CELL} y1={0} x2={i*CELL} y2={SIZE}
          stroke="#9ca3af" strokeWidth={0.4} opacity={0.5}/>,
        <line key={`h${i}`} x1={0} y1={i*CELL} x2={SIZE} y2={i*CELL}
          stroke="#9ca3af" strokeWidth={0.4} opacity={0.5}/>
      );
    }
    return lines;
  }

  // ── Render tokens ─────────────────────────────────────────────────────────
  function renderTokens() {
    if (!tokens) return null;

    // Count stacked tokens per pixel position
    const posCount = {};
    tokens.forEach((pt, p) => pt.forEach((t,ti) => {
      const pos = tokenPos(p, t, ti);
      const k = `${Math.round(pos.x)}-${Math.round(pos.y)}`;
      posCount[k] = (posCount[k]||0)+1;
    }));
    const posIdx = {};

    return tokens.flatMap((pt, p) =>
      pt.map((token, ti) => {
        const base = tokenPos(p, token, ti);
        const k    = `${Math.round(base.x)}-${Math.round(base.y)}`;
        const idx  = posIdx[k] || 0;
        posIdx[k]  = idx + 1;
        const cnt  = posCount[k] || 1;

        // Spread stacked tokens in a 2×2 grid
        const spr  = cnt > 1 ? CELL*0.2 : 0;
        const dxs  = [-1,1,-1,1], dys = [-1,-1,1,1];
        const tx   = base.x + (dxs[idx]||0)*spr;
        const ty   = base.y + (dys[idx]||0)*spr;

        const { mid, light, dark, text: tf } = PC[p];
        const canMove  = p === currentPlayer && movableTokens.has(ti);
        const R = CELL * 0.3;

        return (
          <motion.g
            key={`p${p}-t${ti}`}
            animate={{ x: tx, y: ty }}
            initial={false}
            transition={{ type:"spring", stiffness:300, damping:26 }}
            onClick={() => canMove && onTokenClick(ti, movableTokens.get(ti))}
            style={{ cursor: canMove ? "pointer" : "default" }}
          >
            {/* Pulse glow when movable */}
            {canMove && (
              <motion.circle r={R+5} fill="none" stroke="white" strokeWidth={2.5}
                animate={{ r:[R+4,R+8,R+4], opacity:[1,0.15,1] }}
                transition={{ duration:1, repeat:Infinity, ease:"easeInOut" }}
              />
            )}
            {/* Drop shadow */}
            <circle r={R} cy={2.5} fill={dark} opacity={0.3}/>
            {/* Main body */}
            <motion.circle r={R}
              fill={mid}
              stroke={canMove ? "#ffffff" : dark}
              strokeWidth={canMove ? 2.5 : 1.5}
              animate={canMove ? { scale:[1,1.1,1] } : { scale:1 }}
              transition={canMove ? { duration:0.8, repeat:Infinity } : {}}
            />
            {/* Inner ring detail */}
            <circle r={R*0.55} fill="none"
              stroke={tf==="#fff"?"rgba(255,255,255,0.45)":"rgba(0,0,0,0.18)"}
              strokeWidth={1}/>
            {/* Number label */}
            <text textAnchor="middle" dominantBaseline="central"
              fontSize={R*0.7} fontWeight="700" fill={tf}
              style={{ pointerEvents:"none", userSelect:"none" }}>
              {ti+1}
            </text>
            {/* Crown for finished tokens */}
            {token.pos === 62 && (
              <text textAnchor="middle" y={-(R+4)}
                fontSize={R*0.8} dominantBaseline="central">👑</text>
            )}
          </motion.g>
        );
      })
    );
  }

  return (
    <div className="relative w-full max-w-[660px] mx-auto select-none">
      {/* Board glow */}
      <div className="absolute -inset-2 rounded-2xl bg-gradient-to-br from-indigo-500/15 to-purple-500/15 blur-xl -z-10"/>

      <svg viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="w-full rounded-xl"
        style={{ background:"#ffffff", border:"3px solid #e2e8f0",
                 boxShadow:"0 20px 60px rgba(0,0,0,0.3)" }}
      >
        {/* Board cells */}
        {drawBoardCells()}
        {/* Yard decorations */}
        {drawYards()}
        {/* Home column arrow overlays */}
        {drawHomeArrows()}
        {/* Grid lines */}
        {drawGrid()}
        {/* Centre */}
        {drawCentre()}
        {/* Outer border */}
        <rect width={SIZE} height={SIZE} fill="none"
          stroke="#4b5563" strokeWidth={2} rx={8}/>
        {/* Tokens */}
        <AnimatePresence>
          {renderTokens()}
        </AnimatePresence>
      </svg>
    </div>
  );
}