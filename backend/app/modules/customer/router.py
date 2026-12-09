from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app.config.database import get_db
from app.modules.customer import schema, controller
from datetime import date
from typing import Optional

router = APIRouter(prefix="/customers", tags=["Customers"])


# ==========================================
# STATIC / SPECIFIC ROUTES (Must come before /{customer_id})
# ==========================================

@router.get("/privet_customers", status_code=status.HTTP_200_OK)
@router.get("/privet_customers/", status_code=status.HTTP_200_OK)
def get_privet_customers(today_date: Optional[date] = None, db: Session = Depends(get_db)):
    return controller.fetch_privet_dashboard_summary(db=db, today_date=today_date)


@router.get("/analytics-history", status_code=status.HTTP_200_OK)
@router.get("/analytics-history/", status_code=status.HTTP_200_OK)
def get_analytics_history(today_date: Optional[date] = None, year: Optional[int] = None, db: Session = Depends(get_db)):
    return controller.fetch_analytics_history(db=db, today_date=today_date, year=year)





@router.get("/all_record", status_code=status.HTTP_200_OK)
@router.get("/all_record/", status_code=status.HTTP_200_OK)
def get_all_records(today_date: Optional[date] = None, db: Session = Depends(get_db)):
    return controller.fetch_all_records(db=db, today_date=today_date)


@router.get("/all_record/paginated", status_code=status.HTTP_200_OK)
@router.get("/all_record/paginated/", status_code=status.HTTP_200_OK)
def get_all_records_paginated(
    today_date: Optional[date] = None,
    page: int = 1,
    page_size: int = 25,
    search: str = "",
    metal: str = "all",
    category: str = "all",
    loan_status: str = "all",
    db: Session = Depends(get_db),
):
    return controller.fetch_all_records_paginated(
        db=db,
        today_date=today_date,
        page=page,
        page_size=page_size,
        search=search,
        metal=metal,
        category=category,
        loan_status=loan_status,
    )


@router.post("/verify_silver_price", status_code=status.HTTP_200_OK)
@router.post("/verify_silver_price/", status_code=status.HTTP_200_OK)
def verify_silver_price(payload: schema.SilverPriceVerify, db: Session = Depends(get_db)):
    return controller.verify_silver_price(db=db, silver_price=payload.silver_price)


@router.put("/items/{item_id}", status_code=status.HTTP_200_OK)
def update_gold_item(item_id: int, payload: schema.ItemCreate, db: Session = Depends(get_db)):
    return controller.update_customer_item(db=db, item_id=item_id, payload=payload)


@router.delete("/items/{item_id}", status_code=status.HTTP_200_OK)
def delete_gold_item(item_id: int, item_type: Optional[str] = None, db: Session = Depends(get_db)):
    return controller.delete_single_item(db=db, item_id=item_id, item_type=item_type)


@router.post("/items/{item_id}/recover", status_code=status.HTTP_200_OK)
def recover_gold_item(item_id: int, item_type: Optional[str] = None, db: Session = Depends(get_db)):
    return controller.recover_single_item(db=db, item_id=item_id, item_type=item_type)


@router.delete("/loans/{loan_id}", status_code=status.HTTP_200_OK)
def soft_delete_child_loan_route(loan_id: int, db: Session = Depends(get_db)):
    return controller.soft_delete_child_loan(db=db, loan_id=loan_id)


@router.post("/loans/{loan_id}/recover", status_code=status.HTTP_200_OK)
def recover_child_loan_route(loan_id: int, db: Session = Depends(get_db)):
    return controller.recover_child_loan(db=db, loan_id=loan_id)


@router.post("/create_locker", status_code=status.HTTP_201_CREATED)
def create_locker(payload: schema.createLocker, db: Session = Depends(get_db)):
    return controller.create_locker(db=db, payload=payload)


@router.get("/get_locker", status_code=status.HTTP_200_OK)
def get_locker(db: Session = Depends(get_db)):
    return controller.get_locker(db=db)


@router.get("/lockers/inventory", status_code=status.HTTP_200_OK)
@router.get("/lockers/inventory/", status_code=status.HTTP_200_OK)
def get_locker_inventory(
    today_date: Optional[date] = None,
    include_private: bool = False,
    db: Session = Depends(get_db)
):
    return controller.get_locker_inventory(
        db=db,
        today_date=today_date,
        include_private=include_private
    )


@router.get("/get_locker_id/{locker_name}", status_code=status.HTTP_200_OK)
def get_locker_id(locker_name: str, db: Session = Depends(get_db)):
    return controller.get_locker_id(db=db, locker_name=locker_name)


@router.put("/update_locker/{locker_id}", status_code=status.HTTP_200_OK)
def update_locker(locker_id: int, payload: schema.createLocker, db: Session = Depends(get_db)):
    return controller.update_locker(db=db, locker_id=locker_id, payload=payload)


@router.delete("/delete_locker/{locker_id}", status_code=status.HTTP_200_OK)
def delete_locker(locker_id: int, db: Session = Depends(get_db)):
    return controller.delete_locker(db=db, locker_id=locker_id)


# ==========================================
# ROOT / GENERAL CUSTOMER ROUTES
# ==========================================

@router.post("", status_code=status.HTTP_201_CREATED)
@router.post("/", status_code=status.HTTP_201_CREATED)
def create_customer(payload: schema.CustomerCreate, db: Session = Depends(get_db)):
    return controller.create_customer_with_item(db=db, payload=payload)


@router.get("", status_code=status.HTTP_200_OK)
@router.get("/", status_code=status.HTTP_200_OK)
def get_dashboard_data(today_date: Optional[date] = None, db: Session = Depends(get_db)):
    return controller.fetch_dashboard_summary(db=db, today_date=today_date)


# ==========================================
# DYNAMIC CUSTOMER ID ROUTES (Must come last)
# ==========================================

@router.post("/{customer_id}/items", status_code=status.HTTP_201_CREATED)
def add_item_to_customer(customer_id: int, item: schema.ItemCreate, db: Session = Depends(get_db)):
    return controller.add_item_to_existing_customer(db=db, customer_id=customer_id, item=item)


@router.delete("/hard/{customer_id}", status_code=status.HTTP_200_OK)
def hard_delete_customer_route(customer_id: int, db: Session = Depends(get_db)):
    return controller.hard_delete_customer(db=db, customer_id=customer_id)

@router.delete("/{customer_id}", status_code=status.HTTP_200_OK)
def delete_customer(customer_id: int, item_type: Optional[str] = None, db: Session = Depends(get_db)):
    return controller.delete_single_item(db=db, item_id=customer_id, item_type=item_type)

@router.get("/loan-stack/{item_type}/{item_id}")
def get_loan_stack(
    item_type: str,
    item_id: int,
    today_date: date = None,
    db: Session = Depends(get_db)
):
    return controller.get_loan_stack(
        db=db,
        item_id=item_id,
        item_type=item_type,
        today_date=today_date
    )

@router.post("/loan-payment")
def make_loan_payment(
    payload: schema.LoanPaymentCreate,
    db: Session = Depends(get_db)
):
    return controller.make_loan_payment(
        db=db,
        loan_id=payload.loan_id,
        amount=payload.amount,
        payment_date=payload.payment_date
    )

@router.post("/child-loan", status_code=status.HTTP_201_CREATED)
def add_child_loan(
    payload: schema.ChildLoanCreate,
    db: Session = Depends(get_db)
):
    return controller.add_child_loan(
        db=db,
        item_id=payload.item_id,
        item_type=payload.item_type,
        amount=payload.amount,
        interest_rate=payload.interest_rate,
        start_date=payload.start_date
    )


@router.put("/loans/{loan_id}", status_code=status.HTTP_200_OK)
def update_loan(loan_id: int, payload: schema.LoanUpdate, db: Session = Depends(get_db)):
    return controller.update_loan_account(db=db, loan_id=loan_id, payload=payload)
    
@router.post("/daily-snapshot")
def create_snapshot(today_date: date | None = None, db: Session = Depends(get_db)):
    return controller.calculate_risk(db, today_date=today_date)


@router.get("/history/{customer_id}", status_code=status.HTTP_200_OK)
def get_customer_history(customer_id: int, db: Session = Depends(get_db)):
    return controller.get_customer_history(db=db, customer_id=customer_id)