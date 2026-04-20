"""
app/services/ludo_engine.py — Complete Ludo Rules Engine
=========================================================
Standard Ludo board uses 52 main-track squares (13 per side × 4 sides).
Players are spaced exactly 13 squares apart.

Token position encoding:
  -1     → in yard (not yet on board)
  0-51   → on the shared 52-square main track
  56-61  → on the player's private home column (6 squares)
  62     → finished (home)

Player mapping:
  0 = GREEN  (top-left  yard, enters at track pos 0)
  1 = YELLOW (top-right yard, enters at track pos 13)
  2 = BLUE   (bot-right yard, enters at track pos 26)
  3 = RED    (bot-left  yard, enters at track pos 39)
"""

from __future__ import annotations
from dataclasses import dataclass, field
from typing import List, Optional, Tuple
from copy import deepcopy
import random

NUM_PLAYERS       = 4
TOKENS_EACH       = 4
TRACK_LENGTH      = 52        # standard 52-square ring
HOME_COL_LEN      = 6
HOME_POS          = 62
YARD_POS          = -1

# Safe squares based on traditional Ludo reference image
# RED section: pos 1 (first outside yard), pos 10 (on vertical before corner)
# GREEN section: pos 14 (in green column), pos 22 (on horizontal right)
# YELLOW section: pos 27 (on horizontal right), pos 35 (on vertical right)
# BLUE section: pos 40 (in blue column), pos 48 (on vertical left)
SAFE_SQUARES = {0, 8, 13, 21, 26, 34, 39, 47}
PLAYER_START      = {0: 0,  1: 13, 2: 26, 3: 39}
PLAYER_HOME_ENTRY = {0: 50, 1: 11, 2: 24, 3: 37}
PLAYER_COLOURS    = {0: "GREEN", 1: "YELLOW", 2: "BLUE", 3: "RED"}


@dataclass
class Token:
    player: int
    index:  int
    pos:    int = YARD_POS

    @property
    def is_in_yard(self)       -> bool: return self.pos == YARD_POS
    @property
    def is_home(self)          -> bool: return self.pos == HOME_POS
    @property
    def is_in_home_col(self)   -> bool: return 56 <= self.pos <= 61
    @property
    def is_on_main_track(self) -> bool: return 0 <= self.pos <= 51


@dataclass
class GameState:
    tokens:         List[List[Token]]
    current_player: int = 0
    dice_value:     int = 0
    game_mode:      str = "pvp"
    winner:         Optional[int] = None
    move_count:     int = 0
    move_history:   List[dict] = field(default_factory=list)

    @classmethod
    def new_game(cls, game_mode: str = "pvp") -> "GameState":
        tokens = [
            [Token(player=p, index=i) for i in range(TOKENS_EACH)]
            for p in range(NUM_PLAYERS)
        ]
        return cls(tokens=tokens, game_mode=game_mode)

    def to_dict(self) -> dict:
        return {
            "tokens": [
                [{"player": t.player, "index": t.index, "pos": t.pos} for t in row]
                for row in self.tokens
            ],
            "current_player": self.current_player,
            "dice_value":     self.dice_value,
            "game_mode":      self.game_mode,
            "winner":         self.winner,
            "move_count":     self.move_count,
            "move_history":   self.move_history[-20:],
        }


class LudoEngine:

    @staticmethod
    def roll_dice() -> int:
        return random.randint(1, 6)

    @staticmethod
    def _steps_from_start(player: int, absolute_pos: int) -> int:
        return (absolute_pos - PLAYER_START[player]) % TRACK_LENGTH

    @staticmethod
    def get_valid_moves(state: GameState) -> List[Tuple[int, int]]:
        player = state.current_player
        dice   = state.dice_value
        moves: List[Tuple[int, int]] = []

        for i, token in enumerate(state.tokens[player]):
            if token.is_home:
                continue
            if token.is_in_yard:
                if dice == 6:
                    moves.append((i, PLAYER_START[player]))
                continue
            if token.is_in_home_col:
                col_pos = token.pos - 56
                new_col = col_pos + dice
                if new_col == HOME_COL_LEN:
                    moves.append((i, HOME_POS))
                elif new_col < HOME_COL_LEN:
                    moves.append((i, 56 + new_col))
                continue
            # on main track
            steps     = LudoEngine._steps_from_start(player, token.pos)
            new_steps = steps + dice
            entry     = TRACK_LENGTH - HOME_COL_LEN   # = 46

            if new_steps > entry + HOME_COL_LEN:
                continue
            elif new_steps > entry:
                col_idx = new_steps - entry - 1
                if new_steps == entry + HOME_COL_LEN:
                    moves.append((i, HOME_POS))
                else:
                    moves.append((i, 56 + col_idx))
            else:
                new_abs = (PLAYER_START[player] + new_steps) % TRACK_LENGTH
                moves.append((i, new_abs))

        return moves

    @staticmethod
    def apply_move(state: GameState, token_idx: int, new_pos: int) -> GameState:
        new_state = deepcopy(state)
        player    = new_state.current_player
        token     = new_state.tokens[player][token_idx]
        old_pos   = token.pos
        dice      = new_state.dice_value

        token.pos = new_pos
        captured  = False
        track_pos = new_pos % 52 if 0 <= new_pos <= 51 else new_pos
        if (new_pos not in SAFE_SQUARES
                and new_pos != HOME_POS
                and not (56 <= new_pos <= 61)):
            for opp in range(NUM_PLAYERS):
                if opp == player:
                    continue
                for opp_token in new_state.tokens[opp]:
                    if opp_token.pos == new_pos:
                        opp_token.pos = YARD_POS
                        captured = True

        new_state.move_history.append({
            "player": player, "token": token_idx,
            "from": old_pos, "to": new_pos,
            "dice": dice, "captured": captured,
        })
        new_state.move_count += 1

        if all(t.is_home for t in new_state.tokens[player]):
            new_state.winner = player
            return new_state

        if dice != 6 and not captured:
            new_state.current_player = (player + 1) % NUM_PLAYERS

        return new_state

    @staticmethod
    def tokens_home(state, player):
        return sum(1 for t in state.tokens[player] if t.is_home)

    @staticmethod
    def tokens_in_yard(state, player):
        return sum(1 for t in state.tokens[player] if t.is_in_yard)

    @staticmethod
    def total_progress(state, player):
        total = 0
        for t in state.tokens[player]:
            if t.is_home:          total += TRACK_LENGTH + HOME_COL_LEN
            elif t.is_in_home_col: total += TRACK_LENGTH + (t.pos - 56)
            elif t.is_on_main_track: total += LudoEngine._steps_from_start(player, t.pos)
        return total

    @staticmethod
    def is_terminal(state) -> bool:
        return state.winner is not None