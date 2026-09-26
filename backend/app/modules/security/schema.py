from pydantic import BaseModel, Field
from typing import Optional
from datetime import date


class SecuritySettingUpdate(BaseModel):
    is_enabled: bool
    password: str = ""

class SecuritySettingResponse(BaseModel):
    action: str
    is_enabled: bool


class SecurityVerifyRequest(BaseModel):
    action: str
    password: str


class SecurityVerifyResponse(BaseModel):
    verified: bool
    action: str

class SettingsAccessRequest(BaseModel):
    gold_rate: float = Field(..., gt=0)
    simulation_date: Optional[date] = None


class SettingsAccessResponse(BaseModel):
    verified: bool    