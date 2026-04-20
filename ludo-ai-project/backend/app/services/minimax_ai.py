"""
app/services/minimax_ai.py — Minimax AI with Alpha-Beta Pruning
================================================================

ALGORITHM OVERVIEW
------------------
Minimax is a recursive decision-tree algorithm for two-player (or
n-player) zero-sum games.  It assumes:
  • The AI (MAX player) picks the move that MAXIMISES its score.
  • The opponent (MIN player) picks the move that MINIMISES AI's score.

The search explores all game states up to `depth` plies (half-moves)
and evaluates leaf nodes with a heuristic function.

Time Complexity
---------------
  Without pruning : O(b^d)   — b = branching factor, d = depth
  With α-β pruning: O(b^(d/2)) in the best case (perfectly ordered moves)
                    O(b^(3d/4)) on average

For Ludo:
  b ≈ 4 (usually 1-4 movable tokens)
  d = 4 (configurable)
  Pruning typically cuts the tree by ~40-60%.

ALPHA-BETA PRUNING
------------------
Two bounds are tracked at every node:
  α (alpha) — the best score MAX can guarantee so far
  β  (beta)  — the best score MIN can guarantee so far

If at a MIN node β ≤ α, the subtree can never improve α → prune it.
If at a MAX node α ≥ β, the subtree can never improve β → prune it.

HEURISTIC EVALUATION FUNCTION
------------------------------
A weighted sum of board features for the AI's player minus the same
features for the best opponent.  Features (higher = better for AI):

  1. tokens_home       × 1000   — winning tokens (most important)
  2. tokens_in_home_col × 200   — tokens close to finish
  3. total_progress    × 5      — cumulative distance travelled
  4. safe_count        × 150    — tokens on safe squares
  5. capture_threat    × 100    — opponents vulnerable to capture
  6. tokens_in_yard    × -80    — tokens not yet on board (penalty)
  7. lead_over_best_opp × 300   — distance advantage over best opponent
"""

from __future__ import annotations
import time
from typing import Optional, List, Tuple
from copy import deepcopy

from app.services.ludo_engine import (
    LudoEngine, GameState, SAFE_SQUARES, HOME_POS,
    NUM_PLAYERS, PLAYER_START, TRACK_LENGTH, HOME_COL_LEN,
)
from app.config import settings


# ── Difficulty presets ─────────────────────────────────────────────────────
DIFFICULTY = {
    "easy":   {"depth": 1, "random_chance": 0.40},   # 40 % random moves
    "medium": {"depth": 2, "random_chance": 0.15},
    "hard":   {"depth": 3, "random_chance": 0.05},
    "expert": {"depth": 4, "random_chance": 0.00},
}


class MinimaxAI:
    """
    AI opponent for Ludo using Minimax with Alpha-Beta pruning.

    Parameters
    ----------
    ai_player   : int  — which player index the AI controls (0-3)
    difficulty  : str  — "easy" | "medium" | "hard" | "expert"
    """

    def __init__(self, ai_player: int = 1, difficulty: str = "hard"):
        self.ai_player   = ai_player
        self.depth       = DIFFICULTY[difficulty]["depth"]
        self.rand_chance = DIFFICULTY[difficulty]["random_chance"]
        self._nodes_visited  = 0    # for analytics / debugging
        self._prune_count    = 0
        self._time_start     = 0.0

    # ── Public interface ──────────────────────────────────────────────────

    def choose_move(self, state: GameState) -> Optional[Tuple[int, int]]:
        """
        Given the current game state (with `dice_value` already set),
        returns the best (token_index, new_position) tuple.

        Returns None if there are no legal moves.
        """
        import random as rng

        valid_moves = LudoEngine.get_valid_moves(state)
        if not valid_moves:
            return None

        # Inject randomness for lower difficulty levels
        if rng.random() < self.rand_chance:
            return rng.choice(valid_moves)

        # Reset analytics counters
        self._nodes_visited = 0
        self._prune_count   = 0
        self._time_start    = time.monotonic()

        best_score = float("-inf")
        best_move  = valid_moves[0]

        # ── Move ordering heuristic ────────────────────────────────────────
        # Evaluate moves cheaply first and sort them so that α-β pruning
        # cuts more branches (more likely to prune near the top of the tree).
        ordered = self._order_moves(state, valid_moves)

        for move in ordered:
            next_state = LudoEngine.apply_move(state, move[0], move[1])
            score = self._minimax(
                state      = next_state,
                depth      = self.depth - 1,
                alpha      = float("-inf"),
                beta       = float("inf"),
                is_max     = (next_state.current_player == self.ai_player),
            )
            if score > best_score:
                best_score = score
                best_move  = move

        return best_move

    def get_move_explanation(self, state: GameState, move: Tuple[int, int]) -> str:
        """
        Returns a short human-readable explanation of why the AI chose
        a particular move.  Useful for the 'AI explanation' UI feature.
        """
        token_idx, new_pos = move
        token = state.tokens[self.ai_player][token_idx]
        reasons = []

        if token.is_in_yard and new_pos != -1:
            reasons.append("brought a new token onto the board")

        if new_pos == HOME_POS:
            reasons.append("moved a token home — 1000 point gain")
        elif 56 <= new_pos <= 61:
            reasons.append("advanced a token into the home column")

        # Check for capture
        for opp in range(NUM_PLAYERS):
            if opp == self.ai_player:
                continue
            for t in state.tokens[opp]:
                if t.pos == new_pos and new_pos not in SAFE_SQUARES:
                    reasons.append(f"captured a {_colour(opp)} token (+100 pts)")

        if new_pos in SAFE_SQUARES:
            reasons.append("reached a safe square (protected from capture)")

        if not reasons:
            reasons.append("advanced the token furthest along the board")

        return "AI chose this move because it " + " and ".join(reasons) + "."

    def get_analytics(self) -> dict:
        """Returns performance stats from the last call to choose_move()."""
        elapsed = time.monotonic() - self._time_start
        return {
            "nodes_visited": self._nodes_visited,
            "prune_count":   self._prune_count,
            "time_ms":       round(elapsed * 1000, 2),
            "depth":         self.depth,
        }

    # ── Minimax core ──────────────────────────────────────────────────────

    def _minimax(
        self,
        state:  GameState,
        depth:  int,
        alpha:  float,
        beta:   float,
        is_max: bool,
    ) -> float:
        """
        Recursive Minimax with Alpha-Beta pruning.

        Parameters
        ----------
        state   : current board state
        depth   : remaining search depth (0 = leaf → evaluate)
        alpha   : best score MAX can guarantee (starts at -∞)
        beta    : best score MIN can guarantee (starts at +∞)
        is_max  : True when it's the AI's turn (maximising)

        Returns
        -------
        float   : the minimax value of this state
        """
        self._nodes_visited += 1

        # ── Terminal checks ───────────────────────────────────────────────
        if LudoEngine.is_terminal(state):
            if state.winner == self.ai_player:
                return 100_000.0    # AI wins
            else:
                return -100_000.0   # Opponent wins

        if depth == 0:
            return self._evaluate(state)

        # ── Time-budget check (avoid runaway searches) ────────────────────
        if time.monotonic() - self._time_start > settings.AI_TIME_LIMIT_SECONDS:
            return self._evaluate(state)

        valid_moves = LudoEngine.get_valid_moves(state)
        if not valid_moves:
            # No moves: skip to next player (pass turn)
            next_state = deepcopy(state)
            next_state.current_player = (state.current_player + 1) % NUM_PLAYERS
            return self._minimax(next_state, depth - 1, alpha, beta, not is_max)

        ordered = self._order_moves(state, valid_moves)

        if is_max:
            # ── Maximising node (AI's turn) ───────────────────────────────
            max_eval = float("-inf")
            for move in ordered:
                child = LudoEngine.apply_move(state, move[0], move[1])
                child_is_max = (child.current_player == self.ai_player)
                eval_ = self._minimax(child, depth - 1, alpha, beta, child_is_max)
                max_eval = max(max_eval, eval_)
                alpha = max(alpha, eval_)
                if beta <= alpha:
                    # ── β cut-off: MIN player won't allow this path ───────
                    self._prune_count += 1
                    break
            return max_eval

        else:
            # ── Minimising node (opponent's turn) ─────────────────────────
            min_eval = float("inf")
            for move in ordered:
                child = LudoEngine.apply_move(state, move[0], move[1])
                child_is_max = (child.current_player == self.ai_player)
                eval_ = self._minimax(child, depth - 1, alpha, beta, child_is_max)
                min_eval = min(min_eval, eval_)
                beta = min(beta, eval_)
                if beta <= alpha:
                    # ── α cut-off: MAX player won't allow this path ───────
                    self._prune_count += 1
                    break
            return min_eval

    # ── Heuristic evaluation function ─────────────────────────────────────

    def _evaluate(self, state: GameState) -> float:
        """
        Heuristic board evaluation.  Returns a score in the range
        [-∞, +∞] from the perspective of `self.ai_player`.

        Higher is better for the AI.

        Feature weights were chosen empirically.  For a research submission,
        you can tune them with self-play or a genetic algorithm.
        """
        ai    = self.ai_player
        score = 0.0

        # ── AI features (positive contributions) ──────────────────────────

        # 1. Tokens fully home → highest priority
        ai_home = LudoEngine.tokens_home(state, ai)
        score += ai_home * 1_000

        # 2. Tokens in the home column (close to winning)
        ai_home_col = sum(
            1 for t in state.tokens[ai] if 56 <= t.pos <= 61
        )
        score += ai_home_col * 200

        # 3. Total progress (steps from starting square)
        score += LudoEngine.total_progress(state, ai) * 5

        # 4. Safe token bonus
        ai_safe = sum(
            1 for t in state.tokens[ai]
            if t.pos in SAFE_SQUARES
        )
        score += ai_safe * 150

        # 5. Tokens in yard (penalty — they contribute nothing)
        ai_yard = LudoEngine.tokens_in_yard(state, ai)
        score -= ai_yard * 80

        # ── Opponent features (negative contributions) ─────────────────────

        best_opp_progress = 0
        for opp in range(NUM_PLAYERS):
            if opp == ai:
                continue

            opp_home = LudoEngine.tokens_home(state, opp)
            score -= opp_home * 1_000

            opp_progress = LudoEngine.total_progress(state, opp)
            score -= opp_progress * 5

            best_opp_progress = max(best_opp_progress, opp_progress)

            # 6. Opponent tokens vulnerable to capture (on main track,
            #    not on a safe square, within 6 squares ahead of an AI token)
            for opp_t in state.tokens[opp]:
                if opp_t.is_on_main_track and opp_t.pos not in SAFE_SQUARES:
                    for ai_t in state.tokens[ai]:
                        if ai_t.is_on_main_track:
                            dist = (opp_t.pos - ai_t.pos) % TRACK_LENGTH
                            if 1 <= dist <= 6:
                                score += 100   # capture opportunity

        # 7. Lead over best opponent
        ai_progress   = LudoEngine.total_progress(state, ai)
        lead          = ai_progress - best_opp_progress
        score        += lead * 3

        return score

    # ── Move ordering ──────────────────────────────────────────────────────

    def _order_moves(
        self,
        state: GameState,
        moves: List[Tuple[int, int]],
    ) -> List[Tuple[int, int]]:
        """
        Sorts moves by a cheap heuristic so that the best moves are tried
        first.  Better ordering → more α-β cut-offs → faster search.

        Priority (descending):
          1. Move a token home (pos == 62)
          2. Capture an opponent token
          3. Enter the home column
          4. Move onto a safe square
          5. Bring a token out of the yard
          6. All other moves (prefer furthest-advanced token)
        """
        player = state.current_player

        def priority(move: Tuple[int, int]) -> int:
            _, new_pos = move
            if new_pos == HOME_POS:
                return 0
            # Check for capture
            for opp in range(NUM_PLAYERS):
                if opp == player:
                    continue
                for t in state.tokens[opp]:
                    if t.pos == new_pos and new_pos not in SAFE_SQUARES:
                        return 1
            if 56 <= new_pos <= 61:
                return 2
            if new_pos in SAFE_SQUARES:
                return 3
            token = state.tokens[player][move[0]]
            if token.is_in_yard:
                return 4
            return 5

        return sorted(moves, key=priority)


# ── Helper ─────────────────────────────────────────────────────────────────

def _colour(player: int) -> str:
    return ["RED", "GREEN", "YELLOW", "BLUE"][player]
