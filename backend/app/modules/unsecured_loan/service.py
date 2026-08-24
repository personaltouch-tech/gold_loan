from datetime import date
from sqlalchemy.orm import Session
from app.modules.unsecured_loan.schema import createUnseacuredLoan, updateUnsecuredLoan, deleteUnsecuredLoan, addUnsecuredLoan, add_kishat
from app.modules.unsecured_loan.model import UnsecuredLoanCustomer, UnsecuredLoans, nested_kisht
from app.calculations.unsecured_gold_loan import calculate_unsecured_loan

def createUnsecuredLoan(payload : createUnseacuredLoan , db : Session):
    customer = db.query(UnsecuredLoanCustomer).filter(UnsecuredLoanCustomer.customer_mobile_number == payload.customer_mobile_number).first()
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
    return loan
def addUnsecuredLoan(payload : addUnsecuredLoan , db : Session):
    customer = db.query(UnsecuredLoanCustomer).filter(UnsecuredLoanCustomer.id == payload.customer_id).first()
    if not customer:
        return {"Message" : "Customer Not Found"}
    calc = calculate_unsecured_loan(
        loan_amount=payload.loan_amount,
        monthly_interest_rate=payload.monthly_interest_rate,
        pledge_date=payload.pledge_date,
        today_date=payload.today_date
    )
    loan = UnsecuredLoans(
        customer_id=customer.id,
        loan_amount=payload.loan_amount,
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
    return {"Message" : "New Loan added"}
    
def get_unsecured_loans(db: Session, today_date: date = None):
    if today_date is None:
        today_date = date.today()
        
    customers = db.query(UnsecuredLoanCustomer).filter(UnsecuredLoanCustomer.is_active == True).all()
    result = []
    for cust in customers:
        loans_data = []
        for loan in (cust.unseacuredLoans or []):
            if not getattr(loan, 'is_active', True):
                continue
            pledge_dt = loan.pledge_date.date() if hasattr(loan.pledge_date, 'date') else loan.pledge_date
            calc = calculate_unsecured_loan(
                loan_amount=loan.loan_amount,
                monthly_interest_rate=loan.monthly_interest_rate,
                pledge_date=pledge_dt,
                today_date=today_date
            )
            loans_data.append({
                "id": loan.id,
                "customer_id": loan.customer_id,
                "loan_amount": loan.loan_amount,
                "monthly_interest_rate": loan.monthly_interest_rate,
                "pledge_date": pledge_dt.strftime("%Y-%m-%d") if pledge_dt else None,
                "today_date": today_date.strftime("%Y-%m-%d") if today_date else None,
                "is_privet": loan.is_privet,
                "total_months": calc["total_months"],
                "total_interest": calc["total_interest"],
                "total_payable_amount": calc["total_payable_amount"],
                "remaining_amount": loan.remaining_amount if loan.remaining_amount is not None else calc["total_payable_amount"],
                "is_completed": loan.is_completed
            })
            print(calc["total_interest"])
        result.append({
            "id": cust.id,
            "name": cust.customer_name,
            "mobile": str(cust.customer_mobile_number) if cust.customer_mobile_number else "",
            "address": cust.customer_address,
            "loans": loans_data
        })
    return result
    
def updateUnsecuredLoan(payload : updateUnsecuredLoan , db : Session):
    loan = db.query(UnsecuredLoans).filter(UnsecuredLoans.id == payload.loan_id, UnsecuredLoans.is_active == True).first()
    if not loan:
        return {"message" : "Loan Not Found"}
    loan.loan_amount = payload.loan_amount
    loan.monthly_interest_rate = payload.monthly_interest_rate
    loan.pledge_date = payload.pledge_date
    loan.today_date = payload.today_date
    calc = calculate_unsecured_loan(
        loan_amount=payload.loan_amount,
        monthly_interest_rate=payload.monthly_interest_rate,
        pledge_date=payload.pledge_date,
        today_date=payload.today_date
    )
    loan.total_months = calc["total_months"]
    loan.total_interest = calc["total_interest"]
    loan.total_payable_amount = calc["total_payable_amount"]
    loan.remaining_amount = calc["total_payable_amount"]
    db.commit()
    db.refresh(loan)
    return loan

def deleteUnsecuredLoan(loan_id: int, db: Session):
    loan = db.query(UnsecuredLoans).filter(UnsecuredLoans.id == loan_id).first()
    if not loan:
        return {"message": "Loan Not Found"}
    loan.is_active = False
    db.commit()
    return {"message": "Loan Deleted"}

def deleteUnsecuredCustomer(customer_id: int, db: Session):
    customer = db.query(UnsecuredLoanCustomer).filter(UnsecuredLoanCustomer.id == customer_id).first()
    if not customer:
        return {"message": "Customer Not Found"}
    customer.is_active = False
    for loan in (customer.unseacuredLoans or []):
        loan.is_active = False
    db.commit()
    return {"message": "Customer Deleted"}

def add_kishat(loan_id : int , payload : add_kishat , db : Session):
    loan = db.query(UnsecuredLoans).filter(UnsecuredLoans.id == loan_id, UnsecuredLoans.is_active == True).first()
    if not loan:
        return {"message" : "Loan Not Found"}
    last_kishat = db.query(nested_kisht).filter(nested_kisht.loan_id == loan_id).order_by(nested_kisht.id.desc()).first()
    calc = calculate_unsecured_loan(
        loan_amount=payload.amount_of_kishat,
        monthly_interest_rate=loan.monthly_interest_rate,
        pledge_date=loan.pledge_date,
        today_date=payload.today_date
    )
    if last_kishat:
        new_pending_amount = last_kishat.pending_amount - (payload.amount_of_kishat - calc["total_interest"])
    else:
        new_pending_amount = loan.total_payable_amount - (payload.amount_of_kishat - calc["total_interest"])
    
    if new_pending_amount == 0:
        loan.is_completed = True
        db.commit()
        db.refresh(loan)
    loan.remaining_amount = new_pending_amount
    db.commit()
    db.refresh(loan)
    new_kishat = nested_kisht(
        customer_id=payload.customer_id,
        loan_id=loan_id,
        nested_kishat=payload.amount_of_kishat,
        nested_kishat_date=payload.today_date,
        pending_amount=new_pending_amount
    )
    db.add(new_kishat)
    db.commit()
    db.refresh(new_kishat)
    
    return {"message" : "Kishat Added"}

    

    