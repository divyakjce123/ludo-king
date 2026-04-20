// src/pages/Game/Game.jsx
// ============================================================
// Main game controller. Ludo King-style rules:
//  • Auto-move when only ONE token can legally move
//  • Sound effects on every game event
//  • AI gets its own dice roll + auto-move
//  • Bonus turn on 6 or capture (handled by backend)
//  • Visual turn indicator + animated dice
// ============================================================

import React, { useEffect, useCallback, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";

import { useGame }   from "../../store/GameContext";
import { useAuth }   from "../../store/AuthContext";
import { useSocket } from "../../hooks/useSocket";
import { gameApi }   from "../../services/api";
import * as SFX      from "../../services/soundManager";

import LudoBoard from "../../components/Board/LudoBoard";
import Dice      from "../../components/Dice/Dice";
import Chat      from "../../components/Chat/Chat";

// Player config
const PLAYER = {
  0: { name:"Red",    emoji:"🔴", ring:"ring-red-500",    bg:"bg-red-950/60",    border:"border-red-800",    text:"text-red-400",    dot:"bg-red-500"    },
  1: { name:"Green",  emoji:"🟢", ring:"ring-green-500",  bg:"bg-green-950/60",  border:"border-green-800",  text:"text-green-400",  dot:"bg-green-500"  },
  2: { name:"Yellow", emoji:"🟡", ring:"ring-yellow-500", bg:"bg-yellow-950/60", border:"border-yellow-800", text:"text-yellow-400", dot:"bg-yellow-400" },
  3: { name:"Blue",   emoji:"🔵", ring:"ring-blue-500",   bg:"bg-blue-950/60",   border:"border-blue-800",   text:"text-blue-400",   dot:"bg-blue-500"   },
};

export default function Game() {
  const { roomId } = useParams();
  const navigate   = useNavigate();
  const { user }   = useAuth();
  const { state, dispatch, applyServerState } = useGame();

  const [hasRolled,  setHasRolled]  = useState(false);
  const [aiInfo,     setAiInfo]     = useState(null);
  const [showWin,    setShowWin]    = useState(false);
  const [lastDice,   setLastDice]   = useState(0);
  const aiRunning = useRef(false);

  // Unlock audio on first click
  const handleFirstClick = useCallback(() => SFX.unlockAudio(), []);

  // WS for pvp mode
  const { connected, lastMessage, sendMessage } = useSocket(
    state.gameMode === "pvp" ? roomId : null
  );

  // ── Load initial state ────────────────────────────────────────────────
  useEffect(() => {
    if (!roomId) return;
    gameApi.getState(roomId)
      .then(({ data }) => {
        dispatch({ type:"GAME_STARTED", payload:{ roomId, gameMode:data.game_mode } });
        applyServerState(data);
      })
      .catch(() => { toast.error("Room not found"); navigate("/lobby"); });
  }, [roomId]);

  // ── WS event handler ──────────────────────────────────────────────────
  useEffect(() => {
    if (!lastMessage) return;
    const { type } = lastMessage;

    if (lastMessage.state) applyServerState(lastMessage.state);

    if (type === "rolled") {
      dispatch({ type:"DICE_ROLLED", diceValue:lastMessage.dice_value, validMoves:lastMessage.valid_moves||[] });
      SFX.playDiceRoll();
      setHasRolled(true);
    }
    if (type === "move_applied") SFX.playTokenMove();
    if (type === "game_over") {
      SFX.playWin();
      setTimeout(() => setShowWin(true), 500);
    }
    if (type === "player_joined") toast(`${lastMessage.username} joined`);
    if (type === "player_left")   toast(`${lastMessage.username} left`);
    if (type === "error")         toast.error(lastMessage.detail);
  }, [lastMessage]);

  // ── Win detection ─────────────────────────────────────────────────────
  useEffect(() => {
    if (state.winner !== null && state.winner !== undefined) {
      SFX.playWin();
      setTimeout(() => setShowWin(true), 600);
    }
  }, [state.winner]);

  // ── Auto-move: if only 1 valid move after rolling, apply automatically ─
  const tryAutoMove = useCallback(async (validMoves, roomId, gameMode) => {
    if (!validMoves || validMoves.length !== 1) return false;
    // Only 1 legal move → auto-apply after a short visual delay
    await new Promise(r => setTimeout(r, 550));
    const [tokenIdx, newPos] = validMoves[0];

    if (gameMode === "pvp") {
      sendMessage("move", { token_index: tokenIdx, new_position: newPos });
      SFX.playTokenMove();
      setHasRolled(false);
      return true;
    }

    try {
      const { data } = await gameApi.submitMove(roomId, tokenIdx, newPos);
      applyServerState(data);
      SFX.playTokenMove();
      // Sound bonus: home or capture
      if (newPos === 62) SFX.playHome();
      setHasRolled(false);
      return true;
    } catch { return false; }
  }, [sendMessage]);

  // ── Roll dice ─────────────────────────────────────────────────────────
  const handleRoll = useCallback(async () => {
    if (hasRolled || state.isRolling || state.isAiThinking) return;

    SFX.unlockAudio();
    dispatch({ type:"DICE_ROLLING" });

    if (state.gameMode === "pvp") {
      sendMessage("roll");
      return;
    }

    try {
      const { data } = await gameApi.rollDice(roomId);
      SFX.playDiceRoll();
      setLastDice(data.dice_value);
      dispatch({ type:"DICE_ROLLED", diceValue:data.dice_value, validMoves:data.valid_moves });
      applyServerState(data.state);

      if (!data.valid_moves?.length) {
        toast("No valid moves — passing turn ⏩");
        setHasRolled(false);
        // In PvC, if it's now AI turn
        if (state.gameMode === "pvc" && data.state.current_player !== 0 && !data.state.winner) {
          setTimeout(() => runAiTurn(), 600);
        }
        return;
      }

      setHasRolled(true);

      // Auto-move if only 1 option (Ludo King rule)
      const autoMoved = await tryAutoMove(data.valid_moves, roomId, state.gameMode);

      if (!autoMoved && state.gameMode === "pvc" && data.state.current_player !== 0) {
        // AI's turn (bonus 6)
        setHasRolled(false);
        await runAiTurn();
      } else if (autoMoved && state.gameMode === "pvc") {
        // After auto-move check if it's now AI's turn
        const freshState = await gameApi.getState(roomId);
        applyServerState(freshState.data);
        if (freshState.data.current_player !== 0 && !freshState.data.winner) {
          setTimeout(() => runAiTurn(), 500);
        }
      }
    } catch (e) {
      console.error(e);
      toast.error("Failed to roll");
      dispatch({ type:"DICE_ROLLED", diceValue:1, validMoves:[] });
    }
  }, [hasRolled, state, roomId, tryAutoMove]);

  // ── Manual token click ────────────────────────────────────────────────
  const handleTokenClick = useCallback(async (tokenIdx, newPos) => {
    if (!hasRolled) { toast("Roll the dice first! 🎲"); return; }
    SFX.unlockAudio();

    if (state.gameMode === "pvp") {
      sendMessage("move", { token_index: tokenIdx, new_position: newPos });
      SFX.playTokenMove();
      setHasRolled(false);
      return;
    }

    try {
      const { data } = await gameApi.submitMove(roomId, tokenIdx, newPos);
      applyServerState(data);
      SFX.playTokenMove();
      if (newPos === 62) SFX.playHome();
      setHasRolled(false);

      // PvC: check if AI needs to go
      if (!data.winner && data.current_player !== 0) {
        setTimeout(() => runAiTurn(), 700);
      }
    } catch (e) {
      toast.error(e.response?.data?.detail || "Invalid move");
    }
  }, [hasRolled, state.gameMode, roomId]);

  // ── AI turn (roll → think → move, with recursion for bonus turns) ─────
  const runAiTurn = useCallback(async () => {
    if (aiRunning.current) return;
    aiRunning.current = true;
    dispatch({ type:"AI_THINKING", thinking:true });

    try {
      // Roll for AI
      const rollRes = await gameApi.rollDice(roomId);
      SFX.playDiceRoll();
      applyServerState(rollRes.data.state);
      dispatch({ type:"DICE_ROLLED", diceValue:rollRes.data.dice_value, validMoves:rollRes.data.valid_moves||[] });

      await new Promise(r => setTimeout(r, 700)); // dramatic AI pause

      if (!rollRes.data.valid_moves?.length) {
        dispatch({ type:"AI_THINKING", thinking:false });
        aiRunning.current = false;
        return;
      }

      // AI picks its move
      const aiRes = await gameApi.getAiMove(roomId);
      if (aiRes.data.state) applyServerState(aiRes.data.state);
      SFX.playTokenMove();
      if (aiRes.data.move?.new_position === 62) SFX.playHome();

      setAiInfo({ explanation: aiRes.data.explanation, analytics: aiRes.data.analytics });
      dispatch({ type:"AI_RESULT", explanation:aiRes.data.explanation, analytics:aiRes.data.analytics });
      dispatch({ type:"AI_THINKING", thinking:false });
      aiRunning.current = false;

      // Recursive: if AI gets another turn (bonus 6 or capture)
      if (aiRes.data.state && aiRes.data.state.current_player !== 0 && !aiRes.data.state.winner) {
        await new Promise(r => setTimeout(r, 800));
        await runAiTurn();
      }
    } catch (e) {
      console.error(e);
      dispatch({ type:"AI_THINKING", thinking:false });
      aiRunning.current = false;
    }
  }, [roomId]);

  // ── Loading ───────────────────────────────────────────────────────────
  if (!state.tokens) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center" onClick={handleFirstClick}>
        <motion.div className="text-center">
          <motion.div className="text-6xl mb-4"
            animate={{ rotate:360 }} transition={{ duration:1.5, repeat:Infinity, ease:"linear" }}>
            🎲
          </motion.div>
          <p className="text-slate-400 text-sm animate-pulse">Loading game…</p>
        </motion.div>
      </div>
    );
  }

  const cp      = state.currentPlayer;
  const isHuman = state.gameMode !== "pvc" || cp === 0;
  const canRoll  = isHuman && !hasRolled && !state.winner && !state.isAiThinking && !state.isRolling;

  return (
    <div className="min-h-screen bg-slate-950 pt-16" onClick={handleFirstClick}>
      <div className="max-w-[1200px] mx-auto px-4 py-5">

        {/* ── Topbar ── */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate("/")}
              className="text-slate-500 hover:text-white transition-colors text-sm px-3 py-1.5 rounded-lg hover:bg-slate-800">
              ← Home
            </button>
            <span className="text-slate-600 text-xs font-mono">{roomId?.slice(0,8)}</span>
            {state.gameMode === "pvc" && (
              <span className="px-2.5 py-1 rounded-full text-xs bg-purple-900/50 text-purple-300 border border-purple-800">🤖 vs AI</span>
            )}
            {state.gameMode === "pvp" && (
              <span className={`px-2.5 py-1 rounded-full text-xs border ${connected
                ? "bg-green-900/40 text-green-300 border-green-800"
                : "bg-red-900/40 text-red-300 border-red-800 animate-pulse"}`}>
                {connected ? "● Online" : "Reconnecting…"}
              </span>
            )}
          </div>
          {state.gameMode === "pvp" && <Chat sendMessage={sendMessage} lastMessage={lastMessage}/>}
        </div>

        {/* ── TURN BANNER ── */}
        <motion.div key={cp} initial={{ opacity:0, y:-10 }} animate={{ opacity:1, y:0 }}
          className={`flex items-center justify-center gap-3 mb-4 py-2.5 px-6 rounded-2xl border
            ${PLAYER[cp].bg} ${PLAYER[cp].border} border mx-auto w-fit`}>
          <span className="text-2xl">{PLAYER[cp].emoji}</span>
          <span className={`font-bold text-base ${PLAYER[cp].text}`}>
            {PLAYER[cp].name}'s Turn
          </span>
          {state.isAiThinking && (
            <motion.span className="text-slate-400 text-sm"
              animate={{ opacity:[1,0.3,1] }} transition={{ duration:0.7, repeat:Infinity }}>
              🤖 thinking…
            </motion.span>
          )}
        </motion.div>

        {/* ── MAIN LAYOUT ── */}
        <div className="flex flex-col xl:flex-row gap-5 items-start">

          {/* ═══ BOARD (left/centre) ═══ */}
          <div className="flex-1 flex flex-col items-center gap-3 min-w-0">
            <LudoBoard
              tokens={state.tokens}
              validMoves={hasRolled ? (state.validMoves||[]) : []}
              currentPlayer={cp}
              onTokenClick={handleTokenClick}
            />
            {hasRolled && (state.validMoves?.length??0) > 1 && (
              <motion.p initial={{ opacity:0 }} animate={{ opacity:1 }}
                className="text-slate-400 text-sm text-center">
                👆 Tap a <span className="text-white font-semibold">glowing token</span> to move
              </motion.p>
            )}
            {hasRolled && (state.validMoves?.length??0) === 1 && (
              <motion.p initial={{ opacity:0 }} animate={{ opacity:1 }}
                className="text-green-400 text-sm text-center animate-pulse">
                ⚡ Auto-moving only available token…
              </motion.p>
            )}
          </div>

          {/* ═══ SIDE PANEL (right) ═══ */}
          <div className="xl:w-[300px] w-full flex flex-col gap-3">

            {/* 2×2 player grid */}
            <div className="grid grid-cols-2 gap-2">
              {[0,1,2,3].map(p => (
                <PlayerCard key={p} p={p}
                  tokens={state.tokens[p]}
                  isActive={cp===p}
                  isAi={state.gameMode==="pvc" && p!==0}
                />
              ))}
            </div>

            {/* Dice section */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col items-center gap-3">
              <Dice
                value={state.diceValue}
                isRolling={state.isRolling}
                canRoll={canRoll}
                onRoll={handleRoll}
              />
              {!canRoll && !state.isRolling && !state.isAiThinking && !hasRolled && !state.winner && (
                <p className="text-slate-600 text-xs text-center">
                  {state.gameMode==="pvc" && cp!==0 ? "AI is playing…" : "Waiting…"}
                </p>
              )}
            </div>

            {/* Dice value badge */}
            {state.diceValue > 0 && (
              <div className="flex items-center justify-between bg-slate-900/80 border border-slate-800 rounded-xl px-4 py-2.5">
                <span className="text-slate-400 text-xs">Last roll</span>
                <div className="flex items-center gap-2">
                  <span className="text-white font-bold text-lg">{state.diceValue}</span>
                  {state.diceValue === 6 && <span className="text-yellow-400 text-xs font-semibold">Bonus turn!</span>}
                </div>
              </div>
            )}

            {/* AI explainer */}
            <AnimatePresence mode="wait">
              {state.gameMode==="pvc" && aiInfo && (
                <motion.div key="ai-box"
                  initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }}
                  className="bg-slate-900 border border-purple-900/50 rounded-2xl p-4"
                >
                  <p className="text-xs font-semibold text-purple-400 mb-2">🤖 AI Reasoning</p>
                  <p className="text-slate-300 text-xs leading-relaxed">{aiInfo.explanation}</p>
                  {aiInfo.analytics && (
                    <div className="mt-3 grid grid-cols-3 gap-1.5">
                      {[
                        { label:"Nodes",  val:aiInfo.analytics.nodes_visited?.toLocaleString() },
                        { label:"Pruned", val:aiInfo.analytics.prune_count?.toLocaleString()  },
                        { label:"ms",     val:aiInfo.analytics.time_ms                        },
                      ].map(({label,val}) => (
                        <div key={label} className="bg-slate-800 rounded-lg py-1.5 text-center">
                          <p className="text-white text-xs font-bold">{val??"—"}</p>
                          <p className="text-slate-500 text-[10px]">{label}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Move log */}
            <MoveLog history={state.moveHistory}/>
          </div>
        </div>
      </div>

      {/* ══ WIN MODAL ══ */}
      <AnimatePresence>
        {showWin && state.winner !== null && state.winner !== undefined && (
          <WinModal winner={state.winner}
            onRematch={() => { setShowWin(false); navigate("/lobby"); }}
            onHome={() => { setShowWin(false); navigate("/"); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Player status card ─────────────────────────────────────────────────────
function PlayerCard({ p, tokens=[], isActive, isAi }) {
  const { bg, border, ring, text, dot, name, emoji } = PLAYER[p];
  const home = tokens.filter(t => t.pos===62).length;
  const yard = tokens.filter(t => t.pos===-1).length;
  const live = 4 - home - yard;

  return (
    <motion.div animate={{ scale:isActive?1.04:1 }}
      className={`rounded-xl p-3 border transition-all ${bg} ${isActive ? `${ring} ring-2` : border}`}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <span className="text-base">{emoji}</span>
          <span className={`text-xs font-bold ${text}`}>{name}</span>
        </div>
        {isAi    && <span className="text-[9px] bg-purple-900/60 text-purple-300 px-1.5 py-0.5 rounded-full">AI</span>}
        {isActive && <span className="text-[9px] bg-white/15 text-white px-1.5 py-0.5 rounded-full animate-pulse">▶</span>}
      </div>
      {/* 4 token indicator dots */}
      <div className="flex gap-1 mb-2">
        {tokens.map((t,i) => (
          <div key={i} className={`w-4 h-4 rounded-full border-2 flex items-center justify-center text-[8px]
            ${t.pos===62 ? `${dot} border-transparent text-white` :
              t.pos===-1 ? "bg-slate-800 border-slate-600 text-slate-600" :
              `bg-slate-900 border-current ${text.replace("text-","border-").replace("-400","")}`}`}>
            {t.pos===62 && "★"}
          </div>
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-slate-400">
        <span title="At home">🏆{home}</span>
        <span title="On track">🏃{live}</span>
        <span title="In yard">⏳{yard}</span>
      </div>
      <div className="mt-2 h-1.5 bg-slate-800 rounded-full overflow-hidden">
        <motion.div className={`h-full rounded-full ${dot}`}
          animate={{ width:`${(home/4)*100}%` }}
          transition={{ type:"spring", stiffness:80 }}/>
      </div>
    </motion.div>
  );
}

// ── Move log ───────────────────────────────────────────────────────────────
const BADGE = ["bg-red-900/60 text-red-300","bg-green-900/60 text-green-300",
               "bg-yellow-900/60 text-yellow-300","bg-blue-900/60 text-blue-300"];
const LABEL = ["R","G","Y","B"];

function MoveLog({ history=[] }) {
  const recent = [...history].reverse().slice(0,8);
  if (!recent.length) return null;
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
      <p className="text-slate-500 text-[11px] font-semibold uppercase tracking-wider mb-3">Move log</p>
      <div className="space-y-1.5 max-h-44 overflow-y-auto">
        {recent.map((m,i) => (
          <div key={i} className="flex items-center gap-2 text-[11px]">
            <span className={`shrink-0 w-4 h-4 flex items-center justify-center rounded text-[9px] font-bold ${BADGE[m.player]}`}>
              {LABEL[m.player]}
            </span>
            <span className="text-slate-400">T{m.token+1}</span>
            <span className="text-slate-600">→</span>
            <span className={`font-medium ${m.to===62?"text-yellow-400":m.to===-1?"text-red-400":"text-slate-200"}`}>
              {m.to===62?"🏆 Home!":m.to===-1?"Yard":`sq.${m.to}`}
            </span>
            <span className="text-slate-600 ml-auto shrink-0">[{m.dice}]</span>
            {m.captured && <span className="text-orange-400 shrink-0">⚔</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Win modal ──────────────────────────────────────────────────────────────
function WinModal({ winner, onRematch, onHome }) {
  const { name, emoji, bg, border, text } = PLAYER[winner];
  return (
    <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
      className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center z-50 px-4">
      <motion.div
        initial={{ scale:0.7, y:50 }} animate={{ scale:1, y:0 }}
        exit={{ scale:0.7, y:50 }}
        transition={{ type:"spring", stiffness:300, damping:25 }}
        className={`${bg} border-2 ${border} rounded-3xl p-10 max-w-sm w-full text-center shadow-2xl`}>
        <motion.div className="text-8xl mb-4"
          animate={{ scale:[1,1.15,1], rotate:[0,5,-5,0] }}
          transition={{ duration:0.6, repeat:3 }}>
          {emoji}
        </motion.div>
        <h2 className={`text-4xl font-extrabold mb-2 ${text}`}>{name} Wins!</h2>
        <p className="text-slate-300 text-sm mb-8">All 4 tokens reached home 🎉</p>
        <div className="flex gap-3">
          <button onClick={onRematch}
            className="flex-1 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition-colors shadow-lg">
            Play again
          </button>
          <button onClick={onHome}
            className="flex-1 py-3.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold transition-colors">
            Home
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}