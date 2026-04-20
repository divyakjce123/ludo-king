// src/hooks/useSocket.js
// ============================================================
// Custom hook that manages the WebSocket connection lifecycle.
// Connects on mount, cleans up on unmount, and exposes:
//   - sendMessage(type, payload)   → sends a JSON message
//   - connected                    → boolean connection state
//   - lastMessage                  → most recent parsed message
// ============================================================

import { useEffect, useRef, useState, useCallback } from "react";
import { useAuth } from "../store/AuthContext";

const WS_BASE = import.meta.env.VITE_WS_URL || "ws://localhost:8000";

export function useSocket(roomId) {
  const { token }           = useAuth();
  const wsRef               = useRef(null);
  const [connected, setConnected]       = useState(false);
  const [lastMessage, setLastMessage]   = useState(null);
  const reconnectTimerRef = useRef(null);
  const mountedRef        = useRef(true);

  const connect = useCallback(() => {
    if (!roomId || !token) return;

    const url = `${WS_BASE}/ws/game/${roomId}?token=${token}`;
    const ws  = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      if (!mountedRef.current) return;
      setConnected(true);
      console.log(`[WS] Connected to room ${roomId}`);
    };

    ws.onmessage = (event) => {
      if (!mountedRef.current) return;
      try {
        const parsed = JSON.parse(event.data);
        setLastMessage(parsed);
      } catch (e) {
        console.error("[WS] Parse error:", e);
      }
    };

    ws.onclose = (event) => {
      if (!mountedRef.current) return;
      setConnected(false);
      console.log(`[WS] Disconnected (code ${event.code})`);

      // Auto-reconnect after 3 s unless the server closed intentionally
      if (event.code !== 1000 && event.code !== 1008) {
        reconnectTimerRef.current = setTimeout(connect, 3000);
      }
    };

    ws.onerror = (err) => {
      console.error("[WS] Error:", err);
    };
  }, [roomId, token]);

  useEffect(() => {
    mountedRef.current = true;
    connect();

    return () => {
      mountedRef.current = false;
      clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close(1000, "component unmounted");
      }
    };
  }, [connect]);

  // ── Send helper ──────────────────────────────────────────────────────────
  const sendMessage = useCallback((type, payload = {}) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type, ...payload }));
    } else {
      console.warn("[WS] Cannot send — not connected");
    }
  }, []);

  return { connected, lastMessage, sendMessage };
}
