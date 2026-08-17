from pydantic import BaseModel
from datetime import date
from typing import Optional

class ItemCreate(BaseModel):
    asset_type: str = "gold"  # "gold" | "silver"
    item_name: str
    gross_weight: float
    stone_weight: float = 0.0
    purity_percentage: float
    security_percentage: float = 20.0
    monthly_interest_rate: float = 2.0
    pledge_date: Optional[date] = None
    months: int = 12
    actual_loan_amount: float
    locker: str = "Locker A"
    buy_gold_rate: Optional[float] = None
    buy_silver_rate: Optional[float] = None
    is_privet: Optional[bool] = False

# Alias for backwards compatibility if needed
GoldItemCreate = ItemCreate

class CustomerCreate(BaseModel):
    name: str
    mobile: str
    address: str
    gold_item: ItemCreate

class createLocker(BaseModel):
    name: str
    status: str = "active"
    is_activate: bool = True

class SilverPriceVerify(BaseModel):
    silver_price: float

