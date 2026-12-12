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


def _resolve_default_rates(db: Session):
    today_rate_record = db.query(GoldRate).filter(GoldRate.date == date.today()).first()
    if not today_rate_record:
        today_rate_record = db.query(GoldRate).order_by(GoldRate.date.desc()).first()
    gold_rate = (
        today_rate_record.rate_24k
        if (today_rate_record and today_rate_record.rate_24k is not None)
        else 145000.0
    )
    silver_rate = (
        today_rate_record.rate_silver
        if (today_rate_record and today_rate_record.rate_silver is not None)
        else 233000.0
    )
    return gold_rate, silver_rate


def _create_collateral_record(
    db: Session,
    customer_id: int,
    item: schema.ItemCreate,
    selected_locker,
    item_pledge_date: date,
    item_months: int,
):
    default_gold_rate, default_silver_rate = _resolve_default_rates(db)
    sec_pct = item.security_percentage if item.security_percentage is not None else 20.0
    int_pct = item.monthly_interest_rate if item.monthly_interest_rate is not None else 2.0
    is_privet_flag = getattr(item, "is_privet", False) or False

    if item.asset_type == "gold_silver":
        buy_gold = item.buy_gold_rate if item.buy_gold_rate is not None else default_gold_rate
        buy_silver = item.buy_silver_rate if item.buy_silver_rate is not None else default_silver_rate

        gold_stone = item.gold_stone_weight if item.gold_stone_weight is not None else 0.0
        silver_stone = item.silver_stone_weight if item.silver_stone_weight is not None else 0.0
        gold_pledge_val = compute_gold_pledge_value(
            item.gold_gross_weight, gold_stone, item.gold_purity_percentage, buy_gold
        )
        silver_pledge_val = compute_silver_pledge_value(
            item.silver_gross_weight, silver_stone, item.silver_purity_percentage, buy_silver
        )
        total_pledge_val = round(gold_pledge_val + silver_pledge_val, 2)
        combined_name = (
            item.item_name.strip()
            if item.item_name and item.item_name.strip()
            else f"{item.gold_item_name} + {item.silver_item_name}"
        )

        record = models.GoldSilverItem(
            customer_id=customer_id,
            item_name=combined_name,
            gold_item_name=(item.gold_item_name or "Gold Item").strip(),
            gold_gross_weight=item.gold_gross_weight,
            gold_stone_weight=gold_stone,
            gold_purity_percentage=item.gold_purity_percentage,
            buy_gold_rate=buy_gold,
            gold_pledge_value=gold_pledge_val,
            silver_item_name=(item.silver_item_name or "Silver Item").strip(),
            silver_gross_weight=item.silver_gross_weight,
            silver_stone_weight=silver_stone,
            silver_purity_percentage=item.silver_purity_percentage,
            buy_silver_rate=buy_silver,
            silver_pledge_value=silver_pledge_val,
            security_percentage=sec_pct,
            monthly_interest_rate=int_pct,
            pledge_date=item_pledge_date,
            months=item_months,
            actual_loan_amount=item.actual_loan_amount,
            locker_id=selected_locker.id,
            pledge_value=total_pledge_val,
            is_privet=is_privet_flag,
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        ensure_parent_loan_initialized(db, record.id, "gold_silver", record)
        return record

    if item.asset_type == "silver":
        buy_silver = item.buy_silver_rate if item.buy_silver_rate is not None else default_silver_rate
        stone_wt = item.stone_weight if item.stone_weight is not None else 0.0
        pledge_val = compute_silver_pledge_value(
            item.gross_weight, stone_wt, item.purity_percentage, buy_silver
        )
        record = models.SilverItem(
            customer_id=customer_id,
            item_name=item.item_name or "Silver Item",
            gross_weight=item.gross_weight,
            stone_weight=stone_wt,
            purity_percentage=item.purity_percentage,
            security_percentage=sec_pct,
            monthly_interest_rate=int_pct,
            pledge_date=item_pledge_date,
            months=item_months,
            actual_loan_amount=item.actual_loan_amount,
            locker_id=selected_locker.id,
            buy_silver_rate=buy_silver,
            pledge_value=pledge_val,
            is_privet=is_privet_flag,
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        ensure_parent_loan_initialized(db, record.id, "silver", record)
        return record

    buy_gold = item.buy_gold_rate if item.buy_gold_rate is not None else default_gold_rate
    stone_wt = item.stone_weight if item.stone_weight is not None else 0.0
    pledge_val = compute_gold_pledge_value(
        item.gross_weight, stone_wt, item.purity_percentage, buy_gold
    )
    record = models.GoldItem(
        customer_id=customer_id,
        item_name=item.item_name or "Gold Item",
        gross_weight=item.gross_weight,
        stone_weight=stone_wt,
        purity_percentage=item.purity_percentage,
        security_percentage=sec_pct,
        monthly_interest_rate=int_pct,
        pledge_date=item_pledge_date,
        months=item_months,
        actual_loan_amount=item.actual_loan_amount,
        locker_id=selected_locker.id,
        buy_gold_rate=buy_gold,
        pledge_value=pledge_val,
        is_privet=is_privet_flag,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    ensure_parent_loan_initialized(db, record.id, "gold", record)
    return record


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
    item_pledge_date = item.pledge_date if item.pledge_date else date.today()
    item_months = item.months if item.months is not None else 12

    _create_collateral_record(
        db=db,
        customer_id=customer.id,
        item=item,
        selected_locker=selected_locker,
        item_pledge_date=item_pledge_date,
        item_months=item_months,
    )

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

    item_pledge_date = item.pledge_date if item.pledge_date else date.today()
    item_months = item.months if item.months is not None else 12
    selected_locker = get_locker_by_name(db, item.locker)

    _create_collateral_record(
        db=db,
        customer_id=customer.id,
        item=item,
        selected_locker=selected_locker,
        item_pledge_date=item_pledge_date,
        item_months=item_months,
    )

    return {
        "message": "Additional item added successfully"
    }


def update_customer_item(db: Session, item_id: int, payload: schema.ItemCreate):
    item = None
    resolved_type = payload.asset_type
    if payload.asset_type == "gold_silver":
        item = db.query(models.GoldSilverItem).filter(models.GoldSilverItem.id == item_id).first()
    elif payload.asset_type == "silver":
        item = db.query(models.SilverItem).filter(models.SilverItem.id == item_id).first()
    if not item:
        item = db.query(models.GoldItem).filter(models.GoldItem.id == item_id).first()
        if item:
            resolved_type = "gold"
    if not item:
        item = db.query(models.SilverItem).filter(models.SilverItem.id == item_id).first()
        if item:
            resolved_type = "silver"
    if not item:
        item = db.query(models.GoldSilverItem).filter(models.GoldSilverItem.id == item_id).first()
        if item:
            resolved_type = "gold_silver"
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")

    selected_locker = get_locker_by_name(db, payload.locker)
    item.locker_id = selected_locker.id
    item.security_percentage = payload.security_percentage
    item.monthly_interest_rate = payload.monthly_interest_rate
    if payload.pledge_date:
        item.pledge_date = payload.pledge_date
    item.months = payload.months
    item.actual_loan_amount = payload.actual_loan_amount

    if getattr(payload, "is_privet", None) is not None:
        item.is_privet = payload.is_privet

    if isinstance(item, models.GoldSilverItem):
        item.gold_item_name = (payload.gold_item_name or item.gold_item_name).strip()
        item.gold_gross_weight = payload.gold_gross_weight
        item.gold_stone_weight = payload.gold_stone_weight
        item.gold_purity_percentage = payload.gold_purity_percentage
        if payload.buy_gold_rate is not None:
            item.buy_gold_rate = payload.buy_gold_rate

        item.silver_item_name = (payload.silver_item_name or item.silver_item_name).strip()
        item.silver_gross_weight = payload.silver_gross_weight
        item.silver_stone_weight = payload.silver_stone_weight
        item.silver_purity_percentage = payload.silver_purity_percentage
        if payload.buy_silver_rate is not None:
            item.buy_silver_rate = payload.buy_silver_rate

        item.item_name = (
            payload.item_name.strip()
            if payload.item_name and payload.item_name.strip()
            else f"{item.gold_item_name} + {item.silver_item_name}"
        )
        item.gold_pledge_value = compute_gold_pledge_value(
            item.gold_gross_weight,
            item.gold_stone_weight,
            item.gold_purity_percentage,
            item.buy_gold_rate,
        )
        item.silver_pledge_value = compute_silver_pledge_value(
            item.silver_gross_weight,
            item.silver_stone_weight,
            item.silver_purity_percentage,
            item.buy_silver_rate,
        )
        item.pledge_value = round(item.gold_pledge_value + item.silver_pledge_value, 2)
    else:
        item.item_name = payload.item_name
        item.gross_weight = payload.gross_weight
        item.stone_weight = payload.stone_weight
        item.purity_percentage = payload.purity_percentage

        if isinstance(item, models.GoldItem) and payload.buy_gold_rate is not None:
            item.buy_gold_rate = payload.buy_gold_rate
        elif isinstance(item, models.SilverItem) and payload.buy_silver_rate is not None:
            item.buy_silver_rate = payload.buy_silver_rate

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
        models.LoanAccount.item_type == resolved_type,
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
        ensure_parent_loan_initialized(db, item.id, resolved_type, item=item)

    db.commit()
    return {"message": "Item updated successfully"}


def _find_item_by_id_and_type(db: Session, item_id: int, item_type: str = None):
    item = None
    resolved_type = None

    if item_type == "gold_silver":
        item = db.query(models.GoldSilverItem).filter(models.GoldSilverItem.id == item_id).first()
        resolved_type = "gold_silver" if item else None
    elif item_type == "silver":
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
            else:
                item = db.query(models.GoldSilverItem).filter(models.GoldSilverItem.id == item_id).first()
                if item:
                    resolved_type = "gold_silver"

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
    db.query(models.GoldSilverItem).filter(models.GoldSilverItem.customer_id == customer_id).delete()
    db.query(models.Customer).filter(models.Customer.id == customer_id).delete()
    db.commit()
    return {"message": "Customer deleted successfully"}