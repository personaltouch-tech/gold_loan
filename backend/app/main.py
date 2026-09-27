from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config.database import engine, Base

from app.modules.user.models import User
from app.modules.auth.models import GoldRate
from app.modules.customer.models import Customer, GoldItem, SilverItem
from app.modules.unsecured_loan.model import UnsecuredLoanCustomer, UnsecuredLoans, nested_kisht

from app.modules.auth.router import router as auth_router
from app.modules.customer.router import router as customer_router
from app.modules.security.router import router as security_router
from app.modules.unsecured_loan.router import router as unsecured_loan_router

Base.metadata.create_all(bind=engine)

def auto_sync_columns():
    try:
        from sqlalchemy import inspect, text
        insp = inspect(engine)
        with engine.connect() as conn:
            for table_name, table in Base.metadata.tables.items():
                if insp.has_table(table_name):
                    existing_cols = {c['name'] for c in insp.get_columns(table_name)}
                    for col in table.columns:
                        if col.name not in existing_cols:
                            col_type = col.type.compile(engine.dialect)
                            conn.execute(text(f'ALTER TABLE "{table_name}" ADD COLUMN IF NOT EXISTS "{col.name}" {col_type}'))
            conn.commit()
    except Exception as e:
        print(e)

auto_sync_columns()

app = FastAPI(title="Gold Loan Risk Management API", redirect_slashes=False)

# Allow any port on localhost / 127.0.0.1
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://gold-loan-risk-management.vercel.app"],
    allow_origin_regex=r"^http://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth_router)
app.include_router(customer_router)
app.include_router(security_router)
app.include_router(unsecured_loan_router)

@app.get("/")
def root():
    return {"message": "Gold Loan API is running"}
