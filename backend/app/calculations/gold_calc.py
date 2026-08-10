from datetime import date
import math

def calculate_gold_loan(
    today_rate_24k: float,
    gross_weight: float,
    stone_weight: float,
    purity_percentage: float,
    security_percentage: float,
    monthly_interest_rate: float,
    pledge_date: date,
    actual_loan_amount: float,
    today_date: date = None
):
    if today_date is None:
        today_date = date.today()

    # Safely fallback if pledge_date is missing in older database rows
    if pledge_date is None:
        pledge_date = today_date

    # Calculate days & dynamic months (Minimum 1 month charge on Day 1)
    days_elapsed = (today_date - pledge_date).days
    if days_elapsed <= 0:
        elapsed_months = 1
    else:
        elapsed_months = math.ceil(days_elapsed / 30.0)

    # Price Per Gram & Pure Gold Value
    price_per_gram = today_rate_24k / 10.0
    net_weight = max(0.0, gross_weight - stone_weight)
    pure_gold_weight = net_weight * (purity_percentage / 100.0)
    current_gold_value = round(pure_gold_weight * price_per_gram, 2)

    # Security Amount & Max Loan Suggestion
    security_amount = round(current_gold_value * (security_percentage / 100.0), 2)
    max_loan_amount = round(current_gold_value - security_amount, 2)
    loan_amount = actual_loan_amount if actual_loan_amount is not None else max_loan_amount

    # Dynamic Month-by-Month Interest Calculation
    monthly_interest = round(loan_amount * (monthly_interest_rate / 100.0), 2)
    total_accumulated_interest = round(monthly_interest * elapsed_months, 2)
    recoverable_amount = round(loan_amount + total_accumulated_interest, 2)

    # Risk Calculation
    difference = round(current_gold_value - recoverable_amount, 2)
    risk_percentage = round((difference / recoverable_amount) * 100.0, 2) if recoverable_amount > 0 else 0.0

    if difference >= 0:
        status = "SAFE"
    elif abs(difference) <= (0.10 * recoverable_amount):
        status = "WARNING"
    else:
        status = "HIGH RISK"

    return {
        "price_per_gram": price_per_gram,
        "net_weight": net_weight,
        "pure_gold_weight": pure_gold_weight,
        "current_gold_value": current_gold_value,
        "security_amount": security_amount,
        "max_loan_amount": max_loan_amount,
        "loan_amount": loan_amount,
        "elapsed_months": elapsed_months,
        "days_elapsed": max(0, days_elapsed),
        "monthly_interest": monthly_interest,
        "total_interest": total_accumulated_interest,
        "recoverable_amount": recoverable_amount,
        "difference": difference,
        "risk_percentage": risk_percentage,
        "status": status
    }