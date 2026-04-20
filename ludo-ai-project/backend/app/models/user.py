"""
app/models/user.py — SQLAlchemy ORM models
==========================================
Defines the `User` and `GameRecord` tables used throughout the app.
Add Alembic for production migrations:
  alembic init alembic && alembic revision --autogenerate
"""

from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Boolean,
    DateTime, Float, ForeignKey, Text, Enum
)
from sqlalchemy.orm import relationship
import enum

from app.database import Base


class GameMode(str, enum.Enum):
    PVC   = "pvc"    # Player vs Computer
    PVP   = "pvp"    # Player vs Player online
    LOCAL = "local"  # Local multiplayer


class User(Base):
    __tablename__ = "users"

    id            = Column(Integer, primary_key=True, index=True)
    username      = Column(String(50),  unique=True, nullable=False, index=True)
    email         = Column(String(255), unique=True, nullable=False, index=True)
    hashed_pw     = Column(String(255), nullable=False)
    avatar_url    = Column(String(500), default="")
    is_active     = Column(Boolean, default=True)
    is_verified   = Column(Boolean, default=False)
    created_at    = Column(DateTime, default=datetime.utcnow)
    last_login    = Column(DateTime, nullable=True)

    # Stats
    total_games   = Column(Integer, default=0)
    wins          = Column(Integer, default=0)
    losses        = Column(Integer, default=0)
    rating        = Column(Float,   default=1000.0)   # Elo-style rating

    # Relationships
    games_as_p1   = relationship("GameRecord", foreign_keys="GameRecord.player1_id", back_populates="player1")
    games_as_p2   = relationship("GameRecord", foreign_keys="GameRecord.player2_id", back_populates="player2")

    @property
    def win_rate(self) -> float:
        if self.total_games == 0:
            return 0.0
        return round(self.wins / self.total_games * 100, 1)

    def __repr__(self):
        return f"<User id={self.id} username={self.username!r}>"


class GameRecord(Base):
    __tablename__ = "game_records"

    id            = Column(Integer, primary_key=True, index=True)
    room_id       = Column(String(36), unique=True, index=True)   # UUID
    game_mode     = Column(Enum(GameMode), nullable=False)
    player1_id    = Column(Integer, ForeignKey("users.id"), nullable=True)
    player2_id    = Column(Integer, ForeignKey("users.id"), nullable=True)
    winner_id     = Column(Integer, ForeignKey("users.id"), nullable=True)
    ai_difficulty = Column(String(10), nullable=True)   # easy/medium/hard/expert
    move_count    = Column(Integer, default=0)
    duration_sec  = Column(Integer, default=0)
    started_at    = Column(DateTime, default=datetime.utcnow)
    ended_at      = Column(DateTime, nullable=True)
    state_json    = Column(Text, nullable=True)          # final board state

    # Relationships
    player1       = relationship("User", foreign_keys=[player1_id], back_populates="games_as_p1")
    player2       = relationship("User", foreign_keys=[player2_id], back_populates="games_as_p2")

    def __repr__(self):
        return f"<GameRecord id={self.id} mode={self.game_mode} room={self.room_id!r}>"
