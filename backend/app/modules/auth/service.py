from datetime import date
from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from app.modules.user.models import User
from app.modules.auth.models import GoldRate
from app.modules.auth.schema import LoginRequest

def login_user(db: Session, data: LoginRequest):
    user = db.query(User).filter(User.username == data.username).first()
    print(user.password)
    if not user or user.password != data.password:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials"
        )

    today = date.today()
    gold_record = db.query(GoldRate).filter(GoldRate.date == today).first()

    if gold_record:
        gold_record.rate_24k = data.today_gold_rate
        gold_record.rate_silver = data.today_silver_rate
    else:
        gold_record = GoldRate(date=today, rate_24k=data.today_gold_rate,rate_silver=data.today_silver_rate)
        db.add(gold_record)

    db.commit()
    db.refresh(gold_record)

    return {
        "message": "Login successful",
        "username": user.username,
        "today_gold_rate": gold_record.rate_24k,
        "today_silver_rate": gold_record.rate_silver,
        "simulation_date": gold_record.date
    }