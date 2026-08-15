import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    name: str | None = Field(default=None, max_length=255)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: EmailStr
    name: str | None
    avatar_url: str | None
    created_at: datetime


class AuthResponse(BaseModel):
    message: str
    user: UserOut


class ReportCreate(BaseModel):
    topic: str = Field(min_length=3, max_length=300)


class ReportSummary(BaseModel):
    """Sidebar list item. Deliberately excludes content_md — each report is
    ~10KB of markdown, so returning 50 of them would be 500KB per page load."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    topic: str
    status: str
    created_at: datetime
    completed_at: datetime | None


class ReportDetail(ReportSummary):
    content_md: str | None
    error: str | None
