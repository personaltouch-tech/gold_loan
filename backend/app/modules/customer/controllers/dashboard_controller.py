from datetime import date
from collections import defaultdict
from sqlalchemy.orm import Session, selectinload, joinedload
from sqlalchemy import or_, and_

from app.modules.customer import models
from app.modules.auth.models import GoldRate
from app.calculations.gold_calc import calculate_gold_loan
from app.calculations.silver_calc import calculate_silver_loan
from app.modules.customer.controllers.loan_stack_controller import override_item_calculations_with_loan_stack


def _prefetch_loans_by_items(db: Session, customers, is_privet_filter=None, active_only=True):
    gold_ids = []
    silver_ids = []

    for c in customers:
        for g in getattr(c, "gold_items", []):
            if active_only and not g.is_active:
                continue
            if is_privet_filter is not None and getattr(g, "is_privet", False) != is_privet_filter:
                continue
            gold_ids.append(g.id)

        for s in getattr(c, "silver_items", []):
            if active_only and not s.is_active:
                continue
            if is_privet_filter is not None and getattr(s, "is_privet", False) != is_privet_filter:
                continue
            silver_ids.append(s.id)

    loans_by_item = defaultdict(list)
    CHUNK_SIZE = 1000

    # Query gold loans in bulk chunks
    for i in range(0, len(gold_ids), CHUNK_SIZE):
        chunk = gold_ids[i:i + CHUNK_SIZE]
        if chunk:
            loans = db.query(models.LoanAccount).options(
                selectinload(models.LoanAccount.payments)
            ).filter(
                models.LoanAccount.item_type == "gold",
                models.LoanAccount.item_id.in_(chunk)
            ).all()
            for loan in loans:
                loans_by_item[(loan.item_id, loan.item_type)].append(loan)

    # Query silver loans in bulk chunks
    for i in range(0, len(silver_ids), CHUNK_SIZE):
        chunk = silver_ids[i:i + CHUNK_SIZE]
        if chunk:
            loans = db.query(models.LoanAccount).options(
                selectinload(models.LoanAccount.payments)
            ).filter(
                models.LoanAccount.item_type == "silver",
                models.LoanAccount.item_id.in_(chunk)
            ).all()
            for loan in loans:
                loans_by_item[(loan.item_id, loan.item_type)].append(loan)

    return loans_by_item


def fetch_dashboard_summary(db: Session, today_date: date = None):
    if today_date is None:
        today_date = date.today()

    today_rate_record = db.query(GoldRate).filter(GoldRate.date == today_date).first()
    if not today_rate_record:
        # Fallback to the latest record in database so simulation doesn't fail on future dates
        today_rate_record = db.query(GoldRate).order_by(GoldRate.date.desc()).first()

    rate_24k = today_rate_record.rate_24k if today_rate_record else 145000.0
    today_silver_rate = (
        today_rate_record.rate_silver
        if today_rate_record and today_rate_record.rate_silver is not None
        else 233000.0
    )
    customers = db.query(models.Customer).options(
        selectinload(models.Customer.gold_items).joinedload(models.GoldItem.locker),
        selectinload(models.Customer.silver_items).joinedload(models.SilverItem.locker)
    ).filter(
        or_(
            models.Customer.gold_items.any(and_(models.GoldItem.is_privet == False)),
            models.Customer.silver_items.any(and_(models.SilverItem.is_privet == False))
        )
    ).all()

    loans_by_item = _prefetch_loans_by_items(db, customers, is_privet_filter=False, active_only=True)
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
                today_date=today_date,
                pledge_value=getattr(g, "pledge_value", None)
            )
            calc = override_item_calculations_with_loan_stack(
                db, g.id, "gold", calc, today_date,
                preloaded_loans=loans_by_item.get((g.id, "gold"), [])
            )
            if getattr(g, "pledge_value", None) is not None and g.pledge_value > 0:
                calc["pledge_gold_value"] = g.pledge_value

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
                "pledge_value": getattr(g, "pledge_value", None) or calc["pledge_gold_value"],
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
                today_date=today_date,
                pledge_value=getattr(s, "pledge_value", None)
            )
            calc = override_item_calculations_with_loan_stack(
                db, s.id, "silver", calc, today_date,
                preloaded_loans=loans_by_item.get((s.id, "silver"), [])
            )
            if getattr(s, "pledge_value", None) is not None and s.pledge_value > 0:
                calc["pledge_silver_value"] = s.pledge_value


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
                "pledge_value": getattr(s, "pledge_value", None) or calc["pledge_silver_value"],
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
        today_rate_record = db.query(GoldRate).order_by(GoldRate.date.desc()).first()

    rate_24k = today_rate_record.rate_24k if today_rate_record else 145000.0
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
                today_date=today_date,
                pledge_value=getattr(g, "pledge_value", None)
            )
            calc = override_item_calculations_with_loan_stack(db, g.id, "gold", calc, today_date)
            if getattr(g, "pledge_value", None) is not None and g.pledge_value > 0:
                calc["pledge_gold_value"] = g.pledge_value
            if getattr(g, "pledge_value", None) is not None and g.pledge_value > 0:
                calc["pledge_gold_value"] = g.pledge_value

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
                "pledge_value": getattr(g, "pledge_value", None) or calc["pledge_gold_value"],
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
                today_date=today_date,
                pledge_value=getattr(s, "pledge_value", None)
            )
            calc = override_item_calculations_with_loan_stack(db, s.id, "silver", calc, today_date)
            if getattr(s, "pledge_value", None) is not None and s.pledge_value > 0:
                calc["pledge_silver_value"] = s.pledge_value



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
                "pledge_value": getattr(s, "pledge_value", None) or calc["pledge_silver_value"],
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


def fetch_all_records(db: Session, today_date: date = None):
    if today_date is None:
        today_date = date.today()

    today_rate_record = db.query(GoldRate).filter(GoldRate.date == today_date).first()
    if not today_rate_record:
        today_rate_record = db.query(GoldRate).order_by(GoldRate.date.desc()).first()

    rate_24k = today_rate_record.rate_24k if today_rate_record else 145000.0
    today_silver_rate = (
        today_rate_record.rate_silver
        if today_rate_record and today_rate_record.rate_silver is not None
        else 233000.0
    )

    customers = db.query(models.Customer).all()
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
            # Determine label
            if not g.is_active:
                label = "deleted"
            elif getattr(g, "is_privet", False):
                label = "old customer"
            else:
                label = None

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
                today_date=today_date,
                pledge_value=getattr(g, "pledge_value", None)
            )
            calc = override_item_calculations_with_loan_stack(db, g.id, "gold", calc, today_date)

            if calc.get("status") == "OPEN" and calc.get("loan_amount", 0) > 0 and g.is_active:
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
                "pledge_value": getattr(g, "pledge_value", None) or calc["pledge_gold_value"],
                "is_privet": getattr(g, "is_privet", False),
                "is_active": g.is_active,
                "label": label,
                "calculations": calc
            })

        for s in getattr(c, "silver_items", []):
            if not s.is_active:
                label = "deleted"
            elif getattr(s, "is_privet", False):
                label = "old customer"
            else:
                label = None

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
                today_date=today_date,
                pledge_value=getattr(s, "pledge_value", None)
            )
            calc = override_item_calculations_with_loan_stack(db, s.id, "silver", calc, today_date)
            if getattr(s, "pledge_value", None) is not None and s.pledge_value > 0:
                calc["pledge_silver_value"] = s.pledge_value

            if calc.get("status") == "OPEN" and calc.get("loan_amount", 0) > 0 and s.is_active:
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
                "pledge_value": getattr(s, "pledge_value", None) or calc["pledge_silver_value"],
                "is_privet": getattr(s, "is_privet", False),
                "is_active": s.is_active,
                "label": label,
                "calculations": calc
            })

        if not items_data and not silver_items_data:
            continue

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
