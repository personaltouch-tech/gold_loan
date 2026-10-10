"""
Website & Server Stress / Capacity Testing Tool & Realistic Data Seeder
Populates the Gold Loan Risk Management system with:
1. Public Collateral Loans (Gold & Silver across lockers, purities, and risk levels)
2. Private Folder Loans (Secure Folder loans isolated with is_privet=True)
3. Unsecured Personal Loans (Unsecured credit lines with installment/kisht history)
4. Mixed Data (Balanced blend of Public, Private Folder, and Unsecured loan data)

Features:
- Automatic server locker detection & auto-provisioning (prevents Locker 404 errors)
- Detailed server error reporting (exact FastAPI error detail messages)
- Target switching (Railway Production vs. Localhost Development)

Requires no external dependencies (uses standard Python libraries).
""" 

import sys
import os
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

# =====================================================================
# SERVER TARGET CONFIGURATION
# =====================================================================

DEFAULT_RAILWAY_URL = "https://gold-loan-risk-management-production.up.railway.app"
#DEFAULT_RAILWAY_URL = "http://localhost:8000"
DEFAULT_LOCAL_URL = "http://localhost:8000"
FRONTEND_URL = "https://gold-loan-risk-management.vercel.app"

LOGIN_PAYLOAD = {
    "username": "admin",
    "password": "admin",
    "today_gold_rate": 155000,
    "today_silver_rate": 255000,
    "simulation_date": "2026-09-30"
}

def get_backend_urls(base_url: str):
    """Constructs dictionary of full API endpoints given a base URL."""
    base = base_url.rstrip("/")
    return {
        "base": base,
        "login": f"{base}/auth/login",
        "customers": f"{base}/customers/",
        "customer_items": f"{base}/customers/", # append {id}/items
        "unsecured": f"{base}/unsecured-loans/",
        "unsecured_add_loan": f"{base}/unsecured-loans/add_loan",
        "unsecured_kisht": f"{base}/unsecured-loans/add_kishat/", # append {loan_id}
        "privet_customers": f"{base}/customers/privet_customers",
        "lockers": f"{base}/customers/get_locker",
        "create_locker": f"{base}/customers/create_locker"
    }

# =====================================================================
# DIVERSE TEMPLATES & LOCKERS
# =====================================================================

ACTIVE_LOCKERS = ["Locker A", "Locker B", "Locker C", "LOCKER", "Vault Safe"]

FIRST_NAMES = [
    "Rajesh", "Priya", "Amit", "Sunita", "Vikram", "Ananya", "Suresh", "Neha", 
    "Deepak", "Kavita", "Arjun", "Pooja", "Manish", "Ritu", "Sanjay", "Bhavna", 
    "Kiran", "Harsh", "Deepa", "Chetan", "Meena", "Ramesh", "Alpa", "Gaurav", 
    "Swati", "Nitin", "Shilpa", "Manoj", "Divya", "Kamlesh", "Bharat", "Dharmesh",
    "Jignesh", "Hetal", "Pradip", "Varsha", "Ashok", "Komal", "Yogesh", "Binal"
]

LAST_NAMES = [
    "Patel", "Sharma", "Shah", "Verma", "Singh", "Joshi", "Mehta", "Gupta", 
    "Nair", "Reddy", "Rao", "Malhotra", "Tiwari", "Agarwal", "Choudhary", 
    "Trivedi", "Desai", "Vyas", "Pillai", "Solanki", "Prajapati", "Parmar", "Gohil"
]

BRANCH_CITIES = [
    "Navrangpura Ahmedabad", "Andheri West Mumbai", "C G Road Ahmedabad", 
    "Civil Lines Jaipur", "Kothrud Pune", "Indiranagar Bangalore", 
    "Salt Lake Kolkata", "Banjara Hills Hyderabad", "Laxmi Nagar Delhi", 
    "Alkapuri Vadodara", "Race Course Rajkot", "Viman Nagar Pune", 
    "Borivali East Mumbai", "Satellite Ahmedabad", "Model Town Delhi", 
    "MG Road Bangalore", "Ghod Dod Road Surat", "Varachha Surat"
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

# =====================================================================
# SERVER LOCKER SYNCHRONIZATION & AUTO-PROVISIONING
# =====================================================================

def ensure_lockers_on_server(backend_base_url: str):
    """
    Checks active lockers on target server. If the locker table is empty or missing
    standard lockers, automatically auto-provisions them so customer loans never
    fail with 'Locker not found' 404 errors!
    """
    global ACTIVE_LOCKERS
    endpoints = get_backend_urls(backend_base_url)
    desired_lockers = ["Locker A", "Locker B", "Locker C", "LOCKER", "Vault Safe"]
    
    try:
        req = urllib.request.Request(endpoints["lockers"], headers={"User-Agent": "LockerSync"})
        with urllib.request.urlopen(req, timeout=8.0) as resp:
            data = json.loads(resp.read().decode())
            existing = {l["name"].strip() for l in data if l.get("is_activate", True)}
            
            missing = [name for name in desired_lockers if name not in existing]
            for m in missing:
                try:
                    payload = json.dumps({"name": m, "status": "active", "is_activate": True}).encode("utf-8")
                    create_req = urllib.request.Request(
                        endpoints["create_locker"],
                        data=payload,
                        headers={"Content-Type": "application/json", "User-Agent": "LockerSync"}
                    )
                    with urllib.request.urlopen(create_req, timeout=8.0) as c_resp:
                        if c_resp.status in (200, 201):
                            existing.add(m)
                except Exception:
                    pass
            
            if existing:
                ACTIVE_LOCKERS = list(existing)
            else:
                ACTIVE_LOCKERS = ["Locker A"]
    except Exception:
        # If server could not be queried, use default list
        ACTIVE_LOCKERS = ["Locker A"]

# =====================================================================
# DATA GENERATION UTILITIES
# =====================================================================

def generate_customer_loan_data(user_id: int, is_privet: bool = False):
    """
    Generates realistic, completely randomized customer and collateral loan data.
    - is_privet: If True, populates Secure Folder; If False, populates Public Dashboard
    """
    is_gold = random.random() < 0.60
    asset_type = "gold" if is_gold else "silver"
    
    template_list = GOLD_TEMPLATES if is_gold else SILVER_TEMPLATES
    tmpl = random.choice(template_list)
    
    gold_rate_24k = 155000.0
    silver_rate_1kg = 255000.0
    gram_price = (gold_rate_24k / 10.0) if is_gold else (silver_rate_1kg / 1000.0)
    
    gross_weight = round(tmpl["gross_weight"] * random.uniform(0.85, 1.25), 2)
    stone_weight = round(tmpl["stone_weight"] * random.uniform(0.8, 1.2), 2) if tmpl["stone_weight"] > 0 else 0.0
    if stone_weight >= gross_weight:
        stone_weight = round(gross_weight * 0.1, 2)
        
    net_weight = max(0.1, gross_weight - stone_weight)
    pure_weight = round(net_weight * (tmpl["purity_percentage"] / 100.0), 3)
    collateral_value = pure_weight * gram_price
    
    actual_loan_amount = float(max(5000, round(collateral_value * tmpl["ltv_ratio"], -2)))
    
    days_ago = random.choice([0, 5, 12, 25, 45, 65, 90, 120, 160, 210, 260, 320])
    base_date = date(2026, 9, 30)
    pledge_date = (base_date - timedelta(days=days_ago)).isoformat()
    
    locker = random.choice(ACTIVE_LOCKERS)
    
    cust_first = random.choice(FIRST_NAMES)
    cust_last = random.choice(LAST_NAMES)
    cust_name = f"{cust_first} {cust_last}"
    cust_address = random.choice(BRANCH_CITIES)
    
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
        "data_type": "private_collateral" if is_privet else "public_collateral",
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
    """Generates an unsecured credit line for a borrower with realistic parameters."""
    cust_first = random.choice(FIRST_NAMES)
    cust_last = random.choice(LAST_NAMES)
    cust_name = f"{cust_first} {cust_last}"
    cust_address = random.choice(BRANCH_CITIES)
    
    prefixes = ["9825", "9879", "9712", "9909", "9426", "9898", "9924", "9727", "9824", "9978"]
    mobile = f"{random.choice(prefixes)}{random.randint(100000, 999999)}"
    
    amounts = [20000.0, 35000.0, 50000.0, 75000.0, 100000.0, 125000.0, 150000.0, 200000.0]
    loan_amount = random.choice(amounts)
    
    rates = [1.5, 1.75, 2.0, 2.25, 2.5, 3.0]
    rate = random.choice(rates)
    
    days_ago = random.choice([5, 15, 30, 45, 60, 90, 120, 150, 180])
    base_date = date(2026, 9, 30)
    pledge_date = (base_date - timedelta(days=days_ago)).isoformat()
    
    payload = {
        "customer_name": cust_name,
        "customer_mobile_number": mobile,
        "customer_address": cust_address,
        "loan_amount": loan_amount,
        "monthly_interest_rate": rate,
        "pledge_date": pledge_date,
        "today_date": "2026-09-30"
    }
    
    meta = {
        "data_type": "unsecured",
        "unsecured": True,
        "is_privet": False,
        "loan_amount": loan_amount,
        "customer_name": cust_name,
        "pledge_date": pledge_date
    }
    
    return payload, meta

# =====================================================================
# SIMULATE USER ACTION
# =====================================================================

def simulate_user_action(
    user_id: int, 
    action_type: str = "mix", 
    backend_base_url: str = DEFAULT_RAILWAY_URL, 
    timeout: float = 180.0
):
    """Simulates a client action against the system with robust error extraction."""
    start_time = time.time()
    errors = []
    meta = {}
    endpoints = get_backend_urls(backend_base_url)
    
    # 1. Frontend Test (Vercel)
    if action_type in ("frontend", "both", "all"):
        try:
            req = urllib.request.Request(
                FRONTEND_URL,
                headers={"User-Agent": f"LoadTester-Student-{user_id}"}
            )
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                if resp.status != 200:
                    errors.append(f"Frontend HTTP {resp.status}")
        except Exception as e:
            errors.append(f"Frontend: {type(e).__name__}")

    # 2. Login Test (Backend + Database)
    if action_type in ("login", "both", "all"):
        try:
            data = json.dumps(LOGIN_PAYLOAD).encode("utf-8")
            req = urllib.request.Request(
                endpoints["login"],
                data=data,
                headers={
                    "Content-Type": "application/json",
                    "User-Agent": f"LoadTester-Student-{user_id}"
                }
            )
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                if resp.status != 200:
                    errors.append(f"Login HTTP {resp.status}")
        except urllib.error.HTTPError as e:
            errors.append(f"Login HTTP {e.code}")
        except Exception as e:
            errors.append(f"Login: {type(e).__name__}")

    # Determine what data generation to perform
    chosen_sub_action = None
    if action_type in ("mix", "mixed", "all_data", "all"):
        # 40% Public Dashboard Collateral, 30% Private Folder Collateral, 30% Unsecured Personal Loans
        chosen_sub_action = random.choices(
            ["public_loan", "private_loan", "unsecured_loan"],
            weights=[0.40, 0.30, 0.30],
            k=1
        )[0]
    elif action_type in ("private", "privet", "secure_folder", "private_folder"):
        chosen_sub_action = "private_loan"
    elif action_type in ("unsecured", "undecure", "unsecured_loan"):
        chosen_sub_action = "unsecured_loan"
    elif action_type in ("add_loan", "seed", "public", "collateral"):
        chosen_sub_action = "public_loan"

    # Execute Chosen Data Generation
    if chosen_sub_action in ("public_loan", "private_loan"):
        is_priv = (chosen_sub_action == "private_loan")
        try:
            loan_payload, item_meta = generate_customer_loan_data(user_id, is_privet=is_priv)
            meta.update(item_meta)
            
            data = json.dumps(loan_payload).encode("utf-8")
            req = urllib.request.Request(
                endpoints["customers"],
                data=data,
                headers={
                    "Content-Type": "application/json",
                    "User-Agent": f"LoadTester-Student-{user_id}"
                }
            )
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                if resp.status not in (200, 201):
                    errors.append(f"Customer HTTP {resp.status}")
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
                            "is_privet": is_priv,
                            "pledge_date": item_meta["pledge_date"],
                            "buy_gold_rate": sec_tmpl["buy_rate"] if sec_is_gold else None,
                            "buy_silver_rate": sec_tmpl["buy_rate"] if not sec_is_gold else None
                        }
                        sec_req = urllib.request.Request(
                            f"{endpoints['customers']}{cust_id}/items",
                            data=json.dumps(sec_payload).encode("utf-8"),
                            headers={"Content-Type": "application/json", "User-Agent": f"LoadTester-Student-{user_id}"}
                        )
                        urllib.request.urlopen(sec_req, timeout=timeout)
                        meta["multi_item"] = True
                        meta["loan_amount"] += sec_loan
        except urllib.error.HTTPError as e:
            try:
                err_text = e.read().decode("utf-8", errors="replace")
                err_json = json.loads(err_text)
                detail = err_json.get("detail", "")
                errors.append(f"Customer HTTP {e.code}: {detail}" if detail else f"Customer HTTP {e.code}")
            except Exception:
                errors.append(f"Customer HTTP {e.code}")
        except Exception as e:
            errors.append(f"Customer: {type(e).__name__}")

    elif chosen_sub_action == "unsecured_loan":
        try:
            unsecured_payload, u_meta = generate_unsecured_loan_data(user_id)
            meta.update(u_meta)
            
            data = json.dumps(unsecured_payload).encode("utf-8")
            req = urllib.request.Request(
                endpoints["unsecured"],
                data=data,
                headers={
                    "Content-Type": "application/json",
                    "User-Agent": f"LoadTester-Student-{user_id}"
                }
            )
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                if resp.status not in (200, 201):
                    errors.append(f"Unsecured Loan HTTP {resp.status}")
                else:
                    body = json.loads(resp.read().decode())
                    cust_id = body.get("customer_id")
                    loan_id = body.get("id")
                    
                    if random.random() < 0.35 and loan_id and cust_id:
                        kisht_amount = float(round(unsecured_payload["loan_amount"] * random.choice([0.02, 0.05, 0.10]), 2))
                        kisht_payload = {
                            "customer_id": cust_id,
                            "loan_id": loan_id,
                            "amount_of_kishat": kisht_amount,
                            "today_date": "2026-09-30",
                            "pendding_amount": 0.0,
                            "payment_type": random.choice(["interest", "interest", "principal"])
                        }
                        kisht_req = urllib.request.Request(
                            f"{endpoints['unsecured_kisht']}{loan_id}",
                            data=json.dumps(kisht_payload).encode("utf-8"),
                            headers={"Content-Type": "application/json", "User-Agent": f"LoadTester-Student-{user_id}"}
                        )
                        urllib.request.urlopen(kisht_req, timeout=timeout)
                        meta["kisht_added"] = True
                        meta["kisht_amount"] = kisht_amount
        except urllib.error.HTTPError as e:
            try:
                err_text = e.read().decode("utf-8", errors="replace")
                err_json = json.loads(err_text)
                detail = err_json.get("detail", "")
                errors.append(f"Unsecured Loan HTTP {e.code}: {detail}" if detail else f"Unsecured Loan HTTP {e.code}")
            except Exception:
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

def run_stress_test(
    num_users: int = 25, 
    action_type: str = "mix", 
    backend_base_url: str = DEFAULT_LOCAL_URL, 
    timeout: float = 180.0
):
    print("=" * 76)
    print(f"🚀 GOLD LOAN SYSTEM - ADVANCED CAPACITY & DATA SEEDING TEST")
    print(f"👥 Total Simulated Requests / Records: {num_users}")
    print(f"🌐 Frontend Target: {FRONTEND_URL}")
    print(f"⚙️  Backend Target:  {backend_base_url}")
    
    labels = {
        "mix": "Mix Data (Public Collateral + Private Folder + Unsecured Loans + Kishts)",
        "mixed": "Mix Data (Public Collateral + Private Folder + Unsecured Loans + Kishts)",
        "all_data": "Mix Data (Public Collateral + Private Folder + Unsecured Loans + Kishts)",
        "private": "Private Folder Loans Only (Secure Folder - is_privet=True)",
        "privet": "Private Folder Loans Only (Secure Folder - is_privet=True)",
        "secure_folder": "Private Folder Loans Only (Secure Folder - is_privet=True)",
        "unsecured": "Unsecured Personal Loans (+ Kisht Installments)",
        "undecure": "Unsecured Personal Loans (+ Kisht Installments)",
        "add_loan": "Public Collateral Loans (Dashboard Gold & Silver)",
        "seed": "Public Collateral Loans (Dashboard Gold & Silver)",
        "all": "Full Suite (Frontend Ping + Login Test + Mixed Data Generation)",
        "login": "Login Endpoint Capacity Test",
        "frontend": "Frontend Website Load Test",
        "both": "Frontend + Login Load Test"
    }
    action_label = labels.get(action_type, action_type)
    print(f"🎯 Action Mode:    {action_label}")
    print(f"⏱️  Request Timeout: {timeout}s")
    print("=" * 76)

    # Automatically synchronize & provision lockers on server before load testing
    if "loan" in action_type or action_type in ("mix", "mixed", "all_data", "private", "privet", "secure_folder", "all", "seed"):
        print("🔍 Checking and synchronizing lockers on database...")
        ensure_lockers_on_server(backend_base_url)
        print(f"📦 Active Verified Lockers: {', '.join(ACTIVE_LOCKERS)}")
        print("=" * 76)

    results = []
    start_all = time.time()

    workers = min(num_users, 50)
    with ThreadPoolExecutor(max_workers=workers) as executor:
        futures = [
            executor.submit(simulate_user_action, i + 1, action_type, backend_base_url, timeout)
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
                bar_len = 22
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
                sys.stdout.write(status_line.ljust(78))
                sys.stdout.flush()

    print("\n" + "=" * 76)
    total_time = time.time() - start_all
    
    successful = [r for r in results if r["success"]]
    failed = [r for r in results if not r["success"]]
    durations = [r["duration"] for r in successful]

    success_count = len(successful)
    fail_count = len(failed)
    success_rate = (success_count / num_users) * 100

    print("📊 EXECUTION & PERFORMANCE SUMMARY:")
    print(f"• Total Requests Processed:  {num_users}")
    print(f"• Successful Operations:     {success_count} ({success_rate:.1f}%)")
    print(f"• Failed Operations:         {fail_count}")
    print(f"• Total Time Elapsed:        {total_time:.2f} seconds")

    if durations:
        avg_time = sum(durations) / len(durations)
        print(f"• Average Response Time:     {avg_time:.2f} seconds")
        print(f"• Fastest Response:          {min(durations):.2f} seconds")
        print(f"• Slowest Response:          {max(durations):.2f} seconds")

    # Detailed seeded data breakdown
    if any("loan_amount" in r.get("meta", {}) for r in successful):
        print("\n💎 COMPREHENSIVE DATA SEEDING & PORTFOLIO BREAKDOWN:")
        public_collateral = sum(1 for r in successful if r.get("meta", {}).get("data_type") == "public_collateral")
        private_collateral = sum(1 for r in successful if r.get("meta", {}).get("data_type") == "private_collateral")
        unsecured_count = sum(1 for r in successful if r.get("meta", {}).get("unsecured"))
        kishts_count = sum(1 for r in successful if r.get("meta", {}).get("kisht_added"))
        
        gold_count = sum(1 for r in successful if r.get("meta", {}).get("asset_type") == "gold")
        silver_count = sum(1 for r in successful if r.get("meta", {}).get("asset_type") == "silver")
        multi_count = sum(1 for r in successful if r.get("meta", {}).get("multi_item"))
        
        safe_count = sum(1 for r in successful if r.get("meta", {}).get("risk_category") == "SAFE")
        warn_count = sum(1 for r in successful if r.get("meta", {}).get("risk_category") == "WARNING")
        risk_count = sum(1 for r in successful if r.get("meta", {}).get("risk_category") == "HIGH_RISK")
        
        total_loan_volume = sum(r.get("meta", {}).get("loan_amount", 0.0) for r in successful)
        
        print(f"  📂 Public Dashboard Loans:   {public_collateral} accounts (Visible in Dashboard & Analytics)")
        print(f"  🔒 Private Folder Loans:     {private_collateral} accounts (Protected in Secure Folder)")
        print(f"  💳 Unsecured Personal Loans: {unsecured_count} accounts (Unsecured Portfolio)")
        if kishts_count:
            print(f"  💸 Kisht Payments Recorded:  {kishts_count} installments")
        if gold_count or silver_count:
            print(f"  ✨ Gold Items Seeded:        {gold_count} ornaments / bullion")
            print(f"  ✨ Silver Items Seeded:      {silver_count} articles / bullion")
            print(f"  💼 Multi-Collateral Clients: {multi_count} accounts")
            print(f"  🛡️ Safe Profiles (🟢):       {safe_count} items")
            print(f"  ⚠️ Warning Profiles (🟡):    {warn_count} items")
            print(f"  🚨 High Risk Profiles (🔴):  {risk_count} items")
        print(f"  💰 Combined Portfolio Value: ₹{total_loan_volume:,.2f}")

    # Error details
    if failed:
        print("\n⚠️ ERROR BREAKDOWN:")
        err_counts = {}
        for r in failed:
            for err in r["errors"]:
                err_counts[err] = err_counts.get(err, 0) + 1
        for err, count in err_counts.items():
            print(f"  - {err}: {count} occurrences")

    # Final Verdict
    print("\n🏁 FINAL STATUS:")
    if fail_count == 0 and durations and max(durations) < 3.0:
        print("🟢 EXCELLENT: System handled all requests seamlessly at high speed!")
    elif fail_count == 0:
        print("🟡 STABLE: All records were successfully added to the server database!")
    elif fail_count < num_users * 0.2:
        print("🟠 MINOR DROPS: Most data seeded, but some requests timed out under high concurrency.")
    else:
        print("🔴 HIGH CONCURRENCY DROPS: Server encountered errors under current load.")
    print("=" * 76)


def print_help():
    print("""
Usage: python stress_test.py [num_users] [action] [server] [timeout]

Arguments (in any order):
  num_users : Number of concurrent requests / records (default: 25)
  action    : Test action mode (default: mix)
              - mix / mixed / all_data : Mix Data! Seeds Public Loans, Private Folder Loans, 
                                         and Unsecured Personal Loans + Kisht history.
              - private / secure_folder: Seeds Private Folder loans only (is_privet=True).
              - unsecured / undecure   : Seeds Unsecured Personal Loans only (+ Kishts).
              - add_loan / seed        : Seeds Public Collateral Loans only (Gold & Silver).
              - all                    : Full suite: Vercel frontend + Login test + Mixed Data.
              - login                  : Tests Login endpoint capacity.
              - frontend               : Tests Frontend website loading.
              - both                   : Tests Frontend + Login endpoints.
  server    : Target backend server (default: railway)
              - railway                : https://gold-loan-risk-management-production.up.railway.app
              - local / --local        : http://localhost:8000
              - Or pass any custom URL (e.g. http://127.0.0.1:8000)
  timeout   : Request timeout in seconds (default: 180.0)

Examples:
  python stress_test.py 30 mix           # Seeds 30 mixed records (Public, Private, & Unsecured)
  python stress_test.py 20 private       # Seeds 20 Private Folder items (Secure Folder)
  python stress_test.py 20 unsecured     # Seeds 20 Unsecured personal loans
  python stress_test.py 30 mix local     # Seeds 30 mixed records into LOCALHOST server (port 8000)
  python stress_test.py 30 mix railway   # Seeds 30 mixed records into RAILWAY production server
  python stress_test.py                  # Defaults to 25 records in Mix Data mode
""")


if __name__ == "__main__":
    if "--help" in sys.argv or "-h" in sys.argv or "help" in sys.argv:
        print_help()
        sys.exit(0)

    # Smart flexible argument parsing
    users = 25
    action = "mix"
    server_url = DEFAULT_RAILWAY_URL
    timeout = 180.0

    valid_actions = {
        "mix", "mixed", "all_data", "mix_all",
        "private", "privet", "secure_folder", "private_folder",
        "unsecured", "undecure", "unsecured_loan",
        "add_loan", "seed", "public", "collateral",
        "all", "login", "frontend", "both"
    }

    for arg in sys.argv[1:]:
        arg_lower = arg.lower().strip()
        
        # Check if integer count of users
        if arg.isdigit():
            users = int(arg)
        # Check if local flag
        elif arg_lower in ("local", "--local", "-l", "localhost"):
            server_url = DEFAULT_LOCAL_URL
        # Check if railway flag
        elif arg_lower in ("railway", "--railway", "-r"):
            server_url = DEFAULT_RAILWAY_URL
        # Check if custom URL
        elif arg_lower.startswith("http://") or arg_lower.startswith("https://"):
            server_url = arg.strip()
        # Check if action mode
        elif arg_lower in valid_actions:
            action = arg_lower
        # Check if float timeout
        else:
            try:
                val = float(arg)
                timeout = val
            except ValueError:
                pass

    # Support environment variable override
    if os.environ.get("USE_LOCAL") == "1" or os.environ.get("TARGET_SERVER") == "local":
        server_url = DEFAULT_LOCAL_URL

    run_stress_test(
        num_users=users, 
        action_type=action, 
        backend_base_url=server_url, 
        timeout=timeout
    )
