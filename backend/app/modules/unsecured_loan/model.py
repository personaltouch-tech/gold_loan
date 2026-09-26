from sqlalchemy.orm import Relationship
from app.config.database import Base
from sqlalchemy import Column, String, Float, Integer, Boolean, DateTime, ForeignKey

class UnsecuredLoanCustomer(Base):
    __tablename__ = "unsecured_loan"
    id = Column(Integer, primary_key=True, index=True)
    customer_name = Column(String)
    customer_mobile_number = Column(String)
    customer_address = Column(String)
    is_active = Column(Boolean, default=True)

    unseacuredLoans = Relationship("UnsecuredLoans", back_populates="unsecured_loan")
    nested_kisht = Relationship("nested_kisht", back_populates="unsecured_loan")
    
class UnsecuredLoans(Base):
    __tablename__ = "unsecured_loans"
    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("unsecured_loan.id"))
    loan_amount = Column(Float)
    calculation_amount = Column(Float)
    monthly_interest_rate = Column(Float)
    pledge_date = Column(DateTime)
    today_date = Column(DateTime)
    is_privet = Column(Boolean, default=False)
    
    total_months = Column(Integer)
    total_interest = Column(Float)
    total_payable_amount = Column(Float)
    remaining_amount = Column(Float)
    
    is_completed = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)

    unsecured_loan = Relationship("UnsecuredLoanCustomer", back_populates="unseacuredLoans")
    
class nested_kisht(Base):
    __tablename__ = "nested_kisht"
    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("unsecured_loan.id"))
    loan_id = Column(Integer, ForeignKey("unsecured_loans.id"))
    nested_kisht = Column(Float)
    nested_kisht_date = Column(DateTime)
    pendding_amount = Column(Float, default=0.0)
    payment_type = Column(String, default="interest")  # "interest" or "principal"

    is_active = Column(Boolean, default=True)

    unsecured_loan = Relationship("UnsecuredLoanCustomer", back_populates="nested_kisht")