import re
from datetime import date
from typing import Optional, Literal
from pydantic import BaseModel, Field, field_validator, model_validator


def _clean_letter_name(v: str, field_label: str) -> str:
    if not v or not v.strip():
        raise ValueError(f"{field_label} is required and cannot be empty.")
    cleaned = v.strip()
    if not re.match(r"^[a-zA-Z\s]+$", cleaned):
        raise ValueError(f"{field_label} must contain only alphabetic letters and spaces (no symbols or numbers like ` ' . ;).")
    if len(cleaned) < 2:
        raise ValueError(f"{field_label} must be at least 2 characters long.")
    return cleaned


class ItemCreate(BaseModel):
    asset_type: str = "gold"  # "gold" | "silver" | "gold_silver"
    item_name: Optional[str] = None
    gross_weight: Optional[float] = Field(default=None, gt=0, description="Gross weight in grams (must be > 0)")
    stone_weight: float = Field(default=0.0, ge=0, description="Stone weight in grams (must be >= 0)")
    purity_percentage: Optional[float] = Field(default=None, gt=0, le=100, description="Purity % (0.1 to 100)")

    # Combined Gold + Silver fields (used when asset_type == "gold_silver")
    gold_item_name: Optional[str] = None
    gold_gross_weight: Optional[float] = Field(default=None, gt=0)
    gold_stone_weight: float = Field(default=0.0, ge=0)
    gold_purity_percentage: Optional[float] = Field(default=None, gt=0, le=100)

    silver_item_name: Optional[str] = None
    silver_gross_weight: Optional[float] = Field(default=None, gt=0)
    silver_stone_weight: float = Field(default=0.0, ge=0)
    silver_purity_percentage: Optional[float] = Field(default=None, gt=0, le=100)

    security_percentage: float = Field(default=20.0, ge=0, le=100, description="Security margin % (0 to 100)")
    monthly_interest_rate: float = Field(default=2.0, ge=0, le=100, description="Monthly interest rate % (0 to 100)")
    pledge_date: Optional[date] = None
    months: int = Field(default=12, ge=1, le=240, description="Tenure in months (1 to 240)")
    actual_loan_amount: float = Field(..., ge=0, description="Actual loan amount given")
    locker: str = "Locker A"
    buy_gold_rate: Optional[float] = None
    buy_silver_rate: Optional[float] = None
    pledge_value: Optional[float] = None
    is_privet: Optional[bool] = False

    @field_validator("locker")
    @classmethod
    def validate_locker(cls, v: str) -> str:
        if not v or not v.strip():
            return "Locker A"
        cleaned = v.strip()
        if re.search(r"[`'\";<>\\]", cleaned):
            raise ValueError("Locker name contains forbidden symbols (` ' \" ; < > \\).")
        return cleaned

    @model_validator(mode="after")
    def validate_asset_fields(self):
        if self.asset_type == "gold_silver":
            self.gold_item_name = _clean_letter_name(self.gold_item_name or "", "Gold item name")
            self.silver_item_name = _clean_letter_name(self.silver_item_name or "", "Silver item name")

            if self.gold_gross_weight is None or self.gold_gross_weight <= 0:
                raise ValueError("Gold gross weight must be greater than 0.")
            if self.gold_stone_weight >= self.gold_gross_weight:
                raise ValueError("Gold stone weight must be strictly less than gold gross weight.")
            if self.gold_purity_percentage is None or not (0 < self.gold_purity_percentage <= 100):
                raise ValueError("Gold purity percentage must be between 0.1 and 100.")

            if self.silver_gross_weight is None or self.silver_gross_weight <= 0:
                raise ValueError("Silver gross weight must be greater than 0.")
            if self.silver_stone_weight >= self.silver_gross_weight:
                raise ValueError("Silver stone weight must be strictly less than silver gross weight.")
            if self.silver_purity_percentage is None or not (0 < self.silver_purity_percentage <= 100):
                raise ValueError("Silver purity percentage must be between 0.1 and 100.")

            if not self.item_name or not self.item_name.strip():
                self.item_name = f"{self.gold_item_name} + {self.silver_item_name}"
            else:
                self.item_name = self.item_name.strip()

            self.gross_weight = round(self.gold_gross_weight + self.silver_gross_weight, 3)
            self.stone_weight = round(self.gold_stone_weight + self.silver_stone_weight, 3)
            if self.purity_percentage is None:
                self.purity_percentage = self.gold_purity_percentage
        else:
            self.item_name = _clean_letter_name(self.item_name or "", "Item name")
            if self.gross_weight is None or self.gross_weight <= 0:
                raise ValueError("Gross weight must be greater than 0.")
            if self.stone_weight >= self.gross_weight:
                raise ValueError("Stone weight must be strictly less than gross weight.")
            if self.purity_percentage is None or not (0 < self.purity_percentage <= 100):
                raise ValueError("Purity percentage must be between 0.1 and 100.")
        return self


# Alias for backwards compatibility
GoldItemCreate = ItemCreate


class CustomerCreate(BaseModel):
    name: str
    mobile: str
    address: str
    gold_item: ItemCreate

    @field_validator("name")
    @classmethod
    def validate_customer_name(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Customer name is required.")
        cleaned = v.strip()
        if not re.match(r"^[a-zA-Z\s]+$", cleaned):
            raise ValueError("Customer name must only contain letters and spaces (no numbers or symbols like ` ' . ;).")
        if len(cleaned) < 2:
            raise ValueError("Customer name must be at least 2 characters long.")
        if len(cleaned) > 80:
            raise ValueError("Customer name cannot exceed 80 characters.")
        return cleaned

    @field_validator("mobile")
    @classmethod
    def validate_mobile(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Mobile number is required.")
        cleaned = v.strip()
        if not re.match(r"^\d{10}$", cleaned):
            raise ValueError("Mobile number must be exactly 10 digits (0-9).")
        return cleaned

    @field_validator("address")
    @classmethod
    def validate_address(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Address is required.")
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Address must be at least 2 characters long.")
        if re.search(r"[`'\";<>\\]", cleaned):
            raise ValueError("Address contains forbidden symbols (` ' \" ; < > \\).")
        return cleaned


class createLocker(BaseModel):
    name: str
    status: str = "active"
    is_activate: bool = True

    @field_validator("name")
    @classmethod
    def validate_locker_name(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Locker name cannot be empty.")
        cleaned = v.strip()
        if re.search(r"[`'\";<>\\]", cleaned):
            raise ValueError("Locker name contains forbidden symbols (` ' \" ; < > \\).")
        return cleaned


class SilverPriceVerify(BaseModel):
    silver_price: float = Field(..., gt=0)


class LoanPaymentCreate(BaseModel):
    loan_id: int
    amount: float = Field(..., gt=0)
    payment_date: date | None = None


class ChildLoanCreate(BaseModel):
    item_id: int
    item_type: Literal["gold", "silver", "gold_silver"]
    amount: float = Field(..., gt=0)
    interest_rate: float = Field(default=2.0, ge=0, le=100)
    start_date: date | None = None


class LoanUpdate(BaseModel):
    principal_amount: float = Field(..., gt=0)
    outstanding_principal: float = Field(..., ge=0)
    interest_rate: float = Field(..., ge=0, le=100)
    start_date: date
    status: Literal["OPEN", "CLOSED"] = "OPEN"
