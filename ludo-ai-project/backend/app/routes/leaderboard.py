"""
app/routes/leaderboard.py — Leaderboard Endpoints
"""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.user import User

router = APIRouter()


@router.get("/")
def get_leaderboard(
    db:    Session = Depends(get_db),
    limit: int = Query(default=50, ge=1, le=200),
    page:  int = Query(default=1, ge=1),
):
    """Returns top players sorted by rating, paginated."""
    skip = (page - 1) * limit
    players = (
        db.query(User)
        .filter(User.is_active == True, User.total_games >= 1)
        .order_by(User.rating.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    total = db.query(User).filter(User.total_games >= 1).count()

    return {
        "total":   total,
        "page":    page,
        "limit":   limit,
        "players": [
            {
                "rank":        skip + idx + 1,
                "id":          p.id,
                "username":    p.username,
                "avatar_url":  p.avatar_url,
                "rating":      round(p.rating, 1),
                "wins":        p.wins,
                "total_games": p.total_games,
                "win_rate":    p.win_rate,
            }
            for idx, p in enumerate(players)
        ],
    }
