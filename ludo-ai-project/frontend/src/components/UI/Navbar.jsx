// src/components/UI/Navbar.jsx

import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "../../store/AuthContext";

const NAV_LINKS = [
  { to: "/",            label: "Home"        },
  { to: "/lobby",       label: "Play"        },
  { to: "/leaderboard", label: "Leaderboard" },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate         = useNavigate();
  const location         = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => { logout(); navigate("/"); };

  const isActive = (to) =>
    to === "/" ? location.pathname === "/" : location.pathname.startsWith(to);

  return (
    <nav className="fixed top-0 left-0 right-0 z-40 bg-gray-950/80 backdrop-blur-lg border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 font-extrabold text-white text-lg">
          <span className="text-2xl">🎲</span>
          <span>Ludo <span className="text-indigo-400">AI</span></span>
        </Link>

        {/* Desktop nav */}
        <div className="hidden md:flex items-center gap-1">
          {NAV_LINKS.map(l => (
            <Link
              key={l.to}
              to={l.to}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                isActive(l.to)
                  ? "bg-slate-800 text-white"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/60"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </div>

        {/* Auth area */}
        <div className="flex items-center gap-3">
          {user ? (
            <>
              <Link
                to={`/profile/${user.id}`}
                className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl hover:bg-slate-800 transition-colors"
              >
                <div className="w-7 h-7 rounded-full bg-indigo-600 flex items-center justify-center text-white text-xs font-bold">
                  {user.username[0].toUpperCase()}
                </div>
                <span className="text-slate-300 text-sm">{user.username}</span>
              </Link>
              <button
                onClick={handleLogout}
                className="text-slate-500 hover:text-white text-sm transition-colors hidden md:block"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link to="/login"    className="text-slate-400 hover:text-white text-sm px-3 py-2 transition-colors hidden md:block">Sign in</Link>
              <Link to="/register" className="bg-indigo-600 hover:bg-indigo-500 text-white text-sm px-4 py-2 rounded-xl font-semibold transition-colors hidden md:block">
                Register
              </Link>
            </>
          )}

          {/* Mobile burger */}
          <button
            className="md:hidden w-9 h-9 flex flex-col justify-center items-center gap-1.5"
            onClick={() => setMenuOpen(v => !v)}
          >
            <span className={`w-5 h-0.5 bg-slate-400 transition-transform ${menuOpen ? "rotate-45 translate-y-2" : ""}`}/>
            <span className={`w-5 h-0.5 bg-slate-400 transition-opacity ${menuOpen ? "opacity-0" : ""}`}/>
            <span className={`w-5 h-0.5 bg-slate-400 transition-transform ${menuOpen ? "-rotate-45 -translate-y-2" : ""}`}/>
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{    opacity: 0, height: 0 }}
            className="md:hidden border-t border-slate-800 bg-gray-950 overflow-hidden"
          >
            <div className="px-4 py-4 space-y-1">
              {NAV_LINKS.map(l => (
                <Link
                  key={l.to}
                  to={l.to}
                  onClick={() => setMenuOpen(false)}
                  className="block px-4 py-3 rounded-xl text-sm text-slate-300 hover:bg-slate-800 transition-colors"
                >
                  {l.label}
                </Link>
              ))}
              {user ? (
                <button
                  onClick={() => { handleLogout(); setMenuOpen(false); }}
                  className="w-full text-left px-4 py-3 rounded-xl text-sm text-red-400 hover:bg-slate-800 transition-colors"
                >
                  Sign out
                </button>
              ) : (
                <>
                  <Link to="/login"    onClick={() => setMenuOpen(false)} className="block px-4 py-3 rounded-xl text-sm text-slate-300 hover:bg-slate-800">Sign in</Link>
                  <Link to="/register" onClick={() => setMenuOpen(false)} className="block px-4 py-3 rounded-xl text-sm text-indigo-400 hover:bg-slate-800">Register</Link>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
