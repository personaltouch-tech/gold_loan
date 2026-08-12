from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app.config.database import get_db
from app.modules.customer import schema, controller
from datetime import date
from typing import Optional

router = APIRouter(prefix="/customers", tags=["Customers"])


@router.post("", status_code=status.HTTP_201_CREATED)
@router.post("/", status_code=status.HTTP_201_CREATED)
def create_customer(payload: schema.CustomerCreate, db: Session = Depends(get_db)):
    return controller.create_customer_with_item(db=db, payload=payload)


@router.post("/{customer_id}/items", status_code=status.HTTP_201_CREATED)
def add_item_to_customer(customer_id: int, item: schema.GoldItemCreate, db: Session = Depends(get_db)):
    return controller.add_item_to_existing_customer(db=db, customer_id=customer_id, item=item)


@router.put("/items/{item_id}", status_code=status.HTTP_200_OK)
def update_gold_item(item_id: int, payload: schema.GoldItemCreate, db: Session = Depends(get_db)):
    return controller.update_customer_item(db=db, item_id=item_id, payload=payload)


@router.delete("/items/{item_id}", status_code=status.HTTP_200_OK)
def delete_gold_item(item_id: int, db: Session = Depends(get_db)):
    return controller.delete_single_item(db=db, item_id=item_id)


@router.delete("/{customer_id}", status_code=status.HTTP_200_OK)
def delete_customer(customer_id: int, db: Session = Depends(get_db)):
    return controller.delete_customer_and_items(db=db, customer_id=customer_id)


@router.get("", status_code=status.HTTP_200_OK)
@router.get("/", status_code=status.HTTP_200_OK)
def get_dashboard_data(today_date: Optional[date] = None, db: Session = Depends(get_db)):
    return controller.fetch_dashboard_summary(db=db, today_date=today_date)