from datetime import date
from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.modules.customer import schema, models
from app.modules.auth.models import GoldRate
from app.modules.customer.controllers.locker_controller import get_locker_by_name
from app.modules.customer.controllers.loan_stack_controller import ensure_parent_loan_initialized

def compute_gold_pledge_value(gross_weight: float, stone_weight: float, purity_percentage: float, buy_gold_rate: float) -> float:
    net_weight = round(max(0.0, float(gross_weight or 0.0) - float(stone_weight or 0.0)), 3)
    pure_weight = net_weight * (float(purity_percentage or 0.0) / 100.0)
    buy_price_per_gram = float(buy_gold_rate or 0.0) / 10.0
    return round(pure_weight * buy_price_per_gram, 2)



def compute_silver_pledge_value(gross_weight: float, stone_weight: float, purity_percentage: float, buy_silver_rate: float) -> float:
    net_weight = round(max(0.0, float(gross_weight or 0.0) - float(stone_weight or 0.0)), 3)
    pure_weight = net_weight * (float(purity_percentage or 0.0) / 100.0)
    buy_price_per_gram = float(buy_silver_rate or 0.0) / 1000.0
    return round(pure_weight * buy_price_per_gram, 2)


def create_customer_with_item(
    db: Session,
    payload: schema.CustomerCreate
):
    # 1. CHECK IF CUSTOMER ALREADY EXISTS
    customer = db.query(models.Customer).filter(
        models.Customer.mobile == payload.mobile.strip()
    ).first()

    # 2. CREATE CUSTOMER IF NOT EXISTS
    if not customer:
        customer = models.Customer(
            name=payload.name.strip(),
            mobile=payload.mobile.strip(),
            address=payload.address.strip()
        )

        db.add(customer)
        db.commit()
        db.refresh(customer)

    # 3. GET ITEM DATA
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

    # 4. SILVER ITEM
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

        pledge_val = compute_silver_pledge_value(
            item.gross_weight,
            item.stone_weight if item.stone_weight is not None else 0.0,
            item.purity_percentage,
            item_buy_silver_rate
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
            pledge_value=pledge_val,
            is_privet=getattr(item, "is_privet", False) or False
        )

        db.add(silver_record)
        db.commit()
        db.refresh(silver_record)
        ensure_parent_loan_initialized(db, silver_record.id, "silver", silver_record)

    # 5. GOLD ITEM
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

        pledge_val = compute_gold_pledge_value(
            item.gross_weight,
            item.stone_weight if item.stone_weight is not None else 0.0,
            item.purity_percentage,
            item_buy_gold_rate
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
            pledge_value=pledge_val,
            is_privet=getattr(item, "is_privet", False) or False
        )

        db.add(gold_record)
        db.commit()
        db.refresh(gold_record)
        ensure_parent_loan_initialized(db, gold_record.id, "gold", gold_record)

    # 6. RESPONSE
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

    # SILVER ITEM
    if item.asset_type == "silver":
        item_buy_silver_rate = item.buy_silver_rate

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

        pledge_val = compute_silver_pledge_value(
            item.gross_weight,
            item.stone_weight if item.stone_weight is not None else 0.0,
            item.purity_percentage,
            item_buy_silver_rate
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
            pledge_value=pledge_val,
            is_privet=getattr(item, "is_privet", False) or False
        )

        db.add(silver_record)
        db.commit()
        db.refresh(silver_record)
        ensure_parent_loan_initialized(db, silver_record.id, "silver", silver_record)

    # GOLD ITEM
    else:
        item_buy_gold_rate = item.buy_gold_rate

        if item_buy_gold_rate is None:
            today_rate_record = db.query(GoldRate).filter(
                GoldRate.date == date.today()
            ).first()

            item_buy_gold_rate = (
                today_rate_record.rate_24k
                if today_rate_record
                else 145000.0
            )

        pledge_val = compute_gold_pledge_value(
            item.gross_weight,
            item.stone_weight if item.stone_weight is not None else 0.0,
            item.purity_percentage,
            item_buy_gold_rate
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
            pledge_value=pledge_val,
            is_privet=getattr(item, "is_privet", False) or False
        )

        db.add(gold_record)
        db.commit()
        db.refresh(gold_record)
        ensure_parent_loan_initialized(db, gold_record.id, "gold", gold_record)

    return {
        "message": "Additional item added successfully"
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

    if isinstance(item, models.GoldItem):
        item.pledge_value = compute_gold_pledge_value(
            item.gross_weight,
            item.stone_weight,
            item.purity_percentage,
            item.buy_gold_rate
        )
    elif isinstance(item, models.SilverItem):
        item.pledge_value = compute_silver_pledge_value(
            item.gross_weight,
            item.stone_weight,
            item.purity_percentage,
            item.buy_silver_rate
        )

    # Sync with LoanAccount table
    parent_loan = db.query(models.LoanAccount).filter(
        models.LoanAccount.item_id == item.id,
        models.LoanAccount.item_type == payload.asset_type,
        models.LoanAccount.parent_loan_id.is_(None),
        models.LoanAccount.loan_type == "PARENT"
    ).first()

    if parent_loan:
        if parent_loan.status == "CLOSED" or parent_loan.outstanding_principal <= 0:
            # If the loan was previously settled/closed and user is updating with a new loan amount
            parent_loan.principal_amount = payload.actual_loan_amount
            parent_loan.outstanding_principal = payload.actual_loan_amount
        else:
            diff = payload.actual_loan_amount - parent_loan.principal_amount
            parent_loan.principal_amount = payload.actual_loan_amount
            parent_loan.outstanding_principal = max(0.0, parent_loan.outstanding_principal + diff)

        parent_loan.interest_rate = payload.monthly_interest_rate
        if payload.pledge_date:
            parent_loan.start_date = payload.pledge_date
        if payload.actual_loan_amount > 0 and parent_loan.outstanding_principal > 0:
            parent_loan.status = "OPEN"
        else:
            parent_loan.status = "CLOSED"
    else:
        # Initialize if it was missing for some reason
        ensure_parent_loan_initialized(db, item.id, payload.asset_type, item=item)

    db.commit()
    return {"message": "Item updated successfully"}


def _find_item_by_id_and_type(db: Session, item_id: int, item_type: str = None):
    item = None
    resolved_type = None

    if item_type == "silver":
        item = db.query(models.SilverItem).filter(models.SilverItem.id == item_id).first()
        resolved_type = "silver" if item else None
    elif item_type == "gold":
        item = db.query(models.GoldItem).filter(models.GoldItem.id == item_id).first()
        resolved_type = "gold" if item else None
    else:
        item = db.query(models.GoldItem).filter(models.GoldItem.id == item_id).first()
        if item:
            resolved_type = "gold"
        else:
            item = db.query(models.SilverItem).filter(models.SilverItem.id == item_id).first()
            if item:
                resolved_type = "silver"

    return item, resolved_type


def delete_single_item(db: Session, item_id: int, item_type: str = None):
    """Soft-delete a Gold or Silver item so it moves to History (/all-records) and can be recovered."""
    item, resolved_type = _find_item_by_id_and_type(db, item_id, item_type)
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found"
        )
    if not item.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Item is already deleted."
        )

    item.is_active = False
    db.commit()
    db.refresh(item)
    return {
        "message": f"{resolved_type.capitalize()} item moved to history (soft-deleted)",
        "item_id": item.id,
        "item_type": resolved_type,
    }


def recover_single_item(db: Session, item_id: int, item_type: str = None):
    """Recover a soft-deleted Gold or Silver item back to its original customer, locker, and folder."""
    item, resolved_type = _find_item_by_id_and_type(db, item_id, item_type)
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found"
        )
    if item.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Item is already active."
        )

    customer = db.query(models.Customer).filter(models.Customer.id == item.customer_id).first()
    if customer and not customer.is_active:
        customer.is_active = True

    if item.locker_id:
        orig_locker = db.query(models.locker).filter(models.locker.id == item.locker_id).first()
        if orig_locker and not orig_locker.is_activate:
            orig_locker.is_activate = True

    item.is_active = True
    db.commit()
    db.refresh(item)
    return {
        "message": f"{resolved_type.capitalize()} item recovered successfully",
        "item_id": item.id,
        "item_type": resolved_type,
        "customer_id": item.customer_id,
        "is_privet": bool(getattr(item, "is_privet", False)),
    }


def verify_silver_price(db: Session, silver_price: float):
    entered_price = float(silver_price)

    # 1. Check today's rate
    today_rate_record = db.query(GoldRate).filter(GoldRate.date == date.today()).first()
    if today_rate_record and today_rate_record.rate_silver is not None and abs(float(today_rate_record.rate_silver) - entered_price) < 0.01:
        return {"success": True, "message": "Silver price verified successfully"}

    # 2. Check latest recorded rate in database
    latest_rate_record = db.query(GoldRate).order_by(GoldRate.date.desc()).first()
    if latest_rate_record and latest_rate_record.rate_silver is not None and abs(float(latest_rate_record.rate_silver) - entered_price) < 0.01:
        return {"success": True, "message": "Silver price verified successfully"}

    # 3. Check if entered_price matches ANY silver rate recorded in GoldRate table
    any_rate_record = db.query(GoldRate).filter(GoldRate.rate_silver == entered_price).first()
    if any_rate_record:
        return {"success": True, "message": "Silver price verified successfully"}

    # 4. Fallback default
    if abs(entered_price - 233000.0) < 0.01:
        return {"success": True, "message": "Silver price verified successfully"}

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Incorrect password. Access denied."
    )

def hard_delete_customer(db: Session, customer_id: int):
    customer = db.query(models.Customer).filter(models.Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
    
    db.query(models.GoldItem).filter(models.GoldItem.customer_id == customer_id).delete()
    db.query(models.SilverItem).filter(models.SilverItem.customer_id == customer_id).delete()
    db.query(models.Customer).filter(models.Customer.id == customer_id).delete()
    db.commit()
    return {"message": "Customer deleted successfully"}