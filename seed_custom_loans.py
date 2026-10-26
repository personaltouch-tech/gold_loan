import json
import urllib.request
import urllib.error
import random
from datetime import date

BACKEND_URL = "http://localhost:8000"

FIRST_NAMES = [
    "Rajesh", "Priya", "Amit", "Sunita", "Vikram", "Ananya", "Suresh", "Neha", 
    "Deepak", "Kavita", "Arjun", "Pooja", "Manish", "Ritu", "Sanjay", "Bhavna", 
    "Kiran", "Harsh", "Deepa", "Chetan", "Meena", "Ramesh", "Alpa", "Gaurav", 
    "Swati", "Nitin", "Shilpa", "Manoj", "Divya", "Kamlesh", "Bharat", "Dharmesh"
]

LAST_NAMES = [
    "Patel", "Sharma", "Shah", "Verma", "Singh", "Joshi", "Mehta", "Gupta", 
    "Nair", "Reddy", "Rao", "Malhotra", "Tiwari", "Agarwal", "Choudhary"
]

CITIES = [
    "Navrangpura Ahmedabad", "Andheri West Mumbai", "C G Road Ahmedabad", 
    "Civil Lines Jaipur", "Kothrud Pune", "Indiranagar Bangalore", 
    "Alkapuri Vadodara", "Race Course Rajkot", "Satellite Ahmedabad"
]

GOLD_ITEMS = [
    "Gold Necklace", "Gold Bangles", "Gold Chain", "Gold Bracelet", 
    "Gold Kangan", "Gold Mangalsutra", "Gold Ring", "Gold Har", 
    "Gold Kada", "Gold Pendant"
]

def ensure_locker(locker_name):
    # Check if locker exists
    req = urllib.request.Request(f"{BACKEND_URL}/customers/get_locker")
    with urllib.request.urlopen(req) as resp:
        lockers = json.loads(resp.read().decode())
        for l in lockers:
            if l.get("name", "").strip().lower() == locker_name.strip().lower():
                return l.get("name")
    
    # Create locker if missing
    payload = json.dumps({"name": locker_name.strip(), "status": "active", "is_activate": True}).encode()
    req = urllib.request.Request(
        f"{BACKEND_URL}/customers/create_locker",
        data=payload,
        headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req) as resp:
        res = json.loads(resp.read().decode())
        print(f"Locker '{locker_name}' ensured/created: {res.get('name')}")
        return res.get("name")

def get_gold_rate():
    try:
        req = urllib.request.Request(f"{BACKEND_URL}/customers/")
        with urllib.request.urlopen(req) as resp:
            data = json.loads(resp.read().decode())
            rate = data.get("summary", {}).get("today_gold_rate")
            if rate and float(rate) > 0:
                return float(rate)
    except Exception:
        pass
    return 155000.0


def add_loans(count=20, gold_value=2050000.0, loan_amount=1250000.0, interest_rate=1.5, locker_name="locker 1"):
    actual_locker = ensure_locker(locker_name)
    gold_rate_10g = get_gold_rate()
    
    # Calculate exact gross weight for 22k gold (purity 91.6%)
    # current_gold_value = pure_weight * (gold_rate_10g / 10)
    # pure_weight = gold_value / (gold_rate_10g / 10)
    # gross_weight = pure_weight / 0.916
    pure_weight_needed = gold_value / (gold_rate_10g / 10.0)
    purity = 91.6
    gross_weight = round(pure_weight_needed / (purity / 100.0), 3)
    
    # Verify valuation
    pure_calc = round(gross_weight * (purity / 100.0), 3)
    calc_val = round(pure_calc * (gold_rate_10g / 10.0), 2)
    
    print(f"Target Gold Value: Rs {gold_value:,.2f}")
    print(f"Calculated Gross Weight: {gross_weight}g @ {purity}% (Rate: Rs {gold_rate_10g:,.2f}/10g) -> Value: Rs {calc_val:,.2f}")
    print(f"Loan Given: Rs {loan_amount:,.2f} | Monthly Interest: {interest_rate}% | Locker: '{actual_locker}'")
    print(f"Starting creation of {count} customer accounts...\n")
    
    created_count = 0
    errors = []
    
    used_mobiles = set()
    for i in range(1, count + 1):
        first = random.choice(FIRST_NAMES)
        last = random.choice(LAST_NAMES)
        name = f"{first} {last}"
        
        while True:
            mobile = f"9{random.randint(100000000, 999999999)}"
            if mobile not in used_mobiles:
                used_mobiles.add(mobile)
                break
                
        address = random.choice(CITIES)
        item_name = random.choice(GOLD_ITEMS)
        
        payload = {
            "name": name,
            "mobile": mobile,
            "address": address,
            "gold_item": {
                "asset_type": "gold",
                "item_name": item_name,
                "gross_weight": gross_weight,
                "stone_weight": 0.0,
                "purity_percentage": purity,
                "security_percentage": 20.0,
                "monthly_interest_rate": float(interest_rate),
                "months": 12,
                "actual_loan_amount": float(loan_amount),
                "locker": actual_locker,
                "is_privet": False,
                "pledge_date": date.today().isoformat(),
                "buy_gold_rate": gold_rate_10g,
                "buy_silver_rate": None
            }
        }
        
        data = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(
            f"{BACKEND_URL}/customers/",
            data=data,
            headers={"Content-Type": "application/json"}
        )
        
        try:
            with urllib.request.urlopen(req, timeout=10.0) as resp:
                if resp.status in (200, 201):
                    created_count += 1
                    print(f"[{i:02d}/{count}] OK: {name} ({mobile}) - Item: {item_name} - Loan: Rs {loan_amount:,.0f}")
                else:
                    errors.append(f"{name}: HTTP {resp.status}")
        except urllib.error.HTTPError as e:
            err_msg = e.read().decode()
            errors.append(f"{name}: HTTP {e.code} - {err_msg}")
            print(f"[{i:02d}/{count}] FAILED: {name} - {err_msg}")
        except Exception as e:
            errors.append(f"{name}: {str(e)}")
            print(f"[{i:02d}/{count}] ERROR: {str(e)}")
            
    print("\n" + "=" * 50)
    print(f"FINISHED: Successfully created {created_count}/{count} customer loan records.")
    if errors:
        print(f"Encountered {len(errors)} errors.")
    print("=" * 50)

if __name__ == "__main__":
    import sys
    count = int(sys.argv[1]) if len(sys.argv) > 1 else 20
    gold_val = float(sys.argv[2]) if len(sys.argv) > 2 else 2050000.0
    loan_amt = float(sys.argv[3]) if len(sys.argv) > 3 else 1250000.0
    rate = float(sys.argv[4]) if len(sys.argv) > 4 else 1.5
    locker = sys.argv[5] if len(sys.argv) > 5 else "locker 1"
    asset = sys.argv[6] if len(sys.argv) > 6 else "gold"

    add_loans(
        count=count,
        gold_value=gold_val,
        loan_amount=loan_amt,
        interest_rate=rate,
        locker_name=locker
    )

