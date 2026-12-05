# 🪙 Gold & Silver Loan Management ERP System

A modern, high-velocity, collateral-backed lending platform and risk management ERP designed for retail jewellers, pawn brokers, and private gold finance institutions.

The system treats precious metals (Gold & Silver) as active, dynamic assets—continuously calculating pure metal weights, stone deductions, live market valuations, real-time Loan-to-Value (LTV) risk, locker vault allocations, and multi-tier sub-loan (Kist) stacks with exact day-wise interest accounting.

---

## 🌟 Key Highlights & Core Features

### 1. 🟡 Precision Gold & Silver Appraisal Engine
- **Stone Weight Deductions:** Automatically subtracts stone/wax weight from gross weight to obtain certified net metal weight.
- **Purity Factor Calculations:** Supports 24K (99.9%), 22K (91.6%), 20K (84.0%), 18K (75.0%), or custom purity percentages.
- **Indian Bullion Standard Pricing:** Gold rated per 10 grams and Silver per 1 kg based on live market spot prices.
- **Security Margin & Suggested Max Loan:** Applies customizable risk buffers (e.g., 15%–25% security margin) to prevent over-disbursement.

### 2. ⚡ Multi-Tier Loan Stack (Parent + Child / Kist Loans)
- **Top-Up Borrowing against Collateral:** Customers can borrow additional funds (Kist) against spare collateral limit without releasing the jewellery or opening a duplicate pledge account.
- **Independent Tracking:** Sub-loans maintain individual disbursement dates, sequence numbers, interest rates, and balances under the parent collateral account.

### 3. 📐 Adaptive Interest Engine & Waterfall Repayments
- **Commercial 30-Day Monthly Standard:** Standardized daily interest rate formula ($\text{Principal} \times \text{Rate} / 100 \div 30$).
- **15-Day Minimum on Fresh Loans:** Protects the lender by guaranteeing a minimum 15-day interest charge on brand new pledges settled early.
- **Day-Wise Post-Payment Reset:** Once past interest is cleared and principal is amortized, the 15-day lock is released. Subsequent interest is billed strictly day-wise from Day 0 (e.g., 1 day elapsed = exactly 1 day of interest).
- **Waterfall Settlement:** Repayments prioritize clearing all outstanding accrued interest first before amortizing the principal balance.

### 4. 🚨 Real-Time LTV Risk Radar & Default Prevention
- **Dynamic Re-pricing:** Continuously evaluates outstanding debt against live daily gold/silver market prices.
- **Automated Alerts:**
  - 🟢 **SAFE:** Total debt is well below 90% of current collateral market value.
  - 🟡 **WARNING:** Total debt enters the 90%–100% margin threshold.
  - 🔴 **HIGH RISK:** Total debt exceeds 100% of collateral value (negative equity / default risk).

### 5. 📖 Passbook-Style Customer Statement Ledger
- **Clean 1-Row-per-Payment History:** Clear, easy-to-read financial passbook showing Payment Date, Cash Paid, Interest Cleared, Principal Reduced, and Remaining Balance.
- **Printable Account Statements:** Instant generation of customer receipts and ledger statements.

### 6. 🔐 Physical Vault & Locker Mapping
- Binds pledged jewellery pouches to physical locker locations (`Locker A`, `Locker B`, etc.).
- Real-time locker occupancy and vacancy tracking.
- Automatic locker release upon full loan settlement.

### 7. 🛡️ Secure Folder (Private Ledger)
- Isolated, PIN/Password-protected compartment for confidential customer pledges and private transactions.
- Separate private dashboard and analytics shielded from general counter staff.

### 8. 🤝 Unsecured Credit & Kisht Management
- Built-in personal loan ledger for non-collateral loans.
- Installment (Kisht) scheduling, payment allocations, and day-wise interest computation.

### 9. 🕒 Simulation Date & Time-Travel Controller
- Global simulation date selector enabling lenders to advance dates to audit future interest, simulate settlements, or record backdated transactions accurately.

---

## 🛠️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend API** | [FastAPI](https://fastapi.tiangolo.com/) (Python 3.11), Pydantic v2, Uvicorn |
| **Database & ORM** | [PostgreSQL](https://www.postgresql.org/), [SQLAlchemy 2.0](https://www.sqlalchemy.org/), [Alembic](https://alembic.sqlalchemy.org/) |
| **Frontend UI** | [React 19](https://react.dev/), [Vite 8](https://vitejs.dev/), JavaScript (ESNext) |
| **Styling & Icons** | Vanilla Modern CSS, Lucide React, Custom Dark/Light Theme Variables |
| **State & HTTP** | React Context API, Axios, React Toastify |

---

## 📁 Repository Structure

```
gold-loan-system/
├── backend/
│   ├── alembic/                      # Database migrations
│   ├── app/
│   │   ├── calculations/             # Core mathematical financial engines
│   │   │   ├── gold_calc.py          # Gold valuation, net weight & LTV risk logic
│   │   │   ├── silver_calc.py        # Silver valuation & collateral metrics
│   │   │   ├── loan_calc.py          # Dual-mode (15-day / day-wise) interest engine
│   │   │   └── unsecured_gold_loan.py# Unsecured loan & kisht calculations
│   │   ├── config/                   # Database connection & Pydantic environment settings
│   │   ├── modules/
│   │   │   ├── auth/                 # User authentication & daily bullion rates
│   │   │   ├── customer/             # Customer accounts, collateral & loan stacks
│   │   │   │   ├── controllers/      # Dashboard, LoanStack, Item & Analytics controllers
│   │   │   │   ├── models.py         # SQLAlchemy relational database models
│   │   │   │   └── schema.py         # Request/Response validation schemas
│   │   │   ├── security/             # Secure folder PIN authentication & access control
│   │   │   ├── unsecured_loan/       # Unsecured credit service & routes
│   │   │   └── user/                 # Sub-admin permissions & profiles
│   │   └── main.py                   # FastAPI application root & middleware setup
│   ├── .env                          # Backend database credentials & secrets
│   └── requirements.txt              # Python package dependencies
│
└── frontend/
    ├── public/                       # Static public assets
    ├── src/
    │   ├── assets/                   # Images, badges, gold/silver metal emblems
    │   ├── components/               # Reusable UI modules (Navbar, Modals, SplitNumber)
    │   ├── context/                  # AuthContext, ThemeContext
    │   ├── pages/
    │   │   ├── addcustomer/          # New customer registration & jewellery pledge
    │   │   ├── AllRecords/           # Comprehensive ledger of all active & closed accounts
    │   │   ├── Analytics/            # Portfolio charts, disbursement & recovery trends
    │   │   ├── Customer/             # ManageLoansModal, CustomerHistoryModal, EditItemModal
    │   │   ├── Dashboard/            # Real-time portfolio overview & LTV alert radar
    │   │   ├── GoldCalculator/       # Counter-side quick estimation calculator
    │   │   ├── Login/                # Secure authentication portal
    │   │   ├── RiskAssessment/       # Centralized collateral default monitoring hub
    │   │   ├── SecureFolder/         # PIN-guarded private loan compartment
    │   │   ├── Settings/             # Daily rate configuration, lockers & system settings
    │   │   └── UnsecuredLoan/        # Non-collateral personal credit & kisht manager
    │   ├── service/                  # Axios API communication services
    │   ├── utils/
    │   │   ├── duration.js           # Smart loan duration formatter (Years, Months, Days)
    │   │   └── validation.js         # Input sanitation & decimal formatters
    │   ├── App.jsx                   # React Router route registry
    │   └── main.jsx                  # React application bootstrap
    ├── package.json                  # Frontend dependencies & build scripts
    └── vite.config.js                # Vite bundler configuration
```

---

## 🧮 Mathematical Formulas & Financial Engine

### 1. Net Gold Weight & Pledge Value
$$\text{Net Weight} = \max\left(0, \text{Gross Weight} - \text{Stone Weight}\right)$$
$$\text{Pure Gold Weight} = \text{Net Weight} \times \left(\frac{\text{Purity Percentage}}{100}\right)$$
$$\text{Pledge Value} = \text{Pure Gold Weight} \times \left(\frac{\text{Buy Rate per 10g}}{10}\right)$$
$$\text{Suggested Max Loan} = \text{Pledge Value} \times \left(1 - \frac{\text{Security Margin \%}}{100}\right)$$

### 2. Adaptive Interest Calculation
$$\text{Daily Interest} = \frac{\text{Outstanding Principal} \times (\text{Monthly Rate} / 100)}{30}$$

$$\text{Effective Days} = \begin{cases} 
\max(15, \text{Days Elapsed}) & \text{if Initial Period (Fresh Loan)} \\
\text{Days Elapsed} & \text{if Rolling Period (Post-Repayment)}
\end{cases}$$

$$\text{Total Interest Due} = \text{Outstanding Principal} \times \left(\frac{\text{Monthly Rate}}{100}\right) \times \left(\frac{\text{Effective Days}}{30}\right)$$

$$\text{Total Recoverable Amount} = \text{Outstanding Principal} + \text{Total Interest Due}$$

---

## 🚀 Installation & Setup Guide

### Prerequisites
- **Python:** 3.10 or higher
- **Node.js:** 18.x or higher
- **PostgreSQL:** Running instance

---

### Step 1: Backend Setup

1. **Navigate to the backend directory:**
   ```bash
   cd backend
   ```

2. **Create and activate a Python virtual environment:**
   - **Windows (PowerShell):**
     ```powershell
     python -m venv .venv
     .\.venv\Scripts\Activate.ps1
     ```
   - **Linux / macOS:**
     ```bash
     python3 -m venv .venv
     source .venv/bin/activate
     ```

3. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Configure environment variables:**
   Ensure `backend/.env` exists with your database connection details:
   ```env
   DATABASE_URL=postgresql://postgres:your_password@localhost:5432/gold_loan_db
   SECRET_KEY=your_secret_jwt_key
   ```

5. **Run Database Migrations:**
   ```bash
   alembic upgrade head
   ```

6. **Start the FastAPI Development Server:**
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```
   - API Endpoint: `http://localhost:8000`
   - Interactive OpenAPI Docs: `http://localhost:8000/docs`

---

### Step 2: Frontend Setup

1. **Navigate to the frontend directory:**
   ```bash
   cd ../frontend
   ```

2. **Install Node dependencies:**
   ```bash
   npm install
   ```

3. **Start the Vite development server:**
   ```bash
   npm run dev
   ```
   - Application URL: `http://localhost:5173`

4. **Build for Production:**
   ```bash
   npm run build
   ```

---

## 🔒 Security & Data Integrity
- **Role-Based Access Control (RBAC):** Admin and Sub-admin user roles with restricted route navigation.
- **PIN Authorization:** High-sensitivity actions (Settings access, private vault entry) require verified master PIN authentication.
- **Transactional Integrity:** Repayments, principal reductions, and date shifts are wrapped in atomic SQLAlchemy database transactions (`db.commit()` / `db.rollback()`).

---

## 📄 License
This software is proprietary and intended for authorized financial management and jewellery lending operations. All rights reserved.
