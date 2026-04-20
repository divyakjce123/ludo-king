// src/services/api.js
// ============================================================
// Configured Axios instance.
// Automatically attaches the JWT Bearer token to every request.
// Redirects to /login on 401 responses.
// ============================================================

import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000/api";

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15_000,
});

// ── Request interceptor: attach token ──────────────────────────────────────
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ── Response interceptor: handle 401 ─────────────────────────────────────
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export default api;


// ── Game API helpers ──────────────────────────────────────────────────────

export const gameApi = {
  createGame: (gameMode, aiDifficulty) =>
    api.post("/game/create", { game_mode: gameMode, ai_difficulty: aiDifficulty }),

  getState: (roomId) =>
    api.get(`/game/${roomId}`),

  rollDice: (roomId) =>
    api.post(`/game/${roomId}/roll`),

  submitMove: (roomId, tokenIndex, newPosition) =>
    api.post(`/game/${roomId}/move`, { token_index: tokenIndex, new_position: newPosition }),

  getAiMove: (roomId) =>
    api.post(`/game/${roomId}/ai-move`),

  getHistory: () =>
    api.get("/game/history"),

  getReplay: (roomId) =>
    api.get(`/game/${roomId}/replay`),
};

export const leaderboardApi = {
  get: (page = 1, limit = 50) =>
    api.get("/leaderboard", { params: { page, limit } }),
};
