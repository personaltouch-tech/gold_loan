from sqlalchemy import Column, Integer, String, Float, ForeignKey, Date, Boolean, Index
from sqlalchemy.orm import relationship
from app.config.database import Base
from datetime import date


class Customer(Base):
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True, nullable=False)
    mobile = Column(String, unique=True, index=True, nullable=False)
    address = Column(String, nullable=False)
    is_active = Column(Boolean, default=True, index=True)

    gold_items = relationship("GoldItem", back_populates="customer")
    silver_items = relationship("SilverItem", back_populates="customer")
    gold_silver_items = relationship("GoldSilverItem", back_populates="customer")


class GoldItem(Base):
    __tablename__ = "gold_items"

    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=False, index=True)
    item_name = Column(String, nullable=False)
    gross_weight = Column(Float, nullable=False)
    stone_weight = Column(Float, default=0.0)
    purity_percentage = Column(Float, nullable=False)
    security_percentage = Column(Float, default=20.0)
    monthly_interest_rate = Column(Float, default=2.0)
    pledge_date = Column(Date, default=date.today)
    months = Column(Integer, nullable=False)
    actual_loan_amount = Column(Float, nullable=False)
    locker_id = Column(Integer, ForeignKey("locker.id"), nullable=True, index=True)
    buy_gold_rate = Column(Float, nullable=False, default=145000.0)
    pledge_value = Column(Float, default=0.0, nullable=True)
    is_privet = Column(Boolean, default=False, index=True)
    is_active = Column(Boolean, default=True, index=True)

    __table_args__ = (
        Index("ix_gold_items_privet_active", "is_privet", "is_active"),
    )

    customer = relationship("Customer", back_populates="gold_items")
    locker = relationship("locker", back_populates="gold_items")


class SilverItem(Base):
    __tablename__ = "silver_items"

    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=False, index=True)
    item_name = Column(String, nullable=False)
    gross_weight = Column(Float, nullable=False)
    stone_weight = Column(Float, default=0.0)
    purity_percentage = Column(Float, nullable=False)
    security_percentage = Column(Float, default=20.0)
    monthly_interest_rate = Column(Float, default=2.0)
    pledge_date = Column(Date, default=date.today)
    months = Column(Integer, nullable=False)
    actual_loan_amount = Column(Float, nullable=False)
    locker_id = Column(Integer, ForeignKey("locker.id"), nullable=True, index=True)
    buy_silver_rate = Column(Float, nullable=False, default=233000.0)
    pledge_value = Column(Float, default=0.0, nullable=True)
    is_privet = Column(Boolean, default=False, index=True)
    is_active = Column(Boolean, default=True, index=True)

    __table_args__ = (
        Index("ix_silver_items_privet_active", "is_privet", "is_active"),
    )

    customer = relationship("Customer", back_populates="silver_items")
    locker = relationship("locker", back_populates="silver_items")


class GoldSilverItem(Base):
    __tablename__ = "gold_silver_items"

    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=False, index=True)
    item_name = Column(String, nullable=False)

    # Gold Collateral Details
    gold_item_name = Column(String, nullable=False)
    gold_gross_weight = Column(Float, nullable=False)
    gold_stone_weight = Column(Float, default=0.0)
    gold_purity_percentage = Column(Float, nullable=False)
    buy_gold_rate = Column(Float, nullable=False, default=145000.0)
    gold_pledge_value = Column(Float, default=0.0, nullable=True)

    # Silver Collateral Details
    silver_item_name = Column(String, nullable=False)
    silver_gross_weight = Column(Float, nullable=False)
    silver_stone_weight = Column(Float, default=0.0)
    silver_purity_percentage = Column(Float, nullable=False)
    buy_silver_rate = Column(Float, nullable=False, default=233000.0)
    silver_pledge_value = Column(Float, default=0.0, nullable=True)

    # Shared Loan Terms
    security_percentage = Column(Float, default=20.0)
    monthly_interest_rate = Column(Float, default=2.0)
    pledge_date = Column(Date, default=date.today)
    months = Column(Integer, nullable=False)
    actual_loan_amount = Column(Float, nullable=False)
    locker_id = Column(Integer, ForeignKey("locker.id"), nullable=True, index=True)
    pledge_value = Column(Float, default=0.0, nullable=True)
    is_privet = Column(Boolean, default=False, index=True)
    is_active = Column(Boolean, default=True, index=True)

    __table_args__ = (
        Index("ix_gold_silver_items_privet_active", "is_privet", "is_active"),
    )

    customer = relationship("Customer", back_populates="gold_silver_items")
    locker = relationship("locker", back_populates="gold_silver_items")


class locker(Base):
    __tablename__ = "locker"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    status = Column(String, nullable=False, default="active")
    is_activate = Column(Boolean, nullable=False, default=True)
    gold_items = relationship("GoldItem", back_populates="locker")
    silver_items = relationship("SilverItem", back_populates="locker")
    gold_silver_items = relationship("GoldSilverItem", back_populates="locker")

    is_privet = Column(Boolean, default=False, index=True)    



class LoanAccount(Base):
    __tablename__ = "loan_accounts"

    id = Column(Integer, primary_key=True, index=True)
    item_id = Column(Integer, nullable=False, index=True)
    item_type = Column(String, nullable=False)  # gold / silver

    parent_loan_id = Column(Integer, ForeignKey("loan_accounts.id"), nullable=True) 
    loan_type = Column(String, nullable=False, default="PARENT")
    sequence_no = Column(Integer, nullable=False, default=0)

    principal_amount = Column(Float, nullable=False)
    outstanding_principal = Column(Float, nullable=False)
    interest_rate = Column(Float, nullable=False, default=2.0)

    start_date = Column(Date, nullable=False, default=date.today)
    status = Column(String, nullable=False, default="OPEN", index=True)
    is_active = Column(Boolean, default=True, index=True)

    __table_args__ = (
        Index("ix_loan_accounts_lookup", "item_id", "item_type", "status"),
    )

    parent_loan = relationship(
        "LoanAccount",
        remote_side=[id],
        back_populates="child_loans"
    )

    child_loans = relationship(
        "LoanAccount",
        back_populates="parent_loan"
    )

    payments = relationship(
        "LoanPayment",
        back_populates="loan",
        cascade="all, delete-orphan"
    )


class LoanPayment(Base):
    __tablename__ = "loan_payments"

    id = Column(Integer, primary_key=True, index=True)
    loan_id = Column(Integer, ForeignKey("loan_accounts.id"), nullable=False)
    payment_date = Column(Date, nullable=False, default=date.today)

    amount = Column(Float, nullable=False)
    interest_paid = Column(Float, nullable=False, default=0.0)
    principal_paid = Column(Float, nullable=False, default=0.0)

    loan = relationship(
        "LoanAccount",
        back_populates="payments"
    )    

class LoanPaymentTransaction(Base):
    __tablename__ = "loan_payment_transactions"

    id = Column(Integer, primary_key=True, index=True)
    payment_date = Column(Date, nullable=False, default=date.today)
    total_amount = Column(Float, nullable=False)

    allocations = relationship(
        "LoanPaymentAllocation",
        back_populates="transaction",
        cascade="all, delete-orphan"
    )


class LoanPaymentAllocation(Base):
    __tablename__ = "loan_payment_allocations"

    id = Column(Integer, primary_key=True, index=True)

    transaction_id = Column(
        Integer,
        ForeignKey("loan_payment_transactions.id"),
        nullable=False
    )

    loan_id = Column(
        Integer,
        ForeignKey("loan_accounts.id"),
        nullable=False
    )

    interest_paid = Column(Float, nullable=False, default=0.0)
    principal_paid = Column(Float, nullable=False, default=0.0)

    transaction = relationship(
        "LoanPaymentTransaction",
        back_populates="allocations"
    )

    loan = relationship("LoanAccount")    