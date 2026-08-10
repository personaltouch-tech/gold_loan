from pydantic import BaseModel, Field

class LoginRequest(BaseModel):
    username: str = Field(..., example="admin")
    password: str = Field(..., example="admin123")
    today_gold_rate: float = Field(..., gt=0, example=145000.0)

class LoginResponse(BaseModel):
    message: str
    username: str
    today_gold_rate: float