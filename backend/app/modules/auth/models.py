from sqlalchemy import Column, Integer, String, Float, Date
from datetime import date
# Import Base from database.py
from app.config.database import Base 


class GoldRate(Base):
    __tablename__ = "gold_rates"
    id = Column(Integer, primary_key=True, index=True)
    date = Column(Date, default=date.today, unique=True, index=True)
    rate_24k = Column(Float, nullable=False)
    rate_silver = Column(Float,nullable=False,default=0.0)