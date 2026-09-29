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
    """Soft delete an item and close its associated loan stack accounts"""
    return customer_item_controller.delete_single_item(db=db, item_id=item_id, item_type=item_type)


def verify_silver_price(db: Session, silver_price: float):
    """Verify submitted silver price against current database rate"""
    return customer_item_controller.verify_silver_price(db=db, silver_price=silver_price)


def delete_test_customers(db: Session):
    """Clean up stress test customers while protecting real store customers"""
    from app.modules.customer import models

    # Target test customers (Audit Branch Office / Test City / Customer pattern / StressTest)
    test_customers = db.query(models.Customer).filter(
        (models.Customer.address.in_(["Audit Branch Office", "Test City", "Audit Branch 1"])) |
        (models.Customer.name.like("Customer %")) |
        (models.Customer.name.in_(["StressTest User", "Customer AA"]))
    ).all()

    # Never delete original store customers (IDs 1 through 7)
    protected_ids = {1, 2, 3, 4, 5, 6, 7}
    to_delete = [c for c in test_customers if c.id not in protected_ids]
    cust_ids = [c.id for c in to_delete]

    if not cust_ids:
        return {"deleted_count": 0, "message": "No test customers found"}

    # 1. Gold & Silver items
    gold_items = db.query(models.GoldItem).filter(models.GoldItem.customer_id.in_(cust_ids)).all()
    gold_item_ids = [g.id for g in gold_items]

    silver_items = db.query(models.SilverItem).filter(models.SilverItem.customer_id.in_(cust_ids)).all()
    silver_item_ids = [s.id for s in silver_items]

    # 2. Loan accounts
    loans = db.query(models.LoanAccount).filter(
        ((models.LoanAccount.item_type == "gold") & (models.LoanAccount.item_id.in_(gold_item_ids))) |
        ((models.LoanAccount.item_type == "silver") & (models.LoanAccount.item_id.in_(silver_item_ids)))
    ).all()
    loan_ids = [l.id for l in loans]

    # 3. Delete payments & loans
    if loan_ids:
        db.query(models.LoanPayment).filter(models.LoanPayment.loan_id.in_(loan_ids)).delete(synchronize_session=False)
        db.query(models.LoanAccount).filter(models.LoanAccount.id.in_(loan_ids)).delete(synchronize_session=False)

    # 4. Delete items
    if gold_item_ids:
        db.query(models.GoldItem).filter(models.GoldItem.id.in_(gold_item_ids)).delete(synchronize_session=False)
    if silver_item_ids:
        db.query(models.SilverItem).filter(models.SilverItem.id.in_(silver_item_ids)).delete(synchronize_session=False)

    # 5. Delete customers
    db.query(models.Customer).filter(models.Customer.id.in_(cust_ids)).delete(synchronize_session=False)
    db.commit()

    return {
        "deleted_count": len(cust_ids),
        "message": f"Successfully deleted {len(cust_ids)} test customers"
    }


# ============================================================================
# 3. MULTI-TIER LOAN STACK & REPAYMENTS
# Child Controller: controllers/loan_stack_controller.py
# ============================================================================

def ensure_parent_loan_initialized(db: Session, item_id: int, item_type: str, item=None):
    """Ensure parent loan account exists for an item"""
    return loan_stack_controller.ensure_parent_loan_initialized(db=db, item_id=item_id, item_type=item_type, item=item)


def override_item_calculations_with_loan_stack(db: Session, item_id: int, item_type: str, calc: dict, today_date: date):
    """Override single item interest and recoverable with full loan stack values"""
    return loan_stack_controller.override_item_calculations_with_loan_stack(
        db=db, item_id=item_id, item_type=item_type, calc=calc, today_date=today_date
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
