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
from app.calculations.loan_calc import calculate_loan_interest  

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


def calculate_risk(db: Session, today_date: date | None = None):
    if today_date is None:
        today_date = date.today()
        
    rate_record = db.query(GoldRate).filter(GoldRate.date == today_date).first()

    if not rate_record:
        rate_record = db.query(GoldRate).order_by(GoldRate.date.desc()).first()
        
    today_gold_value = rate_record.rate_24k if rate_record and rate_record.rate_24k else 145000.0
    today_silver_value = rate_record.rate_silver if rate_record and rate_record.rate_silver else 233000.0
    
    risky_gold_item = db.query(models.GoldItem).options(
        joinedload(models.GoldItem.customer)
    ).filter(
        models.GoldItem.buy_gold_rate >= today_gold_value, models.GoldItem.is_active == True
    ).all()
    
    risky_silver_item = db.query(models.SilverItem).options(
        joinedload(models.SilverItem.customer)
    ).filter(
        models.SilverItem.buy_silver_rate >= today_silver_value, models.SilverItem.is_active == True
    ).all()
    
    risky_unsecured_item = db.query(UnsecuredLoans).filter(
        UnsecuredLoans.is_active == True
    ).all()
    for r in risky_unsecured_item:
        total_months = (today_date.year - r.pledge_date.year) * 12 + (today_date.month - r.pledge_date.month)
        if total_months == 0:
            total_months = 1
        interest_value = r.loan_amount * (r.monthly_interest_rate / 100)
        if total_months > 1 and interest_value >= 0:
            pass
    original_risky_gold_item = []
    original_risky_silver_item = []
    
    for r in risky_gold_item:
        calc_amount = actual_gold_value_calculation(r.gross_weight, r.stone_weight, r.purity_percentage, today_gold_value)
        calc = calculate_loan_interest(r.actual_loan_amount, r.monthly_interest_rate, r.pledge_date, today_date=today_date)
        
        if (calc["recoverable_amount"] + (calc["recoverable_amount"] * 0.1)) >= calc_amount:
            cust = r.customer

            original_risky_gold_item.append({
                "id": r.id,
                "customer_id": r.customer_id,
                "customer_name": cust.name if cust else "N/A",
                "customer_mobile": cust.mobile if cust else "N/A",
                "customer_address": cust.address if cust else "N/A",
                "item_name": r.item_name,
                "gross_weight": r.gross_weight,
                "stone_weight": r.stone_weight,
                "purity_percentage": r.purity_percentage,
                "security_percentage": r.security_percentage,
                "monthly_interest_rate": r.monthly_interest_rate,
                "pledge_date": str(r.pledge_date) if r.pledge_date else None,
                "months": r.months,
                "actual_loan_amount": r.actual_loan_amount,
                "locker_id": r.locker_id,
                "buy_gold_rate": r.buy_gold_rate,
                "today_gold_rate": today_gold_value,
                "current_value": round(calc_amount, 2),
                "recoverable_amount": round(calc["recoverable_amount"], 2),
                "risk_delta": round(calc["recoverable_amount"] - calc_amount, 2),
                "is_privet": r.is_privet
            })
            
    for r in risky_silver_item:
        calc_amount = actual_silver_value_calculation(r.gross_weight, r.stone_weight, r.purity_percentage, today_silver_value)
        calc = calculate_loan_interest(r.actual_loan_amount, r.monthly_interest_rate, r.pledge_date, today_date=today_date)

        if (calc["recoverable_amount"] + (calc["recoverable_amount"] * 0.1)) >= calc_amount:
            cust = r.customer

            original_risky_silver_item.append({
                "id": r.id,
                "customer_id": r.customer_id,
                "customer_name": cust.name if cust else "N/A",
                "customer_mobile": cust.mobile if cust else "N/A",
                "customer_address": cust.address if cust else "N/A",
                "item_name": r.item_name,
                "gross_weight": r.gross_weight,
                "stone_weight": r.stone_weight,
                "purity_percentage": r.purity_percentage,
                "security_percentage": r.security_percentage,
                "monthly_interest_rate": r.monthly_interest_rate,
                "pledge_date": str(r.pledge_date) if r.pledge_date else None,
                "months": r.months,
                "actual_loan_amount": r.actual_loan_amount,
                "locker_id": r.locker_id,
                "buy_silver_rate": r.buy_silver_rate,
                "today_silver_rate": today_silver_value,
                "current_value": round(calc_amount, 2),
                "recoverable_amount": round(calc["recoverable_amount"], 2),
                "risk_delta": round(calc["recoverable_amount"] - calc_amount, 2),
                "is_privet": r.is_privet
            })
            
    return {
        "original_risky_gold_item": original_risky_gold_item,
        "original_risky_silver_item": original_risky_silver_item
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

    # 1. Fetch ALL non-privet gold and silver items with customer eagerly loaded (in 2 bulk queries)
    gold_items = db.query(models.GoldItem).options(
        joinedload(models.GoldItem.customer)
    ).filter(models.GoldItem.is_privet == False).all()
    
    silver_items = db.query(models.SilverItem).options(
        joinedload(models.SilverItem.customer)
    ).filter(models.SilverItem.is_privet == False).all()

    # 2. Bulk fetch all loan accounts in chunks
    all_gold_ids = [g.id for g in gold_items]
    all_silver_ids = [s.id for s in silver_items]
    
    loans_by_item = defaultdict(list)
    all_loan_ids = []
    CHUNK_SIZE = 1000

    for i in range(0, len(all_gold_ids), CHUNK_SIZE):
        chunk = all_gold_ids[i:i + CHUNK_SIZE]
        if chunk:
            chunk_loans = db.query(models.LoanAccount).filter(
                models.LoanAccount.item_type == "gold",
                models.LoanAccount.item_id.in_(chunk)
            ).all()
            for loan in chunk_loans:
                loans_by_item[(loan.item_id, "gold")].append(loan)
                all_loan_ids.append(loan.id)

    for i in range(0, len(all_silver_ids), CHUNK_SIZE):
        chunk = all_silver_ids[i:i + CHUNK_SIZE]
        if chunk:
            chunk_loans = db.query(models.LoanAccount).filter(
                models.LoanAccount.item_type == "silver",
                models.LoanAccount.item_id.in_(chunk)
            ).all()
            for loan in chunk_loans:
                loans_by_item[(loan.item_id, "silver")].append(loan)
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
    combined_months = {}
    available_years_set = set()

    def process_item(item, asset_type):
        nonlocal gold_months, silver_months, combined_months, available_years_set
        
        is_gold = asset_type == "gold"
        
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

            target_maps = [gold_months, combined_months] if is_gold else [silver_months, combined_months]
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
        "combined": build_dataset(combined_months)
    }
