from sqlalchemy import Column, Integer, String, Boolean
from app.config.database import Base


class SecuritySetting(Base):
    __tablename__ = "security_settings" 

    id = Column(Integer, primary_key=True, index=True)

    action = Column(
        String(50),
        unique=True,
        nullable=False,
        index=True
    )

    is_enabled = Column(
        Boolean,
        default=True,
        nullable=False
    )

    password_hash = Column(
        String,
        nullable=False
    )