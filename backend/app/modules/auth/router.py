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

from app.modules.auth.schema import LoginRequest, LoginResponse, VerifyPasswordRequest
from app.modules.user.models import User
from fastapi import HTTPException

router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)

# Added dual-route decorator to handle both /auth/login and /auth/login/
@router.post("/login", response_model=LoginResponse, status_code=status.HTTP_200_OK)
@router.post("/login/", response_model=LoginResponse, status_code=status.HTTP_200_OK)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    return login_user(db=db, data=payload)


@router.post("/verify-password", status_code=status.HTTP_200_OK)
def verify_password_route(payload: VerifyPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == payload.username.strip()).first()
    if not user or user.password != payload.password:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="password is incorrect"
        )
    return {"verified": True}