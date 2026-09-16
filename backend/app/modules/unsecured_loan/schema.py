from pydantic import BaseModel, Field
from datetime import date
from typing import Optional

class UnsecuredLoanBase(BaseModel):
    loan_amount: float = Field(..., gt=0, description="Loan amount")
    monthly_interest_rate: float = Field(..., ge=0, le=100, description="Monthly interest rate (%)")
    pledge_date: date = Field(..., description="Date of pledge")

class createUnseacuredLoan(BaseModel):
    customer_name : str = Field(..., description="Name of the customer")
    customer_mobile_number : str = Field(..., description="Mobile number of the customer")
    customer_address : str = Field(..., description="Address of the customer")
    loan_amount: float = Field(..., gt=0, description="Loan amount")
    monthly_interest_rate: float = Field(..., ge=0, le=100, description="Monthly interest rate (%)")
    pledge_date: date = Field(..., description="Date of pledge")
    today_date : date = Field(..., description="Date of today")

class addUnsecuredLoan(BaseModel):
    customer_id : int = Field(..., description="Customer ID")
    loan_amount: float = Field(..., gt=0, description="Loan amount")
    monthly_interest_rate: float = Field(..., ge=0, le=100, description="Monthly interest rate (%)")
    pledge_date: date = Field(..., description="Date of pledge")
    today_date : date = Field(..., description="Date of today")
    
class UnsecuredLoanResponse(BaseModel):
    customer_name : str = Field(..., description="Name of the customer")
    customer_mobile_number : str = Field(..., description="Mobile number of the customer")
    customer_address : str = Field(..., description="Address of the customer")
    loan_amount: float = Field(..., gt=0, description="Loan amount")
    monthly_interest_rate: float = Field(..., ge=0, le=100, description="Monthly interest rate (%)")
    pledge_date: date = Field(..., description="Date of pledge")
    today_date : date = Field(..., description="Date of today")

class updateUnsecuredLoan(BaseModel):
    customer_id : int = Field(..., description="Customer ID")
    loan_id : int = Field(..., description="Loan ID")
    loan_amount: float = Field(..., gt=0, description="Loan amount")
    monthly_interest_rate: float = Field(..., ge=0, le=100, description="Monthly interest rate (%)")
    pledge_date: date = Field(..., description="Date of pledge")
    today_date : date = Field(..., description="Date of today")

class deleteUnsecuredLoan(BaseModel):
    loan_id : int = Field(..., description="Loan ID")
    
class add_kishat(BaseModel):
    customer_id : int = Field(..., description="Customer ID")
    loan_id : int = Field(..., description="Loan ID")
    amount_of_kishat : float = Field(..., description="Amount of kishat") 
    today_date : date = Field(..., description="Date of today")
    pendding_amount : Optional[float] = Field(None, description="Pending amount")
    payment_type : Optional[str] = Field("interest", description="Type of payment: 'interest' or 'principal'")

class KishatResponse(BaseModel):
    status: str
    message: str