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
    
    # Calculate elapsed months
    total_months = (today_date.year - pledge_date.year) * 12 + (today_date.month - pledge_date.month)
    if total_months == 0:
        total_months = 1
    # Calculate total interest
    total_interest = loan_amount * (monthly_interest_rate/100) * total_months
    
    # Calculate total payable amount
    total_payable_amount = loan_amount + total_interest
    
    # Calculate remaining amount
    remaining_amount = total_payable_amount - loan_amount
    
    # Return the results
    return {
        "total_months": total_months,
        "total_interest": total_interest,
        "total_payable_amount": total_payable_amount,
        "remaining_amount": remaining_amount
    }