from sqlmodel import Field, SQLModel
from uuid import UUID

class Token(SQLModel):
    access_token: str
    token_type: str = "bearer"
    user_id: UUID


class TokenPayload(SQLModel):
    sub: str | None = None


class NewPassword(SQLModel):
    token: str
    new_password: str = Field(min_length=8, max_length=40) 