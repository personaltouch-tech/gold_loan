from app.calculations import gold_calc
from pydantic import HttpUrl
from datetime import date
from typing import Optional
from sqlalchemy.orm import Session

from sqlalchemy import or_, and_
from fastapi import HTTPException, status
from app.modules.customer import schema, models
from app.modules.auth.models import GoldRate
from app.calculations.gold_calc import calculate_gold_loan
from app.calculations.silver_calc import calculate_silver_loan
from app.calculations.loan_calc import calculate_loan_interest


def get_locker_by_name(db: Session, locker_name: str):
    if not locker_name:
        locker_name = "Locker A "

    locker = db.query(models.locker).filter(
        models.locker.name == locker_name.strip(),
        models.locker.is_activate == True
    ).first()

    if not locker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Locker '{locker_name}' not found"
        )

    return locker

def create_customer_with_item(
    db: Session,
    payload: schema.CustomerCreate
):
    # ==========================================
    # 1. CHECK IF CUSTOMER ALREADY EXISTS
    # ==========================================

    customer = db.query(models.Customer).filter(
        models.Customer.mobile == payload.mobile.strip()
    ).first()

    # ==========================================
    # 2. CREATE CUSTOMER IF NOT EXISTS
    # ==========================================

    if not customer:
        customer = models.Customer(
            name=payload.name.strip(),
            mobile=payload.mobile.strip(),
            address=payload.address.strip()
        )

        db.add(customer)
        db.commit()
        db.refresh(customer)

    # ==========================================
    # 3. GET ITEM DATA
    # ==========================================

    item = payload.gold_item
    selected_locker = get_locker_by_name(db, item.locker)

    item_pledge_date = (
        item.pledge_date
        if item.pledge_date
        else date.today()
    )

    item_months = (
        item.months
        if item.months is not None
        else 12
    )

    # ==========================================
    # 4. SILVER ITEM
    # ==========================================

    if item.asset_type == "silver":

        item_buy_silver_rate = item.buy_silver_rate

        # If Silver rate is not manually provided,
        # get today's Silver rate from gold_rates table
        if item_buy_silver_rate is None:

            today_rate_record = db.query(GoldRate).filter(
                GoldRate.date == date.today()
            ).first()

            item_buy_silver_rate = (
                today_rate_record.rate_silver
                if (
                    today_rate_record
                    and today_rate_record.rate_silver is not None
                )
                else 233000.0
            )

        silver_record = models.SilverItem(
            customer_id=customer.id,

            item_name=item.item_name or "Silver Item",

            gross_weight=item.gross_weight,

            stone_weight=(
                item.stone_weight
                if item.stone_weight is not None
                else 0.0
            ),

            purity_percentage=item.purity_percentage,

            security_percentage=(
                item.security_percentage
                if item.security_percentage is not None
                else 20.0
            ),

            monthly_interest_rate=(
                item.monthly_interest_rate
                if item.monthly_interest_rate is not None
                else 2.0
            ),

            pledge_date=item_pledge_date,

            months=item_months,

            actual_loan_amount=item.actual_loan_amount,

            locker_id=selected_locker.id,
            buy_silver_rate=item_buy_silver_rate,
            is_privet=getattr(item, "is_privet", False) or False
        )

        db.add(silver_record)

    # ==========================================
    # 5. GOLD ITEM
    # ==========================================

    else:

        item_buy_gold_rate = item.buy_gold_rate

        # If Gold rate is not manually provided,
        # get today's Gold rate from gold_rates table
        if item_buy_gold_rate is None:

            today_rate_record = db.query(GoldRate).filter(
                GoldRate.date == date.today()
            ).first()

            item_buy_gold_rate = (
                today_rate_record.rate_24k
                if today_rate_record
                else 145000.0
            )

        gold_record = models.GoldItem(
            customer_id=customer.id,

            item_name=item.item_name or "Gold Item",

            gross_weight=item.gross_weight,

            stone_weight=(
                item.stone_weight
                if item.stone_weight is not None
                else 0.0
            ),

            purity_percentage=item.purity_percentage,

            security_percentage=(
                item.security_percentage
                if item.security_percentage is not None
                else 20.0
            ),

            monthly_interest_rate=(
                item.monthly_interest_rate
                if item.monthly_interest_rate is not None
                else 2.0
            ),

            pledge_date=item_pledge_date,

            months=item_months,

            actual_loan_amount=item.actual_loan_amount,

            locker_id=selected_locker.id,

            buy_gold_rate=item_buy_gold_rate,

            is_privet=getattr(item, "is_privet", False) or False
        )

        db.add(gold_record)

    # ==========================================
    # 6. SAVE TO DATABASE
    # ==========================================

    db.commit()

    # ==========================================
    # 7. RESPONSE
    # ==========================================

    return {
        "message": "Item successfully saved for customer",
        "customer_id": customer.id
    }


def add_item_to_existing_customer(
    db: Session,
    customer_id: int,
    item: schema.ItemCreate
):
    customer = db.query(models.Customer).filter(
        models.Customer.id == customer_id
    ).first()

    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer not found"
        )

    item_pledge_date = (
        item.pledge_date
        if item.pledge_date
        else date.today()
    )

    item_months = (
        item.months
        if item.months is not None
        else 12
    )
    selected_locker = get_locker_by_name(db, item.locker)

    # =========================
    # SILVER ITEM
    # =========================
    if item.asset_type == "silver":

        item_buy_silver_rate = item.buy_silver_rate

        # If user does not manually provide Silver rate,
        # use today's Silver rate entered during login
        if item_buy_silver_rate is None:

            today_rate_record = db.query(GoldRate).filter(
                GoldRate.date == date.today()
            ).first()

            today_silver_rate = (
                today_rate_record.rate_silver
                if (
                    today_rate_record
                    and today_rate_record.rate_silver is not None
                )
                else 233000.0
            )

            item_buy_silver_rate = today_silver_rate

        silver_record = models.SilverItem(
            customer_id=customer.id,
            item_name=item.item_name or "Silver Item",
            gross_weight=item.gross_weight,
            stone_weight=(
                item.stone_weight
                if item.stone_weight is not None
                else 0.0
            ),
            purity_percentage=item.purity_percentage,
            security_percentage=(
                item.security_percentage
                if item.security_percentage is not None
                else 20.0
            ),
            monthly_interest_rate=(
                item.monthly_interest_rate
                if item.monthly_interest_rate is not None
                else 2.0
            ),
            pledge_date=item_pledge_date,
            months=item_months,
            actual_loan_amount=item.actual_loan_amount,
            locker_id=selected_locker.id,
            buy_silver_rate=item_buy_silver_rate,
            is_privet=getattr(item, "is_privet", False) or False
        )

        db.add(silver_record)

    # =========================
    # GOLD ITEM
    # =========================
    else:

        item_buy_gold_rate = item.buy_gold_rate

        # If user does not manually provide Gold rate,
        # use today's Gold rate
        if item_buy_gold_rate is None:

            today_rate_record = db.query(GoldRate).filter(
                GoldRate.date == date.today()
            ).first()

            item_buy_gold_rate = (
                today_rate_record.rate_24k
                if today_rate_record
                else 145000.0
            )

        gold_record = models.GoldItem(
            customer_id=customer.id,
            item_name=item.item_name or "Gold Item",
            gross_weight=item.gross_weight,
            stone_weight=(
                item.stone_weight
                if item.stone_weight is not None
                else 0.0
            ),
            purity_percentage=item.purity_percentage,
            security_percentage=(
                item.security_percentage
                if item.security_percentage is not None
                else 20.0
            ),
            monthly_interest_rate=(
                item.monthly_interest_rate
                if item.monthly_interest_rate is not None
                else 2.0
            ),
            pledge_date=item_pledge_date,
            months=item_months,
            actual_loan_amount=item.actual_loan_amount,
            locker_id=selected_locker.id,
            buy_gold_rate=item_buy_gold_rate,
            is_privet=getattr(item, "is_privet", False) or False
        )

        db.add(gold_record)

    # =========================
    # SAVE
    # =========================

    db.commit()

    return {
        "message": "Additional item added successfully"
    }

def ensure_parent_loan_initialized(db: Session, item_id: int, item_type: str, item=None):
    if not item:
        if item_type == "gold":
            item = db.query(models.GoldItem).filter(models.GoldItem.id == item_id).first()
        else:
            item = db.query(models.SilverItem).filter(models.SilverItem.id == item_id).first()
    if not item:
        return None

    parent_loan = db.query(models.LoanAccount).filter(
        models.LoanAccount.item_id == item_id,
        models.LoanAccount.item_type == item_type,
        models.LoanAccount.parent_loan_id.is_(None),
        models.LoanAccount.loan_type == "PARENT"
    ).first()

    if not parent_loan:
        parent_loan = models.LoanAccount(
            item_id=item_id,
            item_type=item_type,
            parent_loan_id=None,
            loan_type="PARENT",
            sequence_no=0,
            principal_amount=item.actual_loan_amount,
            outstanding_principal=item.actual_loan_amount,
            interest_rate=item.monthly_interest_rate or 2.0,
            start_date=item.pledge_date or date.today(),
            status="OPEN" if item.actual_loan_amount > 0 else "CLOSED"
        )
        db.add(parent_loan)
        db.commit()
        db.refresh(parent_loan)
    return parent_loan


def override_item_calculations_with_loan_stack(db: Session, item_id: int, item_type: str, calc: dict, today_date: date):
    loans = db.query(models.LoanAccount).filter(
        models.LoanAccount.item_id == item_id,
        models.LoanAccount.item_type == item_type
    ).all()
    
    if not loans:
        return calc

    total_principal = 0.0
    total_outstanding = 0.0
    total_interest = 0.0
    total_recoverable = 0.0
    total_monthly_interest = 0.0
    
    parent_elapsed_months = 1
    parent_days_elapsed = 0

    for loan in loans:
        if loan.status == "OPEN":
            principal = float(loan.principal_amount or 0)
            total_principal += principal
            
            outstanding = float(loan.outstanding_principal or 0)
            total_outstanding += outstanding
            
            interest_data = calculate_loan_interest(
                outstanding_principal=outstanding,
                interest_rate=loan.interest_rate,
                start_date=loan.start_date,
                today_date=today_date
            )
            
            loan_interest = interest_data["total_interest"]
            loan_recoverable = interest_data["recoverable_amount"]
            
            total_interest += loan_interest
            total_recoverable += loan_recoverable   
            total_monthly_interest += interest_data["monthly_interest"]
            
            if loan.loan_type == "PARENT":
                parent_elapsed_months = interest_data["elapsed_months"]
                parent_days_elapsed = interest_data["days_elapsed"]

    current_asset_value = calc.get("current_gold_value") if item_type == "gold" else calc.get("current_silver_value")
    if current_asset_value is None:
        current_asset_value = 0.0
    difference = round(current_asset_value - total_recoverable, 2)
    margin_10_percent = round(current_asset_value * 0.90, 2)
    if total_recoverable > current_asset_value:
        loan_status = "HIGH RISK"
    elif total_recoverable >= margin_10_percent:
        loan_status = "WARNING"
    else:
        loan_status = "SAFE"
 
        
    risk_percentage = round((total_recoverable / current_asset_value) * 100.0, 2) if current_asset_value > 0 else 0.0

    calc["loan_amount"] = total_outstanding
    calc["total_interest"] = round(total_interest, 2)
    calc["monthly_interest"] = round(total_monthly_interest, 2)
    calc["recoverable_amount"] = round(total_recoverable, 2)
    calc["difference"] = difference
    calc["status"] = "OPEN" if total_outstanding > 0 else "CLOSED"
    calc["elapsed_months"] = parent_elapsed_months
    calc["days_elapsed"] = parent_days_elapsed
        
    return calc


def add_child_loan(
    db: Session,
    item_id: int,
    item_type: str,
    amount: float,
    interest_rate: float = 2.0,
    start_date: date = None
):
    if amount <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Loan amount must be greater than 0"
        )

    if item_type not in ["gold", "silver"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Item type must be gold or silver"
        )

    loan_date = start_date or date.today()

    # ==========================================
    # 1. FIND EXISTING ITEM
    # ==========================================

    if item_type == "gold":
        item = db.query(models.GoldItem).filter(
            models.GoldItem.id == item_id
        ).first()
    else:
        item = db.query(models.SilverItem).filter(
            models.SilverItem.id == item_id
        ).first()

    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found"
        )

    # ==========================================
    # 2. FIND / INITIALIZE PARENT LOAN
    # ==========================================

    parent_loan = ensure_parent_loan_initialized(db, item_id, item_type, item)

    if not parent_loan:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to initialize parent loan"
        )

    # ==========================================
    # 4. GET TODAY'S RATE AND CALCULATE LIMITS
    # ==========================================

    today_rate_record = db.query(GoldRate).filter(
        GoldRate.date == loan_date
    ).first()

    if not today_rate_record:
        today_rate_record = db.query(GoldRate).order_by(
            GoldRate.date.desc()
        ).first()

    if item_type == "gold":
        today_rate_24k = (
            today_rate_record.rate_24k
            if today_rate_record
            else 145000.0
        )

        calc = calculate_gold_loan(
            today_rate_24k=today_rate_24k,
            buy_gold_rate=item.buy_gold_rate,
            gross_weight=item.gross_weight,
            stone_weight=item.stone_weight,
            purity_percentage=item.purity_percentage,
            security_percentage=item.security_percentage,
            monthly_interest_rate=item.monthly_interest_rate,
            pledge_date=item.pledge_date,
            actual_loan_amount=item.actual_loan_amount,
            today_date=loan_date
        )
    else:
        today_silver_rate = (
            today_rate_record.rate_silver
            if (
                today_rate_record
                and today_rate_record.rate_silver is not None
            )
            else 233000.0
        )

        calc = calculate_silver_loan(
            today_silver_rate=today_silver_rate,
            buy_silver_rate=item.buy_silver_rate,
            gross_weight=item.gross_weight,
            stone_weight=item.stone_weight,
            purity_percentage=item.purity_percentage,
            security_percentage=item.security_percentage,
            monthly_interest_rate=item.monthly_interest_rate,
            pledge_date=item.pledge_date,
            actual_loan_amount=item.actual_loan_amount,
            today_date=loan_date
        )

    max_eligible_loan = float(calc.get("max_loan_amount", 0))

    # ==========================================
    # 5. GET CURRENT OUTSTANDING LOANS IN THE STACK
    # ==========================================

    open_loans = db.query(models.LoanAccount).filter(
        models.LoanAccount.item_id == item_id,
        models.LoanAccount.item_type == item_type,
        models.LoanAccount.status == "OPEN"
    ).all()

    total_outstanding = sum(
        float(loan.outstanding_principal or 0)
        for loan in open_loans
    )

    # ==========================================
    # 6. CALCULATE AVAILABLE LOAN LIMIT
    # ==========================================

    available_amount = max(
        0.0,
        max_eligible_loan - total_outstanding
    )

    if amount > available_amount:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Requested amount ₹{amount:,.2f} exceeds "
                f"available amount ₹{available_amount:,.2f}"
            )
        )

    # ==========================================
    # 7. GET NEXT CHILD SEQUENCE
    # ==========================================

    child_query = db.query(models.LoanAccount).filter(
        models.LoanAccount.parent_loan_id == parent_loan.id,
        models.LoanAccount.loan_type == "CHILD"
    )

    last_child = child_query.order_by(
        models.LoanAccount.sequence_no.desc()
    ).first()

    next_sequence = (
        last_child.sequence_no + 1
        if last_child
        else 1
    )

    # ==========================================
    # 8. CREATE CHILD LOAN
    # ==========================================

    child_loan = models.LoanAccount(
        item_id=item_id,
        item_type=item_type,
        parent_loan_id=parent_loan.id,
        loan_type="CHILD",
        sequence_no=next_sequence,
        principal_amount=amount,
        outstanding_principal=amount,
        interest_rate=interest_rate,
        start_date=loan_date,
        status="OPEN"
    )

    db.add(child_loan)
    db.commit()
    db.refresh(child_loan)

    # ==========================================
    # 9. RESPONSE
    # ==========================================

    return {
        "message": "Child loan added successfully",
        "loan_id": child_loan.id,
        "parent_loan_id": parent_loan.id,
        "item_id": item_id,
        "item_type": item_type,
        "loan_type": child_loan.loan_type,
        "sequence_no": child_loan.sequence_no,
        "principal_amount": child_loan.principal_amount,
        "outstanding_principal": child_loan.outstanding_principal,
        "interest_rate": child_loan.interest_rate,
        "start_date": child_loan.start_date,
        "status": child_loan.status,
        "max_eligible_loan": max_eligible_loan,
        "existing_outstanding": total_outstanding,
        "available_amount": available_amount
    }    


def get_loan_stack(
    db: Session,
    item_id: int,
    item_type: str,
    today_date: date = None
):
    if item_type not in ["gold", "silver"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Item type must be gold or silver"
        )

    if today_date is None:
        today_date = date.today()

    # ==========================================
    # 1. FIND ITEM
    # ==========================================

    if item_type == "gold":
        item = db.query(models.GoldItem).filter(
            models.GoldItem.id == item_id
        ).first()
    else:
        item = db.query(models.SilverItem).filter(
            models.SilverItem.id == item_id
        ).first()

    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found"
        )

    # Ensure parent loan is initialized
    ensure_parent_loan_initialized(db, item_id, item_type, item)

    # ==========================================
    # 2. GET LOAN STACK
    # ==========================================

    loans = db.query(models.LoanAccount).filter(
        models.LoanAccount.item_id == item_id,
        models.LoanAccount.item_type == item_type
    ).order_by(
        models.LoanAccount.loan_type.desc(),
        models.LoanAccount.sequence_no.asc()
    ).all()

    # ==========================================
    # 3. CALCULATE EACH LOAN
    # ==========================================

    loan_list = []

    total_principal = 0.0
    total_outstanding = 0.0
    total_interest = 0.0
    total_payable = 0.0

    for loan in loans:
        outstanding = float(loan.outstanding_principal or 0)
        principal = float(loan.principal_amount or 0)

        interest_data = calculate_loan_interest(
            outstanding_principal=outstanding if loan.status == "OPEN" else 0.0,
            interest_rate=loan.interest_rate,
            start_date=loan.start_date,
            today_date=today_date
        )

        loan_interest = interest_data["total_interest"] if loan.status == "OPEN" else 0.0
        loan_payable = interest_data["recoverable_amount"] if loan.status == "OPEN" else 0.0

        if loan.status == "OPEN":
            total_principal += principal
            total_outstanding += outstanding
            total_interest += loan_interest
            total_payable += loan_payable

        loan_list.append({
            "id": loan.id,
            "loan_type": loan.loan_type,
            "sequence_no": loan.sequence_no,
            "parent_loan_id": loan.parent_loan_id,

            "principal_amount": principal,
            "outstanding_principal": outstanding,

            "interest_rate": loan.interest_rate,
            "start_date": loan.start_date,
            "status": loan.status,

            "days_elapsed": interest_data["days_elapsed"] if loan.status == "OPEN" else 0,
            "elapsed_months": interest_data["elapsed_months"] if loan.status == "OPEN" else 0,
            "monthly_interest": interest_data["monthly_interest"] if loan.status == "OPEN" else 0.0,
            "total_interest": loan_interest,
            "recoverable_amount": loan_payable
        })

    # Fetch rates to get max_eligible_loan and available_amount
    today_rate_record = db.query(GoldRate).filter(
        GoldRate.date == today_date
    ).first()

    if not today_rate_record:
        today_rate_record = db.query(GoldRate).order_by(
            GoldRate.date.desc()
        ).first()

    if item_type == "gold":
        today_rate_24k = today_rate_record.rate_24k if today_rate_record else 145000.0
        calc = calculate_gold_loan(
            today_rate_24k=today_rate_24k,
            buy_gold_rate=item.buy_gold_rate,
            gross_weight=item.gross_weight,
            stone_weight=item.stone_weight,
            purity_percentage=item.purity_percentage,
            security_percentage=item.security_percentage,
            monthly_interest_rate=item.monthly_interest_rate,
            pledge_date=item.pledge_date,
            actual_loan_amount=item.actual_loan_amount,
            today_date=today_date
        )
    else:
        today_silver_rate = (
            today_rate_record.rate_silver
            if (today_rate_record and today_rate_record.rate_silver is not None)
            else 233000.0
        )
        calc = calculate_silver_loan(
            today_silver_rate=today_silver_rate,
            buy_silver_rate=item.buy_silver_rate,
            gross_weight=item.gross_weight,
            stone_weight=item.stone_weight,
            purity_percentage=item.purity_percentage,
            security_percentage=item.security_percentage,
            monthly_interest_rate=item.monthly_interest_rate,
            pledge_date=item.pledge_date,
            actual_loan_amount=item.actual_loan_amount,
            today_date=today_date
        )

    max_eligible_loan = float(calc.get("max_loan_amount", 0))
    available_amount = max(0.0, max_eligible_loan - total_outstanding)

    # ==========================================
    # 4. RESPONSE
    # ==========================================

    return {
        "item_id": item.id,
        "item_type": item_type,
        "item_name": item.item_name,

        "total_principal": round(total_principal, 2),
        "total_outstanding": round(total_outstanding, 2),
        "total_interest": round(total_interest, 2),
        "total_payable": round(total_payable, 2),
        
        "max_eligible_loan": round(max_eligible_loan, 2),
        "available_amount": round(available_amount, 2),

        "loan_count": len(loan_list),
        "loans": loan_list
    }

def make_loan_payment(
    db: Session,
    loan_id: int,
    amount: float,
    payment_date: date = None
):
    if amount <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Payment amount must be greater than 0"
        )

    payment_date = payment_date or date.today()

    # ==========================================
    # 1. FIND SELECTED LOAN
    # ==========================================

    selected_loan = db.query(models.LoanAccount).filter(
        models.LoanAccount.id == loan_id
    ).first()

    if not selected_loan:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Loan not found"
        )

    # ==========================================
    # 2. FIND PARENT LOAN
    # ==========================================

    parent_loan = selected_loan

    if selected_loan.parent_loan_id is not None:
        parent_loan = db.query(models.LoanAccount).filter(
            models.LoanAccount.id == selected_loan.parent_loan_id
        ).first()

    if not parent_loan:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Parent loan not found"
        )   

    # ==========================================
    # 3. FIND ALL OPEN LOANS IN THIS STACK
    # ==========================================

    open_loans = db.query(models.LoanAccount).filter(
        models.LoanAccount.item_id == parent_loan.item_id,
        models.LoanAccount.item_type == parent_loan.item_type,
        models.LoanAccount.status == "OPEN",
        models.LoanAccount.outstanding_principal > 0
    ).all()

    # ==========================================
    # 4. CALCULATE CURRENT INTEREST
    # ==========================================

    loan_interest_data = {}
    total_interest = 0.0

    for loan in open_loans:
        interest_data = calculate_loan_interest(
            outstanding_principal=loan.outstanding_principal,
            interest_rate=loan.interest_rate,
            start_date=loan.start_date,
            today_date=payment_date
        )

        loan_interest = interest_data["total_interest"]
        loan_interest_data[loan.id] = loan_interest
        total_interest += loan_interest

    total_interest = round(total_interest, 2)

    # Validate that payment is at least equal to total interest
    if amount < total_interest:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Payment amount ₹{amount:,.2f} is less than the total outstanding interest of ₹{total_interest:,.2f}. "
                f"You must pay all interest first."
            )
        )

    # ==========================================
    # 5. DISTRIBUTE PAYMENTS
    # ==========================================

    remaining_payment = round(float(amount), 2)
    loan_payments_summary = {}

    # 1. Distribute interest payments
    for loan in open_loans:
        loan_interest = loan_interest_data[loan.id]
        interest_paid = min(remaining_payment, loan_interest)
        interest_paid = round(interest_paid, 2)

        if interest_paid > 0 or loan.outstanding_principal > 0:
            loan_payments_summary[loan.id] = {
                "loan": loan,
                "interest_paid": interest_paid,
                "principal_paid": 0.0
            }
            remaining_payment = round(remaining_payment - interest_paid, 2)

    # 2. Distribute principal payments (CHILD first ordered by sequence_no desc (latest first), then PARENT last)
    children = [l for l in open_loans if l.loan_type == "CHILD"]
    parent = [l for l in open_loans if l.loan_type == "PARENT"]
    children.sort(key=lambda x: x.sequence_no, reverse=True)
    repayment_order = children + parent

    for loan in repayment_order:
        if remaining_payment <= 0:
            break

        outstanding = float(loan.outstanding_principal or 0)
        principal_paid = min(remaining_payment, outstanding)
        principal_paid = round(principal_paid, 2)

        if principal_paid > 0:
            loan.outstanding_principal = round(outstanding - principal_paid, 2)
            if loan.outstanding_principal <= 0:
                loan.outstanding_principal = 0.0
                loan.status = "CLOSED"

            if loan.id not in loan_payments_summary:
                loan_payments_summary[loan.id] = {
                    "loan": loan,
                    "interest_paid": 0.0,
                    "principal_paid": principal_paid
                }
            else:
                loan_payments_summary[loan.id]["principal_paid"] = principal_paid

            remaining_payment = round(remaining_payment - principal_paid, 2)

    # ==========================================
    # 6. ENFORCE PAYMENT LIMITS
    # ==========================================

    if remaining_payment > 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Payment exceeds current payable amount. "
                f"Unused amount: ₹{remaining_payment:,.2f}"
            )
        )

    # ==========================================
    # 7. SAVE PAYMENT TRANSACTION AND ALLOCATIONS
    # ==========================================

    transaction = models.LoanPaymentTransaction(
        payment_date=payment_date,
        total_amount=amount
    )
    db.add(transaction)
    db.flush() # Get transaction.id

    total_interest_paid = 0.0
    total_principal_paid = 0.0

    for loan_id, summary in loan_payments_summary.items():
        loan = summary["loan"]
        i_paid = summary["interest_paid"]
        p_paid = summary["principal_paid"]

        if i_paid > 0 or p_paid > 0:
            total_interest_paid += i_paid
            total_principal_paid += p_paid

            # Create allocation record
            allocation = models.LoanPaymentAllocation(
                transaction_id=transaction.id,
                loan_id=loan.id,
                interest_paid=i_paid,
                principal_paid=p_paid
            )
            db.add(allocation)

            # Create legacy payment record (backward compatibility)
            legacy_payment = models.LoanPayment(
                loan_id=loan.id,
                payment_date=payment_date,
                amount=i_paid + p_paid,
                interest_paid=i_paid,
                principal_paid=p_paid
            )
            db.add(legacy_payment)

            # Shift start_date to payment_date to restart interest calculation
            loan.start_date = payment_date

    db.commit()

    # ==========================================
    # 8. RESPONSE
    # ==========================================

    return {
        "message": "Payment processed successfully",
        "loan_id": loan_id,
        "payment_date": payment_date,
        "total_payment": round(amount, 2),
        "interest_paid": round(total_interest_paid, 2),
        "principal_paid": round(total_principal_paid, 2),
        "remaining_payment": round(remaining_payment, 2),
        "loans": [
            {
                "loan_id": loan.id,
                "loan_type": loan.loan_type,
                "sequence_no": loan.sequence_no,
                "principal_amount": loan.principal_amount,
                "outstanding_principal": loan.outstanding_principal,
                "status": loan.status
            }
            for loan in open_loans
        ]
    }    
def update_customer_item(db: Session, item_id: int, payload: schema.ItemCreate):
    item = None
    if payload.asset_type == "silver":
        item = db.query(models.SilverItem).filter(models.SilverItem.id == item_id).first()
    if not item:
        item = db.query(models.GoldItem).filter(models.GoldItem.id == item_id).first()
    if not item:
        item = db.query(models.SilverItem).filter(models.SilverItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")

    item.item_name = payload.item_name
    item.gross_weight = payload.gross_weight
    item.stone_weight = payload.stone_weight
    item.purity_percentage = payload.purity_percentage
    item.security_percentage = payload.security_percentage
    item.monthly_interest_rate = payload.monthly_interest_rate
    if payload.pledge_date:
        item.pledge_date = payload.pledge_date
    item.months = payload.months
    item.actual_loan_amount = payload.actual_loan_amount
    selected_locker = get_locker_by_name(db, payload.locker)
    item.locker_id = selected_locker.id    

    if isinstance(item, models.GoldItem) and payload.buy_gold_rate is not None:
        item.buy_gold_rate = payload.buy_gold_rate
    elif isinstance(item, models.SilverItem) and payload.buy_silver_rate is not None:
        item.buy_silver_rate = payload.buy_silver_rate

    if getattr(payload, "is_privet", None) is not None:
        item.is_privet = payload.is_privet

    # Sync with LoanAccount table
    parent_loan = db.query(models.LoanAccount).filter(
        models.LoanAccount.item_id == item.id,
        models.LoanAccount.item_type == payload.asset_type,
        models.LoanAccount.parent_loan_id.is_(None),
        models.LoanAccount.loan_type == "PARENT"
    ).first()

    if parent_loan:
        diff = payload.actual_loan_amount - parent_loan.principal_amount
        parent_loan.principal_amount = payload.actual_loan_amount
        parent_loan.outstanding_principal = max(0.0, parent_loan.outstanding_principal + diff)
        parent_loan.interest_rate = payload.monthly_interest_rate
        if payload.pledge_date:
            parent_loan.start_date = payload.pledge_date
        if payload.actual_loan_amount > 0:
            parent_loan.status = "OPEN"
        else:
            parent_loan.status = "CLOSED"
    else:
        # Initialize if it was missing for some reason
        ensure_parent_loan_initialized(db, item.id, payload.asset_type, item=item)

    db.commit()
    return {"message": "Item updated successfully"}


def delete_single_item(db: Session, item_id: int, item_type: str = None):
    item = None
    if item_type == "silver":
        item = db.query(models.SilverItem).filter(models.SilverItem.id == item_id).first()
    elif item_type == "gold":
        item = db.query(models.GoldItem).filter(models.GoldItem.id == item_id).first()
    else:
        # Fallback: check active items first
        item = db.query(models.GoldItem).filter(models.GoldItem.id == item_id, models.GoldItem.is_active == True).first()
        if not item:
            item = db.query(models.SilverItem).filter(models.SilverItem.id == item_id, models.SilverItem.is_active == True).first()
        if not item:
            item = db.query(models.GoldItem).filter(models.GoldItem.id == item_id).first()
        if not item:
            item = db.query(models.SilverItem).filter(models.SilverItem.id == item_id).first()

    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")

    item.is_active = False

    # Close associated loans in loan_accounts
    actual_type = item_type or ("gold" if isinstance(item, models.GoldItem) else "silver")
    loans = db.query(models.LoanAccount).filter(
        models.LoanAccount.item_id == item_id,
        models.LoanAccount.item_type == actual_type
    ).all()
    for loan in loans:
        loan.status = "CLOSED"

    db.commit()
    return {"message": "Item deleted successfully"}

def fetch_dashboard_summary(db: Session, today_date: date = None):
    if today_date is None:
        today_date = date.today()

    today_rate_record = db.query(GoldRate).filter(GoldRate.date == today_date).first()
    if not today_rate_record:
        # Fallback to the latest record in database so simulation doesn't fail on future dates
        today_rate_record = db.query(GoldRate).order_by(GoldRate.date.desc()).first()

    rate_24k = today_rate_record.rate_24k if today_rate_record else 145000.0
    # Silver rate logic: standard ratio or database rate if available
    today_silver_rate = (
        today_rate_record.rate_silver
        if today_rate_record and today_rate_record.rate_silver is not None
        else 233000.0
    )
    customers = db.query(models.Customer).filter(
        or_(
            models.Customer.gold_items.any(and_(models.GoldItem.is_privet == False)),
            models.Customer.silver_items.any(and_(models.SilverItem.is_privet == False))
        )
    ).all()
    customer_list = []

    total_active_loans = 0
    total_loan_amount = 0.0
    total_current_gold_value = 0.0
    total_pledge_gold_value = 0.0
    total_current_silver_value = 0.0
    total_pledge_silver_value = 0.0
    total_recoverable_amount = 0.0

    for c in customers:
        items_data = []
        silver_items_data = []
        cust_total_loan = 0.0
        cust_total_gold_value = 0.0
        cust_total_pledge_gold_value = 0.0
        cust_total_silver_value = 0.0
        cust_total_pledge_silver_value = 0.0
        cust_total_recoverable = 0.0

        for g in c.gold_items:
            if getattr(g, "is_privet", False):
                continue
            if not g.is_active:
                continue
            calc = calculate_gold_loan(
                today_rate_24k=rate_24k,
                buy_gold_rate=g.buy_gold_rate,
                gross_weight=g.gross_weight,
                stone_weight=g.stone_weight,
                purity_percentage=g.purity_percentage,
                security_percentage=g.security_percentage,
                monthly_interest_rate=g.monthly_interest_rate,
                pledge_date=g.pledge_date,
                actual_loan_amount=g.actual_loan_amount,
                today_date=today_date
            )
            calc = override_item_calculations_with_loan_stack(db, g.id, "gold", calc, today_date)

            if calc.get("status") != "CLOSED" and calc.get("loan_amount", 0) > 0:
                total_active_loans += 1

            total_loan_amount += calc["loan_amount"]
            total_current_gold_value += calc["current_gold_value"]
            total_pledge_gold_value += calc["pledge_gold_value"]
            total_recoverable_amount += calc["recoverable_amount"]
            cust_total_loan += calc["loan_amount"]
            cust_total_gold_value += calc["current_gold_value"]
            cust_total_pledge_gold_value += calc["pledge_gold_value"]
            cust_total_recoverable += calc["recoverable_amount"]

            formatted_pledge_date = g.pledge_date.strftime("%Y-%m-%d") if g.pledge_date else date.today().strftime("%Y-%m-%d")
            items_data.append({
                "id": g.id,
                "item_type": "gold",
                "item_name": g.item_name,
                "gross_weight": g.gross_weight,
                "stone_weight": g.stone_weight,
                "purity_percentage": g.purity_percentage,
                "security_percentage": g.security_percentage,
                "monthly_interest_rate": g.monthly_interest_rate,
                "pledge_date": formatted_pledge_date,
                "months": g.months,
                "actual_loan_amount": g.actual_loan_amount,
                "locker": g.locker.name if g.locker else None,
                "buy_gold_rate": g.buy_gold_rate,
                "is_privet": getattr(g, "is_privet", False),
                "calculations": calc
            })

        for s in getattr(c, "silver_items", []):
            if getattr(s, "is_privet", False):
                continue
            if not s.is_active:
                continue
            buy_rate = getattr(s, "buy_silver_rate", 233000.0)
            calc = calculate_silver_loan(
                today_silver_rate=today_silver_rate,
                buy_silver_rate=buy_rate,
                gross_weight=s.gross_weight,
                stone_weight=s.stone_weight,
                purity_percentage=s.purity_percentage,
                security_percentage=s.security_percentage,
                monthly_interest_rate=s.monthly_interest_rate,
                pledge_date=s.pledge_date,
                actual_loan_amount=s.actual_loan_amount,
                today_date=today_date
            )
            calc = override_item_calculations_with_loan_stack(db, s.id, "silver", calc, today_date)

            if calc.get("status") != "CLOSED" and calc.get("loan_amount", 0) > 0:
                total_active_loans += 1

            total_loan_amount += calc["loan_amount"]
            total_current_silver_value += calc["current_silver_value"]
            total_pledge_silver_value += calc["pledge_silver_value"]
            total_recoverable_amount += calc["recoverable_amount"]

            cust_total_loan += calc["loan_amount"]
            cust_total_silver_value += calc["current_silver_value"]
            cust_total_pledge_silver_value += calc["pledge_silver_value"]
            cust_total_recoverable += calc["recoverable_amount"]

            formatted_pledge_date = s.pledge_date.strftime("%Y-%m-%d") if s.pledge_date else date.today().strftime("%Y-%m-%d")

            silver_items_data.append({
                "id": s.id,
                "item_type": "silver",
                "item_name": s.item_name,
                "gross_weight": s.gross_weight,
                "stone_weight": s.stone_weight,
                "purity_percentage": s.purity_percentage,
                "security_percentage": s.security_percentage,
                "monthly_interest_rate": s.monthly_interest_rate,
                "pledge_date": formatted_pledge_date,
                "months": s.months,
                "actual_loan_amount": s.actual_loan_amount,
                "locker": s.locker.name if s.locker else None,
                "buy_silver_rate": buy_rate,
                "is_privet": getattr(s, "is_privet", False),
                "calculations": calc
            })

        total_asset_value = cust_total_gold_value + cust_total_silver_value

        customer_list.append({
            "id": c.id,
            "name": c.name,
            "mobile": c.mobile,
            "address": c.address,
            "items": items_data,
            "silver_items": silver_items_data,
            "totals": {
                "total_loan": round(cust_total_loan, 2),
                "total_gold_value": round(cust_total_gold_value, 2),
                "total_pledge_gold_value": round(cust_total_pledge_gold_value, 2),
                "total_silver_value": round(cust_total_silver_value, 2),
                "total_pledge_silver_value": round(cust_total_pledge_silver_value, 2),
                "total_asset_value": round(total_asset_value, 2),
                "total_recoverable": round(cust_total_recoverable, 2),
                "final_difference": round(total_asset_value - cust_total_recoverable, 2)
            }
        })
    return {
        "summary": {
            "today_gold_rate": rate_24k,
            "today_silver_rate": today_silver_rate,
            "total_customers": len(customer_list),
            "total_active_loans": total_active_loans,
            "total_loan_amount": round(total_loan_amount, 2),
            "total_current_gold_value": round(total_current_gold_value, 2),
            "total_pledge_gold_value": round(total_pledge_gold_value, 2),
            "total_current_silver_value": round(total_current_silver_value, 2),
            "total_pledge_silver_value": round(total_pledge_silver_value, 2),
            "total_recoverable_amount": round(total_recoverable_amount, 2)
        },
        "customers": customer_list
    }

def fetch_privet_dashboard_summary(db: Session, today_date: date = None):
    if today_date is None:
        today_date = date.today()

    today_rate_record = db.query(GoldRate).filter(GoldRate.date == today_date).first()
    if not today_rate_record:
        # Fallback to the latest record in database so simulation doesn't fail on future dates
        today_rate_record = db.query(GoldRate).order_by(GoldRate.date.desc()).first()

    rate_24k = today_rate_record.rate_24k if today_rate_record else 145000.0
    # Silver rate logic: standard ratio or database rate if available
    today_silver_rate = (
        today_rate_record.rate_silver
        if today_rate_record and today_rate_record.rate_silver is not None
        else 233000.0
    )
    customers = db.query(models.Customer).filter(
        or_(
            models.Customer.gold_items.any(models.GoldItem.is_privet == True),
            models.Customer.silver_items.any(models.SilverItem.is_privet == True)
        )
    ).all()
    customer_list = []

    total_active_loans = 0
    total_loan_amount = 0.0
    total_current_gold_value = 0.0
    total_pledge_gold_value = 0.0
    total_current_silver_value = 0.0
    total_pledge_silver_value = 0.0
    total_recoverable_amount = 0.0

    for c in customers:
        items_data = []
        silver_items_data = []
        cust_total_loan = 0.0
        cust_total_gold_value = 0.0
        cust_total_pledge_gold_value = 0.0
        cust_total_silver_value = 0.0
        cust_total_pledge_silver_value = 0.0
        cust_total_recoverable = 0.0

        for g in c.gold_items:
            if not getattr(g, "is_privet", False):
                continue
            if not g.is_active:
                continue
            calc = calculate_gold_loan(
                today_rate_24k=rate_24k,
                buy_gold_rate=g.buy_gold_rate,
                gross_weight=g.gross_weight,
                stone_weight=g.stone_weight,
                purity_percentage=g.purity_percentage,
                security_percentage=g.security_percentage,
                monthly_interest_rate=g.monthly_interest_rate,
                pledge_date=g.pledge_date,
                actual_loan_amount=g.actual_loan_amount,
                today_date=today_date
            )
            calc = override_item_calculations_with_loan_stack(db, g.id, "gold", calc, today_date)

            if calc.get("status") != "CLOSED" and calc.get("loan_amount", 0) > 0:
                total_active_loans += 1

            total_loan_amount += calc["loan_amount"]
            total_current_gold_value += calc["current_gold_value"]
            total_pledge_gold_value += calc["pledge_gold_value"]
            total_recoverable_amount += calc["recoverable_amount"]

            cust_total_loan += calc["loan_amount"]
            cust_total_gold_value += calc["current_gold_value"]
            cust_total_pledge_gold_value += calc["pledge_gold_value"]
            cust_total_recoverable += calc["recoverable_amount"]

            formatted_pledge_date = g.pledge_date.strftime("%Y-%m-%d") if g.pledge_date else date.today().strftime("%Y-%m-%d")

            items_data.append({
                "id": g.id,
                "item_type": "gold",
                "item_name": g.item_name,
                "gross_weight": g.gross_weight,
                "stone_weight": g.stone_weight,
                "purity_percentage": g.purity_percentage,
                "security_percentage": g.security_percentage,
                "monthly_interest_rate": g.monthly_interest_rate,
                "pledge_date": formatted_pledge_date,
                "months": g.months,
                "actual_loan_amount": g.actual_loan_amount,
                "locker": g.locker.name if g.locker else None,
                "buy_gold_rate": g.buy_gold_rate,
                "is_privet": getattr(g, "is_privet", False),
                "calculations": calc
            })

        for s in getattr(c, "silver_items", []):
            if not getattr(s, "is_privet", False):
                continue
            if not s.is_active:
                continue
            buy_rate = getattr(s, "buy_silver_rate", 233000.0)
            calc = calculate_silver_loan(
                today_silver_rate=today_silver_rate,
                buy_silver_rate=buy_rate,
                gross_weight=s.gross_weight,
                stone_weight=s.stone_weight,
                purity_percentage=s.purity_percentage,
                security_percentage=s.security_percentage,
                monthly_interest_rate=s.monthly_interest_rate,
                pledge_date=s.pledge_date,
                actual_loan_amount=s.actual_loan_amount,
                today_date=today_date
            )
            calc = override_item_calculations_with_loan_stack(db, s.id, "silver", calc, today_date)

            if calc.get("status") != "CLOSED" and calc.get("loan_amount", 0) > 0:
                total_active_loans += 1

            total_loan_amount += calc["loan_amount"]
            total_current_silver_value += calc["current_silver_value"]
            total_pledge_silver_value += calc["pledge_silver_value"]
            total_recoverable_amount += calc["recoverable_amount"]

            cust_total_loan += calc["loan_amount"]
            cust_total_silver_value += calc["current_silver_value"]
            cust_total_pledge_silver_value += calc["pledge_silver_value"]
            cust_total_recoverable += calc["recoverable_amount"]
            formatted_pledge_date = s.pledge_date.strftime("%Y-%m-%d") if s.pledge_date else date.today().strftime("%Y-%m-%d")

            silver_items_data.append({
                "id": s.id,
                "item_type": "silver",
                "item_name": s.item_name,
                "gross_weight": s.gross_weight,
                "stone_weight": s.stone_weight,
                "purity_percentage": s.purity_percentage,
                "security_percentage": s.security_percentage,
                "monthly_interest_rate": s.monthly_interest_rate,
                "pledge_date": formatted_pledge_date,
                "months": s.months,
                "actual_loan_amount": s.actual_loan_amount,
                "locker": s.locker.name if s.locker else None,
                "buy_silver_rate": buy_rate,
                "is_privet": getattr(s, "is_privet", False),
                "calculations": calc
            })

        total_asset_value = cust_total_gold_value + cust_total_silver_value

        customer_list.append({
            "id": c.id,
            "name": c.name,
            "mobile": c.mobile,
            "address": c.address,
            "items": items_data,
            "silver_items": silver_items_data,
            "totals": {
                "total_loan": round(cust_total_loan, 2),
                "total_gold_value": round(cust_total_gold_value, 2),
                "total_pledge_gold_value": round(cust_total_pledge_gold_value, 2),
                "total_silver_value": round(cust_total_silver_value, 2),
                "total_pledge_silver_value": round(cust_total_pledge_silver_value, 2),
                "total_asset_value": round(total_asset_value, 2),
                "total_recoverable": round(cust_total_recoverable, 2),
                "final_difference": round(total_asset_value - cust_total_recoverable, 2)
            }
        })
    return {
        "summary": {
            "today_gold_rate": rate_24k,
            "today_silver_rate": today_silver_rate,
            "total_customers": len(customer_list),
            "total_active_loans": total_active_loans,
            "total_loan_amount": round(total_loan_amount, 2),
            "total_current_gold_value": round(total_current_gold_value, 2),
            "total_pledge_gold_value": round(total_pledge_gold_value, 2),
            "total_current_silver_value": round(total_current_silver_value, 2),
            "total_pledge_silver_value": round(total_pledge_silver_value, 2),
            "total_recoverable_amount": round(total_recoverable_amount, 2)
        },
        "customers": customer_list
    }
def create_locker(db: Session, payload: schema.createLocker):
    locker = db.query(models.locker).filter(
        models.locker.name == payload.name.strip()
    ).first()
    
    if locker:
        locker.is_activate = payload.is_activate
        locker.status = payload.status
        locker.name = payload.name.strip()
        db.commit()
        db.refresh(locker)
    else:
        locker = models.locker(
            name=payload.name.strip(),
            status=payload.status,
            is_activate=payload.is_activate
        )
        db.add(locker)
        db.commit()
        db.refresh(locker)
    
    return locker

def get_locker(db: Session):
    lockers = db.query(models.locker).filter(models.locker.is_activate == True).all()
    locker_list = []
    for locker in lockers:
        locker_list.append({
            "id": locker.id,
            "name": locker.name,
            "status": locker.status,
            "is_activate": locker.is_activate
        })
    return locker_list

def get_locker_id(db: Session, locker_name: str):
    locker = db.query(models.locker).filter(models.locker.name == locker_name, models.locker.is_activate == True).first()
    if not locker:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Locker not found")
    return locker

def update_locker(db: Session, locker_id: int, payload: schema.createLocker):
    locker = db.query(models.locker).filter(models.locker.id == locker_id, models.locker.is_activate == True).first()
    if not locker:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Locker not found")
    locker.name = payload.name.strip()
    locker.status = payload.status
    locker.is_activate = payload.is_activate
    db.commit()
    db.refresh(locker)
    return locker

def delete_locker(db: Session, locker_id: int):
    locker = db.query(models.locker).filter(models.locker.id == locker_id).first()
    if not locker:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Locker not found")
    locker.is_activate = False
    db.commit()
    db.refresh(locker)
    return {"message": "Locker deleted successfully"}


def verify_silver_price(db: Session, silver_price: float):
    today_rate_record = db.query(GoldRate).filter(GoldRate.date == date.today()).first()
    if not today_rate_record:
        today_rate_record = db.query(GoldRate).order_by(GoldRate.date.desc()).first()

    actual_rate = (
        today_rate_record.rate_silver
        if today_rate_record and today_rate_record.rate_silver is not None
        else 233000.0
    )

    if abs(float(silver_price) - float(actual_rate)) < 0.01:
        return {"success": True, "message": "Silver price verified successfully"}
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect silver price. Access denied."
        )


def update_loan_account(db: Session, loan_id: int, payload: schema.LoanUpdate):
    loan = db.query(models.LoanAccount).filter(models.LoanAccount.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Loan account not found")

    loan.principal_amount = payload.principal_amount
    loan.outstanding_principal = payload.outstanding_principal
    loan.interest_rate = payload.interest_rate
    loan.start_date = payload.start_date
    loan.status = payload.status

    # If this is the main PARENT loan, sync the edits back to the associated GoldItem/SilverItem
    if loan.loan_type == "PARENT" and loan.parent_loan_id is None:
        if loan.item_type == "gold":
            item = db.query(models.GoldItem).filter(models.GoldItem.id == loan.item_id).first()
        else:
            item = db.query(models.SilverItem).filter(models.SilverItem.id == loan.item_id).first()
        if item:
            item.actual_loan_amount = payload.principal_amount
            item.monthly_interest_rate = payload.interest_rate
            item.pledge_date = payload.start_date

    db.commit()
    db.refresh(loan)
    return {"message": "Loan account updated successfully"}

def actual_gold_value_calculation(gross_weight : float, stone_weight : float, purity_percentage : float, current_matel_value : float):

    product_Weight = gross_weight - stone_weight
    gram_value = ((current_matel_value * purity_percentage) / 100) / 10
    net_value = product_Weight * gram_value

    return net_value

def actual_silver_value_calculation(gross_weight : float, stone_weight : float, purity_percentage : float, current_matel_value : float):

    product_Weight = gross_weight - stone_weight
    gram_value = ((current_matel_value * purity_percentage) / 100) / 1000
    net_value = product_Weight * gram_value

    return net_value
def calculate_risk(db: Session, today_date: date | None = None):

    if today_date is None:
        today_date = date.today()
        
    rate_record = db.query(GoldRate).filter(GoldRate.date == today_date).first()

    if not rate_record:
        rate_record = db.query(GoldRate).order_by(GoldRate.date.desc()).first()
        
    today_gold_value = rate_record.rate_24k if rate_record and rate_record.rate_24k else 145000.0
    today_silver_value = rate_record.rate_silver if rate_record and rate_record.rate_silver else 233000.0
    
    risky_gold_item = db.query(models.GoldItem).filter(
        models.GoldItem.buy_gold_rate >= today_gold_value, models.GoldItem.is_active == True
    ).all()
    risky_silver_item = db.query(models.SilverItem).filter(
        models.SilverItem.buy_silver_rate >= today_silver_value, models.SilverItem.is_active == True
    ).all()
    
    original_risky_gold_item = []
    original_risky_silver_item = []
    
    for r in risky_gold_item:

        calc_amount = actual_gold_value_calculation(r.gross_weight, r.stone_weight, r.purity_percentage, today_gold_value)
        calc = calculate_loan_interest(r.actual_loan_amount, r.monthly_interest_rate, r.pledge_date, today_date=today_date)
        
        if  (calc["recoverable_amount"] + (calc["recoverable_amount"] * 0.1)) >= calc_amount:
            cust = r.customer

            original_risky_gold_item.append({
                "id": r.id,
                "customer_id": r.customer_id,
                "customer_name": cust.name if cust else "N/A",
                "customer_mobile": cust.mobile if cust else "N/A",
                "customer_address": cust.address if cust else "N/A",
                "item_name": r.item_name,
                "gross_weight": r.gross_weight,
                "stone_weight": r.stone_weight,
                "purity_percentage": r.purity_percentage,
                "security_percentage": r.security_percentage,
                "monthly_interest_rate": r.monthly_interest_rate,
                "pledge_date": str(r.pledge_date) if r.pledge_date else None,
                "months": r.months,
                "actual_loan_amount": r.actual_loan_amount,
                "locker_id": r.locker_id,
                "buy_gold_rate": r.buy_gold_rate,
                "today_gold_rate": today_gold_value,
                "current_value": round(calc_amount, 2),
                "recoverable_amount": round(calc["recoverable_amount"], 2),
                "risk_delta": round(calc["recoverable_amount"] - calc_amount, 2),
                "is_privet": r.is_privet
            })
            
    for r in risky_silver_item:
        calc_amount = actual_silver_value_calculation(r.gross_weight, r.stone_weight, r.purity_percentage, today_silver_value)
        calc = calculate_loan_interest(r.actual_loan_amount, r.monthly_interest_rate, r.pledge_date, today_date=today_date)

        if (calc["recoverable_amount"] + (calc["recoverable_amount"] * 0.1)) >= calc_amount:
            cust = r.customer

            original_risky_silver_item.append({
                "id": r.id,
                "customer_id": r.customer_id,
                "customer_name": cust.name if cust else "N/A",
                "customer_mobile": cust.mobile if cust else "N/A",
                "customer_address": cust.address if cust else "N/A",
                "item_name": r.item_name,
                "gross_weight": r.gross_weight,
                "stone_weight": r.stone_weight,
                "purity_percentage": r.purity_percentage,
                "security_percentage": r.security_percentage,
                "monthly_interest_rate": r.monthly_interest_rate,
                "pledge_date": str(r.pledge_date) if r.pledge_date else None,
                "months": r.months,
                "actual_loan_amount": r.actual_loan_amount,
                "locker_id": r.locker_id,
                "buy_silver_rate": r.buy_silver_rate,
                "today_silver_rate": today_silver_value,
                "current_value": round(calc_amount, 2),
                "recoverable_amount": round(calc["recoverable_amount"], 2),
                "risk_delta": round(calc["recoverable_amount"] - calc_amount, 2),
                "is_privet": r.is_privet
            })
            
    return {
        "original_risky_gold_item": original_risky_gold_item,
        "original_risky_silver_item": original_risky_silver_item
    }


def fetch_analytics_history(
    db: Session,
    today_date: Optional[date] = None,
    year: Optional[int] = None
):
    if today_date is None:
        today_date = date.today()

    today_rate_record = db.query(GoldRate).filter(GoldRate.date == today_date).first()
    if not today_rate_record:
        today_rate_record = db.query(GoldRate).order_by(GoldRate.date.desc()).first()

    rate_24k = today_rate_record.rate_24k if today_rate_record else 145000.0
    today_silver_rate = (
        today_rate_record.rate_silver
        if (today_rate_record and today_rate_record.rate_silver is not None)
        else 233000.0
    )

    # 1. Fetch ALL non-privet gold and silver items across all history (including is_active=False items)
    gold_items = db.query(models.GoldItem).filter(models.GoldItem.is_privet == False).all()
    silver_items = db.query(models.SilverItem).filter(models.SilverItem.is_privet == False).all()

    gold_months = {}
    silver_months = {}
    combined_months = {}
    available_years_set = set()

    def process_item(item, asset_type):
        nonlocal gold_months, silver_months, combined_months, available_years_set
        
        is_gold = asset_type == "gold"
        
        # Collateral valuation calculation
        if is_gold:
            calc = calculate_gold_loan(
                today_rate_24k=rate_24k,
                buy_gold_rate=item.buy_gold_rate,
                gross_weight=item.gross_weight,
                stone_weight=item.stone_weight,
                purity_percentage=item.purity_percentage,
                security_percentage=item.security_percentage,
                monthly_interest_rate=item.monthly_interest_rate,
                pledge_date=item.pledge_date,
                actual_loan_amount=item.actual_loan_amount,
                today_date=today_date
            )
            market_val = float(calc.get("current_gold_value", 0.0))
            pledge_val = float(calc.get("pledge_gold_value", 0.0))
            pure_wt = float(calc.get("pure_gold_weight", 0.0))
        else:
            buy_rate = getattr(item, "buy_silver_rate", 233000.0)
            calc = calculate_silver_loan(
                today_silver_rate=today_silver_rate,
                buy_silver_rate=buy_rate,
                gross_weight=item.gross_weight,
                stone_weight=item.stone_weight,
                purity_percentage=item.purity_percentage,
                security_percentage=item.security_percentage,
                monthly_interest_rate=item.monthly_interest_rate,
                pledge_date=item.pledge_date,
                actual_loan_amount=item.actual_loan_amount,
                today_date=today_date
            )
            market_val = float(calc.get("current_silver_value", 0.0))
            pledge_val = float(calc.get("pledge_silver_value", 0.0))
            pure_wt = float(calc.get("pure_silver_weight", 0.0))

        gross_wt = float(item.gross_weight or 0.0)

        # Get loan stack accounts
        loans = db.query(models.LoanAccount).filter(
            models.LoanAccount.item_id == item.id,
            models.LoanAccount.item_type == asset_type
        ).all()

        cust = item.customer
        cust_name = cust.name if cust else "Unknown"
        cust_mobile = cust.mobile if cust else ""

        # If no loan accounts exist yet, fallback to virtual loan from item
        if not loans:
            disbursed_principal = float(item.actual_loan_amount or 0.0)
            outstanding_principal = disbursed_principal if item.is_active else 0.0
            interest_paid = 0.0
            
            if outstanding_principal > 0:
                interest_data = calculate_loan_interest(
                    outstanding_principal=outstanding_principal,
                    interest_rate=item.monthly_interest_rate or 2.0,
                    start_date=item.pledge_date or date.today(),
                    today_date=today_date
                )
                accrued_interest = interest_data["total_interest"]
                loan_status = "OPEN"
            else:
                accrued_interest = 0.0
                loan_status = "CLOSED"

            total_interest = round(interest_paid + accrued_interest, 2)
            recoverable = round(outstanding_principal + accrued_interest, 2)
            
            p_date = item.pledge_date or date.today()
            loan_records = [{
                "loan_id": None,
                "loan_type": "PARENT",
                "start_date": p_date,
                "principal_amount": disbursed_principal,
                "outstanding_principal": outstanding_principal,
                "interest_paid": interest_paid,
                "accrued_interest": accrued_interest,
                "total_interest": total_interest,
                "status": loan_status,
                "recoverable": recoverable
            }]
        else:
            loan_records = []
            for l in loans:
                p_amount = float(l.principal_amount or 0.0)
                o_amount = float(l.outstanding_principal or 0.0)
                l_start_date = l.start_date or item.pledge_date or date.today()
                
                # Fetch all payments for this loan
                payments = db.query(models.LoanPayment).filter(models.LoanPayment.loan_id == l.id).all()
                interest_paid = sum(float(p.interest_paid or 0.0) for p in payments)
                
                if l.status == "OPEN" and o_amount > 0:
                    interest_data = calculate_loan_interest(
                        outstanding_principal=o_amount,
                        interest_rate=l.interest_rate,
                        start_date=l_start_date,
                        today_date=today_date
                    )
                    accrued_interest = interest_data["total_interest"]
                    loan_status = "OPEN"
                else:
                    accrued_interest = 0.0
                    loan_status = "CLOSED"

                total_interest = round(interest_paid + accrued_interest, 2)
                recoverable = round(o_amount + accrued_interest, 2)

                loan_records.append({
                    "loan_id": l.id,
                    "loan_type": l.loan_type,
                    "start_date": l_start_date,
                    "principal_amount": p_amount,
                    "outstanding_principal": o_amount,
                    "interest_paid": interest_paid,
                    "accrued_interest": accrued_interest,
                    "total_interest": total_interest,
                    "status": loan_status,
                    "recoverable": recoverable
                })

        # Add records into month buckets
        for lr in loan_records:
            d = lr["start_date"]
            if not isinstance(d, date):
                try:
                    d = date.fromisoformat(str(d))
                except Exception:
                    d = date.today()
            
            y = d.year
            m = d.month
            available_years_set.add(y)

            # Check year filter if specific year is requested
            if year and year != 0 and y != year:
                continue

            year_month_key = f"{y:04d}-{m:02d}"
            short_label = d.strftime("%b %Y")
            full_label = d.strftime("%B %Y")

            target_maps = [gold_months, combined_months] if is_gold else [silver_months, combined_months]
            for target_map in target_maps:
                if year_month_key not in target_map:
                    target_map[year_month_key] = {
                        "key": year_month_key,
                        "year": y,
                        "month": m,
                        "shortLabel": short_label,
                        "fullLabel": full_label,
                        "loanAmountDisbursed": 0.0,
                        "outstandingDebt": 0.0,
                        "totalInterestProfit": 0.0,
                        "totalInterestPaid": 0.0,
                        "totalInterestAccrued": 0.0,
                        "marketCollateralValue": 0.0,
                        "pledgeCollateralValue": 0.0,
                        "pureWeight": 0.0,
                        "grossWeight": 0.0,
                        "totalLoansCount": 0,
                        "activeLoansCount": 0,
                        "settledLoansCount": 0,
                        "interestLoss": 0.0,
                        "itemsList": []
                    }
                
                mb = target_map[year_month_key]
                mb["loanAmountDisbursed"] = round(mb["loanAmountDisbursed"] + lr["principal_amount"], 2)
                mb["outstandingDebt"] = round(mb["outstandingDebt"] + lr["outstanding_principal"], 2)
                mb["totalInterestProfit"] = round(mb["totalInterestProfit"] + lr["total_interest"], 2)
                mb["totalInterestPaid"] = round(mb["totalInterestPaid"] + lr["interest_paid"], 2)
                mb["totalInterestAccrued"] = round(mb["totalInterestAccrued"] + lr["accrued_interest"], 2)
                
                if lr["loan_type"] == "PARENT":
                    mb["marketCollateralValue"] = round(mb["marketCollateralValue"] + market_val, 2)
                    mb["pledgeCollateralValue"] = round(mb["pledgeCollateralValue"] + pledge_val, 2)
                    mb["pureWeight"] = round(mb["pureWeight"] + pure_wt, 2)
                    mb["grossWeight"] = round(mb["grossWeight"] + gross_wt, 2)

                mb["totalLoansCount"] += 1
                if lr["status"] == "OPEN":
                    mb["activeLoansCount"] += 1
                else:
                    mb["settledLoansCount"] += 1

                # Risk / loss calculation if debt exceeds collateral
                diff = market_val - lr["recoverable"]
                if lr["status"] == "OPEN" and diff < 0:
                    mb["interestLoss"] = round(mb["interestLoss"] + abs(diff), 2)

                mb["itemsList"].append({
                    "itemId": item.id,
                    "itemName": item.item_name,
                    "assetType": asset_type,
                    "customerName": cust_name,
                    "customerMobile": cust_mobile,
                    "principalAmount": lr["principal_amount"],
                    "outstandingPrincipal": lr["outstanding_principal"],
                    "totalInterest": lr["total_interest"],
                    "status": lr["status"],
                    "pledgeDate": str(d)
                })

    for g in gold_items:
        process_item(g, "gold")

    for s in silver_items:
        process_item(s, "silver")

    def build_dataset(month_map):
        sorted_months = sorted(month_map.values(), key=lambda x: x["key"])
        
        tot_disbursed = sum(m["loanAmountDisbursed"] for m in sorted_months)
        tot_debt = sum(m["outstandingDebt"] for m in sorted_months)
        tot_profit = sum(m["totalInterestProfit"] for m in sorted_months)
        tot_paid = sum(m["totalInterestPaid"] for m in sorted_months)
        tot_accrued = sum(m["totalInterestAccrued"] for m in sorted_months)
        tot_collateral = sum(m["marketCollateralValue"] for m in sorted_months)
        tot_pure_wt = sum(m["pureWeight"] for m in sorted_months)
        tot_gross_wt = sum(m["grossWeight"] for m in sorted_months)
        tot_count = sum(m["totalLoansCount"] for m in sorted_months)
        tot_active = sum(m["activeLoansCount"] for m in sorted_months)
        tot_settled = sum(m["settledLoansCount"] for m in sorted_months)
        tot_loss = sum(m["interestLoss"] for m in sorted_months)

        return {
            "overallTotals": {
                "totalLoanGiven": round(tot_disbursed, 2),
                "totalOutstandingDebt": round(tot_debt, 2),
                "totalInterestProfit": round(tot_profit, 2),
                "totalInterestPaid": round(tot_paid, 2),
                "totalInterestAccrued": round(tot_accrued, 2),
                "totalCollateralValue": round(tot_collateral, 2),
                "totalPureWeight": round(tot_pure_wt, 2),
                "totalGrossWeight": round(tot_gross_wt, 2),
                "totalLoansCount": tot_count,
                "activeLoansCount": tot_active,
                "settledLoansCount": tot_settled,
                "totalInterestLoss": round(tot_loss, 2)
            },
            "monthlyData": sorted_months
        }

    available_years = sorted(list(available_years_set), reverse=True)
    if not available_years:
        available_years = [date.today().year]

    return {
        "today_gold_rate": rate_24k,
        "today_silver_rate": today_silver_rate,
        "selected_year": year,
        "available_years": available_years,
        "gold": build_dataset(gold_months),
        "silver": build_dataset(silver_months),
        "combined": build_dataset(combined_months)
    }
