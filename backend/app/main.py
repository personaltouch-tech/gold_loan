from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from app.config.database import engine, Base
from app.middleware.idempotency import IdempotencyMiddleware

from app.modules.user.models import User
from app.modules.auth.models import GoldRate
from app.modules.customer.models import Customer, GoldItem, SilverItem, GoldSilverItem, LoanAccount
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
            # Auto-create performance indexes if they don't exist yet
            try:
                conn.execute(text('CREATE INDEX IF NOT EXISTS ix_gold_items_customer_id ON gold_items (customer_id);'))
                conn.execute(text('CREATE INDEX IF NOT EXISTS ix_gold_items_privet_active ON gold_items (is_privet, is_active);'))
                conn.execute(text('CREATE INDEX IF NOT EXISTS ix_gold_items_locker_id ON gold_items (locker_id);'))
                conn.execute(text('CREATE INDEX IF NOT EXISTS ix_silver_items_customer_id ON silver_items (customer_id);'))
                conn.execute(text('CREATE INDEX IF NOT EXISTS ix_silver_items_privet_active ON silver_items (is_privet, is_active);'))
                conn.execute(text('CREATE INDEX IF NOT EXISTS ix_silver_items_locker_id ON silver_items (locker_id);'))
                conn.execute(text('CREATE INDEX IF NOT EXISTS ix_gold_silver_items_customer_id ON gold_silver_items (customer_id);'))
                conn.execute(text('CREATE INDEX IF NOT EXISTS ix_gold_silver_items_privet_active ON gold_silver_items (is_privet, is_active);'))
                conn.execute(text('CREATE INDEX IF NOT EXISTS ix_gold_silver_items_locker_id ON gold_silver_items (locker_id);'))
                conn.execute(text('CREATE INDEX IF NOT EXISTS ix_loan_accounts_lookup ON loan_accounts (item_id, item_type, status);'))
                conn.execute(text('CREATE INDEX IF NOT EXISTS ix_loan_accounts_active ON loan_accounts (is_active);'))
                conn.execute(text('CREATE INDEX IF NOT EXISTS ix_loan_payments_loan_id ON loan_payments (loan_id);'))
                conn.execute(text('CREATE INDEX IF NOT EXISTS ix_loan_allocations_loan_id ON loan_payment_allocations (loan_id);'))
                conn.execute(text('CREATE INDEX IF NOT EXISTS ix_unsecured_loans_cust_active ON unsecured_loans (customer_id, is_active);'))
                conn.execute(text('CREATE INDEX IF NOT EXISTS ix_nested_kisht_loan_active ON nested_kisht (loan_id, is_active);'))
            except Exception:
                pass

            # Backfill loan_accounts.is_active for existing rows added via ALTER TABLE
            try:
                conn.execute(text("UPDATE loan_accounts SET is_active = TRUE WHERE is_active IS NULL"))
            except Exception:
                pass

            # Auto-backfill pledge_value for existing records if null or 0.0
            try:
                if engine.dialect.name == "postgresql":
                    conn.execute(text("""
                        UPDATE gold_items 
                        SET pledge_value = ROUND(
                            CAST((GREATEST(0.0, gross_weight - COALESCE(stone_weight, 0.0)) * (purity_percentage / 100.0) * (buy_gold_rate / 10.0)) AS numeric), 
                            2
                        )
                        WHERE pledge_value IS NULL OR pledge_value = 0.0;
                    """))
                    conn.execute(text("""
                        UPDATE silver_items 
                        SET pledge_value = ROUND(
                            CAST((GREATEST(0.0, gross_weight - COALESCE(stone_weight, 0.0)) * (purity_percentage / 100.0) * (buy_silver_rate / 1000.0)) AS numeric), 
                            2
                        )
                        WHERE pledge_value IS NULL OR pledge_value = 0.0;
                    """))

                elif engine.dialect.name == "sqlite":
                    conn.execute(text("""
                        UPDATE gold_items 
                        SET pledge_value = ROUND(
                            (CASE WHEN (gross_weight - IFNULL(stone_weight, 0.0)) > 0 THEN (gross_weight - IFNULL(stone_weight, 0.0)) ELSE 0.0 END) 
                            * (purity_percentage / 100.0) * (buy_gold_rate / 10.0), 
                            2
                        )
                        WHERE pledge_value IS NULL OR pledge_value = 0.0;
                    """))
                    conn.execute(text("""
                        UPDATE silver_items 
                        SET pledge_value = ROUND(
                            (CASE WHEN (gross_weight - IFNULL(stone_weight, 0.0)) > 0 THEN (gross_weight - IFNULL(stone_weight, 0.0)) ELSE 0.0 END) 
                            * (purity_percentage / 100.0) * (buy_silver_rate / 1000.0), 
                            2
                        )
                        WHERE pledge_value IS NULL OR pledge_value = 0.0;
                    """))

            except Exception as ex:
                print("Pledge value auto-backfill notice:", ex)
            conn.commit()
    except Exception as e:
        print(e)

auto_sync_columns()

app = FastAPI(title="Gold Loan Risk Management API", redirect_slashes=False)

# Deduplicate concurrent or rapid duplicate mutating requests
app.add_middleware(IdempotencyMiddleware)

# Enable GZip compression (reduces 30MB JSON payload down to ~1.5MB over the wire)
app.add_middleware(GZipMiddleware, minimum_size=1000)

# Allow any port on localhost / 127.0.0.1
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://gold-loan.vercel.app"],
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
