from datetime import date
from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.modules.user.models import User
from app.modules.auth.models import GoldRate
from app.modules.auth.schema import LoginRequest


def login_user(db: Session, data: LoginRequest):
    count = 0
    # 1. Find user
    if count >= 5:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Too many failed login attempts"
        )
    user = (
        db.query(User)
        .filter(
            User.username == data.username.strip()
        )
        .first()
    )

    # 2. User not found
    if not user:
        count = count + 1
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials"
        )

    # 3. Password check
    if user.password != data.password:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials"
        )

    # 4. Use the date selected on the login page
    business_date = data.simulation_date

    # 5. Find Gold/Silver rate for that date
    gold_record = (
        db.query(GoldRate)
        .filter(
            GoldRate.date == business_date
        )
        .first()
    )

    # 6. Update existing record
    if gold_record:

        gold_record.rate_24k = data.today_gold_rate
        gold_record.rate_silver = data.today_silver_rate

    # 7. Create new record
    else:

        gold_record = GoldRate(
            date=business_date,
            rate_24k=data.today_gold_rate,
            rate_silver=data.today_silver_rate
        )

        db.add(gold_record)

    # 8. Save
    db.commit()
    db.refresh(gold_record)

    # 9. Return
    return {
        "message": "Login successful",
        "username": user.username,
        "today_gold_rate": gold_record.rate_24k,
        "today_silver_rate": gold_record.rate_silver,
        "simulation_date": gold_record.date
    }


def update_rates_service(db: Session, data):
    business_date = data.simulation_date

    gold_record = (
        db.query(GoldRate)
        .filter(
            GoldRate.date == business_date
        )
        .first()
    )

    if gold_record:
        gold_record.rate_24k = data.today_gold_rate
        gold_record.rate_silver = data.today_silver_rate
    else:
        gold_record = GoldRate(
            date=business_date,
            rate_24k=data.today_gold_rate,
            rate_silver=data.today_silver_rate
        )
        db.add(gold_record)

    db.commit()
    db.refresh(gold_record)

    return {
        "message": "Market rates and simulation date updated successfully",
        "today_gold_rate": gold_record.rate_24k,
        "today_silver_rate": gold_record.rate_silver,
        "simulation_date": gold_record.date
    }