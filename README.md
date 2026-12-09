# 🪙 Gold Loan Risk Management System

A full-stack **Gold, Silver & Unsecured Loan Management and Risk Analytics ERP** built with **FastAPI**, **SQLAlchemy / PostgreSQL**, and **React 19 + Vite**.

Designed for jewellery lenders and bullion finance operations, the platform tracks collateral appraisals (stone deductions, purity, security margins), live market Loan-to-Value (LTV) risk, physical locker inventories, multi-tier top-up loan stacks, unsecured credit lines with installment (*kisht*) tracking, and full customer passbook histories.

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    UI["React 19 + Vite SPA\n(Dark/Light Theme • EN/HI/GU)"] --> Cache["DataCache + Route Prefetcher\n(In-Flight Deduplication • Idle Chunk Preload)"]
    Cache --> API["Axios Client\n(VITE_API_BASE_URL)"]
    API --> FastAPI["FastAPI Backend + GZip\n(Python 3.11 • Pydantic v2)"]
    FastAPI --> Calc["Financial Engines\n(gold_calc • silver_calc • loan_calc • unsecured)"]
    FastAPI --> DB[("PostgreSQL / SQLAlchemy 2.0\nAuto Schema Sync & Indexes")]
```

---

## ✨ Core Features

### 1. 🟡 Gold & Silver Collateral Appraisal & Dashboard (`/dashboard`)
- **Bullion Standard Valuation:** Gold priced per **10g (24K)** and Silver priced per **1kg**.
- **Weight & Purity Breakdown:** Deducts stone weight from gross weight for net weight, applies purity percentage (`99.9%`, `91.6%`, `83.3%`, `75.0%`, or custom), and calculates maximum loan after a configurable security margin.
- **Portfolio Filters:** Filter by search (name/mobile), asset type (All / Gold Only / Silver Only), and physical locker, with pagination (`15 / 25 / 50 / 100 / All`).

### 2. ⚡ Multi-Tier Loan Stack & Adaptive Interest Engine
- **Parent & Child (Top-Up) Loans:** Issue additional child loans against spare collateral limit under the same pledged item without opening a duplicate customer entry.
- **Commercial 30-Day Monthly Standard:** Day-wise interest (`Principal × Monthly Rate / 100 ÷ 30`) with a **15-day minimum** on fresh loans, switching to strict day-wise accrual after repayment resets.
- **Waterfall Repayments:** Payments clear accrued interest first, then newest child principal, and finally parent principal.

### 3. 🚨 Real-Time LTV Risk Assessment (`/risk-assessment`)
- Compares every active loan's recoverable debt against today's live gold and silver market prices.
- Classifies collateral risk into **SAFE**, **WARNING** (≥ 90% of current value), and **HIGH RISK** (recoverable debt exceeds collateral value), with a live navbar badge count.

### 4. 📊 Investment Analytics (`/analytics`)
- Multi-year and monthly portfolio visualizations tracking disbursements, recoveries, metal weights, and interest trends.

### 5. 🔐 Locker Vault & Metal Inventory (`/lockers`)
- View **total lockers**, occupied vs. empty counts, and active loan exposure across the vault.
- Inspect every **Gold** and **Silver** item stored inside each locker (weights, purity, customer details, pledge date, outstanding loan, `OPEN` vs `CLOSED` status).
- Filter by metal (`All`, `Gold Available`, `Silver Available`, `Empty Lockers`), loan status, or search by locker/item/customer, with safe deletion protection for non-empty lockers.

### 6. 📖 Scalable Customer History & Ledger (`/all-records`)
- Unified archive combining **Gold**, **Silver**, **Unsecured Loans**, **Old/Private**, and **Deleted** records.
- **Server-Side Pagination & Lazy Scroll:** Uses `GET /customers/all_record/paginated` to hydrate only the active page (`10 / 25 / 50 / 100` rows) or append batches smoothly via `IntersectionObserver` (**Lazy Scroll** mode).
- **Customer Passbook & Exports:** Full customer ledger view, audit history modal, printable account statements, and chunked CSV export.

### 7. 🤝 Unsecured Loan & Kisht Management (`/unsecured-loan`)
- Collateral-free personal loan portfolio with separate **Interest Kisht** and **Principal Reduction** payments, installment chip history, and per-customer summaries.

### 8. 🔒 Security Layers, Private Vault & Cover Lock
- **Cover Lock & Decoy Calculator (`/calculator`):** Instantly switch to a working Gold Purity & Price Calculator (`Ctrl + L`) that locks the dashboard until the user password is re-verified.
- **Action-Level PIN Protection (`/settings`):** Toggle bcrypt-hashed security passwords independently for actions like `ADD_CUSTOMER`, `EDIT_ITEM`, `LOCKER_OPEN`, `ANALYTICS_VIEW`, `RISK_ASSESSMENT_VIEW`, `UNSECURED_LOAN_VIEW`, etc.
- **Secure Folder (`/secure-folder`):** Isolated compartment for private/old-customer records (`is_privet=True`).

### 9. 🌐 Multi-Language, Theme, Simulation Date & Shortcuts
- **Languages:** English (`EN`), Hindi (`HI`), and Gujarati (`GU`) via `i18next`.
- **Themes:** Executive Obsidian & Gold Dark Mode and High-Contrast Light Mode.
- **Simulation Date:** Test historical or future interest and LTV risk directly from login or Settings.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Python 3.11+, FastAPI `0.141.1`, Uvicorn `0.52.1`, Pydantic `2.13.4`, Pydantic Settings `2.15.0`, `bcrypt` |
| **Database** | PostgreSQL, SQLAlchemy `2.0.51`, `psycopg2-binary 2.9.12` |
| **Frontend** | React `19.2.8`, Vite `8.2.0`, React Router `7.18.2`, Axios `1.19.0`, `i18next 26.4.0`, `lucide-react 1.48.0` |
| **Tooling** | `oxlint 1.75.0`, Vite code-splitting & chunk prefetching |

---

## 📁 Project Structure

```text
Gold-Loan-Risk-Management/
├── backend/
│   ├── app/
│   │   ├── calculations/
│   │   │   ├── gold_calc.py               # Gold valuation, net/pure weight & LTV logic
│   │   │   ├── silver_calc.py             # Silver valuation & collateral metrics
│   │   │   ├── loan_calc.py               # 15-day min & day-wise interest calculator
│   │   │   └── unsecured_gold_loan.py     # Unsecured loan interest & day calculations
│   │   ├── config/
│   │   │   ├── database.py                # SQLAlchemy engine, pooling & SessionLocal
│   │   │   └── settings.py                # Pydantic BaseSettings (.env loader)
│   │   ├── modules/
│   │   │   ├── auth/                      # Login, password verify, Gold/Silver daily rates
│   │   │   ├── customer/
│   │   │   │   ├── controllers/
│   │   │   │   │   ├── analytics_controller.py
│   │   │   │   │   ├── customer_item_controller.py
│   │   │   │   │   ├── dashboard_controller.py   # Dashboards & paginated history
│   │   │   │   │   ├── loan_stack_controller.py  # Parent/child loans & payments
│   │   │   │   │   └── locker_controller.py      # Locker CRUD & vault inventory
│   │   │   │   ├── controller.py          # Central customer controller facade
│   │   │   │   ├── models.py              # Customer, GoldItem, SilverItem, locker, LoanAccount, LoanPayment*
│   │   │   │   ├── router.py              # /customers/* routes
│   │   │   │   └── schema.py              # Pydantic request schemas & validators
│   │   │   ├── security/                  # Per-action PIN settings & verification
│   │   │   ├── unsecured_loan/            # UnsecuredLoanCustomer, UnsecuredLoans, nested_kisht
│   │   │   └── user/                      # User model
│   │   └── main.py                        # FastAPI app, GZip, CORS, auto_sync_columns()
│   ├── utils/                             # Password hashing utilities (bcrypt)
│   ├── migrate.py                         # Legacy column migration helper script
│   ├── Procfile                           # Production start command
│   └── requirements.txt                   # Python dependencies
├── frontend/
│   ├── src/
│   │   ├── components/                    # Navbar, Footer, SecurityPopup, Modals, KeyboardShortcuts
│   │   ├── context/                       # AuthContext, ThemeContext
│   │   ├── locales/                       # en/, hi/, gu/ translation.json
│   │   ├── pages/
│   │   │   ├── addcustomer/               # Customer onboarding & pledge form
│   │   │   ├── AllRecords/                # Paginated & Lazy-Scroll History + CustomerLedgerDetail
│   │   │   ├── Analytics/                 # Investment analytics charts
│   │   │   ├── Customer/                  # AddItemModal, EditItemModal, ManageLoansModal, CustomerHistoryModal
│   │   │   ├── Dashboard/                 # Public secured portfolio dashboard
│   │   │   ├── GoldCalculator/            # Cover-lock Gold Purity & Price Calculator
│   │   │   ├── Lockers/                   # Locker Vault & Metal Inventory page
│   │   │   ├── Login/                     # Login + daily rate initialization
│   │   │   ├── RiskAssessment/            # Daily LTV risk monitor
│   │   │   ├── SecureFolder/              # Private/old-customer vault
│   │   │   ├── Settings/                  # Security controls, presets, rates & danger zone
│   │   │   └── UnsecuredLoan/             # Unsecured loans & kisht modals
│   │   ├── routes/
│   │   │   ├── ProtectedRoute.jsx         # Session & cover-lock guard
│   │   │   └── routePrefetch.js           # Idle chunk preloader & hover route/data prefetch
│   │   ├── service/
│   │   │   ├── api.js                     # Axios instance & auth APIs
│   │   │   ├── customerService.js         # Secured, locker, history & analytics APIs
│   │   │   ├── dataCache.js               # In-memory TTL cache + in-flight deduplication
│   │   │   ├── i18n.js                    # i18next configuration
│   │   │   ├── presetService.js           # Custom item & purity presets
│   │   │   ├── securityApi.js             # Security settings & PIN verification APIs
│   │   │   └── unsecuredLoanService.js    # Unsecured loan & kisht APIs
│   │   ├── utils/                         # duration.js, validation.js
│   │   ├── App.jsx                        # Route registry
│   │   └── main.jsx                       # App entry point
│   ├── package.json
│   └── vite.config.js
├── seed_custom_loans.py                   # Sample loan seeder script
└── stress_test.py                         # Multi-threaded load & data seeding utility
```

---

## 🧭 Frontend Routes & Keyboard Shortcuts

| Route | Page | Shortcut |
| :--- | :--- | :---: |
| `/` | Login & Session Rates | — |
| `/dashboard` | Secured Loan Dashboard | `1` |
| `/analytics` | Investment Analytics | `2` |
| `/risk-assessment` | Daily Risk Assessment | `3` |
| `/settings` | Security, Rates & Danger Zone | `4` |
| `/unsecured-loan` | Unsecured Loan Portfolio | `5` |
| `/lockers` | Locker Vault & Metal Inventory | `6` |
| `/all-records` | Customer History & Ledger | — |
| `/secure-folder` | Old / Private Customer Vault | — |
| `/calculator` | Cover Lock / Gold Calculator | `Ctrl + L` |

**Global Shortcuts:**
- `Ctrl + C`: Open Add Customer modal (on Dashboard, Secure Folder, and Unsecured Loan pages when no text is selected)
- `Alt + R`: Focus and select the active search bar
- `Esc`: Close the topmost open modal or mobile drawer

---

## 🔌 Backend API Overview

Interactive Swagger docs are available at `http://localhost:8000/docs` when running the backend.

### Authentication (`/auth`)
- `POST /auth/login` — Authenticate user and record/update market Gold & Silver rates for `simulation_date`
- `POST /auth/verify-password` — Verify user password (used by Cover Lock)
- `POST /auth/update-rates` — Update Gold/Silver rates and simulation date

### Customers, Collateral, Lockers & History (`/customers`)
- `GET /customers/` — Public secured portfolio summary
- `GET /customers/privet_customers` — Private/old-customer portfolio summary
- `GET /customers/all_record` — Full historical records (used by Settings Danger Zone)
- `GET /customers/all_record/paginated` — Server-side paginated & filtered history (`page`, `page_size`, `search`, `metal`, `category`, `loan_status`, `today_date`)
- `POST /customers/` — Create customer with initial gold/silver pledge
- `POST /customers/{customer_id}/items` — Add item to existing customer
- `PUT /customers/items/{item_id}` — Update item appraisal & parent loan
- `DELETE /customers/items/{item_id}` — Soft-delete item & close its loans
- `DELETE /customers/hard/{customer_id}` — Permanently delete customer & items
- `GET /customers/get_locker` | `POST /customers/create_locker` | `PUT /customers/update_locker/{locker_id}` | `DELETE /customers/delete_locker/{locker_id}`
- `GET /customers/lockers/inventory` — Vault summary + Gold/Silver items inside every locker
- `GET /customers/loan-stack/{item_type}/{item_id}` — Item loan stack details
- `POST /customers/child-loan` — Issue top-up child loan
- `POST /customers/loan-payment` — Record waterfall loan repayment
- `PUT /customers/loans/{loan_id}` — Update loan account terms
- `GET /customers/history/{customer_id}` — Item loan & transaction passbook history
- `POST /customers/daily-snapshot` — Daily LTV risk snapshot
- `GET /customers/analytics-history` — Monthly/yearly portfolio analytics

### Unsecured Loans (`/unsecured-loans`)
- `GET /unsecured-loans/get_unsecured_loans/` — Fetch active unsecured customers, loans & kishts
- `POST /unsecured-loans/` — Create unsecured customer + loan
- `POST /unsecured-loans/add_loan` — Add loan to existing unsecured customer
- `PUT /unsecured-loans/update_unsecured_loan/` — Update unsecured loan terms
- `DELETE /unsecured-loans/{loan_id}` — Soft-delete unsecured loan
- `DELETE /unsecured-loans/delete_customer/{customer_id}` — Soft-delete unsecured customer & loans
- `POST /unsecured-loans/add_kishat/{loan_id}` — Record interest or principal kisht payment

### Security (`/security`)
- `GET /security/settings` — List all action-level protection flags
- `PUT /security/settings/{action}` — Enable/disable protection & update bcrypt PIN/password
- `POST /security/verify` — Verify PIN/password for a protected action
- `POST /security/settings-access` — Verify Settings access gate

---

## 🧮 Core Financial Formulas

### Net Weight, Pure Weight & Pledge Value
$$\text{Net Weight} = \max(0,\; \text{Gross Weight} - \text{Stone Weight})$$

$$\text{Pure Weight} = \text{Net Weight} \times \frac{\text{Purity \%}}{100}$$

$$\text{Gold Pledge Value} = \text{Pure Weight} \times \frac{\text{Gold Rate (per 10g)}}{10}, \qquad \text{Silver Pledge Value} = \text{Pure Weight} \times \frac{\text{Silver Rate (per 1kg)}}{1000}$$

$$\text{Suggested Max Loan} = \text{Pledge Value} \times \left(1 - \frac{\text{Security Margin \%}}{100}\right)$$

### Adaptive Interest Calculation
$$\text{Effective Days} = \begin{cases} \max(15,\; \text{Days Elapsed}) & \text{fresh loan / prior to repayment} \\ \text{Days Elapsed} & \text{post-repayment rolling period} \end{cases}$$

$$\text{Total Interest} = \text{Outstanding Principal} \times \frac{\text{Monthly Rate \%}}{100} \times \frac{\text{Effective Days}}{30}$$

$$\text{Recoverable Amount} = \text{Outstanding Principal} + \text{Total Interest}$$

---

## 🚀 Installation & Running Locally

### Prerequisites
- **Python 3.11+**
- **Node.js 18+**
- **PostgreSQL** (running locally or hosted, e.g., Railway / Neon)

### 1. Backend Setup

1. Navigate into `backend`:
   ```bash
   cd backend
   ```
2. Create and activate a virtual environment:
   ```powershell
   # Windows PowerShell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   ```
   ```bash
   # Linux / macOS
   python3 -m venv .venv
   source .venv/bin/activate
   ```
3. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Create `backend/.env`:
   ```env
   DATABASE_URL="postgresql://postgres:your_password@localhost:5432/gold_loan"
   ```
   > **Note:** On startup, `app/main.py` automatically creates tables (`Base.metadata.create_all`), adds missing columns, creates performance indexes (`auto_sync_columns()`), and backfills `pledge_value`.
5. Start the API server (run from inside `backend/` so `.env` is loaded):
   ```powershell
   # Recommended on Windows (avoids Application Control blocks on uvicorn.exe):
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
   ```
   - Backend API: `http://localhost:8000`
   - Swagger UI: `http://localhost:8000/docs`

### 2. Frontend Setup

1. Navigate into `frontend`:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. (Optional) Create `frontend/.env` to point to your local backend (defaults to the configured production Railway URL if omitted):
   ```env
   VITE_API_BASE_URL=http://localhost:8000
   ```
4. Start the Vite dev server:
   ```bash
   npm run dev
   ```
   - Frontend App: `http://localhost:5173`

### 3. Lint, Build & Load Testing

- **Frontend lint & production build:**
  ```bash
  cd frontend
  npm run lint
  npm run build
  ```
- **Seed sample loans / stress test backend:**
  ```bash
  python seed_custom_loans.py
  python stress_test.py
  ```
- **Production backend start (`backend/Procfile`):**
  ```text
  web: uvicorn app.main:app --host 0.0.0.0 --port $PORT
  ```

---

## ⚡ Performance Optimizations Built In
- **Backend:** `GZipMiddleware` (minimum 1KB), SQLAlchemy connection pooling (`pool_size=10`, `max_overflow=15`, `pool_pre_ping=True`), bulk `selectinload`/`joinedload` + chunked loan prefetching, automated composite indexes, and server-side paginated history (`/customers/all_record/paginated`).
- **Frontend:** `DataCache` 5-minute TTL caching + in-flight request deduplication, `SecurityPopup` cached settings lookup, idle route chunk preloading (`routePrefetch.js`), hover/focus prefetching on navigation tabs, and `Paged` / `IntersectionObserver` **Lazy Scroll** modes on Customer History.
