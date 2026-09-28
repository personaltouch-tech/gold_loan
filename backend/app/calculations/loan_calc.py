from datetime import date


def calculate_loan_interest(
    outstanding_principal: float,
    interest_rate: float,
    start_date: date,
    today_date: date = None
):
    if today_date is None:
        today_date = date.today()

    if start_date is None:
        start_date = today_date

    outstanding_principal = max(
        0.0,
        float(outstanding_principal or 0)
    )

    interest_rate = max(
        0.0,
        float(interest_rate or 0)
    )

    days_elapsed = max(
        0,
        (today_date - start_date).days
    )

    effective_days = max(15, days_elapsed)
    completed_months = days_elapsed // 30
    remaining_days = days_elapsed % 30
    elapsed_months = round(effective_days / 30.0, 2)

    monthly_interest = round(
        outstanding_principal *
        (interest_rate / 100.0),
        2
    )

    daily_interest = round(
        (outstanding_principal * (interest_rate / 100.0)) / 30.0,
        2
    )

    total_interest = round(
        outstanding_principal *
        (interest_rate / 100.0) *
        (effective_days / 30.0),
        2
    )

    recoverable_amount = round(
        outstanding_principal +
        total_interest,
        2
    )
    return {    
        "principal": outstanding_principal,
        "interest_rate": interest_rate,
        "start_date": start_date,
        "today_date": today_date,
        "days_elapsed": days_elapsed,
        "effective_days": effective_days,
        "completed_months": completed_months,
        "remaining_days": remaining_days,
        "elapsed_months": elapsed_months,
        "daily_interest": daily_interest,
        "monthly_interest": monthly_interest,
        "total_interest": total_interest,
        "recoverable_amount": recoverable_amount
    }