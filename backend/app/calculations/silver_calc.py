from datetime import date
import math

def calculate_silver_loan(
    today_silver_rate: float,
    buy_silver_rate: float,
    gross_weight: float,
    stone_weight: float,
    purity_percentage: float,
    security_percentage: float,
    monthly_interest_rate: float,
    pledge_date: date,
    actual_loan_amount: float,
    today_date: date = None,
    pledge_value: float = None
):
    if today_date is None:
        today_date = date.today()

    # Safely fallback if pledge_date is missing in older database rows
    if pledge_date is None:
        pledge_date = today_date

    # Calculate days elapsed, 15-day minimum effective days, and completed years/months breakdown
    days_elapsed = max(0, (today_date - pledge_date).days)
    effective_days = max(15, days_elapsed)
    completed_years = days_elapsed // 365
    days_after_years = days_elapsed % 365
    completed_months = days_after_years // 30
    remaining_days = days_after_years % 30
    elapsed_months = round(effective_days / 30.0, 2)

    # Price Per Gram & Pure silver Value (at purchase/pledge time)
    # buy_silver_rate is provided per 1kg (1000g), so 1g price = buy_silver_rate / 1000.0
    buy_price_per_gram = buy_silver_rate / 1000.0
    net_weight = round(max(0.0, gross_weight - stone_weight), 3)
    pure_silver_weight = net_weight * (purity_percentage / 100.0)
    if pledge_value is not None and float(pledge_value) > 0:
        pledge_silver_value = round(float(pledge_value), 2)
    else:
        pledge_silver_value = round(pure_silver_weight * buy_price_per_gram, 2)

    # Today's Price Per Gram & Today's silver Value (current market value)
    today_price_per_gram = today_silver_rate / 1000.0
    current_silver_value = round(pure_silver_weight * today_price_per_gram, 2)

    # Security Amount & Max Loan Suggestion (based on customer buy price/pledge silver value)
    security_amount = round(pledge_silver_value * (security_percentage / 100.0), 2)
    max_loan_amount = round(pledge_silver_value - security_amount, 2)
    loan_amount = actual_loan_amount if actual_loan_amount is not None else max_loan_amount

    # Day-wise Interest & Recoverable Amount (Min 15 days, then exact day-wise)
    monthly_interest = round(loan_amount * (monthly_interest_rate / 100.0), 2)
    daily_interest = round((loan_amount * (monthly_interest_rate / 100.0)) / 30.0, 2)
    total_accumulated_interest = round(loan_amount * (monthly_interest_rate / 100.0) * (effective_days / 30.0), 2)
    recoverable_amount = round(loan_amount + total_accumulated_interest, 2)

    # Difference between today's market value and total debt
    difference = round(current_silver_value - recoverable_amount, 2)

    # 10% Threshold Limit (90% of today's silver value)
    margin_10_percent = round(current_silver_value * 0.90, 2)

    # NEW ALERT LOGIC
    if recoverable_amount > current_silver_value:
        status = "HIGH RISK"      # Debt exceeded silver value
    elif recoverable_amount >= margin_10_percent:
        status = "WARNING"        # Debt is within 10% of silver value
    else:
        status = "SAFE"           # Debt is safely below 90% of silver value

    # Calculate LTV / Debt-to-silver ratio percentage based on current_silver_value
    risk_percentage = round((recoverable_amount / current_silver_value) * 100.0, 2) if current_silver_value > 0 else 0.0

    return {
        "price_per_gram": today_price_per_gram,
        "buy_price_per_gram": buy_price_per_gram,
        "net_weight": net_weight,
        "pure_silver_weight": round(pure_silver_weight, 4),
        "pledge_silver_value": pledge_silver_value,
        "current_silver_value": current_silver_value,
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
        "status": status
    }
