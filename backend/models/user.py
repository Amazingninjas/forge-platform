from typing import Optional, List
from sqlmodel import SQLModel, Field
from pydantic import BaseModel
from datetime import datetime

class UserBase(SQLModel):
    username: str = Field(unique=True, index=True)
    role: str = "user" # "admin" or "user"

class User(UserBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    password_hash: str
    created_at: datetime = Field(default_factory=datetime.utcnow)

class UserCreate(UserBase):
    password: str

class UserLogin(BaseModel):
    username: str
    password: str

class UserResponse(UserBase):
    id: int
    created_at: datetime

class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    username: Optional[str] = None
