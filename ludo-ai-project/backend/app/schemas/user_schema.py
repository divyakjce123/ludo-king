"""
app/schemas/user_schema.py — Pydantic Request/Response Schemas
"""
from pydantic import BaseModel, EmailStr, field_validator
from typing import Optional
from datetime import datetime


class UserCreate(BaseModel):
    username: str
    email: EmailStr
    password: str

    @field_validator("username")
    @classmethod
    def username_valid(cls, v):
        v = v.strip()
        if len(v) < 3 or len(v) > 50:
            raise ValueError("Username must be 3-50 characters")
        if not v.replace("_", "").replace("-", "").isalnum():
            raise ValueError("Username may only contain letters, numbers, _ and -")
        return v

    @field_validator("password")
    @classmethod
    def password_valid(cls, v):
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v


class UserOut(BaseModel):
    id:          int
    username:    str
    email:       str
    avatar_url:  str
    total_games: int
    wins:        int
    losses:      int
    rating:      float
    win_rate:    float
    created_at:  datetime

    class Config:
        from_attributes = True


class TokenOut(BaseModel):
    access_token: str
    token_type:   str
    user:         UserOut


class UserUpdate(BaseModel):
    username:   Optional[str] = None
    avatar_url: Optional[str] = None
