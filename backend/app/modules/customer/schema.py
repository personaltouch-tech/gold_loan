from pydantic import BaseModel,Field
from datetime import date
from typing import Optional, Literal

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


class LoanPaymentCreate(BaseModel):
    loan_id: int
    amount: float = Field(..., gt=0)
    payment_date: date | None = None              


class ChildLoanCreate(BaseModel):
    item_id: int
    item_type: Literal["gold", "silver"]
    amount: float = Field(..., gt=0)
    interest_rate: float = Field(default=2.0, gt=0)
    start_date: date | None = None


class LoanUpdate(BaseModel):
    principal_amount: float = Field(..., gt=0)
    outstanding_principal: float = Field(..., ge=0)
    interest_rate: float = Field(..., gt=0)
    start_date: date
    status: Literal["OPEN", "CLOSED"] = "OPEN"
    
