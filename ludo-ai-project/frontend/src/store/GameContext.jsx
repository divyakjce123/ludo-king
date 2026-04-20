// src/store/GameContext.jsx
// ============================================================
// Global game state — current board, dice, turn, etc.
// Components import `useGame()` to read / dispatch actions.
// ============================================================

import React, { createContext, useContext, useReducer, useCallback } from "react";

const GameContext = createContext(null);

// ── Initial state ─────────────────────────────────────────────────────────
const initialState = {
  roomId:        null,
  gameMode:      null,    // "pvc" | "pvp" | "local"
  tokens:        null,    // 4 × 4 token array from API
  currentPlayer: 0,
  diceValue:     0,
  validMoves:    [],
  winner:        null,
  moveCount:     0,
  moveHistory:   [],
  aiExplanation: null,
  aiAnalytics:   null,
  isRolling:     false,   // animation flag
  isAiThinking:  false,
};

// ── Reducer ───────────────────────────────────────────────────────────────
function reducer(state, action) {
  switch (action.type) {
    case "GAME_STARTED":
      return { ...state, ...action.payload, winner: null };
    case "STATE_UPDATED":
      return { ...state, ...action.payload };
    case "DICE_ROLLING":
      return { ...state, isRolling: true };
    case "DICE_ROLLED":
      return { ...state, isRolling: false, diceValue: action.diceValue, validMoves: action.validMoves };
    case "AI_THINKING":
      return { ...state, isAiThinking: action.thinking };
    case "AI_RESULT":
      return { ...state, isAiThinking: false, aiExplanation: action.explanation, aiAnalytics: action.analytics };
    case "GAME_OVER":
      return { ...state, winner: action.winner };
    case "RESET":
      return initialState;
    default:
      return state;
  }
}

export function GameProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const applyServerState = useCallback((serverState) => {
    dispatch({
      type:    "STATE_UPDATED",
      payload: {
        tokens:        serverState.tokens,
        currentPlayer: serverState.current_player,
        diceValue:     serverState.dice_value,
        winner:        serverState.winner,
        moveCount:     serverState.move_count,
        moveHistory:   serverState.move_history || [],
      },
    });
    if (serverState.winner !== null && serverState.winner !== undefined) {
      dispatch({ type: "GAME_OVER", winner: serverState.winner });
    }
  }, []);

  return (
    <GameContext.Provider value={{ state, dispatch, applyServerState }}>
      {children}
    </GameContext.Provider>
  );
}

export const useGame = () => {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be used inside GameProvider");
  return ctx;
};
