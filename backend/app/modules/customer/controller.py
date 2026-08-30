from datetime import date
from sqlalchemy.orm import Session
from sqlalchemy import or_
from fastapi import HTTPException, status
from app.modules.customer import schema, models
from app.modules.auth.models import GoldRate
from app.calculations.gold_calc import calculate_gold_loan
from app.calculations.silver_calc import calculate_silver_loan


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

    db.commit()
    return {"message": "Item updated successfully"}


def delete_single_item(db: Session, item_id: int):
    item = db.query(models.GoldItem).filter(models.GoldItem.id == item_id).first()
    if not item:
        item = db.query(models.SilverItem).filter(models.SilverItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")

    db.delete(item)
    db.commit()
    return {"message": "Item deleted successfully"}


# def delete_customer_and_items(db: Session, customer_id: int):
#     customer = db.query(models.Customer).filter(models.Customer.id == customer_id).first()
#     if not customer:
#         raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")

#     db.query(models.GoldItem).filter(models.GoldItem.customer_id == customer_id).delete()
#     db.query(models.SilverItem).filter(models.SilverItem.customer_id == customer_id).delete()
#     db.delete(customer)
#     db.commit()
#     return {"message": "Customer and associated items deleted successfully"}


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
            models.Customer.gold_items.any(models.GoldItem.is_privet == False),
            models.Customer.silver_items.any(models.SilverItem.is_privet == False)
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

            total_active_loans += 1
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

            total_active_loans += 1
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

            total_active_loans += 1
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

            total_active_loans += 1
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
    if not locker:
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
    locker = db.query(models.locker).filter(models.locker.id == locker_id).first()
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

