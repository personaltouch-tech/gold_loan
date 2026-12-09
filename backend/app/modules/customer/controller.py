"""
Customer Module - Main Central Controller
This file serves as the main controller. All router requests call into this file,
which delegates execution to dedicated feature-specific child controllers in `controllers/`.
"""

from datetime import date
from typing import Optional
from sqlalchemy.orm import Session

from app.modules.customer import schema
from app.modules.customer.controllers import (
    locker_controller,
    loan_stack_controller,
    customer_item_controller,
    dashboard_controller,
    analytics_controller,
)


def get_locker_by_name(db: Session, locker_name: str):
    """Retrieve active locker by name or default to Locker A"""
    return locker_controller.get_locker_by_name(db=db, locker_name=locker_name)


def create_locker(db: Session, payload: schema.createLocker):
    """Create or update a locker record"""
    return locker_controller.create_locker(db=db, payload=payload)


def get_locker(db: Session):
    """Get list of all active lockers"""
    return locker_controller.get_locker(db=db)


def get_locker_id(db: Session, locker_name: str):
    """Get locker record by exact name"""
    return locker_controller.get_locker_id(db=db, locker_name=locker_name)


def update_locker(db: Session, locker_id: int, payload: schema.createLocker):
    """Update locker details"""
    return locker_controller.update_locker(db=db, locker_id=locker_id, payload=payload)


def delete_locker(db: Session, locker_id: int):
    """Soft-delete a locker"""
    return locker_controller.delete_locker(db=db, locker_id=locker_id)


def get_locker_inventory(
    db: Session,
    today_date: Optional[date] = None,
    include_private: bool = False
):
    """Get all lockers and the gold/silver items available inside each"""
    return locker_controller.get_locker_inventory(
        db=db,
        today_date=today_date,
        include_private=include_private
    )


# ============================================================================
# 2. CUSTOMER & ITEM MANAGEMENT
# Child Controller: controllers/customer_item_controller.py
# ============================================================================

def create_customer_with_item(db: Session, payload: schema.CustomerCreate):
    """Register a new/existing customer and pledge a gold or silver item"""
    return customer_item_controller.create_customer_with_item(db=db, payload=payload)


def add_item_to_existing_customer(db: Session, customer_id: int, item: schema.ItemCreate):
    """Add a new gold/silver pledge item to an existing customer"""
    return customer_item_controller.add_item_to_existing_customer(db=db, customer_id=customer_id, item=item)


def update_customer_item(db: Session, item_id: int, payload: schema.ItemCreate):
    """Update item specifications, valuation, and synchronize parent loan"""
    return customer_item_controller.update_customer_item(db=db, item_id=item_id, payload=payload)


def delete_single_item(db: Session, item_id: int, item_type: Optional[str] = None):
    """Soft delete an item so it moves to History and can be recovered"""
    return customer_item_controller.delete_single_item(db=db, item_id=item_id, item_type=item_type)


def recover_single_item(db: Session, item_id: int, item_type: Optional[str] = None):
    """Recover a soft-deleted gold/silver item back to its original place"""
    return customer_item_controller.recover_single_item(db=db, item_id=item_id, item_type=item_type)


def hard_delete_customer(db: Session, customer_id: int):
    """Permanently delete a customer and all their gold/silver items from the database"""
    return customer_item_controller.hard_delete_customer(db=db, customer_id=customer_id)


def verify_silver_price(db: Session, silver_price: float):
    """Verify submitted silver price against current database rate"""
    return customer_item_controller.verify_silver_price(db=db, silver_price=silver_price)

# ============================================================================
# 3. MULTI-TIER LOAN STACK & REPAYMENTS
# Child Controller: controllers/loan_stack_controller.py
# ============================================================================

def ensure_parent_loan_initialized(db: Session, item_id: int, item_type: str, item=None):
    """Ensure parent loan account exists for an item"""
    return loan_stack_controller.ensure_parent_loan_initialized(db=db, item_id=item_id, item_type=item_type, item=item)


def override_item_calculations_with_loan_stack(
    db: Session,
    item_id: int,
    item_type: str,
    calc: dict,
    today_date: date,
    preloaded_loans: Optional[list] = None
):
    """Override single item interest and recoverable with full loan stack values"""
    return loan_stack_controller.override_item_calculations_with_loan_stack(
        db=db, item_id=item_id, item_type=item_type, calc=calc, today_date=today_date, preloaded_loans=preloaded_loans
    )


def add_child_loan(
    db: Session,
    item_id: int,
    item_type: str,
    amount: float,
    interest_rate: float = 2.0,
    start_date: date = None
):
    """Add a top-up (child) loan to an existing pledged item"""
    return loan_stack_controller.add_child_loan(
        db=db,
        item_id=item_id,
        item_type=item_type,
        amount=amount,
        interest_rate=interest_rate,
        start_date=start_date,
    )


def get_loan_stack(db: Session, item_id: int, item_type: str, today_date: date = None):
    """Retrieve full loan stack with interest calculations and available top-up limits"""
    return loan_stack_controller.get_loan_stack(
        db=db, item_id=item_id, item_type=item_type, today_date=today_date
    )


def make_loan_payment(db: Session, loan_id: int, amount: float, payment_date: date = None):
    """Process repayments: interest first, then newest child principal, then parent principal"""
    return loan_stack_controller.make_loan_payment(
        db=db, loan_id=loan_id, amount=amount, payment_date=payment_date
    )


def update_loan_account(db: Session, loan_id: int, payload: schema.LoanUpdate):
    """Update individual loan account terms and sync to parent item if applicable"""
    return loan_stack_controller.update_loan_account(db=db, loan_id=loan_id, payload=payload)


def soft_delete_child_loan(db: Session, loan_id: int):
    """Soft-delete a child loan entry"""
    return loan_stack_controller.soft_delete_child_loan(db=db, loan_id=loan_id)


def recover_child_loan(db: Session, loan_id: int):
    """Recover a soft-deleted child loan entry"""
    return loan_stack_controller.recover_child_loan(db=db, loan_id=loan_id)


def get_customer_history(db: Session, customer_id: int):
    """Fetch full loan account and payment transaction history for a specific customer"""
    return loan_stack_controller.get_customer_history(db=db, customer_id=customer_id)


# ============================================================================
# 4. DASHBOARDS & ARCHIVES
# Child Controller: controllers/dashboard_controller.py
# ============================================================================

def fetch_dashboard_summary(db: Session, today_date: Optional[date] = None):
    """Active regular gold and silver portfolio summary and customer metrics"""
    return dashboard_controller.fetch_dashboard_summary(db=db, today_date=today_date)


def fetch_privet_dashboard_summary(db: Session, today_date: Optional[date] = None):
    """Private vault customers and loan portfolio summary"""
    return dashboard_controller.fetch_privet_dashboard_summary(db=db, today_date=today_date)


def fetch_all_records(db: Session, today_date: Optional[date] = None):
    """All historical customer records including active, old, and deleted items"""
    return dashboard_controller.fetch_all_records(db=db, today_date=today_date)


def fetch_all_records_paginated(
    db: Session,
    today_date: Optional[date] = None,
    page: int = 1,
    page_size: int = 25,
    search: str = "",
    metal: str = "all",
    category: str = "all",
    loan_status: str = "all",
):
    """Paginated, filtered historical customer records across secured and unsecured loans"""
    return dashboard_controller.fetch_all_records_paginated(
        db=db,
        today_date=today_date,
        page=page,
        page_size=page_size,
        search=search,
        metal=metal,
        category=category,
        loan_status=loan_status,
    )


# ============================================================================
# 5. VALUATION, RISK & INVESTMENT ANALYTICS
# Child Controller: controllers/analytics_controller.py
# ============================================================================

def actual_gold_value_calculation(
    gross_weight: float,
    stone_weight: float,
    purity_percentage: float,
    current_matel_value: float
):
    """Calculate net monetary value of gold collateral"""
    return analytics_controller.actual_gold_value_calculation(
        gross_weight=gross_weight,
        stone_weight=stone_weight,
        purity_percentage=purity_percentage,
        current_matel_value=current_matel_value,
    )


def actual_silver_value_calculation(
    gross_weight: float,
    stone_weight: float,
    purity_percentage: float,
    current_matel_value: float
):
    """Calculate net monetary value of silver collateral"""
    return analytics_controller.actual_silver_value_calculation(
        gross_weight=gross_weight,
        stone_weight=stone_weight,
        purity_percentage=purity_percentage,
        current_matel_value=current_matel_value,
    )


def calculate_risk(db: Session, today_date: Optional[date] = None):
    """Daily snapshot risk detection when collateral falls below recoverable debt"""
    return analytics_controller.calculate_risk(db=db, today_date=today_date)


def fetch_analytics_history(
    db: Session,
    today_date: Optional[date] = None,
    year: Optional[int] = None
):
    """Historical multi-year portfolio analytics, monthly disbursement graphs, and metal totals"""
    return analytics_controller.fetch_analytics_history(db=db, today_date=today_date, year=year)
