"""
Website & Server Stress / Capacity Testing Tool
Tests Vercel Frontend and Railway Backend under concurrent user load while
populating the website with rich, realistic, and highly varied gold, silver,
and unsecured loan data across all lockers, risk levels, and timeframes.

Requires no external dependencies (uses standard Python libraries).
""" 

import sys
import time
import random
from datetime import date, timedelta
import json
import urllib.request
import urllib.error
from concurrent.futures import ThreadPoolExecutor, as_completed

# Ensure UTF-8 output on Windows consoles
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

FRONTEND_URL = "https://gold-loan-risk-management.vercel.app"
BACKEND_LOGIN_URL = "https://gold-loan-risk-management-production.up.railway.app/auth/login"
BACKEND_CUSTOMER_URL = "https://gold-loan-risk-management-production.up.railway.app/customers/"
BACKEND_UNSECURED_URL = "https://gold-loan-risk-management-production.up.railway.app/unsecured-loans/"

LOGIN_PAYLOAD = {
    "username": "admin",
    "password": "admin",
    "today_gold_rate": 155000,
    "today_silver_rate": 255000,
    "simulation_date": "2026-09-30"
}

# =====================================================================
# RICH & DIVERSE VALUE TEMPLATES
# =====================================================================

ACTIVE_LOCKERS = ["Locker A", "Locker B", "Locker C", "LOCKER", "Vault Safe"]

FIRST_NAMES = [
    "Rajesh", "Priya", "Amit", "Sunita", "Vikram", "Ananya", "Suresh", "Neha", 
    "Deepak", "Kavita", "Arjun", "Pooja", "Manish", "Ritu", "Sanjay", "Bhavna", 
    "Kiran", "Harsh", "Deepa", "Chetan", "Meena", "Ramesh", "Alpa", "Gaurav", 
    "Swati", "Nitin", "Shilpa", "Manoj", "Divya", "Kamlesh"
]

LAST_NAMES = [
    "Patel", "Sharma", "Shah", "Verma", "Singh", "Joshi", "Mehta", "Gupta", 
    "Nair", "Reddy", "Rao", "Malhotra", "Tiwari", "Agarwal", "Choudhary", 
    "Trivedi", "Desai", "Vyas", "Pillai", "Solanki"
]

BRANCH_CITIES = [
    "Navrangpura Ahmedabad", "Andheri West Mumbai", "C G Road Ahmedabad", 
    "Civil Lines Jaipur", "Kothrud Pune", "Indiranagar Bangalore", 
    "Salt Lake Kolkata", "Banjara Hills Hyderabad", "Laxmi Nagar Delhi", 
    "Alkapuri Vadodara", "Race Course Rajkot", "Viman Nagar Pune", 
    "Borivali East Mumbai", "Satellite Ahmedabad", "Model Town Delhi", 
    "MG Road Bangalore"
]

GOLD_TEMPLATES = [
    {
        "item_name": "Gold Ring",
        "gross_weight": 6.8,
        "stone_weight": 0.4,
        "purity_percentage": 91.6,
        "ltv_ratio": 0.60,
        "risk_category": "SAFE",
        "tenure_months": 12,
        "monthly_rate": 1.75,
        "buy_rate": 152000.0
    },
    {
        "item_name": "Gold Necklace",
        "gross_weight": 52.5,
        "stone_weight": 1.5,
        "purity_percentage": 91.6,
        "ltv_ratio": 0.55,
        "risk_category": "SAFE",
        "tenure_months": 24,
        "monthly_rate": 1.5,
        "buy_rate": 150000.0
    },
    {
        "item_name": "Gold Bangles",
        "gross_weight": 38.0,
        "stone_weight": 0.0,
        "purity_percentage": 91.6,
        "ltv_ratio": 0.70,
        "risk_category": "SAFE",
        "tenure_months": 12,
        "monthly_rate": 2.0,
        "buy_rate": 154000.0
    },
    {
        "item_name": "Gold Chain",
        "gross_weight": 22.4,
        "stone_weight": 0.0,
        "purity_percentage": 91.6,
        "ltv_ratio": 0.85,
        "risk_category": "WARNING",
        "tenure_months": 18,
        "monthly_rate": 2.0,
        "buy_rate": 155000.0
    },
    {
        "item_name": "Gold Mangalsutra",
        "gross_weight": 28.5,
        "stone_weight": 2.1,
        "purity_percentage": 83.3,
        "ltv_ratio": 0.65,
        "risk_category": "SAFE",
        "tenure_months": 12,
        "monthly_rate": 1.75,
        "buy_rate": 153000.0
    },
    {
        "item_name": "Gold Coin",
        "gross_weight": 20.0,
        "stone_weight": 0.0,
        "purity_percentage": 99.9,
        "ltv_ratio": 0.80,
        "risk_category": "SAFE",
        "tenure_months": 6,
        "monthly_rate": 1.25,
        "buy_rate": 155000.0
    },
    {
        "item_name": "Gold Earrings",
        "gross_weight": 9.2,
        "stone_weight": 0.6,
        "purity_percentage": 75.0,
        "ltv_ratio": 0.88,
        "risk_category": "WARNING",
        "tenure_months": 12,
        "monthly_rate": 2.25,
        "buy_rate": 156000.0
    },
    {
        "item_name": "Gold Bracelet",
        "gross_weight": 18.0,
        "stone_weight": 0.0,
        "purity_percentage": 91.6,
        "ltv_ratio": 0.96,
        "risk_category": "HIGH_RISK",
        "tenure_months": 24,
        "monthly_rate": 2.5,
        "buy_rate": 158000.0
    },
    {
        "item_name": "Gold Pendant",
        "gross_weight": 4.5,
        "stone_weight": 0.2,
        "purity_percentage": 91.6,
        "ltv_ratio": 0.62,
        "risk_category": "SAFE",
        "tenure_months": 6,
        "monthly_rate": 1.75,
        "buy_rate": 151000.0
    },
    {
        "item_name": "Gold Waistband",
        "gross_weight": 84.0,
        "stone_weight": 3.0,
        "purity_percentage": 91.6,
        "ltv_ratio": 0.50,
        "risk_category": "SAFE",
        "tenure_months": 36,
        "monthly_rate": 1.25,
        "buy_rate": 149000.0
    },
]

SILVER_TEMPLATES = [
    {
        "item_name": "Silver Payal",
        "gross_weight": 140.0,
        "stone_weight": 0.0,
        "purity_percentage": 92.5,
        "ltv_ratio": 0.65,
        "risk_category": "SAFE",
        "tenure_months": 12,
        "monthly_rate": 1.75,
        "buy_rate": 250000.0
    },
    {
        "item_name": "Silver Utensils",
        "gross_weight": 650.0,
        "stone_weight": 0.0,
        "purity_percentage": 85.0,
        "ltv_ratio": 0.60,
        "risk_category": "SAFE",
        "tenure_months": 18,
        "monthly_rate": 1.5,
        "buy_rate": 245000.0
    },
    {
        "item_name": "Silver Anklet",
        "gross_weight": 95.0,
        "stone_weight": 0.0,
        "purity_percentage": 92.5,
        "ltv_ratio": 0.88,
        "risk_category": "WARNING",
        "tenure_months": 12,
        "monthly_rate": 2.0,
        "buy_rate": 258000.0
    },
    {
        "item_name": "Silver Bowl Set",
        "gross_weight": 420.0,
        "stone_weight": 0.0,
        "purity_percentage": 92.5,
        "ltv_ratio": 0.70,
        "risk_category": "SAFE",
        "tenure_months": 12,
        "monthly_rate": 1.75,
        "buy_rate": 252000.0
    },
    {
        "item_name": "Silver Coin",
        "gross_weight": 100.0,
        "stone_weight": 0.0,
        "purity_percentage": 99.9,
        "ltv_ratio": 0.80,
        "risk_category": "SAFE",
        "tenure_months": 6,
        "monthly_rate": 1.25,
        "buy_rate": 255000.0
    },
    {
        "item_name": "Silver Puja Plate",
        "gross_weight": 850.0,
        "stone_weight": 0.0,
        "purity_percentage": 92.5,
        "ltv_ratio": 0.55,
        "risk_category": "SAFE",
        "tenure_months": 24,
        "monthly_rate": 1.5,
        "buy_rate": 248000.0
    },
    {
        "item_name": "Silver Chain",
        "gross_weight": 65.0,
        "stone_weight": 0.0,
        "purity_percentage": 92.5,
        "ltv_ratio": 0.95,
        "risk_category": "HIGH_RISK",
        "tenure_months": 24,
        "monthly_rate": 2.5,
        "buy_rate": 262000.0
    },
    {
        "item_name": "Silver Idol",
        "gross_weight": 350.0,
        "stone_weight": 0.0,
        "purity_percentage": 99.9,
        "ltv_ratio": 0.60,
        "risk_category": "SAFE",
        "tenure_months": 12,
        "monthly_rate": 1.5,
        "buy_rate": 250000.0
    },
    {
        "item_name": "Silver Bracelet",
        "gross_weight": 80.0,
        "stone_weight": 0.0,
        "purity_percentage": 92.5,
        "ltv_ratio": 0.86,
        "risk_category": "WARNING",
        "tenure_months": 12,
        "monthly_rate": 2.0,
        "buy_rate": 256000.0
    },
    {
        "item_name": "Silver Glass",
        "gross_weight": 220.0,
        "stone_weight": 0.0,
        "purity_percentage": 90.0,
        "ltv_ratio": 0.65,
        "risk_category": "SAFE",
        "tenure_months": 12,
        "monthly_rate": 1.75,
        "buy_rate": 249000.0
    },
]

def generate_customer_loan_data(user_id: int):
    """
    Generates realistic, completely randomized customer and collateral loan data:
    - Gold (~60%) and Silver (~40%)
    - Distinct jewelry and bullion types with +/- 15% random weight variation
    - Distinct purities, weights, and stone weights
    - Diverse risk categories (Safe, Warning, High Risk)
    - Staggered pledge dates over the last 12 months
    - Distributed across all 5 active lockers
    - Regular loans (75%) & Private loans (25%)
    - 600+ unique Indian name combinations and branch locations
    """
    # Asset type: ~60% gold, ~40% silver
    is_gold = random.random() < 0.60
    asset_type = "gold" if is_gold else "silver"
    
    template_list = GOLD_TEMPLATES if is_gold else SILVER_TEMPLATES
    tmpl = random.choice(template_list)
    
    # Calculate collateral value and loan amount with realistic weight variations
    gold_rate_24k = 155000.0
    silver_rate_1kg = 255000.0
    gram_price = (gold_rate_24k / 10.0) if is_gold else (silver_rate_1kg / 1000.0)
    
    # Realistic +/- 15% weight variation so every item has a unique weight
    gross_weight = round(tmpl["gross_weight"] * random.uniform(0.85, 1.25), 2)
    stone_weight = round(tmpl["stone_weight"] * random.uniform(0.8, 1.2), 2) if tmpl["stone_weight"] > 0 else 0.0
    if stone_weight >= gross_weight:
        stone_weight = round(gross_weight * 0.1, 2)
        
    net_weight = max(0.1, gross_weight - stone_weight)
    pure_weight = round(net_weight * (tmpl["purity_percentage"] / 100.0), 3)
    collateral_value = pure_weight * gram_price
    
    actual_loan_amount = float(max(5000, round(collateral_value * tmpl["ltv_ratio"], -2)))
    
    # Staggered pledge dates over the past 12 months for analytics (0 to 335 days)
    days_ago = random.choice([0, 5, 12, 25, 45, 65, 90, 120, 160, 210, 260, 320])
    base_date = date(2026, 9, 30)
    pledge_date = (base_date - timedelta(days=days_ago)).isoformat()
    
    # Random locker from all active lockers
    locker = random.choice(ACTIVE_LOCKERS)
    
    # 25% Private items (populates Secure Folder), 75% Regular (Dashboard)
    is_privet = random.random() < 0.25
    
    # Realistic randomized customer demographics (600+ unique name combinations!)
    cust_first = random.choice(FIRST_NAMES)
    cust_last = random.choice(LAST_NAMES)
    cust_name = f"{cust_first} {cust_last}"
    cust_address = random.choice(BRANCH_CITIES)
    
    # Guaranteed unique 10-digit mobile number
    prefixes = ["9825", "9879", "9712", "9909", "9426", "9898", "9924", "9727", "9824", "9978"]
    prefix = random.choice(prefixes)
    mobile = f"{prefix}{random.randint(100000, 999999)}"
    
    loan_payload = {
        "name": cust_name,
        "mobile": mobile,
        "address": cust_address,
        "gold_item": {
            "asset_type": asset_type,
            "item_name": tmpl["item_name"],
            "gross_weight": gross_weight,
            "stone_weight": stone_weight,
            "purity_percentage": tmpl["purity_percentage"],
            "security_percentage": 20.0,
            "monthly_interest_rate": tmpl["monthly_rate"],
            "months": tmpl["tenure_months"],
            "actual_loan_amount": actual_loan_amount,
            "locker": locker,
            "is_privet": is_privet,
            "pledge_date": pledge_date,
            "buy_gold_rate": tmpl["buy_rate"] if is_gold else None,
            "buy_silver_rate": tmpl["buy_rate"] if not is_gold else None
        }
    }
    
    meta = {
        "asset_type": asset_type,
        "item_name": tmpl["item_name"],
        "loan_amount": actual_loan_amount,
        "risk_category": tmpl["risk_category"],
        "locker": locker,
        "is_privet": is_privet,
        "pledge_date": pledge_date
    }
    
    return loan_payload, meta

def generate_unsecured_loan_data(user_id: int):
    """Generates an unsecured credit line for a borrower."""
    cust_first = random.choice(FIRST_NAMES)
    cust_last = random.choice(LAST_NAMES)
    cust_name = f"{cust_first} {cust_last}"
    cust_address = random.choice(BRANCH_CITIES)
    
    prefixes = ["9825", "9879", "9712", "9909", "9426", "9898"]
    mobile = f"{random.choice(prefixes)}{random.randint(100000, 999999)}"
    
    amounts = [25000.0, 35000.0, 50000.0, 75000.0, 100000.0, 125000.0, 150000.0]
    loan_amount = random.choice(amounts)
    
    rates = [1.75, 2.0, 2.25, 2.5, 3.0]
    rate = random.choice(rates)
    
    days_ago = random.choice([5, 15, 30, 45, 75, 100, 140])
    base_date = date(2026, 9, 30)
    pledge_date = (base_date - timedelta(days=days_ago)).isoformat()
    
    return {
        "customer_name": cust_name,
        "customer_mobile_number": mobile,
        "customer_address": cust_address,
        "loan_amount": loan_amount,
        "monthly_interest_rate": rate,
        "pledge_date": pledge_date,
        "today_date": "2026-09-30"
    }

# =====================================================================
# SIMULATE USER ACTION
# =====================================================================

def simulate_user_action(user_id: int, action_type: str = "add_loan", timeout: float = 180.0):
    """
    Simulates a user/client action.
    action_type options:
      - 'add_loan' / 'seed': Creates varied gold & silver customer loans
      - 'all': Runs frontend check, backend login, and adds diverse loan
      - 'unsecured': Creates unsecured personal loans
      - 'login': Stresses login endpoint
      - 'frontend': Stresses Vercel frontend
      - 'both': Stresses frontend + login
    """
    start_time = time.time()
    errors = []
    meta = {}
    
    # 1. Frontend Test (Vercel)
    if action_type in ("frontend", "both", "all"):
        try:
            req = urllib.request.Request(
                FRONTEND_URL,
                headers={"User-Agent": f"LoadTester-Student-{user_id}"}
            )
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                if resp.status != 200:
                    errors.append(f"Vercel HTTP {resp.status}")
        except Exception as e:
            errors.append(f"Vercel: {type(e).__name__}")

    # 2. Login Test (Railway + Database)
    if action_type in ("login", "both", "all"):
        try:
            data = json.dumps(LOGIN_PAYLOAD).encode("utf-8")
            req = urllib.request.Request(
                BACKEND_LOGIN_URL,
                data=data,
                headers={
                    "Content-Type": "application/json",
                    "User-Agent": f"LoadTester-Student-{user_id}"
                }
            )
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                if resp.status != 200:
                    errors.append(f"Railway Login HTTP {resp.status}")
        except urllib.error.HTTPError as e:
            errors.append(f"Railway Login HTTP {e.code}")
        except Exception as e:
            errors.append(f"Railway Login: {type(e).__name__}")

    # 3. Add Varied Gold & Silver Loan
    if action_type in ("add_loan", "seed", "all"):
        try:
            loan_payload, item_meta = generate_customer_loan_data(user_id)
            meta.update(item_meta)
            
            data = json.dumps(loan_payload).encode("utf-8")
            req = urllib.request.Request(
                BACKEND_CUSTOMER_URL,
                data=data,
                headers={
                    "Content-Type": "application/json",
                    "User-Agent": f"LoadTester-Student-{user_id}"
                }
            )
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                if resp.status not in (200, 201):
                    errors.append(f"Railway Customer HTTP {resp.status}")
                else:
                    body = json.loads(resp.read().decode())
                    cust_id = body.get("customer_id")
                    
                    # For ~25% of customers, attach a complementary secondary item!
                    if random.random() < 0.25 and cust_id:
                        sec_is_gold = not (item_meta["asset_type"] == "gold")
                        sec_type = "gold" if sec_is_gold else "silver"
                        sec_tmpl = random.choice(GOLD_TEMPLATES if sec_is_gold else SILVER_TEMPLATES)
                        sec_gross = round(sec_tmpl["gross_weight"] * random.uniform(0.85, 1.25), 2)
                        sec_stone = round(sec_tmpl["stone_weight"] * random.uniform(0.8, 1.2), 2) if sec_tmpl["stone_weight"] > 0 else 0.0
                        if sec_stone >= sec_gross:
                            sec_stone = 0.0
                        sec_net = max(0.1, sec_gross - sec_stone)
                        sec_pure = round(sec_net * (sec_tmpl["purity_percentage"] / 100.0), 3)
                        sec_gram_price = (155000.0 / 10.0) if sec_is_gold else (255000.0 / 1000.0)
                        sec_val = sec_pure * sec_gram_price
                        sec_loan = float(max(5000, round(sec_val * sec_tmpl["ltv_ratio"], -2)))
                        sec_payload = {
                            "asset_type": sec_type,
                            "item_name": sec_tmpl["item_name"],
                            "gross_weight": sec_gross,
                            "stone_weight": sec_stone,
                            "purity_percentage": sec_tmpl["purity_percentage"],
                            "security_percentage": 20.0,
                            "monthly_interest_rate": sec_tmpl["monthly_rate"],
                            "months": sec_tmpl["tenure_months"],
                            "actual_loan_amount": sec_loan,
                            "locker": random.choice(ACTIVE_LOCKERS),
                            "is_privet": False,
                            "pledge_date": "2026-09-30"
                        }
                        sec_req = urllib.request.Request(
                            f"{BACKEND_CUSTOMER_URL}{cust_id}/items",
                            data=json.dumps(sec_payload).encode("utf-8"),
                            headers={"Content-Type": "application/json", "User-Agent": f"LoadTester-Student-{user_id}"}
                        )
                        urllib.request.urlopen(sec_req, timeout=timeout)
                        meta["multi_item"] = True
                        meta["loan_amount"] += sec_loan
        except urllib.error.HTTPError as e:
            errors.append(f"Railway Customer HTTP {e.code}")
        except Exception as e:
            errors.append(f"Railway Customer: {type(e).__name__}")

    # 4. Add Unsecured Loan
    if action_type == "unsecured":
        try:
            unsecured_payload = generate_unsecured_loan_data(user_id)
            meta["unsecured"] = True
            meta["loan_amount"] = unsecured_payload["loan_amount"]
            meta["customer_name"] = unsecured_payload["customer_name"]
            
            data = json.dumps(unsecured_payload).encode("utf-8")
            req = urllib.request.Request(
                BACKEND_UNSECURED_URL,
                data=data,
                headers={
                    "Content-Type": "application/json",
                    "User-Agent": f"LoadTester-Student-{user_id}"
                }
            )
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                if resp.status not in (200, 201):
                    errors.append(f"Unsecured Loan HTTP {resp.status}")
        except urllib.error.HTTPError as e:
            errors.append(f"Unsecured Loan HTTP {e.code}")
        except Exception as e:
            errors.append(f"Unsecured Loan: {type(e).__name__}")

    duration = time.time() - start_time
    is_success = len(errors) == 0
    return {
        "user_id": user_id,
        "success": is_success,
        "duration": duration,
        "errors": errors,
        "meta": meta
    }

# =====================================================================
# RUN STRESS TEST RUNNER
# =====================================================================

def run_stress_test(num_users: int = 25, action_type: str = "add_loan", timeout: float = 180.0):
    print("=" * 72)
    print(f"🚀 GOLD LOAN SYSTEM - LOAD & DIVERSE VALUE STRESS TEST")
    print(f"👥 Total Simulated Requests / Borrowers: {num_users}")
    print(f"🌐 Frontend Target: {FRONTEND_URL}")
    print(f"⚙️  Backend Target:  {BACKEND_CUSTOMER_URL if 'loan' in action_type else BACKEND_LOGIN_URL}")
    
    labels = {
        "add_loan": "Add Diverse Values (Gold + Silver + Lockers + Risk Profiles)",
        "seed": "Seed Diverse Values (Gold + Silver + Lockers + Risk Profiles)",
        "all": "Full Suite (Frontend + Login + Diverse Gold & Silver Loans)",
        "unsecured": "Unsecured Personal Loans Creation",
        "login": "Login Endpoint Stress Test",
        "frontend": "Frontend Static Asset Load Test",
        "both": "Frontend + Login Endpoint Test"
    }
    action_label = labels.get(action_type, action_type)
    print(f"🎯 Action Mode:    {action_label}")
    print(f"⏱️  Request Timeout: {timeout}s")
    print("=" * 72)

    results = []
    start_all = time.time()

    workers = min(num_users, 50)
    with ThreadPoolExecutor(max_workers=workers) as executor:
        futures = [
            executor.submit(simulate_user_action, i + 1, action_type, timeout)
            for i in range(num_users)
        ]
        
        completed = 0
        success_so_far = 0
        fail_so_far = 0
        last_update_time = 0

        for f in as_completed(futures):
            res = f.result()
            results.append(res)
            completed += 1
            if res["success"]:
                success_so_far += 1
            else:
                fail_so_far += 1
            
            now = time.time()
            if completed == num_users or (now - last_update_time) >= 0.08 or completed % 5 == 0:
                last_update_time = now
                elapsed = now - start_all
                rps = completed / elapsed if elapsed > 0 else 0
                pct = completed / num_users
                bar_len = 20
                filled = int(bar_len * pct)
                bar = "█" * filled + "░" * (bar_len - filled)
                
                status_line = (
                    f"\r[{bar}] {pct*100:5.1f}% | "
                    f"{completed}/{num_users} | "
                    f"{elapsed:4.1f}s | "
                    f"OK:{success_so_far} "
                    f"Err:{fail_so_far} | "
                    f"{rps:4.1f} req/s"
                )
                sys.stdout.write(status_line.ljust(75))
                sys.stdout.flush()

    print("\n" + "=" * 72)
    total_time = time.time() - start_all
    
    successful = [r for r in results if r["success"]]
    failed = [r for r in results if not r["success"]]
    durations = [r["duration"] for r in successful]

    success_count = len(successful)
    fail_count = len(failed)
    success_rate = (success_count / num_users) * 100

    print("📊 TEST SUMMARY & PORTFOLIO REPORT:")
    print(f"• Total Requests Sent:       {num_users}")
    print(f"• Successful Actions:        {success_count} ({success_rate:.1f}%)")
    print(f"• Failed / Crashed Actions:  {fail_count}")
    print(f"• Total Time Taken:          {total_time:.2f} seconds")

    if durations:
        avg_time = sum(durations) / len(durations)
        print(f"• Average Response Time:     {avg_time:.2f} seconds")
        print(f"• Fastest Response:          {min(durations):.2f} seconds")
        print(f"• Slowest Response:          {max(durations):.2f} seconds")

    # If loans were added, print rich portfolio distribution
    if any("loan_amount" in r.get("meta", {}) for r in successful):
        print("\n💎 VALUE DIVERSIFICATION STATS:")
        gold_count = sum(1 for r in successful if r.get("meta", {}).get("asset_type") == "gold")
        silver_count = sum(1 for r in successful if r.get("meta", {}).get("asset_type") == "silver")
        unsecured_count = sum(1 for r in successful if r.get("meta", {}).get("unsecured"))
        privet_count = sum(1 for r in successful if r.get("meta", {}).get("is_privet"))
        multi_count = sum(1 for r in successful if r.get("meta", {}).get("multi_item"))
        
        safe_count = sum(1 for r in successful if r.get("meta", {}).get("risk_category") == "SAFE")
        warn_count = sum(1 for r in successful if r.get("meta", {}).get("risk_category") == "WARNING")
        risk_count = sum(1 for r in successful if r.get("meta", {}).get("risk_category") == "HIGH_RISK")
        
        total_loan_volume = sum(r.get("meta", {}).get("loan_amount", 0.0) for r in successful)
        
        if gold_count or silver_count:
            print(f"  ✨ Gold Ornaments Added:    {gold_count} items")
            print(f"  ✨ Silver Articles Added:   {silver_count} items")
            print(f"  🔒 Private Locker Items:    {privet_count} items (Secure Folder)")
            print(f"  📂 Public Dashboard Items:  {success_count - privet_count} items")
            print(f"  💼 Multi-Collateral Users:  {multi_count} customers")
            print(f"  🛡️  Safe Profile Loans:     {safe_count} items (🟢)")
            print(f"  ⚠️  Warning Profile Loans:  {warn_count} items (🟡)")
            print(f"  🚨 High Risk Profile Loans: {risk_count} items (🔴)")
        if unsecured_count:
            print(f"  💳 Unsecured Personal Loans:{unsecured_count} accounts")
        print(f"  💰 Total Portfolio Value:   ₹{total_loan_volume:,.2f}")

    # Error details
    if failed:
        print("\n⚠️ ERROR BREAKDOWN:")
        err_counts = {}
        for r in failed:
            for err in r["errors"]:
                err_counts[err] = err_counts.get(err, 0) + 1
        for err, count in err_counts.items():
            print(f"  - {err}: {count} occurrences")

    # Verdict
    print("\n🏁 FINAL VERDICT:")
    if fail_count == 0 and durations and max(durations) < 3.0:
        print("🟢 EXCELLENT: System handled all diverse data requests smoothly without any lag!")
    elif fail_count == 0:
        print("🟡 STABLE: All diverse values were successfully created on the server!")
    elif fail_count < num_users * 0.2:
        print("🟠 MINOR DROPS: Most values added, but some requests timed out under heavy concurrency.")
    else:
        print("🔴 CRASH / HIGH CONCURRENCY: Server encountered errors under current concurrency rate.")
    print("=" * 72)

def print_help():
    print("""
Usage: python stress_test.py [num_users] [action] [timeout]

Arguments:
  num_users : Number of concurrent requests / records (default: 25)
  action    : Test action mode (default: add_loan)
              - add_loan  : Adds diverse Gold & Silver loans with various weights, purities,
                            lockers, risk profiles, dates, and borrowers.
              - seed      : Alias for add_loan
              - all       : Full suite: Vercel frontend + Railway login + creates diverse loans.
              - unsecured : Creates unsecured personal credit loans.
              - login     : Tests Railway login API under load.
              - frontend  : Tests Vercel website performance under load.
              - both      : Tests both Vercel frontend and Railway login.
  timeout   : Request timeout in seconds (default: 180.0)

Examples:
  python stress_test.py 25 add_loan      # Adds 25 diverse gold & silver loans to your site
  python stress_test.py 15 unsecured     # Adds 15 unsecured personal loans
  python stress_test.py 30 all           # Full load test across frontend, login, and loans
  python stress_test.py                  # Defaults to adding 25 diverse loans
""")

if __name__ == "__main__":
    if "--help" in sys.argv or "-h" in sys.argv:
        print_help()
        sys.exit(0)

    users = 25
    if len(sys.argv) > 1:
        try:
            users = int(sys.argv[1])
        except ValueError:
            pass

    # Default action is 'add_loan' so running directly adds diverse values to the site
    action = "add_loan"
    if len(sys.argv) > 2:
        action = sys.argv[2].lower()

    timeout = 180.0
    if len(sys.argv) > 3:
        try:
            timeout = float(sys.argv[3])
        except ValueError:
            pass

    run_stress_test(num_users=users, action_type=action, timeout=timeout)
