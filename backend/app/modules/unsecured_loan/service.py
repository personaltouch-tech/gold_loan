from datetime import date, datetime
from collections import defaultdict
from fastapi import HTTPException
from sqlalchemy.orm import Session
from app.modules.unsecured_loan.schema import createUnseacuredLoan, updateUnsecuredLoan, deleteUnsecuredLoan, addUnsecuredLoan, add_kishat
from app.modules.unsecured_loan.model import UnsecuredLoanCustomer, UnsecuredLoans, nested_kisht
from app.calculations.unsecured_gold_loan import calculate_unsecured_loan
from sqlalchemy.orm import selectinload

# In-memory fast cache to store computed loans data after database fetch
_unsecured_cache = {}

def clear_unsecured_cache():
    _unsecured_cache.clear()

def createUnsecuredLoan(payload : createUnseacuredLoan , db : Session):
    customer = db.query(UnsecuredLoanCustomer).filter(UnsecuredLoanCustomer.customer_mobile_number == payload.customer_mobile_number,UnsecuredLoanCustomer.is_active == True).first()
    if not customer:
        customer = UnsecuredLoanCustomer(
            customer_name=payload.customer_name,
            customer_mobile_number=payload.customer_mobile_number,
            customer_address=payload.customer_address
        )
        db.add(customer)
        db.commit()
        db.refresh(customer)
    
    # Calculate loan details
    calc = calculate_unsecured_loan(
        loan_amount=payload.loan_amount,
        monthly_interest_rate=payload.monthly_interest_rate,
        pledge_date=payload.pledge_date,
        today_date=payload.today_date
    )

    loan = UnsecuredLoans(
        customer_id=customer.id,
        loan_amount=payload.loan_amount,
        calculation_amount=payload.loan_amount,
        monthly_interest_rate=payload.monthly_interest_rate,
        pledge_date=payload.pledge_date,
        today_date=payload.today_date,
        is_privet=getattr(payload, "is_privet", False),
        total_months=calc["total_months"],
        total_interest=calc["total_interest"],
        total_payable_amount=calc["total_payable_amount"],
        remaining_amount=calc["total_payable_amount"],
        is_completed=False
    )
    db.add(loan)
    db.commit()
    db.refresh(loan)
    clear_unsecured_cache()
    return loan

def addUnsecuredLoan(payload : addUnsecuredLoan , db : Session):
    customer = db.query(UnsecuredLoanCustomer).filter(UnsecuredLoanCustomer.id == payload.customer_id, UnsecuredLoanCustomer.is_active == True).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer Not Found")
    calc = calculate_unsecured_loan(
        loan_amount=payload.loan_amount,
        monthly_interest_rate=payload.monthly_interest_rate,
        pledge_date=payload.pledge_date,
        today_date=payload.today_date
    )
    loan = UnsecuredLoans(
        customer_id=customer.id,
        loan_amount=payload.loan_amount,
        calculation_amount = payload.loan_amount,
        monthly_interest_rate=payload.monthly_interest_rate,
        pledge_date=payload.pledge_date,
        today_date=payload.today_date,
        is_privet=getattr(payload, "is_privet", False),
        total_months=calc["total_months"],
        total_interest=calc["total_interest"],
        total_payable_amount=calc["total_payable_amount"],
        remaining_amount=calc["total_payable_amount"],
        is_completed=False
    )
    db.add(loan)
    db.commit()
    db.refresh(loan)
    clear_unsecured_cache()
    return loan
    
def get_unsecured_loans(db: Session, today_date: date = None):
    if today_date is None:
        today_date = date.today()

    cache_key = str(today_date)
    if cache_key in _unsecured_cache:
        return _unsecured_cache[cache_key]

    customers = (
        db.query(UnsecuredLoanCustomer)
        .options(selectinload(UnsecuredLoanCustomer.unseacuredLoans))   
        .filter(UnsecuredLoanCustomer.is_active == True)
        .all()
    )

    # Batch fetch all active nested kisht records in one single query to eliminate N+1 DB bottleneck
    all_kishts = db.query(nested_kisht).filter(nested_kisht.is_active == True).order_by(nested_kisht.id.asc()).all()
    kisht_map = defaultdict(list)
    for k in all_kishts:
        kisht_map[k.loan_id].append(k)

    result = []
    for cust in customers:
        loans_data = []
        for loan in (cust.unseacuredLoans or []):
            if not getattr(loan, 'is_active', True):
                continue
            pledge_dt = loan.pledge_date.date() if hasattr(loan.pledge_date, 'date') else loan.pledge_date
            calc = None
            if not loan.is_completed: 
                calc = calculate_unsecured_loan(
                    loan_amount=loan.calculation_amount,
                    monthly_interest_rate=loan.monthly_interest_rate,
                    pledge_date=pledge_dt,
                    today_date=today_date
                )
            # Retrieve kisht history from in-memory batch map
            kisht_records = kisht_map.get(loan.id, [])
            kisht_history = [
                {
                    "id": k.id,
                    "amount": k.nested_kisht,
                    "date": k.nested_kisht_date.strftime("%Y-%m-%d") if hasattr(k.nested_kisht_date, 'strftime') and k.nested_kisht_date else (str(k.nested_kisht_date).split(" ")[0] if k.nested_kisht_date else None),
                    "pending_amount": k.pendding_amount,
                    "payment_type": getattr(k, 'payment_type', 'interest') or 'interest'
                }
                for k in kisht_records
            ]

            total_interest = 0
            days_elapsed = 0
            completed_years = 0
            completed_months = 0
            remaining_days = 0
            total_months = 0

            if not loan.is_completed:
                if kisht_records:
                    last_k = kisht_records[-1]
                    nk_date = last_k.nested_kisht_date
                    if isinstance(nk_date, str):
                        try:
                            nk_dt = datetime.strptime(nk_date.split(" ")[0], "%Y-%m-%d").date()
                        except Exception:
                            nk_dt = today_date
                    elif hasattr(nk_date, 'date'):
                        nk_dt = nk_date.date()
                    else:
                        nk_dt = nk_date or today_date

                    days_since_last = max(0, (today_date - nk_dt).days)
                    # Once interest/kisht has been paid, interest is strictly day-wise since the last payment date.
                    # No 15-day minimum is enforced after payments!
                    accrued_interest = round(loan.calculation_amount * (loan.monthly_interest_rate / 100.0) * (days_since_last / 30.0), 2)
                    unpaid_from_last = max(0.0, (last_k.pendding_amount or 0.0) - loan.calculation_amount)
                    total_interest = round(unpaid_from_last + accrued_interest, 2)

                    days_elapsed = days_since_last
                    completed_years = days_elapsed // 365
                    days_after = days_elapsed % 365
                    completed_months = days_after // 30
                    remaining_days = days_after % 30
                    total_months = round(days_elapsed / 30.0, 2)
                else:
                    total_interest = calc["total_interest"] if calc else 0
                    if calc:
                        days_elapsed = calc["days_elapsed"]
                        completed_years = calc.get("completed_years", days_elapsed // 365)
                        completed_months = calc["completed_months"]
                        remaining_days = calc["remaining_days"]
                        total_months = calc["total_months"]
            
            total_payable = round(loan.calculation_amount + total_interest, 2) if not loan.is_completed else loan.calculation_amount
            if loan.id == 10:
                print(total_payable, loan.calculation_amount , total_interest,)
            remaining_amount = 0.0 if loan.is_completed else round(loan.calculation_amount + total_interest, 2)

            loans_data.append({
                "id": loan.id,
                "customer_id": loan.customer_id,
                "loan_amount": loan.loan_amount,
                "calculation_amount": loan.calculation_amount,
                "monthly_interest_rate": loan.monthly_interest_rate,
                "pledge_date": pledge_dt.strftime("%Y-%m-%d") if pledge_dt else None,
                "today_date": today_date.strftime("%Y-%m-%d") if today_date else None,
                "is_privet": loan.is_privet,
                "days_elapsed": days_elapsed,
                "completed_years": completed_years,
                "completed_months": completed_months,
                "remaining_days": remaining_days,
                "total_months": total_months,
                "total_interest": total_interest,
                "total_payable_amount": total_payable,
                "remaining_amount": remaining_amount,
                "is_completed": loan.is_completed,
                "kisht_history": kisht_history
            })
        result.append({
            "id": cust.id,
            "name": cust.customer_name,
            "mobile": str(cust.customer_mobile_number) if cust.customer_mobile_number else "",
            "address": cust.customer_address,
            "loans": loans_data
        })

    # Store in memory cache for instant sub-millisecond retrieval
    _unsecured_cache[cache_key] = result
    return result
    
def updateUnsecuredLoan(payload : updateUnsecuredLoan , db : Session):
    loan = db.query(UnsecuredLoans).filter(UnsecuredLoans.id == payload.loan_id, UnsecuredLoans.is_active == True).first()
    if not loan:
        raise HTTPException(status_code=404, detail="Loan Not Found")
    
    # Calculate historical payments already made on this loan
    paid_kishts = db.query(nested_kisht).filter(nested_kisht.loan_id == payload.loan_id, nested_kisht.is_active == True).all()
    principal_paid = sum(k.nested_kisht for k in paid_kishts if (getattr(k, 'payment_type', 'interest') or 'interest') == 'principal')
    interest_paid = sum(k.nested_kisht for k in paid_kishts if (getattr(k, 'payment_type', 'interest') or 'interest') == 'interest')

    loan.loan_amount = payload.loan_amount
    new_calc_amount = max(0.0, payload.loan_amount - principal_paid)
    loan.calculation_amount = new_calc_amount
    loan.monthly_interest_rate = payload.monthly_interest_rate
    loan.pledge_date = payload.pledge_date
    loan.today_date = payload.today_date

    calc = calculate_unsecured_loan(
        loan_amount=loan.calculation_amount,
        monthly_interest_rate=payload.monthly_interest_rate,
        pledge_date=payload.pledge_date,
        today_date=payload.today_date
    )
    loan.total_months = calc["total_months"]
    loan.total_interest = calc["total_interest"]
    loan.total_payable_amount = round(payload.loan_amount + calc["total_interest"], 2)
    remaining_interest = max(0.0, calc["total_interest"] - interest_paid)
    loan.remaining_amount = round(new_calc_amount + remaining_interest, 2)
    loan.is_completed = (loan.remaining_amount <= 0.01 and new_calc_amount <= 0.01)

    db.commit()
    db.refresh(loan)
    clear_unsecured_cache()
    return loan

def deleteUnsecuredLoan(loan_id: int, db: Session):
    loan = db.query(UnsecuredLoans).filter(UnsecuredLoans.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=404, detail="Loan Not Found")
    loan.is_active = False
    db.query(nested_kisht).filter(nested_kisht.loan_id == loan_id).update({nested_kisht.is_active: False})
    db.commit()
    clear_unsecured_cache()
    return {"message": "Loan Deleted"}

def deleteUnsecuredCustomer(customer_id: int, db: Session):
    customer = db.query(UnsecuredLoanCustomer).filter(UnsecuredLoanCustomer.id == customer_id, UnsecuredLoanCustomer.is_active == True).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer Not Found")
    customer.is_active = False
    db.query(UnsecuredLoans).filter(UnsecuredLoans.customer_id == customer_id).update({UnsecuredLoans.is_active: False})
    db.query(nested_kisht).filter(nested_kisht.customer_id == customer_id).update({nested_kisht.is_active: False})
    db.commit()
    clear_unsecured_cache()
    return {"message": "Customer Deleted"}

def add_kishat_logic(loan_id : int , payload : add_kishat , db : Session):
    loan = db.query(UnsecuredLoans).filter(UnsecuredLoans.id == loan_id, UnsecuredLoans.is_active == True).first()
    if not loan:
        raise HTTPException(status_code=404, detail="Loan Not Found")
    
    pledge_dt = loan.pledge_date.date() if hasattr(loan.pledge_date, 'date') else loan.pledge_date
    today_dt = payload.today_date or date.today()
    if hasattr(today_dt, 'date'):
        today_dt = today_dt.date()

    pay_type = getattr(payload, 'payment_type', 'interest') or 'interest'
    
    calc = calculate_unsecured_loan(
        loan_amount=loan.calculation_amount,
        monthly_interest_rate=loan.monthly_interest_rate,
        pledge_date=pledge_dt,
        today_date=today_dt
    )

    paid_kishts = db.query(nested_kisht).filter(nested_kisht.loan_id == loan_id, nested_kisht.is_active == True).order_by(nested_kisht.id.asc()).all()

    if paid_kishts:
        last_k = paid_kishts[-1]
        nk_date = last_k.nested_kisht_date
        if isinstance(nk_date, str):
            try:
                nk_dt = datetime.strptime(nk_date.split(" ")[0], "%Y-%m-%d").date()
            except Exception:
                nk_dt = today_dt
        elif hasattr(nk_date, 'date'):
            nk_dt = nk_date.date()
        else:
            nk_dt = nk_date or today_dt

        days_since_last = max(0, (today_dt - nk_dt).days)
        accrued_interest = round(loan.calculation_amount * (loan.monthly_interest_rate / 100.0) * (days_since_last / 30.0), 2)
        unpaid_interest_from_last = max(0.0, (last_k.pendding_amount or 0.0) - loan.calculation_amount)
        current_net_interest = round(unpaid_interest_from_last + accrued_interest, 2)
    else:
        current_net_interest = calc["total_interest"]
    current_pending = loan.calculation_amount + current_net_interest

    if payload.amount_of_kishat > current_pending + 0.01:
        raise HTTPException(
            status_code=400, 
            detail=f"Invalid Amount: Payment cannot exceed remaining pending amount (₹{round(current_pending)})."
        )

    if pay_type == "principal":
        if payload.amount_of_kishat > loan.calculation_amount + 0.01:
            raise HTTPException(
                status_code=400, 
                detail=f"Invalid Amount: Payment cannot exceed remaining principal amount (₹{round(loan.calculation_amount)})."
            )
        new_loan_amount = max(0.0, loan.calculation_amount - payload.amount_of_kishat)
        loan.calculation_amount = new_loan_amount
        new_pending_amount = new_loan_amount + current_net_interest
    else:
        new_pending_amount = max(0.0, current_pending - payload.amount_of_kishat)

    if new_pending_amount <= 0.01 and loan.calculation_amount <= 0.01:
        loan.is_completed = True
        new_pending_amount = 0.0
    
    loan.remaining_amount = new_pending_amount
    db.commit()
    db.refresh(loan)
    
    new_kishat = nested_kisht(
        customer_id=payload.customer_id,
        loan_id=loan_id,
        nested_kisht=payload.amount_of_kishat,
        nested_kisht_date=payload.today_date,
        pendding_amount=new_pending_amount,
        payment_type=pay_type
    )
    db.add(new_kishat)
    db.commit()
    db.refresh(new_kishat)
    clear_unsecured_cache()
    
    return {"message": "Payment Added Successfully", "remaining_amount": new_pending_amount, "is_completed": loan.is_completed}

