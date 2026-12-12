from datetime import date, datetime
import math
from typing import Optional
from collections import defaultdict
from sqlalchemy.orm import Session, selectinload, joinedload
from sqlalchemy import or_, and_, func

from app.modules.customer import models
from app.modules.auth.models import GoldRate
from app.modules.unsecured_loan.model import UnsecuredLoanCustomer, UnsecuredLoans, nested_kisht
from app.calculations.gold_calc import calculate_gold_loan
from app.calculations.silver_calc import calculate_silver_loan
from app.calculations.gold_silver_calc import calculate_gold_silver_loan
from app.calculations.unsecured_gold_loan import calculate_unsecured_loan
from app.modules.customer.controllers.loan_stack_controller import override_item_calculations_with_loan_stack


def _prefetch_loans_by_items(db: Session, customers, is_privet_filter=None, active_only=True):
    gold_ids = []
    silver_ids = []
    gs_ids = []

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

        for gs in getattr(c, "gold_silver_items", []):
            if active_only and not gs.is_active:
                continue
            if is_privet_filter is not None and getattr(gs, "is_privet", False) != is_privet_filter:
                continue
            gs_ids.append(gs.id)

    loans_by_item = defaultdict(list)
    CHUNK_SIZE = 1000

    for item_type, ids in (("gold", gold_ids), ("silver", silver_ids), ("gold_silver", gs_ids)):
        for i in range(0, len(ids), CHUNK_SIZE):
            chunk = ids[i:i + CHUNK_SIZE]
            if chunk:
                loans = db.query(models.LoanAccount).options(
                    selectinload(models.LoanAccount.payments)
                ).filter(
                    models.LoanAccount.item_type == item_type,
                    models.LoanAccount.item_id.in_(chunk)
                ).all()
                for loan in loans:
                    loans_by_item[(loan.item_id, loan.item_type)].append(loan)

    return loans_by_item


def _serialize_gold_silver_item(
    db: Session,
    gs,
    rate_24k: float,
    today_silver_rate: float,
    today_date: date,
    loans_by_item: dict,
    include_status_label: bool = False,
):
    buy_gold = getattr(gs, "buy_gold_rate", rate_24k)
    buy_silver = getattr(gs, "buy_silver_rate", today_silver_rate)
    calc = calculate_gold_silver_loan(
        today_rate_24k=rate_24k,
        today_silver_rate=today_silver_rate,
        buy_gold_rate=buy_gold,
        buy_silver_rate=buy_silver,
        gold_gross_weight=gs.gold_gross_weight,
        gold_stone_weight=gs.gold_stone_weight or 0.0,
        gold_purity_percentage=gs.gold_purity_percentage,
        silver_gross_weight=gs.silver_gross_weight,
        silver_stone_weight=gs.silver_stone_weight or 0.0,
        silver_purity_percentage=gs.silver_purity_percentage,
        security_percentage=gs.security_percentage,
        monthly_interest_rate=gs.monthly_interest_rate,
        pledge_date=gs.pledge_date,
        actual_loan_amount=gs.actual_loan_amount,
        today_date=today_date,
        pledge_value=getattr(gs, "pledge_value", None),
        gold_pledge_value=getattr(gs, "gold_pledge_value", None),
        silver_pledge_value=getattr(gs, "silver_pledge_value", None),
    )
    calc = override_item_calculations_with_loan_stack(
        db,
        gs.id,
        "gold_silver",
        calc,
        today_date,
        preloaded_loans=loans_by_item.get((gs.id, "gold_silver"), []),
    )
    formatted_pledge_date = gs.pledge_date.strftime("%Y-%m-%d") if gs.pledge_date else date.today().strftime("%Y-%m-%d")
    gold_stone = gs.gold_stone_weight or 0.0
    silver_stone = gs.silver_stone_weight or 0.0
    total_gross = round((gs.gold_gross_weight or 0.0) + (gs.silver_gross_weight or 0.0), 3)
    total_stone = round(gold_stone + silver_stone, 3)

    payload = {
        "id": gs.id,
        "item_type": "gold_silver",
        "item_name": gs.item_name,
        "gold_item_name": gs.gold_item_name,
        "gold_gross_weight": gs.gold_gross_weight,
        "gold_stone_weight": gold_stone,
        "gold_purity_percentage": gs.gold_purity_percentage,
        "buy_gold_rate": buy_gold,
        "gold_pledge_value": getattr(gs, "gold_pledge_value", None) or calc["pledge_gold_value"],
        "silver_item_name": gs.silver_item_name,
        "silver_gross_weight": gs.silver_gross_weight,
        "silver_stone_weight": silver_stone,
        "silver_purity_percentage": gs.silver_purity_percentage,
        "buy_silver_rate": buy_silver,
        "silver_pledge_value": getattr(gs, "silver_pledge_value", None) or calc["pledge_silver_value"],
        "gross_weight": total_gross,
        "stone_weight": total_stone,
        "purity_percentage": gs.gold_purity_percentage,
        "security_percentage": gs.security_percentage,
        "monthly_interest_rate": gs.monthly_interest_rate,
        "pledge_date": formatted_pledge_date,
        "months": gs.months,
        "actual_loan_amount": gs.actual_loan_amount,
        "locker": gs.locker.name if gs.locker else None,
        "pledge_value": getattr(gs, "pledge_value", None) or calc["pledge_combined_value"],
        "is_privet": getattr(gs, "is_privet", False),
        "calculations": calc,
    }
    if include_status_label:
        label = "deleted" if not gs.is_active else ("old customer" if getattr(gs, "is_privet", False) else None)
        payload["is_active"] = gs.is_active
        payload["label"] = label
    return payload, calc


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
        selectinload(models.Customer.silver_items).joinedload(models.SilverItem.locker),
        selectinload(models.Customer.gold_silver_items).joinedload(models.GoldSilverItem.locker),
    ).filter(
        or_(
            models.Customer.gold_items.any(and_(models.GoldItem.is_privet == False, models.GoldItem.is_active == True)),
            models.Customer.silver_items.any(and_(models.SilverItem.is_privet == False, models.SilverItem.is_active == True)),
            models.Customer.gold_silver_items.any(and_(models.GoldSilverItem.is_privet == False, models.GoldSilverItem.is_active == True)),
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
        gs_items_data = []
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

        for gs in getattr(c, "gold_silver_items", []):
            if getattr(gs, "is_privet", False) or not gs.is_active:
                continue
            gs_payload, calc = _serialize_gold_silver_item(
                db, gs, rate_24k, today_silver_rate, today_date, loans_by_item
            )
            if calc.get("status") != "CLOSED" and calc.get("loan_amount", 0) > 0:
                total_active_loans += 1
            total_loan_amount += calc["loan_amount"]
            total_current_gold_value += calc["current_gold_value"]
            total_pledge_gold_value += calc["pledge_gold_value"]
            total_current_silver_value += calc["current_silver_value"]
            total_pledge_silver_value += calc["pledge_silver_value"]
            total_recoverable_amount += calc["recoverable_amount"]

            cust_total_loan += calc["loan_amount"]
            cust_total_gold_value += calc["current_gold_value"]
            cust_total_pledge_gold_value += calc["pledge_gold_value"]
            cust_total_silver_value += calc["current_silver_value"]
            cust_total_pledge_silver_value += calc["pledge_silver_value"]
            cust_total_recoverable += calc["recoverable_amount"]
            gs_items_data.append(gs_payload)

        if not items_data and not silver_items_data and not gs_items_data:
            continue

        total_asset_value = cust_total_gold_value + cust_total_silver_value

        customer_list.append({
            "id": c.id,
            "name": c.name,
            "mobile": c.mobile,
            "address": c.address,
            "items": items_data,
            "silver_items": silver_items_data,
            "gold_silver_items": gs_items_data,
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
    customers = db.query(models.Customer).options(
        selectinload(models.Customer.gold_items).joinedload(models.GoldItem.locker),
        selectinload(models.Customer.silver_items).joinedload(models.SilverItem.locker),
        selectinload(models.Customer.gold_silver_items).joinedload(models.GoldSilverItem.locker),
    ).filter(
        or_(
            models.Customer.gold_items.any(and_(models.GoldItem.is_privet == True, models.GoldItem.is_active == True)),
            models.Customer.silver_items.any(and_(models.SilverItem.is_privet == True, models.SilverItem.is_active == True)),
            models.Customer.gold_silver_items.any(and_(models.GoldSilverItem.is_privet == True, models.GoldSilverItem.is_active == True)),
        )
    ).all()
    loans_by_item = _prefetch_loans_by_items(db, customers, is_privet_filter=True, active_only=True)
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
        gs_items_data = []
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
            calc = override_item_calculations_with_loan_stack(
                db, g.id, "gold", calc, today_date,
                preloaded_loans=loans_by_item.get((g.id, "gold"), [])
            )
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

        for gs in getattr(c, "gold_silver_items", []):
            if not getattr(gs, "is_privet", False) or not gs.is_active:
                continue
            gs_payload, calc = _serialize_gold_silver_item(
                db, gs, rate_24k, today_silver_rate, today_date, loans_by_item
            )
            if calc.get("status") != "CLOSED" and calc.get("loan_amount", 0) > 0:
                total_active_loans += 1
            total_loan_amount += calc["loan_amount"]
            total_current_gold_value += calc["current_gold_value"]
            total_pledge_gold_value += calc["pledge_gold_value"]
            total_current_silver_value += calc["current_silver_value"]
            total_pledge_silver_value += calc["pledge_silver_value"]
            total_recoverable_amount += calc["recoverable_amount"]

            cust_total_loan += calc["loan_amount"]
            cust_total_gold_value += calc["current_gold_value"]
            cust_total_pledge_gold_value += calc["pledge_gold_value"]
            cust_total_silver_value += calc["current_silver_value"]
            cust_total_pledge_silver_value += calc["pledge_silver_value"]
            cust_total_recoverable += calc["recoverable_amount"]
            gs_items_data.append(gs_payload)

        if not items_data and not silver_items_data and not gs_items_data:
            continue

        total_asset_value = cust_total_gold_value + cust_total_silver_value

        customer_list.append({
            "id": c.id,
            "name": c.name,
            "mobile": c.mobile,
            "address": c.address,
            "items": items_data,
            "silver_items": silver_items_data,
            "gold_silver_items": gs_items_data,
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

    customers = db.query(models.Customer).options(
        selectinload(models.Customer.gold_items).joinedload(models.GoldItem.locker),
        selectinload(models.Customer.silver_items).joinedload(models.SilverItem.locker),
        selectinload(models.Customer.gold_silver_items).joinedload(models.GoldSilverItem.locker),
    ).filter(
        or_(
            models.Customer.gold_items.any(),
            models.Customer.silver_items.any(),
            models.Customer.gold_silver_items.any(),
        )
    ).all()
    loans_by_item = _prefetch_loans_by_items(db, customers, is_privet_filter=None, active_only=False)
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
        gs_items_data = []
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
            calc = override_item_calculations_with_loan_stack(
                db, g.id, "gold", calc, today_date,
                preloaded_loans=loans_by_item.get((g.id, "gold"), [])
            )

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
            calc = override_item_calculations_with_loan_stack(
                db, s.id, "silver", calc, today_date,
                preloaded_loans=loans_by_item.get((s.id, "silver"), [])
            )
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

        for gs in getattr(c, "gold_silver_items", []):
            gs_payload, calc = _serialize_gold_silver_item(
                db, gs, rate_24k, today_silver_rate, today_date, loans_by_item, include_status_label=True
            )
            if calc.get("status") == "OPEN" and calc.get("loan_amount", 0) > 0 and gs.is_active:
                total_active_loans += 1
            total_loan_amount += calc["loan_amount"]
            total_current_gold_value += calc["current_gold_value"]
            total_pledge_gold_value += calc["pledge_gold_value"]
            total_current_silver_value += calc["current_silver_value"]
            total_pledge_silver_value += calc["pledge_silver_value"]
            total_recoverable_amount += calc["recoverable_amount"]

            cust_total_loan += calc["loan_amount"]
            cust_total_gold_value += calc["current_gold_value"]
            cust_total_pledge_gold_value += calc["pledge_gold_value"]
            cust_total_silver_value += calc["current_silver_value"]
            cust_total_pledge_silver_value += calc["pledge_silver_value"]
            cust_total_recoverable += calc["recoverable_amount"]
            gs_items_data.append(gs_payload)

        if not items_data and not silver_items_data and not gs_items_data:
            continue

        total_asset_value = cust_total_gold_value + cust_total_silver_value

        customer_list.append({
            "id": c.id,
            "name": c.name,
            "mobile": c.mobile,
            "address": c.address,
            "items": items_data,
            "silver_items": silver_items_data,
            "gold_silver_items": gs_items_data,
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


def _compute_unsecured_loan_entry(loan, kisht_records, today_date: date):
    pledge_dt = loan.pledge_date.date() if hasattr(loan.pledge_date, "date") else loan.pledge_date
    calc = None
    if not loan.is_completed:
        calc = calculate_unsecured_loan(
            loan_amount=loan.calculation_amount,
            monthly_interest_rate=loan.monthly_interest_rate,
            pledge_date=pledge_dt,
            today_date=today_date,
        )

    kisht_history = [
        {
            "id": k.id,
            "amount": k.nested_kisht,
            "date": k.nested_kisht_date.strftime("%Y-%m-%d")
            if hasattr(k.nested_kisht_date, "strftime") and k.nested_kisht_date
            else (str(k.nested_kisht_date).split(" ")[0] if k.nested_kisht_date else None),
            "pending_amount": k.pendding_amount,
            "payment_type": getattr(k, "payment_type", "interest") or "interest",
        }
        for k in kisht_records
    ]

    total_interest = 0.0
    if not loan.is_completed:
        if kisht_records:
            last_k = kisht_records[-1]
            nk_date = last_k.nested_kisht_date
            if isinstance(nk_date, str):
                try:
                    nk_dt = datetime.strptime(nk_date.split(" ")[0], "%Y-%m-%d").date()
                except Exception:
                    nk_dt = today_date
            elif hasattr(nk_date, "date"):
                nk_dt = nk_date.date()
            else:
                nk_dt = nk_date or today_date

            days_since_last = max(0, (today_date - nk_dt).days)
            accrued_interest = round(
                loan.calculation_amount * (loan.monthly_interest_rate / 100.0) * (days_since_last / 30.0),
                2,
            )
            unpaid_from_last = max(0.0, (last_k.pendding_amount or 0.0) - loan.calculation_amount)
            total_interest = round(unpaid_from_last + accrued_interest, 2)
        elif calc:
            total_interest = calc["total_interest"]

    remaining_amount = 0.0 if loan.is_completed else round(loan.calculation_amount + total_interest, 2)
    pledge_str = pledge_dt.strftime("%Y-%m-%d") if pledge_dt else None
    is_privet = bool(getattr(loan, "is_privet", False))

    return {
        "id": f"u_{loan.id}",
        "rawId": loan.id,
        "item_type": "unsecured",
        "item_name": f"Unsecured Loan #LN-{loan.id}",
        "actual_loan_amount": float(loan.loan_amount or 0.0),
        "pledge_date": pledge_str,
        "monthly_interest_rate": loan.monthly_interest_rate,
        "is_privet": is_privet,
        "is_active": True,
        "label": "old customer" if is_privet else None,
        "kisht_history": kisht_history,
        "calculations": {
            "loan_amount": float(loan.loan_amount or 0.0),
            "recoverable_amount": float(remaining_amount),
            "total_interest": float(total_interest),
            "status": "CLOSED" if loan.is_completed else "OPEN",
        },
    }


def _filter_history_item(item: dict, metal: str, category: str, loan_status: str) -> bool:
    item_type = item.get("item_type") or "gold"
    effective_metal = item.get("parent_item_type") if item_type == "child_loan" else item_type
    if metal == "gold" and effective_metal != "gold":
        return False
    if metal == "silver" and effective_metal != "silver":
        return False
    if metal == "gold_silver" and effective_metal != "gold_silver":
        return False
    if metal == "unsecured" and item_type != "unsecured":
        return False

    label = item.get("label")
    is_active = item.get("is_active", True)
    is_privet = bool(item.get("is_privet", False))

    if category == "deleted" and not (label == "deleted" or not is_active):
        return False
    if category == "old_customer" and not (label == "old customer" or is_privet):
        return False
    if category == "public" and not (not label and not is_privet and is_active is not False):
        return False

    calc = item.get("calculations") or {}
    is_closed = calc.get("status") == "CLOSED" or (calc.get("loan_amount") or 0) == 0
    if loan_status == "open" and is_closed:
        return False
    if loan_status == "closed" and not is_closed:
        return False

    return True


def fetch_all_records_paginated(
    db: Session,
    today_date: Optional[date] = None,
    page: int = 1,
    page_size: int = 25,
    search: str = "",
    metal: str = "all",
    category: str = "all",
    loan_status: str = "all",
):
    """
    Scalable server-side paginated & filtered history endpoint.
    Only hydrates and computes valuations for the active page slice.
    """
    if today_date is None:
        today_date = date.today()

    page = max(1, int(page or 1))
    page_size = min(500, max(1, int(page_size or 25)))
    search_q = (search or "").strip().lower()
    metal = (metal or "all").lower()
    category = (category or "all").lower()
    loan_status = (loan_status or "all").lower()

    today_rate_record = db.query(GoldRate).filter(GoldRate.date == today_date).first()
    if not today_rate_record:
        today_rate_record = db.query(GoldRate).order_by(GoldRate.date.desc()).first()

    rate_24k = today_rate_record.rate_24k if today_rate_record else 145000.0
    today_silver_rate = (
        today_rate_record.rate_silver
        if today_rate_record and today_rate_record.rate_silver is not None
        else 233000.0
    )

    # 1. Global summary counts via lightweight SQL COUNT(*)
    gold_records = db.query(func.count(models.GoldItem.id)).scalar() or 0
    silver_records = db.query(func.count(models.SilverItem.id)).scalar() or 0
    gold_silver_records = db.query(func.count(models.GoldSilverItem.id)).scalar() or 0
    unsecured_records = (
        db.query(func.count(UnsecuredLoans.id))
        .filter(UnsecuredLoans.is_active == True)
        .scalar()
        or 0
    )
    archived_gold = (
        db.query(func.count(models.GoldItem.id))
        .filter(or_(models.GoldItem.is_active == False, models.GoldItem.is_privet == True))
        .scalar()
        or 0
    )
    archived_silver = (
        db.query(func.count(models.SilverItem.id))
        .filter(or_(models.SilverItem.is_active == False, models.SilverItem.is_privet == True))
        .scalar()
        or 0
    )
    archived_gs = (
        db.query(func.count(models.GoldSilverItem.id))
        .filter(or_(models.GoldSilverItem.is_active == False, models.GoldSilverItem.is_privet == True))
        .scalar()
        or 0
    )
    archived_unsec = (
        db.query(func.count(UnsecuredLoans.id))
        .filter(UnsecuredLoans.is_active == True, UnsecuredLoans.is_privet == True)
        .scalar()
        or 0
    )
    archived_child_loans = (
        db.query(func.count(models.LoanAccount.id))
        .filter(models.LoanAccount.loan_type == "CHILD", models.LoanAccount.is_active == False)
        .scalar()
        or 0
    )
    archived_records = archived_gold + archived_silver + archived_gs + archived_unsec + archived_child_loans

    # 2. Lightweight merged customer index (only id, name, mobile, address)
    sec_cust_rows = (
        db.query(
            models.Customer.id,
            models.Customer.name,
            models.Customer.mobile,
            models.Customer.address,
        )
        .filter(
            or_(
                models.Customer.gold_items.any(),
                models.Customer.silver_items.any(),
                models.Customer.gold_silver_items.any(),
            )
        )
        .order_by(models.Customer.id.asc())
        .all()
    )

    unsec_cust_rows = (
        db.query(
            UnsecuredLoanCustomer.id,
            UnsecuredLoanCustomer.customer_name,
            UnsecuredLoanCustomer.customer_mobile_number,
            UnsecuredLoanCustomer.customer_address,
        )
        .filter(
            UnsecuredLoanCustomer.is_active == True,
            UnsecuredLoanCustomer.unseacuredLoans.any(UnsecuredLoans.is_active == True),
        )
        .order_by(UnsecuredLoanCustomer.id.asc())
        .all()
    )

    unified_entries = []
    sec_by_mobile = {}
    entry_by_sec_id = {}
    entry_by_unsec_id = {}

    for cid, cname, cmobile, caddr in sec_cust_rows:
        norm_mobile = str(cmobile or "").strip()
        entry = {
            "key": f"sec_{cid}",
            "id": cid,
            "sec_id": cid,
            "unsec_ids": [],
            "name": cname or "",
            "mobile": norm_mobile,
            "address": caddr or "",
        }
        unified_entries.append(entry)
        entry_by_sec_id[cid] = entry
        if norm_mobile and norm_mobile not in sec_by_mobile:
            sec_by_mobile[norm_mobile] = entry

    for uid, uname, umobile, uaddr in unsec_cust_rows:
        norm_mobile = str(umobile or "").strip()
        if norm_mobile and norm_mobile in sec_by_mobile:
            target = sec_by_mobile[norm_mobile]
            target["unsec_ids"].append(uid)
            entry_by_unsec_id[uid] = target
        else:
            entry = {
                "key": f"unsec_{uid}",
                "id": f"U-{uid}",
                "sec_id": None,
                "unsec_ids": [uid],
                "name": uname or "",
                "mobile": norm_mobile,
                "address": uaddr or "",
            }
            unified_entries.append(entry)
            entry_by_unsec_id[uid] = entry

    total_customers = len(unified_entries)

    # 3. Fast filter pass (skip item queries completely when unfiltered)
    has_any_filter = (
        metal != "all" or category != "all" or loan_status != "all" or bool(search_q)
    )

    if not has_any_filter:
        matching_entries = unified_entries
    else:
        # Precompute open/closed status per (item_id, item_type) only if loan_status != "all"
        loan_open_map = {}
        if loan_status != "all" and metal in ("all", "gold", "silver", "gold_silver"):
            loan_rows = db.query(
                models.LoanAccount.item_id,
                models.LoanAccount.item_type,
                models.LoanAccount.status,
                models.LoanAccount.outstanding_principal,
            ).filter(
                (models.LoanAccount.is_active == True) | (models.LoanAccount.is_active.is_(None))
            ).all()
            seen_items = set()
            for item_id, item_type, l_status, out_princ in loan_rows:
                k = (item_id, item_type)
                seen_items.add(k)
                if l_status == "OPEN" and (out_princ or 0) > 0:
                    loan_open_map[k] = True
                elif k not in loan_open_map:
                    loan_open_map[k] = False
        else:
            seen_items = set()

        matched_keys_by_item = set()
        keys_with_valid_items = set()

        def _check_sec_item(cid, item_id, item_name, locker_name, is_active, is_privet, actual_loan, i_type):
            entry = entry_by_sec_id.get(cid)
            if not entry:
                return
            if category == "deleted" and is_active:
                return
            if category == "old_customer" and not is_privet:
                return
            if category == "public" and (not is_active or is_privet):
                return

            if loan_status != "all":
                k = (item_id, i_type)
                if k in seen_items:
                    is_open = loan_open_map.get(k, False)
                else:
                    is_open = (actual_loan or 0) > 0
                if loan_status == "open" and not is_open:
                    return
                if loan_status == "closed" and is_open:
                    return

            keys_with_valid_items.add(entry["key"])
            if search_q:
                if (
                    search_q in (item_name or "").lower()
                    or search_q in (locker_name or "").lower()
                    or search_q in str(item_id)
                ):
                    matched_keys_by_item.add(entry["key"])

        if metal in ("all", "gold"):
            g_rows = (
                db.query(
                    models.GoldItem.customer_id,
                    models.GoldItem.id,
                    models.GoldItem.item_name,
                    models.locker.name,
                    models.GoldItem.is_active,
                    models.GoldItem.is_privet,
                    models.GoldItem.actual_loan_amount,
                )
                .outerjoin(models.locker, models.GoldItem.locker_id == models.locker.id)
                .all()
            )
            for row in g_rows:
                _check_sec_item(*row, "gold")

        if metal in ("all", "silver"):
            s_rows = (
                db.query(
                    models.SilverItem.customer_id,
                    models.SilverItem.id,
                    models.SilverItem.item_name,
                    models.locker.name,
                    models.SilverItem.is_active,
                    models.SilverItem.is_privet,
                    models.SilverItem.actual_loan_amount,
                )
                .outerjoin(models.locker, models.SilverItem.locker_id == models.locker.id)
                .all()
            )
            for row in s_rows:
                _check_sec_item(*row, "silver")

        if metal in ("all", "gold_silver"):
            gs_rows = (
                db.query(
                    models.GoldSilverItem.customer_id,
                    models.GoldSilverItem.id,
                    models.GoldSilverItem.item_name,
                    models.locker.name,
                    models.GoldSilverItem.is_active,
                    models.GoldSilverItem.is_privet,
                    models.GoldSilverItem.actual_loan_amount,
                )
                .outerjoin(models.locker, models.GoldSilverItem.locker_id == models.locker.id)
                .all()
            )
            for row in gs_rows:
                _check_sec_item(*row, "gold_silver")

        # Include soft-deleted CHILD loans so customers with deleted child entries match "deleted" & "all" filters
        if metal in ("all", "gold", "silver", "gold_silver") and category in ("all", "deleted", "old_customer"):
            del_children = (
                db.query(
                    models.LoanAccount.id,
                    models.LoanAccount.item_id,
                    models.LoanAccount.item_type,
                    models.LoanAccount.sequence_no,
                    models.LoanAccount.status,
                    models.LoanAccount.outstanding_principal,
                )
                .filter(
                    models.LoanAccount.loan_type == "CHILD",
                    models.LoanAccount.is_active == False,
                )
                .all()
            )
            if del_children:
                g_ids_del = [dc[1] for dc in del_children if dc[2] == "gold"]
                s_ids_del = [dc[1] for dc in del_children if dc[2] == "silver"]
                gs_ids_del = [dc[1] for dc in del_children if dc[2] == "gold_silver"]
                parent_lookup = {}
                if g_ids_del:
                    for gid, gcid, gname, glock, gpriv in (
                        db.query(
                            models.GoldItem.id,
                            models.GoldItem.customer_id,
                            models.GoldItem.item_name,
                            models.locker.name,
                            models.GoldItem.is_privet,
                        )
                        .outerjoin(models.locker, models.GoldItem.locker_id == models.locker.id)
                        .filter(models.GoldItem.id.in_(g_ids_del))
                        .all()
                    ):
                        parent_lookup[(gid, "gold")] = (gcid, gname, glock, gpriv)
                if s_ids_del:
                    for sid, scid, sname, slock, spriv in (
                        db.query(
                            models.SilverItem.id,
                            models.SilverItem.customer_id,
                            models.SilverItem.item_name,
                            models.locker.name,
                            models.SilverItem.is_privet,
                        )
                        .outerjoin(models.locker, models.SilverItem.locker_id == models.locker.id)
                        .filter(models.SilverItem.id.in_(s_ids_del))
                        .all()
                    ):
                        parent_lookup[(sid, "silver")] = (scid, sname, slock, spriv)
                if gs_ids_del:
                    for gsid, gscid, gsname, gslock, gspriv in (
                        db.query(
                            models.GoldSilverItem.id,
                            models.GoldSilverItem.customer_id,
                            models.GoldSilverItem.item_name,
                            models.locker.name,
                            models.GoldSilverItem.is_privet,
                        )
                        .outerjoin(models.locker, models.GoldSilverItem.locker_id == models.locker.id)
                        .filter(models.GoldSilverItem.id.in_(gs_ids_del))
                        .all()
                    ):
                        parent_lookup[(gsid, "gold_silver")] = (gscid, gsname, gslock, gspriv)

                for ln_id, p_id, p_type, seq_no, ln_status, out_princ in del_children:
                    if metal == "gold" and p_type != "gold":
                        continue
                    if metal == "silver" and p_type != "silver":
                        continue
                    if metal == "gold_silver" and p_type != "gold_silver":
                        continue
                    p_info = parent_lookup.get((p_id, p_type))
                    if not p_info:
                        continue
                    cid, p_name, p_locker, p_privet = p_info
                    entry = entry_by_sec_id.get(cid)
                    if not entry:
                        continue
                    if category == "old_customer" and not p_privet:
                        continue
                    is_open = ln_status == "OPEN" and (out_princ or 0) > 0
                    if loan_status == "open" and not is_open:
                        continue
                    if loan_status == "closed" and is_open:
                        continue
                    keys_with_valid_items.add(entry["key"])
                    if search_q:
                        child_label = f"child loan #{seq_no} ({p_name or ''})".lower()
                        if (
                            search_q in child_label
                            or search_q in (p_locker or "").lower()
                            or search_q in str(ln_id)
                        ):
                            matched_keys_by_item.add(entry["key"])

        if metal in ("all", "unsecured") and category != "deleted":
            u_rows = (
                db.query(
                    UnsecuredLoans.customer_id,
                    UnsecuredLoans.id,
                    UnsecuredLoans.is_privet,
                    UnsecuredLoans.is_completed,
                )
                .filter(UnsecuredLoans.is_active == True)
                .all()
            )
            for u_cid, u_loan_id, u_privet, u_completed in u_rows:
                entry = entry_by_unsec_id.get(u_cid)
                if not entry:
                    continue
                if category == "old_customer" and not u_privet:
                    continue
                if category == "public" and u_privet:
                    continue
                if loan_status == "open" and u_completed:
                    continue
                if loan_status == "closed" and not u_completed:
                    continue

                keys_with_valid_items.add(entry["key"])
                if search_q:
                    u_item_name = f"unsecured loan #ln-{u_loan_id}"
                    if search_q in u_item_name or search_q in f"u_{u_loan_id}":
                        matched_keys_by_item.add(entry["key"])

        matching_entries = []
        for entry in unified_entries:
            ekey = entry["key"]
            if ekey not in keys_with_valid_items:
                continue
            if search_q:
                cust_match = (
                    search_q in entry["name"].lower()
                    or search_q in entry["mobile"].lower()
                    or search_q in entry["address"].lower()
                    or search_q in str(entry["id"]).lower()
                )
                if not cust_match and ekey not in matched_keys_by_item:
                    continue
            matching_entries.append(entry)

    total_matched = len(matching_entries)
    total_pages = max(1, math.ceil(total_matched / page_size))
    if page > total_pages:
        page = total_pages

    start_idx = (page - 1) * page_size
    page_entries = matching_entries[start_idx : start_idx + page_size]

    # 4. Hydrate ONLY the current page's customers
    sec_ids_page = [e["sec_id"] for e in page_entries if e["sec_id"] is not None]
    unsec_ids_page = [uid for e in page_entries for uid in e["unsec_ids"]]

    sec_cust_map = {}
    loans_by_item = defaultdict(list)
    if sec_ids_page:
        sec_custs = (
            db.query(models.Customer)
            .options(
                selectinload(models.Customer.gold_items).joinedload(models.GoldItem.locker),
                selectinload(models.Customer.silver_items).joinedload(models.SilverItem.locker),
                selectinload(models.Customer.gold_silver_items).joinedload(models.GoldSilverItem.locker),
            )
            .filter(models.Customer.id.in_(sec_ids_page))
            .all()
        )
        sec_cust_map = {c.id: c for c in sec_custs}
        loans_by_item = _prefetch_loans_by_items(
            db, sec_custs, is_privet_filter=None, active_only=False
        )

    unsec_loans_by_cust = defaultdict(list)
    kisht_by_loan = defaultdict(list)
    if unsec_ids_page:
        unsec_loans = (
            db.query(UnsecuredLoans)
            .filter(
                UnsecuredLoans.customer_id.in_(unsec_ids_page),
                UnsecuredLoans.is_active == True,
            )
            .all()
        )
        unsec_loan_ids = [ul.id for ul in unsec_loans]
        for ul in unsec_loans:
            unsec_loans_by_cust[ul.customer_id].append(ul)
        for i in range(0, len(unsec_loan_ids), 900):
            chunk = unsec_loan_ids[i : i + 900]
            if chunk:
                kishts = (
                    db.query(nested_kisht)
                    .filter(
                        nested_kisht.loan_id.in_(chunk),
                        nested_kisht.is_active == True,
                    )
                    .order_by(nested_kisht.id.asc())
                    .all()
                )
                for k in kishts:
                    kisht_by_loan[k.loan_id].append(k)

    hydrated_customers = []
    for entry in page_entries:
        items_data = []
        silver_items_data = []
        gs_items_data = []
        unsecured_items_data = []
        deleted_child_loans = []

        cust_total_loan = 0.0
        cust_total_gold_value = 0.0
        cust_total_pledge_gold_value = 0.0
        cust_total_silver_value = 0.0
        cust_total_pledge_silver_value = 0.0
        cust_total_recoverable = 0.0

        sec_c = sec_cust_map.get(entry["sec_id"]) if entry["sec_id"] is not None else None
        if sec_c:
            for g in sec_c.gold_items:
                label = "deleted" if not g.is_active else ("old customer" if getattr(g, "is_privet", False) else None)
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
                    pledge_value=getattr(g, "pledge_value", None),
                )
                calc = override_item_calculations_with_loan_stack(
                    db,
                    g.id,
                    "gold",
                    calc,
                    today_date,
                    preloaded_loans=loans_by_item.get((g.id, "gold"), []),
                )
                cust_total_loan += calc["loan_amount"]
                cust_total_gold_value += calc["current_gold_value"]
                cust_total_pledge_gold_value += calc["pledge_gold_value"]
                cust_total_recoverable += calc["recoverable_amount"]
                formatted_pledge_date = (
                    g.pledge_date.strftime("%Y-%m-%d") if g.pledge_date else date.today().strftime("%Y-%m-%d")
                )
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
                    "calculations": calc,
                })

                for ln in loans_by_item.get((g.id, "gold"), []):
                    if ln.loan_type == "CHILD" and getattr(ln, "is_active", True) is False:
                        deleted_child_loans.append({
                            "id": f"child_{ln.id}",
                            "loan_id": ln.id,
                            "parent_item_id": g.id,
                            "parent_item_type": "gold",
                            "parent_item_name": g.item_name,
                            "parent_item_is_active": bool(g.is_active),
                            "sequence_no": ln.sequence_no,
                            "item_type": "child_loan",
                            "item_name": f"Child Loan #{ln.sequence_no} ({g.item_name})",
                            "pledge_date": str(ln.start_date) if ln.start_date else formatted_pledge_date,
                            "actual_loan_amount": float(ln.principal_amount or 0.0),
                            "locker": g.locker.name if g.locker else None,
                            "is_privet": bool(getattr(g, "is_privet", False)),
                            "is_active": False,
                            "label": "deleted",
                            "calculations": {
                                "loan_amount": float(ln.outstanding_principal or 0.0),
                                "recoverable_amount": float(ln.outstanding_principal or 0.0),
                                "status": ln.status,
                            },
                        })

            for s in getattr(sec_c, "silver_items", []):
                label = "deleted" if not s.is_active else ("old customer" if getattr(s, "is_privet", False) else None)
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
                    pledge_value=getattr(s, "pledge_value", None),
                )
                calc = override_item_calculations_with_loan_stack(
                    db,
                    s.id,
                    "silver",
                    calc,
                    today_date,
                    preloaded_loans=loans_by_item.get((s.id, "silver"), []),
                )
                if getattr(s, "pledge_value", None) is not None and s.pledge_value > 0:
                    calc["pledge_silver_value"] = s.pledge_value

                cust_total_loan += calc["loan_amount"]
                cust_total_silver_value += calc["current_silver_value"]
                cust_total_pledge_silver_value += calc["pledge_silver_value"]
                cust_total_recoverable += calc["recoverable_amount"]
                formatted_pledge_date = (
                    s.pledge_date.strftime("%Y-%m-%d") if s.pledge_date else date.today().strftime("%Y-%m-%d")
                )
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
                    "calculations": calc,
                })

                for ln in loans_by_item.get((s.id, "silver"), []):
                    if ln.loan_type == "CHILD" and getattr(ln, "is_active", True) is False:
                        deleted_child_loans.append({
                            "id": f"child_{ln.id}",
                            "loan_id": ln.id,
                            "parent_item_id": s.id,
                            "parent_item_type": "silver",
                            "parent_item_name": s.item_name,
                            "parent_item_is_active": bool(s.is_active),
                            "sequence_no": ln.sequence_no,
                            "item_type": "child_loan",
                            "item_name": f"Child Loan #{ln.sequence_no} ({s.item_name})",
                            "pledge_date": str(ln.start_date) if ln.start_date else formatted_pledge_date,
                            "actual_loan_amount": float(ln.principal_amount or 0.0),
                            "locker": s.locker.name if s.locker else None,
                            "is_privet": bool(getattr(s, "is_privet", False)),
                            "is_active": False,
                            "label": "deleted",
                            "calculations": {
                                "loan_amount": float(ln.outstanding_principal or 0.0),
                                "recoverable_amount": float(ln.outstanding_principal or 0.0),
                                "status": ln.status,
                            },
                        })

            for gs in getattr(sec_c, "gold_silver_items", []):
                gs_payload, calc = _serialize_gold_silver_item(
                    db, gs, rate_24k, today_silver_rate, today_date, loans_by_item, include_status_label=True
                )
                cust_total_loan += calc["loan_amount"]
                cust_total_gold_value += calc["current_gold_value"]
                cust_total_pledge_gold_value += calc["pledge_gold_value"]
                cust_total_silver_value += calc["current_silver_value"]
                cust_total_pledge_silver_value += calc["pledge_silver_value"]
                cust_total_recoverable += calc["recoverable_amount"]
                gs_items_data.append(gs_payload)

                formatted_pledge_date = gs_payload["pledge_date"]
                for ln in loans_by_item.get((gs.id, "gold_silver"), []):
                    if ln.loan_type == "CHILD" and getattr(ln, "is_active", True) is False:
                        deleted_child_loans.append({
                            "id": f"child_{ln.id}",
                            "loan_id": ln.id,
                            "parent_item_id": gs.id,
                            "parent_item_type": "gold_silver",
                            "parent_item_name": gs.item_name,
                            "parent_item_is_active": bool(gs.is_active),
                            "sequence_no": ln.sequence_no,
                            "item_type": "child_loan",
                            "item_name": f"Child Loan #{ln.sequence_no} ({gs.item_name})",
                            "pledge_date": str(ln.start_date) if ln.start_date else formatted_pledge_date,
                            "actual_loan_amount": float(ln.principal_amount or 0.0),
                            "locker": gs.locker.name if gs.locker else None,
                            "is_privet": bool(getattr(gs, "is_privet", False)),
                            "is_active": False,
                            "label": "deleted",
                            "calculations": {
                                "loan_amount": float(ln.outstanding_principal or 0.0),
                                "recoverable_amount": float(ln.outstanding_principal or 0.0),
                                "status": ln.status,
                            },
                        })

        for uid in entry["unsec_ids"]:
            for ul in unsec_loans_by_cust.get(uid, []):
                u_item = _compute_unsecured_loan_entry(ul, kisht_by_loan.get(ul.id, []), today_date)
                unsecured_items_data.append(u_item)
                cust_total_loan += u_item["calculations"]["loan_amount"]
                cust_total_recoverable += u_item["calculations"]["recoverable_amount"]

        all_items = items_data + silver_items_data + gs_items_data + unsecured_items_data + deleted_child_loans
        display_items = [
            it for it in all_items if _filter_history_item(it, metal, category, loan_status)
        ]

        latest_date = None
        for it in display_items:
            pdate = it.get("pledge_date")
            if pdate and (latest_date is None or pdate > latest_date):
                latest_date = pdate

        has_deleted = any(i.get("label") == "deleted" or not i.get("is_active", True) for i in display_items)
        has_private = any(i.get("label") == "old customer" or i.get("is_privet") for i in display_items)
        all_closed = bool(display_items) and all(
            (i.get("calculations") or {}).get("status") == "CLOSED"
            or (i.get("calculations") or {}).get("loan_amount") == 0
            for i in display_items
        )

        if has_deleted:
            cat_badge = "Deleted"
        elif has_private:
            cat_badge = "Old / Private"
        elif all_closed:
            cat_badge = "Settled"
        else:
            cat_badge = "Public"

        total_asset_value = cust_total_gold_value + cust_total_silver_value
        hydrated_customers.append({
            "id": entry["id"],
            "name": entry["name"],
            "mobile": entry["mobile"],
            "address": entry["address"],
            "items": items_data,
            "silver_items": silver_items_data,
            "gold_silver_items": gs_items_data,
            "unsecured_items": unsecured_items_data,
            "deleted_child_loans": deleted_child_loans,
            "displayItems": display_items,
            "displayGoldCount": sum(1 for i in display_items if (i.get("item_type") or "gold") == "gold"),
            "displaySilverCount": sum(1 for i in display_items if i.get("item_type") == "silver"),
            "displayGoldSilverCount": sum(1 for i in display_items if i.get("item_type") == "gold_silver"),
            "displayUnsecuredCount": sum(1 for i in display_items if i.get("item_type") == "unsecured"),
            "filteredTotalLoan": round(
                sum((i.get("calculations") or {}).get("loan_amount", 0) for i in display_items), 2
            ),
            "filteredTotalRecoverable": round(
                sum((i.get("calculations") or {}).get("recoverable_amount", 0) for i in display_items), 2
            ),
            "latestActivityDate": latest_date,
            "categoryBadge": cat_badge,
            "totals": {
                "total_loan": round(cust_total_loan, 2),
                "total_gold_value": round(cust_total_gold_value, 2),
                "total_pledge_gold_value": round(cust_total_pledge_gold_value, 2),
                "total_silver_value": round(cust_total_silver_value, 2),
                "total_pledge_silver_value": round(cust_total_pledge_silver_value, 2),
                "total_asset_value": round(total_asset_value, 2),
                "total_recoverable": round(cust_total_recoverable, 2),
                "final_difference": round(total_asset_value - cust_total_recoverable, 2),
            },
        })

    return {
        "summary": {
            "today_gold_rate": rate_24k,
            "today_silver_rate": today_silver_rate,
            "total_customers": total_customers,
            "gold_records": gold_records,
            "silver_records": silver_records,
            "gold_silver_records": gold_silver_records,
            "unsecured_records": unsecured_records,
            "archived_records": archived_records,
        },
        "pagination": {
            "page": page,
            "page_size": page_size,
            "total_items": total_matched,
            "total_pages": total_pages,
            "has_more": page < total_pages,
        },
        "customers": hydrated_customers,
    }
