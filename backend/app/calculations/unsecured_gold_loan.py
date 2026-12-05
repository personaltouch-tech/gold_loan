from datetime import datetime, date 
import math

def calculate_unsecured_loan(
    loan_amount : float,
    monthly_interest_rate : float,
    pledge_date : date,
    today_date : date = None
):
    if today_date is None:
        today_date = date.today()

    # Safely fallback if pledge_date is missing in older database rows
    if pledge_date is None:
        pledge_date = today_date

    if loan_amount is None or monthly_interest_rate is None or pledge_date is None or today_date is None:
        raise ValueError("Invalid input parameters")

    if loan_amount < 0 or monthly_interest_rate < 0:
        raise ValueError("Loan amount and monthly interest rate cannot be negative")
    
    # Calculate days elapsed, 15-day minimum effective days, and completed years/months breakdown
    days_elapsed = max(0, (today_date - pledge_date).days)
    effective_days = max(15, days_elapsed)
    completed_years = days_elapsed // 365
    days_after_years = days_elapsed % 365
    completed_months = days_after_years // 30
    remaining_days = days_after_years % 30
    total_months = round(effective_days / 30.0, 2)
    
    # Calculate total interest day-wise (min 15 days, then exact day-wise)
    daily_interest = round((loan_amount * (monthly_interest_rate / 100.0)) / 30.0, 2)
    total_interest = round(loan_amount * (monthly_interest_rate / 100.0) * (effective_days / 30.0), 2)
    
    # Calculate total payable amount
    total_payable_amount = round(loan_amount + total_interest, 2)
    
    # Calculate remaining amount
    remaining_amount = total_interest + loan_amount
    
    # Return the results
    return {
        "days_elapsed": days_elapsed,
        "effective_days": effective_days,
        "completed_years": completed_years,
        "completed_months": completed_months,
        "remaining_days": remaining_days,
        "total_months": total_months,
        "daily_interest": daily_interest,
        "total_interest": total_interest,
        "total_payable_amount": total_payable_amount,
        "remaining_amount": remaining_amount
    }
