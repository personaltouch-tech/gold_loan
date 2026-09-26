from pydantic import BaseModel, Field
from datetime import date


class LoginRequest(BaseModel):
    username: str = Field(
        ...,
        example="admin"
    )

    password: str = Field(
        ...,
        example="admin123"
    )

    today_gold_rate: float = Field(
        ...,
        gt=0,
        example=145000.0
    )

    today_silver_rate: float = Field(
        ...,
        gt=0,
        example=233000.0
    )

    simulation_date: date = Field(
        default_factory=date.today
    )


class LoginResponse(BaseModel):
    message: str
    username: str
    today_gold_rate: float
    today_silver_rate: float
    simulation_date: date


class VerifyPasswordRequest(BaseModel):
    username: str
    password: str


class UpdateRatesRequest(BaseModel):
    simulation_date: date
    today_gold_rate: float = Field(
        ...,
        gt=0,
        example=145000.0
    )
    today_silver_rate: float = Field(
        ...,
        gt=0,
        example=233000.0
    )


class UpdateRatesResponse(BaseModel):
    message: str
    simulation_date: date
    today_gold_rate: float
    today_silver_rate: float