from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app.config.database import get_db
from app.modules.auth.schema import LoginRequest, LoginResponse
from app.modules.auth.service import login_user

router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app.config.database import get_db
from app.modules.auth.schema import LoginRequest, LoginResponse
from app.modules.auth.service import login_user

router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)

# Added dual-route decorator to handle both /auth/login and /auth/login/
@router.post("/login", response_model=LoginResponse, status_code=status.HTTP_200_OK)
@router.post("/login/", response_model=LoginResponse, status_code=status.HTTP_200_OK)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    return login_user(db=db, data=payload)