# Gold & Unsecured Loan Risk Management System

A comprehensive, enterprise-grade web application designed for financial institutions, NBFCs, and loan managers to manage secured (gold/silver) and unsecured loan portfolios, calculate real-time asset risk metrics, track customer accounts, manage secure document vaults, and monitor live market rates.

---

## 🚀 Tech Stack

### **Backend**
- **Framework:** [FastAPI](https://fastapi.tiangolo.com/) (Python 3.10+)
- **Database ORM:** [SQLAlchemy 2.0](https://www.sqlalchemy.org/) & [PostgreSQL](https://www.postgresql.org/)
- **Migrations:** [Alembic](https://alembic.sqlalchemy.org/)
- **Validation & Settings:** Pydantic v2
- **ASGI Server:** Uvicorn

### **Frontend**
- **Framework:** [React 19](https://react.dev/) + [Vite](https://vitejs.dev/)
- **Routing:** [React Router DOM v7](https://reactrouter.com/)
- **HTTP Client:** [Axios](https://axios-http.com/)
- **Styling & UI:** Modern Responsive Design with Dark/Light Theme Support & CSS Variables
- **Linter & Tooling:** Oxlint

---

## ✨ Features

- 🔑 **Authentication & Role-Based Access Control**: Secure user login with access levels (Admin / Sub-admin permissions) for protected routes and settings.
- 🟡 **Gold & Silver Calculator & Risk Engine**:
  - Live market rate integration (Gold 24k/22k/18k and Silver).
  - Real-time asset valuation, LTV (Loan-to-Value) calculation, net weight evaluation, and purity/deduction management.
  - Risk exposure analysis and automated loan risk status (Low / Medium / High Risk).
- 🤝 **Unsecured Loan Management**:
  - Track unsecured borrowers, loan amounts, interest rates, tenure, and disbursal details.
  - Interactive EMI installment & Kisht management tracking with payment status indicators.
  - Add, manage, and monitor unsecured loans with installment history.
- 📁 **Secure Vault & Folder Management**:
  - Upload, organize, and manage sensitive customer documents and loan records.
  - Secure PIN authentication and access controls for restricted files.
- 📊 **Dashboard & Advanced Analytics**:
  - High-level portfolio summaries: total loan portfolio value, risk distributions, active borrower counts, and market exposure.
  - Visual analytics breakdown across secured vs unsecured portfolios.
- 🎯 **Risk Assessment Hub**:
  - Centralized portfolio risk monitoring with alerts for high LTV and under-collateralized loans.
- 🌓 **Dark / Light Theme System**:
  - Full theme customization with seamless switching across all application pages.

---

## 📁 Repository Structure

```
Gold-Loan-Risk-Management/
├── backend/                  # FastAPI Backend API
│   ├── alembic/              # Alembic database migrations
│   ├── app/
│   │   ├── calculations/     # Gold & Silver risk calculation algorithms
│   │   ├── config/           # Database configuration & environment settings
│   │   ├── modules/          # Core Domain Modules
│   │   │   ├── auth/         # Authentication & Live Rate Management
│   │   │   ├── customer/     # Customer management & Gold/Silver Collateral
│   │   │   ├── security/     # Secure folder document vault & security PINs
│   │   │   ├── unsecured_loan/ # Unsecured loan & EMI/Kisht tracking
│   │   │   └── user/         # User roles, profiles & settings
│   │   └── main.py           # FastAPI application entry point
│   ├── .env                  # Backend environment variables
│   ├── alembic.ini           # Alembic config
│   ├── migrate.py            # Custom migration helper script
│   └── requirements.txt      # Python dependencies
│
└── frontend/                 # React Frontend Application
    ├── public/               # Static assets
    ├── src/
    │   ├── components/       # UI components (Navbar, Modals, Access Control)
    │   ├── context/          # React Contexts (AuthContext, ThemeContext)
    │   ├── pages/            # Application pages
    │   │   ├── Analytics/    # Portfolio & Exposure Analytics
    │   │   ├── Customer/     # Customer Portfolio Management
    │   │   ├── Dashboard/    # Portfolio Overview Dashboard
    │   │   ├── GoldCalculator/ # Gold/Silver Valuation & LTV Calculator
    │   │   ├── Login/        # User Login
    │   │   ├── RiskAssessment/ # Risk Monitoring Hub
    │   │   ├── SecureFolder/ # Encrypted Document Vault
    │   │   ├── Settings/     # User Settings & Sub-admin Access Control
    │   │   └── UnsecuredLoan/# Unsecured Loans & EMI/Kisht Management
    │   ├── service/          # API service layer (Axios modules)
    │   ├── App.jsx           # Root application component & Router configuration
    │   └── main.jsx          # Application entry point
    ├── package.json          # Node dependencies & scripts
    └── vite.config.js        # Vite configuration
```

---

## 🛠️ Getting Started

### **Prerequisites**
- Python 3.10+ installed
- Node.js 18+ and npm installed
- PostgreSQL database instance running

---

### **1. Backend Setup**

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Create and activate a virtual environment:
   - **Windows (PowerShell):**
     ```powershell
     python -m venv .venv
     .\.venv\Scripts\Activate.ps1
     ```
   - **Linux/macOS:**
     ```bash
     python3 -m venv .venv
     source .venv/bin/activate
     ```

3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Configure Environment Variables:
   Create or edit `.env` inside the `backend/` directory:
   ```env
   DATABASE_URL=postgresql://postgres:yourpassword@localhost:5432/gold_loan_db
   SECRET_KEY=your_secret_key_here
   ```

5. Run Database Migrations:
   ```bash
   python migrate.py
   # or using alembic directly
   alembic upgrade head
   ```

6. Start the FastAPI Development Server:
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```
   The API will be accessible at: `http://localhost:8000`  
   Interactive API documentation available at: `http://localhost:8000/docs`

---

### **2. Frontend Setup**

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install Node dependencies:
   ```bash
   npm install
   ```

3. Start the Vite Development Server:
   ```bash
   npm run dev
   ```
   The application will be running at `http://localhost:5173`.

---

## 🧪 Available Scripts

### **Frontend**
- `npm run dev`: Starts the local development server.
- `npm run build`: Builds the production bundle.
- `npm run preview`: Previews the production build locally.
- `npm run lint`: Runs Oxlint code verification.

---

## 🛡️ License

This project is proprietary and intended for authorized financial management use.
m run preview`: Previews the production build locally.
- `npm run lint`: Runs Oxlint code verification.

---

## 🛡️ License

This project is proprietary and intended for authorized financial management use.
