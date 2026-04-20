// src/App.jsx
// ============================================================
// Root application component.
// Sets up React Router, global context providers, and theme.
// All routes are lazy-loaded so the initial bundle stays small.
// ============================================================

import React, { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider, useAuth } from "./store/AuthContext";
import { GameProvider } from "./store/GameContext";
import Navbar from "./components/UI/Navbar";
import LoadingScreen from "./components/UI/LoadingScreen";

// ── Lazy-loaded pages ─────────────────────────────────────────────────────
const Home        = lazy(() => import("./pages/Home/Home"));
const Game        = lazy(() => import("./pages/Game/Game"));
const Profile     = lazy(() => import("./pages/Profile/Profile"));
const Leaderboard = lazy(() => import("./pages/Leaderboard/Leaderboard"));
const Login       = lazy(() => import("./pages/Auth/Login"));
const Register    = lazy(() => import("./pages/Auth/Register"));
const Lobby       = lazy(() => import("./pages/Game/Lobby"));


// ── Protected route wrapper ───────────────────────────────────────────────
function PrivateRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  return user ? children : <Navigate to="/login" replace />;
}


// ── App shell ─────────────────────────────────────────────────────────────
function AppShell() {
  return (
    <div className="min-h-screen bg-gray-950 text-white font-sans">
      <Navbar />
      <Suspense fallback={<LoadingScreen />}>
        <Routes>
          {/* Public */}
          <Route path="/"         element={<Home />} />
          <Route path="/login"    element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Protected */}
          <Route path="/lobby"            element={<PrivateRoute><Lobby /></PrivateRoute>} />
          <Route path="/game/:roomId"     element={<PrivateRoute><Game /></PrivateRoute>} />
          <Route path="/profile/:userId?" element={<PrivateRoute><Profile /></PrivateRoute>} />
          <Route path="/leaderboard"      element={<PrivateRoute><Leaderboard /></PrivateRoute>} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>

      {/* Global toast notifications */}
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: "#1e293b",
            color:      "#f1f5f9",
            border:     "1px solid #334155",
          },
        }}
      />
    </div>
  );
}


// ── Root export ───────────────────────────────────────────────────────────
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <GameProvider>
          <AppShell />
        </GameProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
