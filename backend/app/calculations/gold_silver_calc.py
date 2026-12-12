from datetime import date


def calculate_gold_silver_loan(
    today_rate_24k: float,
    today_silver_rate: float,
    buy_gold_rate: float,
    buy_silver_rate: float,
    gold_gross_weight: float,
    gold_stone_weight: float,
    gold_purity_percentage: float,
    silver_gross_weight: float,
    silver_stone_weight: float,
    silver_purity_percentage: float,
    security_percentage: float,
    monthly_interest_rate: float,
    pledge_date: date,
    actual_loan_amount: float,
    today_date: date = None,
    pledge_value: float = None,
    gold_pledge_value: float = None,
    silver_pledge_value: float = None,
):
    """Calculate combined Gold + Silver collateral valuations, loan limits, and day-wise interest."""
    if today_date is None:
        today_date = date.today()
    if pledge_date is None:
        pledge_date = today_date

    days_elapsed = max(0, (today_date - pledge_date).days)
    effective_days = max(15, days_elapsed)
    completed_years = days_elapsed // 365
    days_after_years = days_elapsed % 365
    completed_months = days_after_years // 30
    remaining_days = days_after_years % 30
    elapsed_months = round(effective_days / 30.0, 2)

    # Gold leg (rate per 10g)
    buy_gold_per_gram = float(buy_gold_rate or 0.0) / 10.0
    today_gold_per_gram = float(today_rate_24k or 0.0) / 10.0
    gold_net_weight = round(max(0.0, float(gold_gross_weight or 0.0) - float(gold_stone_weight or 0.0)), 3)
    pure_gold_weight = gold_net_weight * (float(gold_purity_percentage or 0.0) / 100.0)

    if gold_pledge_value is not None and float(gold_pledge_value) > 0:
        calc_pledge_gold = round(float(gold_pledge_value), 2)
    else:
        calc_pledge_gold = round(pure_gold_weight * buy_gold_per_gram, 2)
    current_gold_value = round(pure_gold_weight * today_gold_per_gram, 2)

    # Silver leg (rate per 1kg = 1000g)
    buy_silver_per_gram = float(buy_silver_rate or 0.0) / 1000.0
    today_silver_per_gram = float(today_silver_rate or 0.0) / 1000.0
    silver_net_weight = round(max(0.0, float(silver_gross_weight or 0.0) - float(silver_stone_weight or 0.0)), 3)
    pure_silver_weight = silver_net_weight * (float(silver_purity_percentage or 0.0) / 100.0)

    if silver_pledge_value is not None and float(silver_pledge_value) > 0:
        calc_pledge_silver = round(float(silver_pledge_value), 2)
    else:
        calc_pledge_silver = round(pure_silver_weight * buy_silver_per_gram, 2)
    current_silver_value = round(pure_silver_weight * today_silver_per_gram, 2)

    # Combined values
    if pledge_value is not None and float(pledge_value) > 0:
        pledge_combined_value = round(float(pledge_value), 2)
    else:
        pledge_combined_value = round(calc_pledge_gold + calc_pledge_silver, 2)

    current_combined_value = round(current_gold_value + current_silver_value, 2)
    security_amount = round(pledge_combined_value * (float(security_percentage or 0.0) / 100.0), 2)
    max_loan_amount = round(pledge_combined_value - security_amount, 2)
    loan_amount = actual_loan_amount if actual_loan_amount is not None else max_loan_amount

    # Day-wise Interest & Recoverable Amount
    monthly_interest = round(loan_amount * (float(monthly_interest_rate or 0.0) / 100.0), 2)
    daily_interest = round((loan_amount * (float(monthly_interest_rate or 0.0) / 100.0)) / 30.0, 2)
    total_accumulated_interest = round(
        loan_amount * (float(monthly_interest_rate or 0.0) / 100.0) * (effective_days / 30.0),
        2,
    )
    recoverable_amount = round(loan_amount + total_accumulated_interest, 2)

    difference = round(current_combined_value - recoverable_amount, 2)
    margin_10_percent = round(current_combined_value * 0.90, 2)
    if recoverable_amount > current_combined_value:
        status = "HIGH RISK"
    elif recoverable_amount >= margin_10_percent:
        status = "WARNING"
    else:
        status = "SAFE"

    risk_percentage = (
        round((recoverable_amount / current_combined_value) * 100.0, 2)
        if current_combined_value > 0
        else 0.0
    )

    return {
        "gold_price_per_gram": today_gold_per_gram,
        "silver_price_per_gram": today_silver_per_gram,
        "gold_net_weight": gold_net_weight,
        "silver_net_weight": silver_net_weight,
        "net_weight": round(gold_net_weight + silver_net_weight, 3),
        "pure_gold_weight": round(pure_gold_weight, 4),
        "pure_silver_weight": round(pure_silver_weight, 4),
        "pledge_gold_value": calc_pledge_gold,
        "pledge_silver_value": calc_pledge_silver,
        "pledge_combined_value": pledge_combined_value,
        "current_gold_value": current_gold_value,
        "current_silver_value": current_silver_value,
        "current_combined_value": current_combined_value,
        "security_amount": security_amount,
        "max_loan_amount": max_loan_amount,
        "loan_amount": loan_amount,
        "days_elapsed": days_elapsed,
        "effective_days": effective_days,
        "completed_years": completed_years,
        "completed_months": completed_months,
        "remaining_days": remaining_days,
        "elapsed_months": elapsed_months,
        "daily_interest": daily_interest,
        "monthly_interest": monthly_interest,
        "total_interest": total_accumulated_interest,
        "recoverable_amount": recoverable_amount,
        "difference": difference,
        "risk_percentage": risk_percentage,
        "status": status,
    }
