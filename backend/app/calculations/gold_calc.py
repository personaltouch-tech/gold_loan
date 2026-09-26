from datetime import date
import math

def calculate_gold_loan(
    today_rate_24k: float,
    buy_gold_rate: float,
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

# Calculate days & calendar months (Handles 28, 29, 30, and 31-day months)
    days_elapsed = max(0, (today_date - pledge_date).days)
    
    if today_date <= pledge_date:
        elapsed_months = 1
    else:
        # Calculate raw calendar month difference
        months_diff = (today_date.year - pledge_date.year) * 12 + (today_date.month - pledge_date.month)
        
        # If today's day of the month has passed the pledge day, enter the next month cycle
        if today_date.day > pledge_date.day:
            months_diff += 1
            
        elapsed_months = max(1, months_diff)

    # Price Per Gram & Pure Gold Value (at purchase/pledge time)
    buy_price_per_gram = buy_gold_rate / 10.0
    net_weight = round(max(0.0, gross_weight - stone_weight), 3)
    pure_gold_weight = round(net_weight * (purity_percentage / 100.0), 3)
    pledge_gold_value = round(pure_gold_weight * buy_price_per_gram, 2)

    # Today's Price Per Gram & Today's Gold Value (current market value)
    today_price_per_gram = today_rate_24k / 10.0
    current_gold_value = round(pure_gold_weight * today_price_per_gram, 2)

    # Security Amount & Max Loan Suggestion (based on customer buy price/pledge gold value)
    security_amount = round(pledge_gold_value * (security_percentage / 100.0), 2)
    max_loan_amount = round(pledge_gold_value - security_amount, 2)
    loan_amount = actual_loan_amount if actual_loan_amount is not None else max_loan_amount

    # Dynamic Interest & Recoverable Amount (Loan + Total Interest)
    monthly_interest = round(loan_amount * (monthly_interest_rate / 100.0), 2)
    total_accumulated_interest = round(monthly_interest * elapsed_months, 2)
    recoverable_amount = round(loan_amount + total_accumulated_interest, 2)

    # Difference between today's market value and total debt
    difference = round(current_gold_value - recoverable_amount, 2)

    # 10% Threshold Limit (90% of today's gold value)
    margin_10_percent = round(current_gold_value * 0.90, 2)

    # NEW ALERT LOGIC
    if recoverable_amount > current_gold_value:
        status = "HIGH RISK"      # Debt exceeded gold value
    elif recoverable_amount >= margin_10_percent:
        status = "WARNING"        # Debt is within 10% of gold value
    else:
        status = "SAFE"           # Debt is safely below 90% of gold value

    # Calculate LTV / Debt-to-Gold ratio percentage based on current_gold_value
    risk_percentage = round((recoverable_amount / current_gold_value) * 100.0, 2) if current_gold_value > 0 else 0.0

    return {
        "price_per_gram": today_price_per_gram,
        "buy_price_per_gram": buy_price_per_gram,
        "net_weight": net_weight,
        "pure_gold_weight": pure_gold_weight,
        "pledge_gold_value": pledge_gold_value,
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