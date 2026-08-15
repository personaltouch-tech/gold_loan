from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from .schema import SettingsAccessRequest
from .service import verify_settings_access

from app.config.database import get_db

from .schema import (
    SecuritySettingUpdate,
    SecurityVerifyRequest
)

from .service import (
    get_all_settings,
    update_setting,
    verify_security_action
)


router = APIRouter(
    prefix="/security",
    tags=["Security"]
)


@router.get("/settings")
def get_security_settings(
    db: Session = Depends(get_db)
):
    return get_all_settings(db)


@router.put("/settings/{action}")
def update_security_setting(
    action: str,
    payload: SecuritySettingUpdate,
    db: Session = Depends(get_db)
):
    return update_setting(
        db=db,
        action=action,
        data=payload
    )


@router.post("/verify")
def verify_security(
    payload: SecurityVerifyRequest,
    db: Session = Depends(get_db)
):
    return verify_security_action(
        db=db,
        data=payload
    )

@router.post("/settings-access")
def settings_access(
    payload: SettingsAccessRequest,
    db: Session = Depends(get_db)
):
    return verify_settings_access(
        db=db,
        data=payload
    )
