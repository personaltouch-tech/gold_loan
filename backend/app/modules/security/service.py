from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from datetime import date

from sqlalchemy.orm import Session

from app.modules.auth.models import GoldRate
from .schema import SettingsAccessRequest

from .models import SecuritySetting
from .schema import (
    SecuritySettingUpdate,
    SecurityVerifyRequest
)
from app.utils.password_hased import hash_password, verify_password


ALLOWED_ACTIONS = {
    "ADD_CUSTOMER",
    "EDIT_CUSTOMER",
    "DELETE_CUSTOMER",
    "ADD_ITEM",
    "EDIT_ITEM",
    "DELETE_ITEM",
    "LOCKER_OPEN",
    "EDIT_UNSECURED_LOAN",
    "DELETE_UNSECURED_LOAN",
    "LOAN_SECURITY_VIEW",
    "ANALYTICS_VIEW",
    "RISK_ASSESSMENT_VIEW",
    "UNSECURED_LOAN_VIEW"
}


def validate_action(action: str):
    action = action.strip().upper()

    if action not in ALLOWED_ACTIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid security action"
        )

    return action


def get_all_settings(db: Session):

    settings = (
        db.query(SecuritySetting)
        .order_by(SecuritySetting.action)
        .all()
    )

    return [
        {
            "action": setting.action,
            "is_enabled": setting.is_enabled
        }
        for setting in settings
    ]


def update_setting(
    db: Session,
    action: str,
    data: SecuritySettingUpdate
):
    action = validate_action(action)

    setting = (
        db.query(SecuritySetting)
        .filter(SecuritySetting.action == action)
        .first()
    )

    if not setting:
        # When first creating the setting,
        # a password is required only if protection is ON
        if data.is_enabled and not data.password.strip():
            raise HTTPException(
                status_code=400,
                detail="Password is required when protection is ON"
            )

        password_hash = (
            hash_password(data.password)
            if data.password.strip()
            else ""
        )

        setting = SecuritySetting(
            action=action,
            is_enabled=data.is_enabled,
            password_hash=password_hash
        )

        db.add(setting)

    else:
        setting.is_enabled = data.is_enabled

        # Update password only when a new password was entered
        if data.password.strip():
            setting.password_hash = hash_password(
                data.password
            )

        # If turning OFF, keep the old password hash.
        # It can be reused if protection is turned ON later.

    db.commit()
    db.refresh(setting)

    return {
        "action": setting.action,
        "is_enabled": setting.is_enabled
    }


def verify_security_action(
    db: Session,
    data: SecurityVerifyRequest
):
    action = validate_action(data.action)

    setting = (
        db.query(SecuritySetting)
        .filter(
            SecuritySetting.action == action
        )
        .first()
    )

    if not setting:
        # Default behavior: Protection OFF if not configured yet
        return {
            "verified": True,
            "action": action
        }

    # Protection OFF → no password required
    if not setting.is_enabled:
        return {
            "verified": True,
            "action": action
        }

    # Protection ON → password MUST match
    if not data.password.strip():
        raise HTTPException(
            status_code=401,
            detail="Security password required"
        )

    if not verify_password(
        data.password,
        setting.password_hash
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid security password"
        )

    return {
        "verified": True,
        "action": action
    }




def verify_settings_access(
    db: Session,
    data: SettingsAccessRequest
):
    entered_rate = float(data.gold_rate)

    # 1. If simulation_date is passed, check rate for that specific date
    if data.simulation_date:
        sim_record = (
            db.query(GoldRate)
            .filter(GoldRate.date == data.simulation_date)
            .first()
        )
        if sim_record and abs(float(sim_record.rate_24k) - entered_rate) < 0.01:
            return {"verified": True}

    # 2. Check for date.today()
    today = date.today()
    today_record = (
        db.query(GoldRate)
        .filter(GoldRate.date == today)
        .first()
    )
    if today_record and abs(float(today_record.rate_24k) - entered_rate) < 0.01:
        return {"verified": True}

    # 3. Check latest recorded GoldRate in the database
    latest_record = (
        db.query(GoldRate)
        .order_by(GoldRate.date.desc())
        .first()
    )
    if latest_record and abs(float(latest_record.rate_24k) - entered_rate) < 0.01:
        return {"verified": True}

    # 4. Check if entered_rate matches ANY gold rate recorded in GoldRate table
    any_record = (
        db.query(GoldRate)
        .filter(GoldRate.rate_24k == entered_rate)
        .first()
    )
    if any_record:
        return {"verified": True}

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="password is incorrect"
    )    

