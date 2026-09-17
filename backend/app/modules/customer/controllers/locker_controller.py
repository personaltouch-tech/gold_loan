from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from app.modules.customer import schema, models


def get_locker_by_name(db: Session, locker_name: str):
    if not locker_name:
        locker_name = "Locker A "

    locker = db.query(models.locker).filter(
        models.locker.name == locker_name.strip(),
        models.locker.is_activate == True
    ).first()

    if not locker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Locker '{locker_name}' not found"
        )

    return locker


def create_locker(db: Session, payload: schema.createLocker):
    locker = db.query(models.locker).filter(
        models.locker.name == payload.name.strip()
    ).first()
    
    if locker:
        locker.is_activate = payload.is_activate
        locker.status = payload.status
        locker.name = payload.name.strip()
        db.commit()
        db.refresh(locker)
    else:
        locker = models.locker(
            name=payload.name.strip(),
            status=payload.status,
            is_activate=payload.is_activate
        )
        db.add(locker)
        db.commit()
        db.refresh(locker)
    
    return locker


def get_locker(db: Session):
    lockers = db.query(models.locker).filter(models.locker.is_activate == True).all()
    locker_list = []
    for locker in lockers:
        locker_list.append({
            "id": locker.id,
            "name": locker.name,
            "status": locker.status,
            "is_activate": locker.is_activate
        })
    return locker_list


def get_locker_id(db: Session, locker_name: str):
    locker = db.query(models.locker).filter(models.locker.name == locker_name, models.locker.is_activate == True).first()
    if not locker:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Locker not found")
    return locker


def update_locker(db: Session, locker_id: int, payload: schema.createLocker):
    locker = db.query(models.locker).filter(models.locker.id == locker_id, models.locker.is_activate == True).first()
    if not locker:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Locker not found")
    locker.name = payload.name.strip()
    locker.status = payload.status
    locker.is_activate = payload.is_activate
    db.commit()
    db.refresh(locker)
    return locker


def delete_locker(db: Session, locker_id: int):
    locker = db.query(models.locker).filter(models.locker.id == locker_id).first()
    if not locker:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Locker not found")
    locker.is_activate = False
    db.commit()
    db.refresh(locker)
    return {"message": "Locker deleted successfully"}
