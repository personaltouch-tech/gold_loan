from pydantic import BaseModel, Field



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


class SettingsAccessResponse(BaseModel):
    verified: bool    