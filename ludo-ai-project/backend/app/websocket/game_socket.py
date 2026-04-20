"""
app/websocket/game_socket.py — WebSocket Multiplayer Engine
============================================================
Handles real-time communication for multiplayer Ludo rooms.

Connection lifecycle:
  1. Client connects to ws://<host>/ws/game/{room_id}?token=<JWT>
  2. Server authenticates the JWT (same secret as REST auth)
  3. Client joins the room's connection pool
  4. On every game event (roll, move, chat), the server broadcasts
     the updated state to ALL clients in the room.
  5. On disconnect, the client is removed from the pool.

Message format (JSON):
  Client → Server:
    { "type": "roll" }
    { "type": "move",  "token_index": 0, "new_position": 13 }
    { "type": "chat",  "message": "Good game!" }
    { "type": "spectate" }

  Server → Client:
    { "type": "state",    "state": { ... } }
    { "type": "error",    "detail": "..." }
    { "type": "chat",     "from": "Alice", "message": "..." }
    { "type": "player_joined",  "username": "..." }
    { "type": "player_left",    "username": "..." }
    { "type": "game_over",  "winner": 0 }
"""

import json
from collections import defaultdict
from typing import Dict, Set

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from jose import JWTError, jwt

from app.services.ludo_engine import LudoEngine, GameState
from app.config import settings

router = APIRouter()

# ── Connection Manager ────────────────────────────────────────────────────

class ConnectionManager:
    """
    Tracks all active WebSocket connections grouped by room_id.
    Also maps WebSocket objects → player username for chat attribution.
    """

    def __init__(self):
        # room_id → set of active WebSocket connections
        self._rooms:    Dict[str, Set[WebSocket]] = defaultdict(set)
        # room_id → game state (authoritative, persisted in memory)
        self._states:   Dict[str, GameState]      = {}
        # ws → username
        self._usernames: Dict[WebSocket, str]     = {}
        # room_id → spectators (can watch but not move)
        self._spectators: Dict[str, Set[WebSocket]] = defaultdict(set)

    async def connect(
        self,
        ws:       WebSocket,
        room_id:  str,
        username: str,
        spectate: bool = False,
    ):
        await ws.accept()
        self._rooms[room_id].add(ws)
        self._usernames[ws] = username
        if spectate:
            self._spectators[room_id].add(ws)

        # Initialise game state if this is the first connection
        if room_id not in self._states:
            self._states[room_id] = GameState.new_game(game_mode="pvp")

        await self.broadcast(room_id, {
            "type":     "player_joined",
            "username": username,
            "spectate": spectate,
        })

    def disconnect(self, ws: WebSocket, room_id: str):
        username = self._usernames.pop(ws, "Unknown")
        self._rooms[room_id].discard(ws)
        self._spectators[room_id].discard(ws)
        return username

    async def broadcast(self, room_id: str, message: dict):
        """Sends a JSON message to every connection in the room."""
        dead: Set[WebSocket] = set()
        for ws in list(self._rooms[room_id]):
            try:
                await ws.send_json(message)
            except Exception:
                dead.add(ws)
        # Clean up any broken connections
        for ws in dead:
            self._rooms[room_id].discard(ws)

    async def send_personal(self, ws: WebSocket, message: dict):
        """Sends a message to one specific client."""
        try:
            await ws.send_json(message)
        except Exception:
            pass

    def get_state(self, room_id: str) -> GameState:
        if room_id not in self._states:
            self._states[room_id] = GameState.new_game()
        return self._states[room_id]

    def set_state(self, room_id: str, state: GameState):
        self._states[room_id] = state

    def is_spectator(self, ws: WebSocket, room_id: str) -> bool:
        return ws in self._spectators.get(room_id, set())

    def player_count(self, room_id: str) -> int:
        return len(self._rooms[room_id]) - len(self._spectators.get(room_id, set()))


manager = ConnectionManager()


# ── JWT auth helper ───────────────────────────────────────────────────────

def _authenticate_token(token: str) -> str:
    """Decodes the JWT and returns the user's sub (ID) or raises ValueError."""
    try:
        payload = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM]
        )
        user_id = payload.get("sub")
        username = payload.get("username", f"Player_{user_id}")
        if user_id is None:
            raise ValueError("Invalid token payload")
        return username
    except JWTError as e:
        raise ValueError(f"JWT error: {e}")


# ── WebSocket Endpoint ────────────────────────────────────────────────────

@router.websocket("/ws/game/{room_id}")
async def game_socket(
    ws:      WebSocket,
    room_id: str,
    token:   str = Query(...),
):
    """
    Main WebSocket endpoint.  Each client connects here and stays
    connected for the duration of the game.

    The event loop:
      receive message → validate → update state → broadcast
    """
    # ── Authenticate ──────────────────────────────────────────────────────
    try:
        username = _authenticate_token(token)
    except ValueError as e:
        await ws.accept()
        await ws.send_json({"type": "error", "detail": str(e)})
        await ws.close(code=1008)
        return

    spectate = False
    await manager.connect(ws, room_id, username, spectate=spectate)

    try:
        # Send current state immediately on connect
        state = manager.get_state(room_id)
        await manager.send_personal(ws, {
            "type":  "state",
            "state": state.to_dict(),
        })

        # ── Event loop ───────────────────────────────────────────────────
        while True:
            raw = await ws.receive_text()
            try:
                msg = json.loads(raw)
            except json.JSONDecodeError:
                await manager.send_personal(ws, {"type": "error", "detail": "Invalid JSON"})
                continue

            msg_type = msg.get("type")

            # ── Spectators cannot make game moves ─────────────────────────
            if manager.is_spectator(ws, room_id) and msg_type in ("roll", "move"):
                await manager.send_personal(ws, {"type": "error", "detail": "Spectators cannot make moves"})
                continue

            state = manager.get_state(room_id)

            # ── Roll dice ─────────────────────────────────────────────────
            if msg_type == "roll":
                state.dice_value = LudoEngine.roll_dice()
                valid_moves = LudoEngine.get_valid_moves(state)

                if not valid_moves:
                    state.current_player = (state.current_player + 1) % 4

                manager.set_state(room_id, state)
                await manager.broadcast(room_id, {
                    "type":        "rolled",
                    "dice_value":  state.dice_value,
                    "valid_moves": valid_moves,
                    "by":          username,
                    "state":       state.to_dict(),
                })

            # ── Move token ────────────────────────────────────────────────
            elif msg_type == "move":
                token_idx = msg.get("token_index")
                new_pos   = msg.get("new_position")
                valid     = LudoEngine.get_valid_moves(state)

                if (token_idx, new_pos) not in valid:
                    await manager.send_personal(ws, {"type": "error", "detail": "Invalid move"})
                    continue

                new_state = LudoEngine.apply_move(state, token_idx, new_pos)
                manager.set_state(room_id, new_state)

                event = {
                    "type":       "move_applied",
                    "token_index": token_idx,
                    "new_position": new_pos,
                    "by":          username,
                    "state":       new_state.to_dict(),
                }

                if new_state.winner is not None:
                    event["type"] = "game_over"
                    event["winner"] = new_state.winner
                    event["winner_name"] = username

                await manager.broadcast(room_id, event)

            # ── Chat message ──────────────────────────────────────────────
            elif msg_type == "chat":
                message_text = str(msg.get("message", ""))[:200]   # 200 char limit
                await manager.broadcast(room_id, {
                    "type":    "chat",
                    "from":    username,
                    "message": message_text,
                })

            # ── Spectate request ──────────────────────────────────────────
            elif msg_type == "spectate":
                manager._spectators[room_id].add(ws)
                await manager.send_personal(ws, {"type": "spectating", "room_id": room_id})

            else:
                await manager.send_personal(ws, {"type": "error", "detail": f"Unknown message type: {msg_type}"})

    except WebSocketDisconnect:
        username = manager.disconnect(ws, room_id)
        await manager.broadcast(room_id, {
            "type":     "player_left",
            "username": username,
        })
