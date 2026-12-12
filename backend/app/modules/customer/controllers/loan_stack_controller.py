from datetime import date, timedelta
from typing import Optional
from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.modules.customer import schema, models
from app.modules.auth.models import GoldRate
from app.calculations.gold_calc import calculate_gold_loan
from app.calculations.silver_calc import calculate_silver_loan
from app.calculations.gold_silver_calc import calculate_gold_silver_loan
from app.calculations.loan_calc import calculate_loan_interest


VALID_ITEM_TYPES = ("gold", "silver", "gold_silver")


def _find_collateral_item(db: Session, item_id: int, item_type: str):
    if item_type == "gold":
        return db.query(models.GoldItem).filter(models.GoldItem.id == item_id).first()
    if item_type == "silver":
        return db.query(models.SilverItem).filter(models.SilverItem.id == item_id).first()
    if item_type == "gold_silver":
        return db.query(models.GoldSilverItem).filter(models.GoldSilverItem.id == item_id).first()
    return None


def _compute_item_collateral_calc(db: Session, item, item_type: str, target_date: date):
    today_rate_record = db.query(GoldRate).filter(GoldRate.date == target_date).first()
    if not today_rate_record:
        today_rate_record = db.query(GoldRate).order_by(GoldRate.date.desc()).first()

    today_rate_24k = (
        today_rate_record.rate_24k
        if (today_rate_record and today_rate_record.rate_24k is not None)
        else 145000.0
    )
    today_silver_rate = (
        today_rate_record.rate_silver
        if (today_rate_record and today_rate_record.rate_silver is not None)
        else 233000.0
    )

    if item_type == "gold":
        return calculate_gold_loan(
            today_rate_24k=today_rate_24k,
            buy_gold_rate=item.buy_gold_rate,
            gross_weight=item.gross_weight,
            stone_weight=item.stone_weight,
            purity_percentage=item.purity_percentage,
            security_percentage=item.security_percentage,
            monthly_interest_rate=item.monthly_interest_rate,
            pledge_date=item.pledge_date,
            actual_loan_amount=item.actual_loan_amount,
            today_date=target_date,
            pledge_value=getattr(item, "pledge_value", None),
        )
    if item_type == "silver":
        return calculate_silver_loan(
            today_silver_rate=today_silver_rate,
            buy_silver_rate=item.buy_silver_rate,
            gross_weight=item.gross_weight,
            stone_weight=item.stone_weight,
            purity_percentage=item.purity_percentage,
            security_percentage=item.security_percentage,
            monthly_interest_rate=item.monthly_interest_rate,
            pledge_date=item.pledge_date,
            actual_loan_amount=item.actual_loan_amount,
            today_date=target_date,
            pledge_value=getattr(item, "pledge_value", None),
        )
    return calculate_gold_silver_loan(
        today_rate_24k=today_rate_24k,
        today_silver_rate=today_silver_rate,
        buy_gold_rate=item.buy_gold_rate,
        buy_silver_rate=item.buy_silver_rate,
        gold_gross_weight=item.gold_gross_weight,
        gold_stone_weight=item.gold_stone_weight,
        gold_purity_percentage=item.gold_purity_percentage,
        silver_gross_weight=item.silver_gross_weight,
        silver_stone_weight=item.silver_stone_weight,
        silver_purity_percentage=item.silver_purity_percentage,
        security_percentage=item.security_percentage,
        monthly_interest_rate=item.monthly_interest_rate,
        pledge_date=item.pledge_date,
        actual_loan_amount=item.actual_loan_amount,
        today_date=target_date,
        pledge_value=getattr(item, "pledge_value", None),
        gold_pledge_value=getattr(item, "gold_pledge_value", None),
        silver_pledge_value=getattr(item, "silver_pledge_value", None),
    )


def ensure_parent_loan_initialized(db: Session, item_id: int, item_type: str, item=None):
    if not item:
        item = _find_collateral_item(db, item_id, item_type)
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


def override_item_calculations_with_loan_stack(
    db: Session,
    item_id: int,
    item_type: str,
    calc: dict,
    today_date: date,
    preloaded_loans: list = None
):
    if preloaded_loans is not None:
        loans = preloaded_loans
    elif db is not None:
        loans = db.query(models.LoanAccount).filter(
            models.LoanAccount.item_id == item_id,
            models.LoanAccount.item_type == item_type
        ).all()
    else:
        loans = []
    
    if not loans:
        return calc

    total_principal = 0.0
    total_outstanding = 0.0
    total_interest = 0.0
    total_recoverable = 0.0
    total_monthly_interest = 0.0
    
    parent_elapsed_months = None
    parent_days_elapsed = None
    parent_effective_days = None
    parent_completed_years = None
    parent_completed_months = None
    parent_remaining_days = None
    parent_is_initial_period = True
    parent_prepaid_days = 0
    found_parent_loan = False

    for loan in loans:
        if getattr(loan, "is_active", True) is False:
            continue
        if loan.status == "OPEN":
            principal = float(loan.principal_amount or 0)
            total_principal += principal
            
            outstanding = float(loan.outstanding_principal or 0)
            total_outstanding += outstanding
            
            has_payments = (loan.outstanding_principal < loan.principal_amount) or (len(loan.payments) > 0 if loan.payments is not None else False)
            is_initial_period = not has_payments
            interest_data = calculate_loan_interest(
                outstanding_principal=outstanding,
                interest_rate=loan.interest_rate,
                start_date=loan.start_date,
                today_date=today_date,
                is_initial_period=is_initial_period
            )
            
            loan_interest = interest_data["total_interest"]
            loan_recoverable = interest_data["recoverable_amount"]
            
            total_interest += loan_interest
            total_recoverable += loan_recoverable   
            total_monthly_interest += interest_data["monthly_interest"]
            
            if loan.loan_type == "PARENT":
                found_parent_loan = True
                parent_elapsed_months = interest_data["elapsed_months"]
                parent_days_elapsed = interest_data["days_elapsed"]
                parent_effective_days = interest_data.get("effective_days", max(15, parent_days_elapsed))
                parent_completed_years = interest_data.get("completed_years", parent_days_elapsed // 365)
                days_after = parent_days_elapsed % 365
                parent_completed_months = interest_data.get("completed_months", days_after // 30)
                parent_remaining_days = interest_data.get("remaining_days", days_after % 30)
                parent_is_initial_period = is_initial_period
                parent_prepaid_days = max(0, (loan.start_date - today_date).days) if (loan.start_date and today_date and loan.start_date > today_date) else 0

    if item_type == "gold":
        current_asset_value = calc.get("current_gold_value")
    elif item_type == "silver":
        current_asset_value = calc.get("current_silver_value")
    else:
        current_asset_value = calc.get("current_combined_value")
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
 
    calc["loan_amount"] = total_outstanding
    calc["total_interest"] = round(total_interest, 2)
    calc["monthly_interest"] = round(total_monthly_interest, 2)
    calc["recoverable_amount"] = round(total_recoverable, 2)
    calc["difference"] = difference
    calc["status"] = "OPEN" if total_outstanding > 0 else "CLOSED"
    # Only overwrite duration fields if a PARENT loan was found.
    # Without this guard, defaults of 0 would corrupt the gold_calc duration values
    # (e.g. a 365-day loan would show "12m 5d" instead of "1y").
    if found_parent_loan:
        calc["elapsed_months"] = parent_elapsed_months
        calc["days_elapsed"] = parent_days_elapsed
        calc["effective_days"] = parent_effective_days
        calc["completed_years"] = parent_completed_years
        calc["completed_months"] = parent_completed_months
        calc["remaining_days"] = parent_remaining_days
        calc["is_initial_period"] = parent_is_initial_period
        calc["prepaid_days_remaining"] = parent_prepaid_days
        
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

    if item_type not in VALID_ITEM_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Item type must be gold, silver, or gold_silver"
        )

    loan_date = start_date or date.today()

    # 1. FIND EXISTING ITEM
    item = _find_collateral_item(db, item_id, item_type)

    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found"
        )

    # 2. FIND / INITIALIZE PARENT LOAN
    parent_loan = ensure_parent_loan_initialized(db, item_id, item_type, item)

    if not parent_loan:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to initialize parent loan"
        )

    # 3. GET TODAY'S RATE AND CALCULATE LIMITS
    calc = _compute_item_collateral_calc(db, item, item_type, loan_date)

    max_eligible_loan = float(calc.get("max_loan_amount", 0))

    # 4. GET CURRENT OUTSTANDING LOANS IN THE STACK
    open_loans = db.query(models.LoanAccount).filter(
        models.LoanAccount.item_id == item_id,
        models.LoanAccount.item_type == item_type,
        models.LoanAccount.status == "OPEN",
        (models.LoanAccount.is_active == True) | (models.LoanAccount.is_active.is_(None))
    ).all()

    total_outstanding = sum(
        float(loan.outstanding_principal or 0)
        for loan in open_loans
    )

    # 5. CALCULATE AVAILABLE LOAN LIMIT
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

    # 6. GET NEXT CHILD SEQUENCE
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

    # 7. CREATE CHILD LOAN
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

    # 8. RESPONSE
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
    if item_type not in VALID_ITEM_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Item type must be gold, silver, or gold_silver"
        )

    if today_date is None:
        today_date = date.today()

    # 1. FIND ITEM
    item = _find_collateral_item(db, item_id, item_type)

    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found"
        )

    # Ensure parent loan is initialized
    ensure_parent_loan_initialized(db, item_id, item_type, item)

    # 2. GET LOAN STACK (active loans only)
    loans = db.query(models.LoanAccount).filter(
        models.LoanAccount.item_id == item_id,
        models.LoanAccount.item_type == item_type,
        (models.LoanAccount.is_active == True) | (models.LoanAccount.is_active.is_(None))
    ).order_by(
        models.LoanAccount.loan_type.desc(),
        models.LoanAccount.sequence_no.asc()
    ).all()

    # 3. CALCULATE EACH LOAN
    loan_list = []

    total_principal = 0.0
    total_outstanding = 0.0
    total_interest = 0.0
    total_payable = 0.0

    for loan in loans:
        outstanding = float(loan.outstanding_principal or 0)
        principal = float(loan.principal_amount or 0)

        has_payments = (loan.outstanding_principal < loan.principal_amount) or (len(loan.payments) > 0 if loan.payments is not None else False)
        is_initial_period = not has_payments
        interest_data = calculate_loan_interest(
            outstanding_principal=outstanding if loan.status == "OPEN" else 0.0,
            interest_rate=loan.interest_rate,
            start_date=loan.start_date,
            today_date=today_date,
            is_initial_period=is_initial_period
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
            "effective_days": interest_data.get("effective_days", 15) if loan.status == "OPEN" else 0,
            "completed_years": interest_data.get("completed_years", 0) if loan.status == "OPEN" else 0,
            "completed_months": interest_data.get("completed_months", 0) if loan.status == "OPEN" else 0,
            "remaining_days": interest_data.get("remaining_days", 0) if loan.status == "OPEN" else 0,
            "elapsed_months": interest_data["elapsed_months"] if loan.status == "OPEN" else 0,
            "daily_interest": interest_data.get("daily_interest", 0.0) if loan.status == "OPEN" else 0.0,
            "monthly_interest": interest_data["monthly_interest"] if loan.status == "OPEN" else 0.0,
            "total_interest": loan_interest,
            "recoverable_amount": loan_payable,
            "is_initial_period": is_initial_period,
            "prepaid_days_remaining": max(0, (loan.start_date - today_date).days) if (loan.start_date and today_date and loan.start_date > today_date) else 0
        })

    # Fetch rates to get max_eligible_loan and available_amount
    calc = _compute_item_collateral_calc(db, item, item_type, today_date)

    max_eligible_loan = float(calc.get("max_loan_amount", 0))
    available_amount = max(0.0, max_eligible_loan - total_outstanding)

    # 4. RESPONSE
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

    # 1. FIND SELECTED LOAN
    selected_loan = db.query(models.LoanAccount).filter(
        models.LoanAccount.id == loan_id
    ).first()

    if not selected_loan:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Loan not found"
        )

    # 2. FIND PARENT LOAN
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

    # 3. FIND ALL OPEN LOANS IN THIS STACK
    open_loans = db.query(models.LoanAccount).filter(
        models.LoanAccount.item_id == parent_loan.item_id,
        models.LoanAccount.item_type == parent_loan.item_type,
        models.LoanAccount.status == "OPEN",
        models.LoanAccount.outstanding_principal > 0,
        (models.LoanAccount.is_active == True) | (models.LoanAccount.is_active.is_(None))
    ).all()

    # 4. CALCULATE CURRENT INTEREST
    loan_interest_data = {}
    total_interest = 0.0

    for loan in open_loans:
        has_payments = (loan.outstanding_principal < loan.principal_amount) or (len(loan.payments) > 0 if loan.payments is not None else False)
        is_initial_period = not has_payments
        interest_data = calculate_loan_interest(
            outstanding_principal=loan.outstanding_principal,
            interest_rate=loan.interest_rate,
            start_date=loan.start_date,
            today_date=payment_date,
            is_initial_period=is_initial_period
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

    # 5. DISTRIBUTE PAYMENTS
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
                "principal_paid": 0.0,
                "is_initial_period": is_initial_period,
                "days_elapsed": interest_data["days_elapsed"]
            }
            remaining_payment = round(remaining_payment - interest_paid, 2)

    # 2. Distribute principal payments (CHILD first ordered by sequence_no desc, then PARENT last)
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

    # 6. ENFORCE PAYMENT LIMITS
    if remaining_payment > 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Payment exceeds current payable amount. "
                f"Unused amount: ₹{remaining_payment:,.2f}"
            )
        )

    # 7. SAVE PAYMENT TRANSACTION AND ALLOCATIONS
    transaction = models.LoanPaymentTransaction(
        payment_date=payment_date,
        total_amount=amount
    )
    db.add(transaction)
    db.flush()

    total_interest_paid = 0.0
    total_principal_paid = 0.0

    for loan_id_key, summary in loan_payments_summary.items():
        loan = summary["loan"]
        i_paid = summary["interest_paid"]
        p_paid = summary["principal_paid"]

        if i_paid > 0 or p_paid > 0:
            total_interest_paid += i_paid
            total_principal_paid += p_paid

            allocation = models.LoanPaymentAllocation(
                transaction_id=transaction.id,
                loan_id=loan.id,
                interest_paid=i_paid,
                principal_paid=p_paid
            )
            db.add(allocation)

            legacy_payment = models.LoanPayment(
                loan_id=loan.id,
                payment_date=payment_date,
                amount=i_paid + p_paid,
                interest_paid=i_paid,
                principal_paid=p_paid
            )
            db.add(legacy_payment)

            # If the customer paid the 15-day minimum interest early (days_elapsed < 15 on initial period),
            # the interest already covers the loan for the full 15 days (until original start_date + 15 days).
            # Therefore, new interest starts accumulating ONLY after those 15 days expire.
            days_elapsed = summary.get("days_elapsed", 0)
            was_initial = summary.get("is_initial_period", False)
            if was_initial and days_elapsed < 15:
                loan.start_date = loan.start_date + timedelta(days=15)
            else:
                loan.start_date = payment_date

    db.commit()

    # 8. RESPONSE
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


def update_loan_account(db: Session, loan_id: int, payload: schema.LoanUpdate):
    loan = db.query(models.LoanAccount).filter(models.LoanAccount.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Loan account not found")

    loan.principal_amount = payload.principal_amount
    loan.outstanding_principal = payload.outstanding_principal
    loan.interest_rate = payload.interest_rate
    loan.start_date = payload.start_date
    loan.status = payload.status

    # If this is the main PARENT loan, sync the edits back to the associated collateral item
    if loan.loan_type == "PARENT" and loan.parent_loan_id is None:
        item = _find_collateral_item(db, loan.item_id, loan.item_type)
        if item:
            item.actual_loan_amount = payload.principal_amount
            item.monthly_interest_rate = payload.interest_rate
            item.pledge_date = payload.start_date

    db.commit()
    db.refresh(loan)
    return {"message": "Loan account updated successfully"}


def soft_delete_child_loan(db: Session, loan_id: int):
    """Soft-delete a CHILD loan entry so it moves to History and can be recovered later."""
    loan = db.query(models.LoanAccount).filter(models.LoanAccount.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Loan account not found")
    if loan.loan_type != "CHILD":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only child (kist) entries can be deleted here. To delete the whole pledge, delete the Gold/Silver item."
        )
    if getattr(loan, "is_active", True) is False:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Child loan is already deleted.")

    loan.is_active = False
    db.commit()
    db.refresh(loan)
    return {
        "message": "Child loan soft-deleted successfully",
        "loan_id": loan.id,
        "item_id": loan.item_id,
        "item_type": loan.item_type,
    }


def recover_child_loan(db: Session, loan_id: int):
    """Recover a soft-deleted CHILD loan back into its original parent item's loan stack."""
    loan = db.query(models.LoanAccount).filter(models.LoanAccount.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Loan account not found")
    if loan.loan_type != "CHILD":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only child loans can be recovered here.")

    # Ensure parent item is active (or warn clearly if parent item itself is deleted)
    parent_item = _find_collateral_item(db, loan.item_id, loan.item_type)

    if not parent_item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Original collateral item not found")
    if not parent_item.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Original Gold/Silver item is currently deleted. Recover the item first, then recover this child loan."
        )

    loan.is_active = True
    db.commit()
    db.refresh(loan)
    return {
        "message": "Child loan recovered successfully",
        "loan_id": loan.id,
        "item_id": loan.item_id,
        "item_type": loan.item_type,
    }


def get_customer_history(db: Session, customer_id: int):
    """Return full loan account and payment history for a customer across all gold/silver items."""
    from collections import defaultdict

    customer = db.query(models.Customer).filter(models.Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")

    gold_items = db.query(models.GoldItem).filter(
        models.GoldItem.customer_id == customer_id
    ).all()
    silver_items = db.query(models.SilverItem).filter(
        models.SilverItem.customer_id == customer_id
    ).all()
    gold_silver_items = db.query(models.GoldSilverItem).filter(
        models.GoldSilverItem.customer_id == customer_id
    ).all()

    item_ids_gold = [g.id for g in gold_items]
    item_ids_silver = [s.id for s in silver_items]
    item_ids_gs = [gs.id for gs in gold_silver_items]

    all_customer_loans = []
    if item_ids_gold:
        all_customer_loans.extend(db.query(models.LoanAccount).filter(
            models.LoanAccount.item_id.in_(item_ids_gold),
            models.LoanAccount.item_type == 'gold'
        ).order_by(models.LoanAccount.sequence_no).all())
    if item_ids_silver:
        all_customer_loans.extend(db.query(models.LoanAccount).filter(
            models.LoanAccount.item_id.in_(item_ids_silver),
            models.LoanAccount.item_type == 'silver'
        ).order_by(models.LoanAccount.sequence_no).all())
    if item_ids_gs:
        all_customer_loans.extend(db.query(models.LoanAccount).filter(
            models.LoanAccount.item_id.in_(item_ids_gs),
            models.LoanAccount.item_type == 'gold_silver'
        ).order_by(models.LoanAccount.sequence_no).all())

    loans_by_item = defaultdict(list)
    for ln in all_customer_loans:
        loans_by_item[(ln.item_id, ln.item_type)].append(ln)

    loan_ids = [l.id for l in all_customer_loans]
    payments_by_loan = defaultdict(list)
    if loan_ids:
        all_payments = db.query(models.LoanPayment).filter(
            models.LoanPayment.loan_id.in_(loan_ids)
        ).order_by(models.LoanPayment.payment_date.asc(), models.LoanPayment.id.asc()).all()
        for p in all_payments:
            payments_by_loan[p.loan_id].append(p)

    def _serialize_item(item, item_type: str):
        loans = loans_by_item.get((item.id, item_type), [])
        loan_records = []
        for loan in loans:
            payments = payments_by_loan.get(loan.id, [])
            loan_records.append({
                "loan_id": loan.id,
                "loan_type": loan.loan_type,
                "sequence_no": loan.sequence_no,
                "principal_amount": loan.principal_amount,
                "outstanding_principal": loan.outstanding_principal,
                "interest_rate": loan.interest_rate,
                "start_date": str(loan.start_date),
                "status": loan.status,
                "is_active": getattr(loan, "is_active", True) is not False,
                "payments": [
                    {
                        "id": p.id,
                        "payment_date": str(p.payment_date),
                        "amount": p.amount,
                        "interest_paid": p.interest_paid,
                        "principal_paid": p.principal_paid,
                    }
                    for p in payments
                ]
            })
        if item_type == "gold_silver":
            gold_net = round(max(0.0, (item.gold_gross_weight or 0.0) - (item.gold_stone_weight or 0.0)), 3)
            silver_net = round(max(0.0, (item.silver_gross_weight or 0.0) - (item.silver_stone_weight or 0.0)), 3)
            gross_val = round((item.gold_gross_weight or 0.0) + (item.silver_gross_weight or 0.0), 3)
            stone_val = round((item.gold_stone_weight or 0.0) + (item.silver_stone_weight or 0.0), 3)
            net_val = round(gold_net + silver_net, 3)
            purity_val = item.gold_purity_percentage
        else:
            gross_val = item.gross_weight
            stone_val = item.stone_weight
            net_val = round(max(0.0, (item.gross_weight or 0.0) - (item.stone_weight or 0.0)), 3)
            purity_val = item.purity_percentage

        return {
            "item_id": item.id,
            "item_type": item_type,
            "item_name": item.item_name,
            "gross_weight": gross_val,
            "stone_weight": stone_val,
            "net_weight": net_val,
            "purity_percentage": purity_val,
            "pledge_date": str(item.pledge_date) if item.pledge_date else None,
            "actual_loan_amount": item.actual_loan_amount,
            "pledge_value": getattr(item, "pledge_value", None),
            "locker_id": item.locker_id,
            "is_active": item.is_active,
            "loans": loan_records
        }

    result_items = (
        [_serialize_item(g, "gold") for g in gold_items] +
        [_serialize_item(s, "silver") for s in silver_items] +
        [_serialize_item(gs, "gold_silver") for gs in gold_silver_items]
    )

    # --- Build Payment Transactions (Payment-wise history) ---
    item_map = {}
    for g in gold_items:
        item_map[(g.id, 'gold')] = {'name': g.item_name, 'type': 'gold'}
    for s in silver_items:
        item_map[(s.id, 'silver')] = {'name': s.item_name, 'type': 'silver'}
    for gs in gold_silver_items:
        item_map[(gs.id, 'gold_silver')] = {'name': gs.item_name, 'type': 'gold_silver'}

    loan_to_item = {l.id: item_map.get((l.item_id, l.item_type), {'name': 'Item', 'type': l.item_type}) for l in all_customer_loans}
    loan_to_obj = {l.id: l for l in all_customer_loans}

    transactions_data = []
    if loan_ids:
        allocations = db.query(models.LoanPaymentAllocation).filter(
            models.LoanPaymentAllocation.loan_id.in_(loan_ids)
        ).all()

        if allocations:
            from collections import defaultdict
            txn_alloc_map = defaultdict(list)
            for a in allocations:
                txn_alloc_map[a.transaction_id].append(a)

            transactions = db.query(models.LoanPaymentTransaction).filter(
                models.LoanPaymentTransaction.id.in_(list(txn_alloc_map.keys()))
            ).order_by(models.LoanPaymentTransaction.payment_date.asc(), models.LoanPaymentTransaction.id.asc()).all()

            for t in transactions:
                t_allocs = txn_alloc_map.get(t.id, [])
                tot_interest = round(sum(a.interest_paid for a in t_allocs), 2)
                tot_principal = round(sum(a.principal_paid for a in t_allocs), 2)
                tot_amount = round(tot_interest + tot_principal, 2)

                items_involved = list(dict.fromkeys(loan_to_item[a.loan_id]['name'] for a in t_allocs if a.loan_id in loan_to_item))
                item_types_involved = list(dict.fromkeys(loan_to_item[a.loan_id]['type'] for a in t_allocs if a.loan_id in loan_to_item))

                breakdown = [
                    {
                        'loan_id': a.loan_id,
                        'loan_type': loan_to_obj[a.loan_id].loan_type if a.loan_id in loan_to_obj else 'LOAN',
                        'item_name': loan_to_item.get(a.loan_id, {}).get('name', 'Asset'),
                        'item_type': loan_to_item.get(a.loan_id, {}).get('type', 'gold'),
                        'interest_paid': round(a.interest_paid, 2),
                        'principal_paid': round(a.principal_paid, 2),
                        'amount': round(a.interest_paid + a.principal_paid, 2)
                    }
                    for a in t_allocs
                ]

                transactions_data.append({
                    'id': t.id,
                    'payment_date': str(t.payment_date),
                    'amount': tot_amount,
                    'interest_paid': tot_interest,
                    'principal_paid': tot_principal,
                    'item_name': ', '.join(items_involved) if items_involved else 'Pledged Asset',
                    'item_type': item_types_involved[0] if len(item_types_involved) == 1 else 'mixed',
                    'breakdown': breakdown
                })

    return {
        "customer_id": customer.id,
        "customer_name": customer.name,
        "mobile": customer.mobile,
        "address": customer.address,
        "items": result_items,
        "transactions": transactions_data
    }
