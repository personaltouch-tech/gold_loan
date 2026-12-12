from datetime import date
from typing import Optional
from collections import defaultdict
from sqlalchemy.orm import Session, joinedload, selectinload
from sqlalchemy import or_, and_

from app.modules.customer import models
from app.modules.unsecured_loan.model import UnsecuredLoans, nested_kisht
from app.modules.auth.models import GoldRate
from app.calculations.gold_calc import calculate_gold_loan
from app.calculations.silver_calc import calculate_silver_loan
from app.calculations.gold_silver_calc import calculate_gold_silver_loan
from app.calculations.loan_calc import calculate_loan_interest
from app.modules.customer.controllers.loan_stack_controller import override_item_calculations_with_loan_stack

def actual_gold_value_calculation(gross_weight: float, stone_weight: float, purity_percentage: float, current_matel_value: float):
    product_weight = gross_weight - stone_weight
    gram_value = ((current_matel_value * purity_percentage) / 100) / 10
    net_value = product_weight * gram_value
    return net_value


def actual_silver_value_calculation(gross_weight: float, stone_weight: float, purity_percentage: float, current_matel_value: float):
    product_weight = gross_weight - stone_weight
    gram_value = ((current_matel_value * purity_percentage) / 100) / 1000
    net_value = product_weight * gram_value
    return net_value


def _build_risk_loan_breakdown(item, loans: list, today_date: date):
    """Build per-account loan breakdown (Parent + Child kists) for risk detail view."""
    active_loans = [ln for ln in (loans or []) if getattr(ln, "is_active", True) is not False]
    if not active_loans:
        principal = float(item.actual_loan_amount or 0.0)
        calc = calculate_loan_interest(
            outstanding_principal=principal,
            interest_rate=item.monthly_interest_rate or 2.0,
            start_date=item.pledge_date or today_date,
            today_date=today_date,
        )
        return [{
            "id": None,
            "loan_type": "PARENT",
            "sequence_no": 0,
            "principal_amount": round(principal, 2),
            "outstanding_principal": round(principal, 2),
            "interest_rate": float(item.monthly_interest_rate or 2.0),
            "start_date": str(item.pledge_date) if item.pledge_date else None,
            "status": "OPEN" if principal > 0 else "CLOSED",
            "days_elapsed": calc.get("days_elapsed", 0),
            "effective_days": calc.get("effective_days", 15),
            "completed_years": calc.get("completed_years", 0),
            "completed_months": calc.get("completed_months", 0),
            "remaining_days": calc.get("remaining_days", 0),
            "elapsed_months": calc.get("elapsed_months", 0),
            "accrued_interest": round(calc.get("total_interest", 0.0), 2),
            "recoverable_amount": round(calc.get("recoverable_amount", 0.0), 2),
        }]

    breakdown = []
    for ln in active_loans:
        outstanding = float(ln.outstanding_principal or 0.0)
        has_payments = (outstanding < float(ln.principal_amount or 0.0)) or bool(ln.payments)
        if ln.status == "OPEN" and outstanding > 0:
            calc = calculate_loan_interest(
                outstanding_principal=outstanding,
                interest_rate=ln.interest_rate,
                start_date=ln.start_date or item.pledge_date or today_date,
                today_date=today_date,
                is_initial_period=not has_payments,
            )
            accrued = calc.get("total_interest", 0.0)
            rec = calc.get("recoverable_amount", outstanding)
        else:
            calc = {}
            accrued = 0.0
            rec = 0.0

        breakdown.append({
            "id": ln.id,
            "loan_type": ln.loan_type,
            "sequence_no": ln.sequence_no,
            "principal_amount": round(float(ln.principal_amount or 0.0), 2),
            "outstanding_principal": round(outstanding, 2),
            "interest_rate": float(ln.interest_rate or 0.0),
            "start_date": str(ln.start_date) if ln.start_date else None,
            "status": ln.status,
            "days_elapsed": calc.get("days_elapsed", 0),
            "effective_days": calc.get("effective_days", 0),
            "completed_years": calc.get("completed_years", 0),
            "completed_months": calc.get("completed_months", 0),
            "remaining_days": calc.get("remaining_days", 0),
            "elapsed_months": calc.get("elapsed_months", 0),
            "accrued_interest": round(accrued, 2),
            "recoverable_amount": round(rec, 2),
        })
    return breakdown


def _evaluate_risk_items(
    db: Session,
    items: list,
    asset_type: str,
    today_rate: float,
    today_date: date,
    loans_by_item: dict,
    today_silver_rate: float = None,
):
    """Evaluate active gold, silver, or gold_silver items against market value using loan-stack totals."""
    is_gold = asset_type == "gold"
    is_gs = asset_type == "gold_silver"
    risky_items = []

    for r in items:
        item_loans = loans_by_item.get((r.id, asset_type), [])
        if is_gold:
            calc = calculate_gold_loan(
                today_rate_24k=today_rate,
                buy_gold_rate=r.buy_gold_rate,
                gross_weight=r.gross_weight,
                stone_weight=r.stone_weight or 0.0,
                purity_percentage=r.purity_percentage,
                security_percentage=r.security_percentage if r.security_percentage is not None else 20.0,
                monthly_interest_rate=r.monthly_interest_rate or 2.0,
                pledge_date=r.pledge_date,
                actual_loan_amount=r.actual_loan_amount,
                today_date=today_date,
                pledge_value=getattr(r, "pledge_value", None),
            )
            value_key = "current_gold_value"
            pledge_key = "pledge_gold_value"
            pure_wt_val = calc.get("pure_gold_weight", 0.0)
            gross_wt_val = r.gross_weight
            stone_wt_val = r.stone_weight or 0.0
            purity_val = r.purity_percentage
        elif is_gs:
            eff_silver = today_silver_rate if today_silver_rate is not None else 233000.0
            calc = calculate_gold_silver_loan(
                today_rate_24k=today_rate,
                today_silver_rate=eff_silver,
                buy_gold_rate=getattr(r, "buy_gold_rate", None) or today_rate,
                buy_silver_rate=getattr(r, "buy_silver_rate", None) or eff_silver,
                gold_gross_weight=r.gold_gross_weight,
                gold_stone_weight=r.gold_stone_weight or 0.0,
                gold_purity_percentage=r.gold_purity_percentage,
                silver_gross_weight=r.silver_gross_weight,
                silver_stone_weight=r.silver_stone_weight or 0.0,
                silver_purity_percentage=r.silver_purity_percentage,
                security_percentage=r.security_percentage if r.security_percentage is not None else 20.0,
                monthly_interest_rate=r.monthly_interest_rate or 2.0,
                pledge_date=r.pledge_date,
                actual_loan_amount=r.actual_loan_amount,
                today_date=today_date,
                pledge_value=getattr(r, "pledge_value", None),
                gold_pledge_value=getattr(r, "gold_pledge_value", None),
                silver_pledge_value=getattr(r, "silver_pledge_value", None),
            )
            value_key = "current_combined_value"
            pledge_key = "pledge_combined_value"
            pure_wt_val = round(calc.get("pure_gold_weight", 0.0) + calc.get("pure_silver_weight", 0.0), 4)
            gross_wt_val = round((r.gold_gross_weight or 0.0) + (r.silver_gross_weight or 0.0), 3)
            stone_wt_val = round((r.gold_stone_weight or 0.0) + (r.silver_stone_weight or 0.0), 3)
            purity_val = r.gold_purity_percentage
        else:
            buy_silver_rate = getattr(r, "buy_silver_rate", None) or today_rate
            calc = calculate_silver_loan(
                today_silver_rate=today_rate,
                buy_silver_rate=buy_silver_rate,
                gross_weight=r.gross_weight,
                stone_weight=r.stone_weight or 0.0,
                purity_percentage=r.purity_percentage,
                security_percentage=r.security_percentage if r.security_percentage is not None else 20.0,
                monthly_interest_rate=r.monthly_interest_rate or 2.0,
                pledge_date=r.pledge_date,
                actual_loan_amount=r.actual_loan_amount,
                today_date=today_date,
                pledge_value=getattr(r, "pledge_value", None),
            )
            value_key = "current_silver_value"
            pledge_key = "pledge_silver_value"
            pure_wt_val = calc.get("pure_silver_weight", 0.0)
            gross_wt_val = r.gross_weight
            stone_wt_val = r.stone_weight or 0.0
            purity_val = r.purity_percentage

        calc = override_item_calculations_with_loan_stack(
            db, r.id, asset_type, calc, today_date, preloaded_loans=item_loans
        )

        # Paid/settled loans carry no risk exposure
        active_principal = float(calc.get("loan_amount", 0.0) or 0.0)
        if calc.get("status") == "CLOSED" or active_principal <= 0:
            continue

        current_value = float(calc.get(value_key, 0.0) or 0.0)
        recoverable_amount = float(calc.get("recoverable_amount", 0.0) or 0.0)

        # Risk condition matches WARNING (>= 90% of current value) and HIGH RISK (> 100%)
        if recoverable_amount < (current_value * 0.90):
            continue

        cust = r.customer
        lck = getattr(r, "locker", None)
        risk_percentage = round((recoverable_amount / current_value) * 100.0, 2) if current_value > 0 else 0.0
        risk_level = "HIGH RISK" if recoverable_amount > current_value else "WARNING"

        row = {
            "id": r.id,
            "asset_type": asset_type,
            "customer_id": r.customer_id,
            "customer_name": cust.name if cust else "N/A",
            "customer_mobile": cust.mobile if cust else "N/A",
            "customer_address": cust.address if cust else "N/A",
            "item_name": r.item_name,
            "gross_weight": gross_wt_val,
            "stone_weight": stone_wt_val,
            "net_weight": calc.get("net_weight", round(max(0.0, (gross_wt_val or 0.0) - (stone_wt_val or 0.0)), 3)),
            "pure_weight": pure_wt_val,
            "purity_percentage": purity_val,
            "security_percentage": r.security_percentage,
            "monthly_interest_rate": r.monthly_interest_rate,
            "pledge_date": str(r.pledge_date) if r.pledge_date else None,
            "months": r.months,
            "actual_loan_amount": round(active_principal, 2),
            "original_loan_amount": round(float(r.actual_loan_amount or 0.0), 2),
            "locker_id": r.locker_id,
            "locker_name": lck.name if lck else None,
            "pledge_value": round(float(calc.get(pledge_key, 0.0) or 0.0), 2),
            "current_value": round(current_value, 2),
            "recoverable_amount": round(recoverable_amount, 2),
            "total_interest": round(float(calc.get("total_interest", 0.0) or 0.0), 2),
            "monthly_interest": round(float(calc.get("monthly_interest", 0.0) or 0.0), 2),
            "daily_interest": round(float(calc.get("daily_interest", 0.0) or 0.0), 2),
            "days_elapsed": calc.get("days_elapsed", 0),
            "effective_days": calc.get("effective_days", 15),
            "completed_years": calc.get("completed_years", 0),
            "completed_months": calc.get("completed_months", 0),
            "remaining_days": calc.get("remaining_days", 0),
            "risk_delta": round(recoverable_amount - current_value, 2),
            "risk_percentage": risk_percentage,
            "risk_level": risk_level,
            "is_privet": bool(getattr(r, "is_privet", False)),
            "loans": _build_risk_loan_breakdown(r, item_loans, today_date),
        }
        if is_gold:
            row["buy_gold_rate"] = r.buy_gold_rate
            row["today_gold_rate"] = today_rate
        elif is_gs:
            row.update({
                "gold_item_name": r.gold_item_name,
                "gold_gross_weight": r.gold_gross_weight,
                "gold_stone_weight": r.gold_stone_weight or 0.0,
                "gold_net_weight": calc.get("gold_net_weight", 0.0),
                "gold_purity_percentage": r.gold_purity_percentage,
                "pure_gold_weight": calc.get("pure_gold_weight", 0.0),
                "pledge_gold_value": calc.get("pledge_gold_value", 0.0),
                "current_gold_value": calc.get("current_gold_value", 0.0),
                "buy_gold_rate": r.buy_gold_rate,
                "today_gold_rate": today_rate,
                "silver_item_name": r.silver_item_name,
                "silver_gross_weight": r.silver_gross_weight,
                "silver_stone_weight": r.silver_stone_weight or 0.0,
                "silver_net_weight": calc.get("silver_net_weight", 0.0),
                "silver_purity_percentage": r.silver_purity_percentage,
                "pure_silver_weight": calc.get("pure_silver_weight", 0.0),
                "pledge_silver_value": calc.get("pledge_silver_value", 0.0),
                "current_silver_value": calc.get("current_silver_value", 0.0),
                "buy_silver_rate": r.buy_silver_rate,
                "today_silver_rate": today_silver_rate if today_silver_rate is not None else 233000.0,
            })
        else:
            row["buy_silver_rate"] = r.buy_silver_rate
            row["today_silver_rate"] = today_rate

        risky_items.append(row)

    return risky_items


def calculate_risk(db: Session, today_date: date | None = None):
    if today_date is None:
        today_date = date.today()

    rate_record = db.query(GoldRate).filter(GoldRate.date == today_date).first()
    if not rate_record:
        rate_record = db.query(GoldRate).order_by(GoldRate.date.desc()).first()

    today_gold_value = rate_record.rate_24k if (rate_record and rate_record.rate_24k and rate_record.rate_24k > 0) else 145000.0
    today_silver_value = rate_record.rate_silver if (rate_record and rate_record.rate_silver and rate_record.rate_silver > 0) else 233000.0

    # Evaluate all active items (never pre-filter by buy_rate >= today_rate,
    # because accrued interest / child loans can push older low-rate pledges into risk)
    active_gold_items = db.query(models.GoldItem).options(
        joinedload(models.GoldItem.customer),
        joinedload(models.GoldItem.locker),
    ).filter(
        models.GoldItem.is_active == True
    ).all()

    active_silver_items = db.query(models.SilverItem).options(
        joinedload(models.SilverItem.customer),
        joinedload(models.SilverItem.locker),
    ).filter(
        models.SilverItem.is_active == True
    ).all()

    active_gs_items = db.query(models.GoldSilverItem).options(
        joinedload(models.GoldSilverItem.customer),
        joinedload(models.GoldSilverItem.locker),
    ).filter(
        models.GoldSilverItem.is_active == True
    ).all()

    # Prefetch loan stack & payments in bulk chunks for accurate debt totals
    loans_by_item = defaultdict(list)
    CHUNK_SIZE = 1000
    gold_ids = [g.id for g in active_gold_items]
    silver_ids = [s.id for s in active_silver_items]
    gs_ids = [gs.id for gs in active_gs_items]

    for item_type, ids in (("gold", gold_ids), ("silver", silver_ids), ("gold_silver", gs_ids)):
        for i in range(0, len(ids), CHUNK_SIZE):
            chunk = ids[i:i + CHUNK_SIZE]
            if chunk:
                loans = db.query(models.LoanAccount).options(
                    selectinload(models.LoanAccount.payments)
                ).filter(
                    models.LoanAccount.item_type == item_type,
                    models.LoanAccount.item_id.in_(chunk),
                ).all()
                for ln in loans:
                    if getattr(ln, "is_active", True) is not False:
                        loans_by_item[(ln.item_id, item_type)].append(ln)

    original_risky_gold_item = _evaluate_risk_items(
        db, active_gold_items, "gold", today_gold_value, today_date, loans_by_item
    )
    original_risky_silver_item = _evaluate_risk_items(
        db, active_silver_items, "silver", today_silver_value, today_date, loans_by_item
    )
    original_risky_gold_silver_item = _evaluate_risk_items(
        db,
        active_gs_items,
        "gold_silver",
        today_gold_value,
        today_date,
        loans_by_item,
        today_silver_rate=today_silver_value,
    )

    return {
        "original_risky_gold_item": original_risky_gold_item,
        "original_risky_silver_item": original_risky_silver_item,
        "original_risky_gold_silver_item": original_risky_gold_silver_item,
    }


def fetch_analytics_history(
    db: Session,
    today_date: Optional[date] = None,
    year: Optional[int] = None
):
    if today_date is None:
        today_date = date.today()

    today_rate_record = db.query(GoldRate).filter(GoldRate.date == today_date).first()
    if not today_rate_record:
        today_rate_record = db.query(GoldRate).order_by(GoldRate.date.desc()).first()

    rate_24k = today_rate_record.rate_24k if today_rate_record else 145000.0
    today_silver_rate = (
        today_rate_record.rate_silver
        if (today_rate_record and today_rate_record.rate_silver is not None)
        else 233000.0
    )

    # 1. Fetch ALL non-privet active gold and silver items with customer eagerly loaded (in 2 bulk queries)
    gold_items = db.query(models.GoldItem).options(
        joinedload(models.GoldItem.customer)
    ).filter(
        models.GoldItem.is_privet == False,
        models.GoldItem.is_active == True
    ).all()
    
    silver_items = db.query(models.SilverItem).options(
        joinedload(models.SilverItem.customer)
    ).filter(
        models.SilverItem.is_privet == False,
        models.SilverItem.is_active == True
    ).all()

    gs_items = db.query(models.GoldSilverItem).options(
        joinedload(models.GoldSilverItem.customer)
    ).filter(
        models.GoldSilverItem.is_privet == False,
        models.GoldSilverItem.is_active == True
    ).all()

    # 2. Bulk fetch all loan accounts in chunks
    all_gold_ids = [g.id for g in gold_items]
    all_silver_ids = [s.id for s in silver_items]
    all_gs_ids = [gs.id for gs in gs_items]

    loans_by_item = defaultdict(list)
    all_loan_ids = []
    CHUNK_SIZE = 1000

    for item_type, ids in (("gold", all_gold_ids), ("silver", all_silver_ids), ("gold_silver", all_gs_ids)):
        for i in range(0, len(ids), CHUNK_SIZE):
            chunk = ids[i:i + CHUNK_SIZE]
            if chunk:
                chunk_loans = db.query(models.LoanAccount).filter(
                    models.LoanAccount.item_type == item_type,
                    models.LoanAccount.item_id.in_(chunk)
                ).all()
                for loan in chunk_loans:
                    if getattr(loan, "is_active", True) is False:
                        continue
                    loans_by_item[(loan.item_id, item_type)].append(loan)
                    all_loan_ids.append(loan.id)

    # 3. Bulk fetch all loan payments in chunks
    payments_by_loan = defaultdict(list)
    for i in range(0, len(all_loan_ids), CHUNK_SIZE):
        chunk = all_loan_ids[i:i + CHUNK_SIZE]
        if chunk:
            chunk_payments = db.query(models.LoanPayment).filter(
                models.LoanPayment.loan_id.in_(chunk)
            ).all()
            for payment in chunk_payments:
                payments_by_loan[payment.loan_id].append(payment)

    gold_months = {}
    silver_months = {}
    gold_silver_months = {}
    combined_months = {}
    available_years_set = set()

    def process_item(item, asset_type):
        nonlocal gold_months, silver_months, gold_silver_months, combined_months, available_years_set

        is_gold = asset_type == "gold"
        is_gs = asset_type == "gold_silver"

        # Collateral valuation calculation
        if is_gold:
            calc = calculate_gold_loan(
                today_rate_24k=rate_24k,
                buy_gold_rate=item.buy_gold_rate,
                gross_weight=item.gross_weight,
                stone_weight=item.stone_weight,
                purity_percentage=item.purity_percentage,
                security_percentage=item.security_percentage,
                monthly_interest_rate=item.monthly_interest_rate,
                pledge_date=item.pledge_date,
                actual_loan_amount=item.actual_loan_amount,
                today_date=today_date,
                pledge_value=getattr(item, "pledge_value", None)
            )
            market_val = float(calc.get("current_gold_value", 0.0))
            pledge_val = float(calc.get("pledge_gold_value", 0.0))
            pure_wt = float(calc.get("pure_gold_weight", 0.0))
            gross_wt = float(item.gross_weight or 0.0)
        elif is_gs:
            calc = calculate_gold_silver_loan(
                today_rate_24k=rate_24k,
                today_silver_rate=today_silver_rate,
                buy_gold_rate=getattr(item, "buy_gold_rate", rate_24k),
                buy_silver_rate=getattr(item, "buy_silver_rate", today_silver_rate),
                gold_gross_weight=item.gold_gross_weight,
                gold_stone_weight=item.gold_stone_weight or 0.0,
                gold_purity_percentage=item.gold_purity_percentage,
                silver_gross_weight=item.silver_gross_weight,
                silver_stone_weight=item.silver_stone_weight or 0.0,
                silver_purity_percentage=item.silver_purity_percentage,
                security_percentage=item.security_percentage,
                monthly_interest_rate=item.monthly_interest_rate,
                pledge_date=item.pledge_date,
                actual_loan_amount=item.actual_loan_amount,
                today_date=today_date,
                pledge_value=getattr(item, "pledge_value", None),
                gold_pledge_value=getattr(item, "gold_pledge_value", None),
                silver_pledge_value=getattr(item, "silver_pledge_value", None),
            )
            market_val = float(calc.get("current_combined_value", 0.0))
            pledge_val = float(calc.get("pledge_combined_value", 0.0))
            pure_wt = round(float(calc.get("pure_gold_weight", 0.0)) + float(calc.get("pure_silver_weight", 0.0)), 4)
            gross_wt = float((item.gold_gross_weight or 0.0) + (item.silver_gross_weight or 0.0))
        else:
            buy_rate = getattr(item, "buy_silver_rate", 233000.0)
            calc = calculate_silver_loan(
                today_silver_rate=today_silver_rate,
                buy_silver_rate=buy_rate,
                gross_weight=item.gross_weight,
                stone_weight=item.stone_weight,
                purity_percentage=item.purity_percentage,
                security_percentage=item.security_percentage,
                monthly_interest_rate=item.monthly_interest_rate,
                pledge_date=item.pledge_date,
                actual_loan_amount=item.actual_loan_amount,
                today_date=today_date,
                pledge_value=getattr(item, "pledge_value", None)
            )
            market_val = float(calc.get("current_silver_value", 0.0))
            pledge_val = float(calc.get("pledge_silver_value", 0.0))
            pure_wt = float(calc.get("pure_silver_weight", 0.0))
            gross_wt = float(item.gross_weight or 0.0)

        # Get loan stack accounts from RAM dictionary (0 database queries!)
        loans = loans_by_item.get((item.id, asset_type), [])

        cust = item.customer
        cust_name = cust.name if cust else "Unknown"
        cust_mobile = cust.mobile if cust else ""

        # If no loan accounts exist yet, fallback to virtual loan from item
        if not loans:
            disbursed_principal = float(item.actual_loan_amount or 0.0)
            outstanding_principal = disbursed_principal if item.is_active else 0.0
            interest_paid = 0.0
            
            if outstanding_principal > 0:
                interest_data = calculate_loan_interest(
                    outstanding_principal=outstanding_principal,
                    interest_rate=item.monthly_interest_rate or 2.0,
                    start_date=item.pledge_date or date.today(),
                    today_date=today_date
                )
                accrued_interest = interest_data["total_interest"]
                loan_status = "OPEN"
            else:
                accrued_interest = 0.0
                loan_status = "CLOSED"

            total_interest = round(interest_paid + accrued_interest, 2)
            recoverable = round(outstanding_principal + accrued_interest, 2)
            
            p_date = item.pledge_date or date.today()
            loan_records = [{
                "loan_id": None,
                "loan_type": "PARENT",
                "start_date": p_date,
                "principal_amount": disbursed_principal,
                "outstanding_principal": outstanding_principal,
                "interest_paid": interest_paid,
                "accrued_interest": accrued_interest,
                "total_interest": total_interest,
                "status": loan_status,
                "recoverable": recoverable
            }]
        else:
            loan_records = []
            for l in loans:
                p_amount = float(l.principal_amount or 0.0)
                o_amount = float(l.outstanding_principal or 0.0)
                l_start_date = l.start_date or item.pledge_date or date.today()
                
                # Fetch all payments for this loan from RAM dictionary (0 database queries!)
                payments = payments_by_loan.get(l.id, [])
                interest_paid = sum(float(p.interest_paid or 0.0) for p in payments)
                
                if l.status == "OPEN" and o_amount > 0:
                    interest_data = calculate_loan_interest(
                        outstanding_principal=o_amount,
                        interest_rate=l.interest_rate,
                        start_date=l_start_date,
                        today_date=today_date
                    )
                    accrued_interest = interest_data["total_interest"]
                    loan_status = "OPEN"
                else:
                    accrued_interest = 0.0
                    loan_status = "CLOSED"

                total_interest = round(interest_paid + accrued_interest, 2)
                recoverable = round(o_amount + accrued_interest, 2)

                loan_records.append({
                    "loan_id": l.id,
                    "loan_type": l.loan_type,
                    "start_date": l_start_date,
                    "principal_amount": p_amount,
                    "outstanding_principal": o_amount,
                    "interest_paid": interest_paid,
                    "accrued_interest": accrued_interest,
                    "total_interest": total_interest,
                    "status": loan_status,
                    "recoverable": recoverable
                })

        # Add records into month buckets
        for lr in loan_records:
            d = lr["start_date"]
            if not isinstance(d, date):
                try:
                    d = date.fromisoformat(str(d))
                except Exception:
                    d = date.today()
            
            y = d.year
            m = d.month
            available_years_set.add(y)

            # Check year filter if specific year is requested
            if year and year != 0 and y != year:
                continue

            year_month_key = f"{y:04d}-{m:02d}"
            short_label = d.strftime("%b %Y")
            full_label = d.strftime("%B %Y")

            target_maps = (
                [gold_months, combined_months]
                if is_gold
                else ([gold_silver_months, combined_months] if is_gs else [silver_months, combined_months])
            )
            for target_map in target_maps:
                if year_month_key not in target_map:
                    target_map[year_month_key] = {
                        "key": year_month_key,
                        "year": y,
                        "month": m,
                        "shortLabel": short_label,
                        "fullLabel": full_label,
                        "loanAmountDisbursed": 0.0,
                        "outstandingDebt": 0.0,
                        "totalInterestProfit": 0.0,
                        "totalInterestPaid": 0.0,
                        "totalInterestAccrued": 0.0,
                        "marketCollateralValue": 0.0,
                        "pledgeCollateralValue": 0.0,
                        "pureWeight": 0.0,
                        "grossWeight": 0.0,
                        "totalLoansCount": 0,
                        "activeLoansCount": 0,
                        "settledLoansCount": 0,
                        "interestLoss": 0.0,
                        "itemsList": []
                    }
                
                mb = target_map[year_month_key]
                mb["loanAmountDisbursed"] = round(mb["loanAmountDisbursed"] + lr["principal_amount"], 2)
                mb["outstandingDebt"] = round(mb["outstandingDebt"] + lr["outstanding_principal"], 2)
                mb["totalInterestProfit"] = round(mb["totalInterestProfit"] + lr["total_interest"], 2)
                mb["totalInterestPaid"] = round(mb["totalInterestPaid"] + lr["interest_paid"], 2)
                mb["totalInterestAccrued"] = round(mb["totalInterestAccrued"] + lr["accrued_interest"], 2)
                
                if lr["loan_type"] == "PARENT":
                    mb["marketCollateralValue"] = round(mb["marketCollateralValue"] + market_val, 2)
                    mb["pledgeCollateralValue"] = round(mb["pledgeCollateralValue"] + pledge_val, 2)
                    mb["pureWeight"] = round(mb["pureWeight"] + pure_wt, 2)
                    mb["grossWeight"] = round(mb["grossWeight"] + gross_wt, 2)

                mb["totalLoansCount"] += 1
                if lr["status"] == "OPEN":
                    mb["activeLoansCount"] += 1
                else:
                    mb["settledLoansCount"] += 1

                # Risk / loss calculation if debt exceeds collateral
                diff = market_val - lr["recoverable"]
                if lr["status"] == "OPEN" and diff < 0:
                    mb["interestLoss"] = round(mb["interestLoss"] + abs(diff), 2)

                mb["itemsList"].append({
                    "itemId": item.id,
                    "itemName": item.item_name,
                    "assetType": asset_type,
                    "customerName": cust_name,
                    "customerMobile": cust_mobile,
                    "principalAmount": lr["principal_amount"],
                    "outstandingPrincipal": lr["outstanding_principal"],
                    "totalInterest": lr["total_interest"],
                    "status": lr["status"],
                    "pledgeDate": str(d)
                })

    for g in gold_items:
        process_item(g, "gold")

    for s in silver_items:
        process_item(s, "silver")

    for gs in gs_items:
        process_item(gs, "gold_silver")

    def build_dataset(month_map):
        sorted_months = sorted(month_map.values(), key=lambda x: x["key"])
        
        tot_disbursed = sum(m["loanAmountDisbursed"] for m in sorted_months)
        tot_debt = sum(m["outstandingDebt"] for m in sorted_months)
        tot_profit = sum(m["totalInterestProfit"] for m in sorted_months)
        tot_paid = sum(m["totalInterestPaid"] for m in sorted_months)
        tot_accrued = sum(m["totalInterestAccrued"] for m in sorted_months)
        tot_collateral = sum(m["marketCollateralValue"] for m in sorted_months)
        tot_pure_wt = sum(m["pureWeight"] for m in sorted_months)
        tot_gross_wt = sum(m["grossWeight"] for m in sorted_months)
        tot_count = sum(m["totalLoansCount"] for m in sorted_months)
        tot_active = sum(m["activeLoansCount"] for m in sorted_months)
        tot_settled = sum(m["settledLoansCount"] for m in sorted_months)
        tot_loss = sum(m["interestLoss"] for m in sorted_months)

        return {
            "overallTotals": {
                "totalLoanGiven": round(tot_disbursed, 2),
                "totalOutstandingDebt": round(tot_debt, 2),
                "totalInterestProfit": round(tot_profit, 2),
                "totalInterestPaid": round(tot_paid, 2),
                "totalInterestAccrued": round(tot_accrued, 2),
                "totalCollateralValue": round(tot_collateral, 2),
                "totalPureWeight": round(tot_pure_wt, 2),
                "totalGrossWeight": round(tot_gross_wt, 2),
                "totalLoansCount": tot_count,
                "activeLoansCount": tot_active,
                "settledLoansCount": tot_settled,
                "totalInterestLoss": round(tot_loss, 2)
            },
            "monthlyData": sorted_months
        }

    available_years = sorted(list(available_years_set), reverse=True)
    if not available_years:
        available_years = [date.today().year]

    return {
        "today_gold_rate": rate_24k,
        "today_silver_rate": today_silver_rate,
        "selected_year": year,
        "available_years": available_years,
        "gold": build_dataset(gold_months),
        "silver": build_dataset(silver_months),
        "gold_silver": build_dataset(gold_silver_months),
        "combined": build_dataset(combined_months)
    }
