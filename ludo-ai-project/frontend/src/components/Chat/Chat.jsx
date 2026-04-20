// src/components/Chat/Chat.jsx
// ============================================================
// In-game chat panel used during online multiplayer.
// Messages are received via the WebSocket `lastMessage` stream.
// ============================================================

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "../../store/AuthContext";

export default function Chat({ sendMessage, lastMessage }) {
  const { user }               = useAuth();
  const [messages, setMessages] = useState([]);
  const [input,    setInput]    = useState("");
  const [isOpen,   setIsOpen]   = useState(false);
  const [unread,   setUnread]   = useState(0);
  const bottomRef               = useRef(null);

  // ── Receive chat messages from WebSocket ──────────────────────────────
  useEffect(() => {
    if (lastMessage?.type !== "chat") return;
    const msg = {
      id:      Date.now(),
      from:    lastMessage.from,
      text:    lastMessage.message,
      isMine:  lastMessage.from === user?.username,
      time:    new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    setMessages(prev => [...prev, msg]);
    if (!isOpen) setUnread(n => n + 1);
  }, [lastMessage, isOpen, user?.username]);

  // ── Auto-scroll ───────────────────────────────────────────────────────
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isOpen]);

  const handleOpen = () => { setIsOpen(true); setUnread(0); };

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    sendMessage("chat", { message: trimmed });
    setInput("");
  };

  return (
    <div className="relative">
      {/* Toggle button */}
      <button
        onClick={() => isOpen ? setIsOpen(false) : handleOpen()}
        className="relative flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-sm font-medium transition-colors"
      >
        💬 Chat
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-indigo-500 text-white text-xs flex items-center justify-center font-bold">
            {unread}
          </span>
        )}
      </button>

      {/* Chat panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0,  scale: 1 }}
            exit={{   opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.18 }}
            className="absolute bottom-12 right-0 w-72 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden z-50"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700">
              <span className="text-sm font-semibold text-white">Game Chat</span>
              <button
                onClick={() => setIsOpen(false)}
                className="text-slate-500 hover:text-white text-lg leading-none"
              >
                ×
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2 max-h-64 min-h-32">
              {messages.length === 0 && (
                <p className="text-slate-500 text-xs text-center py-4">No messages yet. Say hi!</p>
              )}
              {messages.map(msg => (
                <div key={msg.id} className={`flex ${msg.isMine ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[85%] px-3 py-2 rounded-2xl text-sm ${
                      msg.isMine
                        ? "bg-indigo-600 text-white rounded-tr-sm"
                        : "bg-slate-800 text-slate-200 rounded-tl-sm"
                    }`}
                  >
                    {!msg.isMine && (
                      <p className="text-[10px] font-semibold text-indigo-400 mb-0.5">{msg.from}</p>
                    )}
                    <p>{msg.text}</p>
                    <p className={`text-[10px] mt-0.5 ${msg.isMine ? "text-indigo-200" : "text-slate-500"}`}>
                      {msg.time}
                    </p>
                  </div>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>

            {/* Input */}
            <div className="px-3 pb-3 flex gap-2">
              <input
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleSend()}
                placeholder="Type a message…"
                maxLength={200}
                className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-indigo-500 transition-colors"
              />
              <button
                onClick={handleSend}
                className="px-3 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-white text-sm font-semibold transition-colors"
              >
                ↑
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
