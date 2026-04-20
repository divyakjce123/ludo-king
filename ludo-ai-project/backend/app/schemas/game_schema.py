"""
app/schemas/game_schema.py — Game Request/Response Schemas
"""
from pydantic import BaseModel
from typing import Optional, Any, Tuple


class GameCreateRequest(BaseModel):
    game_mode:    str = "pvp"       # "pvc" | "pvp" | "local"
    ai_difficulty: Optional[str] = "hard"   # easy / medium / hard / expert


class MoveRequest(BaseModel):
    token_index:  int
    new_position: int


class GameStateOut(BaseModel):
    current_player: int
    dice_value:     int
    winner:         Optional[int]
    move_count:     int


class AIMoveOut(BaseModel):
    move:        Optional[dict]
    explanation: str
    analytics:   dict
    state:       Optional[dict] = None
