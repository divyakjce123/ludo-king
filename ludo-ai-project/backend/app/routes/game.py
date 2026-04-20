"""
app/routes/game.py — Game REST Endpoints
=========================================
Endpoints:
  POST /api/game/create        — create a new game room
  GET  /api/game/{room_id}     — get current game state
  POST /api/game/{room_id}/roll    — roll dice
  POST /api/game/{room_id}/move    — submit a move
  POST /api/game/{room_id}/ai-move — trigger AI move (PvC mode)
  GET  /api/game/history           — player's past games
  GET  /api/game/{room_id}/replay  — move-by-move replay data
"""

import uuid
import json
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User, GameRecord, GameMode
from app.routes.auth import get_current_user
from app.services.ludo_engine import LudoEngine, GameState
from app.services.minimax_ai import MinimaxAI
from app.schemas.game_schema import (
    GameCreateRequest, MoveRequest, GameStateOut, AIMoveOut
)

router = APIRouter()

# In-memory game state store.
# In production replace with Redis or a DB-backed cache.
_active_games: dict[str, GameState] = {}
_ai_instances: dict[str, MinimaxAI]  = {}


def _get_game(room_id: str) -> GameState:
    """Retrieves a live game or raises 404."""
    if room_id not in _active_games:
        raise HTTPException(status_code=404, detail="Game room not found")
    return _active_games[room_id]


# ── Create Game ───────────────────────────────────────────────────────────

@router.post("/create", status_code=201)
def create_game(
    body: GameCreateRequest,
    db:   Session = Depends(get_db),
    user: User    = Depends(get_current_user),
):
    """
    Creates a new game room and persists a GameRecord to the database.
    For PvC mode, also instantiates a MinimaxAI for that room.
    """
    room_id = str(uuid.uuid4())
    state   = GameState.new_game(game_mode=body.game_mode)
    _active_games[room_id] = state

    # For PvC mode: create an AI for player index 1
    if body.game_mode == "pvc":
        _ai_instances[room_id] = MinimaxAI(
            ai_player=1,
            difficulty=body.ai_difficulty or "hard",
        )

    # Persist to DB
    record = GameRecord(
        room_id=room_id,
        game_mode=GameMode(body.game_mode),
        player1_id=user.id,
        ai_difficulty=body.ai_difficulty,
    )
    db.add(record)
    db.commit()

    return {"room_id": room_id, "state": state.to_dict()}


# ── Get State ─────────────────────────────────────────────────────────────

@router.get("/{room_id}")
def get_state(room_id: str, _: User = Depends(get_current_user)):
    """Returns the current board state for a room."""
    state = _get_game(room_id)
    return state.to_dict()


# ── Roll Dice ─────────────────────────────────────────────────────────────

@router.post("/{room_id}/roll")
def roll_dice(room_id: str, _: User = Depends(get_current_user)):
    """
    Rolls the dice and updates dice_value on the game state.
    The frontend may animate the roll independently — this is the
    authoritative result.
    """
    state = _get_game(room_id)
    state.dice_value = LudoEngine.roll_dice()
    valid_moves = LudoEngine.get_valid_moves(state)

    # If no valid moves, automatically skip this player's turn
    if not valid_moves:
        state.current_player = (state.current_player + 1) % 4

    return {
        "dice_value":  state.dice_value,
        "valid_moves": valid_moves,
        "state":       state.to_dict(),
    }


# ── Submit Move ───────────────────────────────────────────────────────────

@router.post("/{room_id}/move")
def submit_move(
    room_id: str,
    body:    MoveRequest,
    db:      Session = Depends(get_db),
    user:    User    = Depends(get_current_user),
):
    """
    Applies a player's move to the game state.
    Validates that the move is in the set of valid moves.
    """
    state       = _get_game(room_id)
    valid_moves = LudoEngine.get_valid_moves(state)
    move        = (body.token_index, body.new_position)

    if move not in valid_moves:
        raise HTTPException(status_code=400, detail="Invalid move")

    new_state = LudoEngine.apply_move(state, body.token_index, body.new_position)
    _active_games[room_id] = new_state

    # Persist if game over
    if new_state.winner is not None:
        _finalize_game(room_id, new_state, db)

    return new_state.to_dict()


# ── AI Move ───────────────────────────────────────────────────────────────

@router.post("/{room_id}/ai-move", response_model=AIMoveOut)
def ai_move(
    room_id: str,
    db:      Session = Depends(get_db),
    _:       User    = Depends(get_current_user),
):
    """
    Called after the dice is rolled in a PvC game when it's the AI's turn.
    The Minimax AI chooses the best move and applies it.
    Returns the chosen move, an explanation, and analytics.
    """
    state  = _get_game(room_id)
    ai     = _ai_instances.get(room_id)
    if ai is None:
        raise HTTPException(status_code=400, detail="No AI in this room")

    # AI player must be the current player
    if state.current_player != ai.ai_player:
        raise HTTPException(status_code=400, detail="Not AI's turn")

    move = ai.choose_move(state)
    if move is None:
        # No legal moves — pass turn
        state.current_player = (state.current_player + 1) % 4
        return {"move": None, "explanation": "AI has no valid moves — passing.", "analytics": {}}

    explanation = ai.get_move_explanation(state, move)
    new_state   = LudoEngine.apply_move(state, move[0], move[1])
    _active_games[room_id] = new_state

    if new_state.winner is not None:
        _finalize_game(room_id, new_state, db)

    return {
        "move":        {"token_index": move[0], "new_position": move[1]},
        "explanation": explanation,
        "analytics":   ai.get_analytics(),
        "state":       new_state.to_dict(),
    }


# ── History ───────────────────────────────────────────────────────────────

@router.get("/history")
def get_history(
    db:   Session = Depends(get_db),
    user: User    = Depends(get_current_user),
    limit: int = 20,
):
    """Returns the authenticated user's last `limit` games."""
    records = (
        db.query(GameRecord)
        .filter(
            (GameRecord.player1_id == user.id) |
            (GameRecord.player2_id == user.id)
        )
        .order_by(GameRecord.started_at.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "room_id":      r.room_id,
            "game_mode":    r.game_mode,
            "won":          r.winner_id == user.id,
            "move_count":   r.move_count,
            "duration_sec": r.duration_sec,
            "started_at":   r.started_at.isoformat(),
        }
        for r in records
    ]


# ── Replay ────────────────────────────────────────────────────────────────

@router.get("/{room_id}/replay")
def get_replay(room_id: str, _: User = Depends(get_current_user)):
    """Returns move history for game replay feature."""
    state = _get_game(room_id)
    return {"move_history": state.move_history, "move_count": state.move_count}


# ── Internal helper ───────────────────────────────────────────────────────

def _finalize_game(room_id: str, state: GameState, db: Session):
    """Updates the GameRecord when a game ends and adjusts player ratings."""
    record = db.query(GameRecord).filter(GameRecord.room_id == room_id).first()
    if not record:
        return

    record.ended_at  = datetime.utcnow()
    record.winner_id = None  # resolved below
    record.move_count = state.move_count
    record.state_json = json.dumps(state.to_dict())

    if record.started_at and record.ended_at:
        record.duration_sec = int(
            (record.ended_at - record.started_at).total_seconds()
        )

    db.commit()
