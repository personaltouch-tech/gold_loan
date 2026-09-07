from fastapi import APIRouter, HTTPException, Depends
from app.modules.unsecured_loan.schema import createUnseacuredLoan, updateUnsecuredLoan, addUnsecuredLoan, KishatResponse
from app.modules.unsecured_loan import service
from app.config.database import get_db
from typing import Optional
from datetime import date

router = APIRouter(prefix="/unsecured-loans", tags=["Unsecured Loans"])

@router.post("/")
def create_unsecured_loan(loan : createUnseacuredLoan, db = Depends(get_db)):
    return service.createUnsecuredLoan(loan, db)   

@router.post("/add_loan")
def add_unsecured_loan_to_customer(loan: addUnsecuredLoan, db = Depends(get_db)):
    return service.addUnsecuredLoan(loan, db)

@router.get("/get_unsecured_loans/")
def get_unsecured_loans(today_date: Optional[date] = None, db = Depends(get_db)):
    return service.get_unsecured_loans(db, today_date)

@router.put("/update_unsecured_loan/")
@router.put("/")
def update_unsecured_loan(loan: updateUnsecuredLoan, db = Depends(get_db)):
    return service.updateUnsecuredLoan(loan, db)

@router.delete("/{loan_id}")
@router.delete("/delete_unsecured_loan/{loan_id}")
def delete_unsecured_loan(loan_id: int, db = Depends(get_db)):
    return service.deleteUnsecuredLoan(loan_id, db)

@router.delete("/delete_customer/{customer_id}")
def delete_unsecured_customer(customer_id: int, db = Depends(get_db)):
    return service.deleteUnsecuredCustomer(customer_id, db)

@router.post("/add_kishat/{loan_id}")
def add_kishat(loan_id: int, payload: service.add_kishat, db = Depends(get_db)):
    return service.add_kishat_logic(loan_id, payload, db)
