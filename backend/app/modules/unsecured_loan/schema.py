import re
from datetime import date
from typing import Optional
from pydantic import BaseModel, Field, field_validator


class UnsecuredLoanBase(BaseModel):
    loan_amount: float = Field(..., gt=0, description="Loan amount (must be > 0)")
    monthly_interest_rate: float = Field(..., ge=0, le=100, description="Monthly interest rate % (0 to 100)")
    pledge_date: date = Field(..., description="Date of pledge")


class createUnseacuredLoan(BaseModel):
    customer_name: str = Field(..., description="Name of the customer (letters & spaces only)")
    customer_mobile_number: str = Field(..., description="Mobile number of the customer (10 digits)")
    customer_address: str = Field(..., description="Address of the customer")
    loan_amount: float = Field(..., gt=0, description="Loan amount")
    monthly_interest_rate: float = Field(..., ge=0, le=100, description="Monthly interest rate (%)")
    pledge_date: date = Field(..., description="Date of pledge")
    today_date: date = Field(..., description="Date of today")

    @field_validator("customer_name")
    @classmethod
    def validate_name(cls, v: str) -> str:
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

    @field_validator("customer_mobile_number")
    @classmethod
    def validate_mobile(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Mobile number is required.")
        cleaned = v.strip()
        if not re.match(r"^\d{10}$", cleaned):
            raise ValueError("Mobile number must be exactly 10 digits (0-9).")
        return cleaned

    @field_validator("customer_address")
    @classmethod
    def validate_address(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Customer address is required.")
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Address must be at least 2 characters long.")
        if re.search(r"[`'\";<>\\]", cleaned):
            raise ValueError("Address contains forbidden symbols (` ' \" ; < > \\).")
        return cleaned


class addUnsecuredLoan(BaseModel):
    customer_id: int = Field(..., description="Customer ID")
    loan_amount: float = Field(..., gt=0, description="Loan amount")
    monthly_interest_rate: float = Field(..., ge=0, le=100, description="Monthly interest rate (%)")
    pledge_date: date = Field(..., description="Date of pledge")
    today_date: date = Field(..., description="Date of today")


class UnsecuredLoanResponse(BaseModel):
    customer_name: str = Field(..., description="Name of the customer")
    customer_mobile_number: str = Field(..., description="Mobile number of the customer")
    customer_address: str = Field(..., description="Address of the customer")
    loan_amount: float = Field(..., gt=0, description="Loan amount")
    monthly_interest_rate: float = Field(..., ge=0, le=100, description="Monthly interest rate (%)")
    pledge_date: date = Field(..., description="Date of pledge")
    today_date: date = Field(..., description="Date of today")


class updateUnsecuredLoan(BaseModel):
    customer_id: int = Field(..., description="Customer ID")
    loan_id: int = Field(..., description="Loan ID")
    loan_amount: float = Field(..., gt=0, description="Loan amount")
    monthly_interest_rate: float = Field(..., ge=0, le=100, description="Monthly interest rate (%)")
    pledge_date: date = Field(..., description="Date of pledge")
    today_date: date = Field(..., description="Date of today")


class deleteUnsecuredLoan(BaseModel):
    loan_id: int = Field(..., description="Loan ID")


class add_kishat(BaseModel):
    customer_id: int = Field(..., description="Customer ID")
    loan_id: int = Field(..., description="Loan ID")
    amount_of_kishat: float = Field(..., gt=0, description="Amount of kishat (must be > 0)")
    today_date: date = Field(..., description="Date of today")
    pendding_amount: Optional[float] = Field(None, description="Pending amount")
    payment_type: Optional[str] = Field("interest", description="Type of payment: 'interest' or 'principal'")


class KishatResponse(BaseModel):
    status: str
    message: str