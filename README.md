# Gold Loan Risk Management System

A comprehensive web application designed for financial institutions and non-banking financial companies (NBFCs) to manage gold and silver loan portfolios, calculate real-time asset risk metrics, track customer accounts, and monitor live metal rates.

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
- **Linter & Tooling:** Oxlint
- **Styling:** Custom Vanilla CSS with modern, responsive layouts

---

## ✨ Features

- 🔑 **Authentication & Authorization**: Secure user login and role-based access control.
- 📊 **Risk Calculation Engine**: Dedicated calculation modules for Gold (`gold_calc.py`) and Silver (`silver_calc.py`) to evaluate LTV (Loan-to-Value), purity, margin safety, and risk exposure.
- 📈 **Live Gold/Silver Rate Tracking**: Real-time rate management for dynamic valuation of collateral.
- 👤 **Customer & Item Management**: Manage customer portfolios, collateralized gold/silver items, item addition, editing, and valuation breakdowns.
- 📉 **Dashboard Analytics**: High-level overview of portfolio exposure, high-risk loans, and market rate updates.

---

## 📁 Repository Structure

```
Gold-Loan-Risk-Management/
├── backend/                  # FastAPI Backend API
│   ├── alembic/              # Alembic database migrations
│   ├── app/
│   │   ├── calculations/     # Gold & Silver risk calculation algorithms
│   │   ├── config/           # Database configuration & environment settings
│   │   ├── modules/          # Domain modules (auth, customer, user)
│   │   └── main.py           # FastAPI application entry point
│   ├── .env                  # Backend environment variables
│   ├── alembic.ini           # Alembic config
│   ├── migrate.py            # Custom migration helper script
│   └── requirements.txt      # Python dependencies
│
└── frontend/                 # React Frontend Application
    ├── public/               # Static assets
    ├── src/
    │   ├── components/       # Reusable UI components
    │   ├── context/          # React context providers (Auth context, etc.)
    │   ├── pages/            # Application pages (Dashboard, Customer, Login)
    │   ├── routes/           # Router definitions
    │   ├── service/          # API service layer (Axios)
    │   ├── App.jsx           # Root application component
    │   └── main.jsx          # Entry point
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
   The application will be running at `http://localhost:5173` (or as displayed in terminal).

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
