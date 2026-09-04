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

    if today_date <= start_date:
        elapsed_months = 1
    else:
        months_diff = (
            (today_date.year - start_date.year) * 12
            + (today_date.month - start_date.month)
        )

        if today_date.day > start_date.day:
            months_diff += 1

        elapsed_months = max(
            1,
            months_diff
        )

    monthly_interest = round(
        outstanding_principal *
        (interest_rate / 100.0),
        2
    )

    total_interest = round(
        monthly_interest *
        elapsed_months,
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
        "elapsed_months": elapsed_months,
        "monthly_interest": monthly_interest,
        "total_interest": total_interest,
        "recoverable_amount": recoverable_amount
    }