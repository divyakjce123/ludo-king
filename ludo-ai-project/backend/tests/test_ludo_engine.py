"""
tests/test_ludo_engine.py — Unit Tests for Ludo Engine and Minimax AI
======================================================================
Run with: pytest tests/ -v
"""

import pytest
from app.services.ludo_engine import LudoEngine, GameState, YARD_POS, HOME_POS
from app.services.minimax_ai  import MinimaxAI


# ── GameState fixtures ────────────────────────────────────────────────────

def fresh_state():
    return GameState.new_game(game_mode="pvc")


def state_with_token_on_track(player: int, token_idx: int, position: int):
    """Helper: put one token on a known track square."""
    s = fresh_state()
    s.tokens[player][token_idx].pos = position
    return s


# ── Token Yard / Entry Tests ──────────────────────────────────────────────

class TestYardAndEntry:

    def test_no_moves_when_all_tokens_in_yard_and_dice_not_6(self):
        s = fresh_state()
        s.current_player = 0
        s.dice_value = 3
        moves = LudoEngine.get_valid_moves(s)
        assert moves == [], "Should have no moves with dice < 6 and all tokens in yard"

    def test_token_leaves_yard_on_six(self):
        s = fresh_state()
        s.current_player = 0
        s.dice_value = 6
        moves = LudoEngine.get_valid_moves(s)
        # All 4 tokens can leave on a 6
        assert len(moves) == 4
        # Every move should place the token at the player's start square (0 for RED)
        positions = {pos for _, pos in moves}
        assert positions == {0}

    def test_token_cannot_leave_yard_on_non_six(self):
        s = fresh_state()
        s.current_player = 0
        for dice in [1, 2, 3, 4, 5]:
            s.dice_value = dice
            assert LudoEngine.get_valid_moves(s) == []


# ── Movement Tests ────────────────────────────────────────────────────────

class TestMovement:

    def test_token_advances_by_dice_value(self):
        s = state_with_token_on_track(0, 0, 5)
        s.current_player = 0
        s.dice_value = 3
        moves = LudoEngine.get_valid_moves(s)
        # Token at position 5 should move to position 8
        assert (0, 8) in moves

    def test_move_applied_updates_position(self):
        s = state_with_token_on_track(0, 0, 5)
        s.current_player = 0
        s.dice_value = 3
        new_s = LudoEngine.apply_move(s, 0, 8)
        assert new_s.tokens[0][0].pos == 8

    def test_token_wraps_around_track(self):
        # Token near the end of the 56-square track
        s = state_with_token_on_track(0, 0, 54)
        s.current_player = 0
        s.dice_value = 4
        moves = LudoEngine.get_valid_moves(s)
        expected = (54 + 4) % 56  # Should wrap: 58 % 56 = 2
        assert any(pos == expected for _, pos in moves)


# ── Capture Tests ─────────────────────────────────────────────────────────

class TestCapture:

    def test_capture_sends_opponent_to_yard(self):
        s = fresh_state()
        # RED token at position 10
        s.tokens[0][0].pos = 10
        # GREEN token also at position 10 (not a safe square)
        s.tokens[1][0].pos = 10
        s.current_player = 0
        s.dice_value = 1
        # Move RED from 9 to 10 — wait, let's put RED at 9
        s.tokens[0][0].pos = 9
        moves = LudoEngine.get_valid_moves(s)
        assert (0, 10) in moves
        new_s = LudoEngine.apply_move(s, 0, 10)
        # GREEN token should be back in the yard
        assert new_s.tokens[1][0].pos == YARD_POS

    def test_no_capture_on_safe_square(self):
        s = fresh_state()
        # Square 8 is a safe square
        s.tokens[0][0].pos = 7
        s.tokens[1][0].pos = 8    # GREEN on safe square
        s.current_player = 0
        s.dice_value = 1
        new_s = LudoEngine.apply_move(s, 0, 8)
        # GREEN should NOT be captured
        assert new_s.tokens[1][0].pos == 8


# ── Win Condition Tests ───────────────────────────────────────────────────

class TestWinCondition:

    def test_win_when_all_tokens_home(self):
        s = fresh_state()
        # Put 3 tokens home already
        for i in range(3):
            s.tokens[0][i].pos = HOME_POS
        # Last token is one step away from home
        s.tokens[0][3].pos = 61      # last home column square
        s.current_player = 0
        s.dice_value = 1
        moves = LudoEngine.get_valid_moves(s)
        assert (3, HOME_POS) in moves
        new_s = LudoEngine.apply_move(s, 3, HOME_POS)
        assert new_s.winner == 0

    def test_no_winner_mid_game(self):
        s = fresh_state()
        s.tokens[0][0].pos = 20
        s.current_player = 0
        s.dice_value = 3
        new_s = LudoEngine.apply_move(s, 0, 23)
        assert new_s.winner is None


# ── Turn Rotation Tests ───────────────────────────────────────────────────

class TestTurnRotation:

    def test_turn_advances_after_non_six(self):
        s = fresh_state()
        s.tokens[0][0].pos = 5
        s.current_player = 0
        s.dice_value = 3
        new_s = LudoEngine.apply_move(s, 0, 8)
        assert new_s.current_player == 1    # moves to next player

    def test_bonus_turn_on_six(self):
        s = fresh_state()
        s.tokens[0][0].pos = 5
        s.current_player = 0
        s.dice_value = 6
        new_s = LudoEngine.apply_move(s, 0, 11)
        assert new_s.current_player == 0    # same player keeps turn

    def test_bonus_turn_on_capture(self):
        s = fresh_state()
        s.tokens[0][0].pos = 9
        s.tokens[1][0].pos = 10     # will be captured
        s.current_player = 0
        s.dice_value = 1
        new_s = LudoEngine.apply_move(s, 0, 10)
        assert new_s.current_player == 0    # RED keeps turn after capture


# ── Minimax AI Tests ──────────────────────────────────────────────────────

class TestMinimaxAI:

    def test_ai_prefers_home_move(self):
        """AI should always move a token home when possible."""
        ai = MinimaxAI(ai_player=1, difficulty="expert")
        s  = fresh_state()
        # AI (player 1) has one token one step from home
        for i in range(3):
            s.tokens[1][i].pos = HOME_POS
        s.tokens[1][3].pos    = 61
        s.tokens[1][3].pos    = 56 + 5    # = 61
        s.current_player      = 1
        s.dice_value          = 1

        move = ai.choose_move(s)
        assert move is not None
        _, new_pos = move
        assert new_pos == HOME_POS, "AI must take the winning move"

    def test_ai_returns_none_with_no_moves(self):
        ai = MinimaxAI(ai_player=1, difficulty="easy")
        s  = fresh_state()
        s.current_player = 1
        s.dice_value     = 3   # all tokens in yard, dice != 6 → no moves
        move = ai.choose_move(s)
        assert move is None

    def test_ai_analytics_populated(self):
        ai = MinimaxAI(ai_player=0, difficulty="medium")
        s  = fresh_state()
        s.tokens[0][0].pos = 10
        s.current_player   = 0
        s.dice_value       = 3
        ai.choose_move(s)
        analytics = ai.get_analytics()
        assert analytics["nodes_visited"] > 0
        assert analytics["time_ms"] >= 0

    def test_ai_explanation_not_empty(self):
        ai = MinimaxAI(ai_player=0, difficulty="hard")
        s  = fresh_state()
        s.tokens[0][0].pos = 10
        s.current_player   = 0
        s.dice_value       = 4
        move = ai.choose_move(s)
        if move:
            explanation = ai.get_move_explanation(s, move)
            assert isinstance(explanation, str) and len(explanation) > 10


# ── Progress Heuristic Tests ──────────────────────────────────────────────

class TestHeuristic:

    def test_more_tokens_home_gives_higher_score(self):
        ai = MinimaxAI(ai_player=0)
        s1 = fresh_state()
        s2 = fresh_state()

        # s2: 2 tokens home
        s2.tokens[0][0].pos = HOME_POS
        s2.tokens[0][1].pos = HOME_POS

        score1 = ai._evaluate(s1)
        score2 = ai._evaluate(s2)
        assert score2 > score1, "More tokens home should yield higher score"
