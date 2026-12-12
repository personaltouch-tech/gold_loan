from collections import defaultdict
from datetime import date
from typing import Optional
from sqlalchemy.orm import Session, joinedload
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

    has_active_gold = db.query(models.GoldItem.id).filter(
        models.GoldItem.locker_id == locker_id,
        models.GoldItem.is_active == True,
    ).first()
    has_active_silver = db.query(models.SilverItem.id).filter(
        models.SilverItem.locker_id == locker_id,
        models.SilverItem.is_active == True,
    ).first()
    has_active_gs = db.query(models.GoldSilverItem.id).filter(
        models.GoldSilverItem.locker_id == locker_id,
        models.GoldSilverItem.is_active == True,
    ).first()
    if has_active_gold or has_active_silver or has_active_gs:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete locker with active gold or silver items. Please move items first."
        )

    locker.is_activate = False
    db.commit()
    db.refresh(locker)
    return {"message": "Locker deleted successfully"}


def _prefetch_item_loan_status(
    db: Session,
    gold_ids: list[int],
    silver_ids: list[int],
    gs_ids: list[int] = (),
):
    """Bulk-load LoanAccount rows keyed by (item_id, item_type) to avoid N+1 queries."""
    loans_by_item = defaultdict(list)
    chunk_size = 1000

    for item_type, ids in (("gold", gold_ids), ("silver", silver_ids), ("gold_silver", gs_ids)):
        for i in range(0, len(ids), chunk_size):
            chunk = ids[i:i + chunk_size]
            if not chunk:
                continue
            rows = db.query(models.LoanAccount).filter(
                models.LoanAccount.item_type == item_type,
                models.LoanAccount.item_id.in_(chunk)
            ).all()
            for row in rows:
                loans_by_item[(row.item_id, row.item_type)].append(row)

    return loans_by_item


def _build_inventory_item(item, item_type: str, loans: list, locker_name: str):
    if item_type == "gold_silver":
        gold_gross = float(item.gold_gross_weight or 0.0)
        gold_stone = float(item.gold_stone_weight or 0.0)
        gold_net = max(0.0, gold_gross - gold_stone)
        gold_purity = float(item.gold_purity_percentage or 0.0)
        gold_pure = round(gold_net * (gold_purity / 100.0), 3)

        silver_gross = float(item.silver_gross_weight or 0.0)
        silver_stone = float(item.silver_stone_weight or 0.0)
        silver_net = max(0.0, silver_gross - silver_stone)
        silver_purity = float(item.silver_purity_percentage or 0.0)
        silver_pure = round(silver_net * (silver_purity / 100.0), 3)

        gross = gold_gross + silver_gross
        stone = gold_stone + silver_stone
        net = gold_net + silver_net
        purity = gold_purity
        pure = round(gold_pure + silver_pure, 3)
    else:
        gross = float(item.gross_weight or 0.0)
        stone = float(item.stone_weight or 0.0)
        net = max(0.0, gross - stone)
        purity = float(item.purity_percentage or 0.0)
        pure = round(net * (purity / 100.0), 3)

    active_loans = [ln for ln in (loans or []) if getattr(ln, "is_active", True) is not False]
    if active_loans:
        open_loans = [ln for ln in active_loans if ln.status == "OPEN"]
        outstanding = round(sum(float(ln.outstanding_principal or 0.0) for ln in open_loans), 2)
        loan_status = "OPEN" if (open_loans and outstanding > 0) else "CLOSED"
    else:
        outstanding = round(float(item.actual_loan_amount or 0.0), 2)
        loan_status = "OPEN" if outstanding > 0 else "CLOSED"

    cust = item.customer
    result = {
        "id": item.id,
        "item_type": item_type,
        "item_name": item.item_name,
        "locker_id": item.locker_id,
        "locker_name": locker_name,
        "customer_id": item.customer_id,
        "customer_name": cust.name if cust else "Unknown",
        "customer_mobile": cust.mobile if cust else "",
        "gross_weight": round(gross, 3),
        "stone_weight": round(stone, 3),
        "net_weight": round(net, 3),
        "purity_percentage": round(purity, 2),
        "pure_weight": pure,
        "actual_loan_amount": round(float(item.actual_loan_amount or 0.0), 2),
        "outstanding_principal": outstanding,
        "pledge_date": item.pledge_date.strftime("%Y-%m-%d") if item.pledge_date else None,
        "months": item.months,
        "loan_status": loan_status,
        "is_privet": bool(getattr(item, "is_privet", False)),
    }
    if item_type == "gold_silver":
        result.update({
            "gold_item_name": item.gold_item_name,
            "gold_gross_weight": round(gold_gross, 3),
            "gold_stone_weight": round(gold_stone, 3),
            "gold_net_weight": round(gold_net, 3),
            "gold_purity_percentage": round(gold_purity, 2),
            "gold_pure_weight": gold_pure,
            "silver_item_name": item.silver_item_name,
            "silver_gross_weight": round(silver_gross, 3),
            "silver_stone_weight": round(silver_stone, 3),
            "silver_net_weight": round(silver_net, 3),
            "silver_purity_percentage": round(silver_purity, 2),
            "silver_pure_weight": silver_pure,
        })
    return result


def get_locker_inventory(
    db: Session,
    today_date: Optional[date] = None,
    include_private: bool = False
):
    """Return all active lockers and a detailed breakdown of gold & silver items stored in each."""
    lockers = (
        db.query(models.locker)
        .filter(models.locker.is_activate == True)
        .order_by(models.locker.id.asc())
        .all()
    )

    gold_query = db.query(models.GoldItem).options(
        joinedload(models.GoldItem.customer),
        joinedload(models.GoldItem.locker)
    ).filter(models.GoldItem.is_active == True)

    silver_query = db.query(models.SilverItem).options(
        joinedload(models.SilverItem.customer),
        joinedload(models.SilverItem.locker)
    ).filter(models.SilverItem.is_active == True)

    gs_query = db.query(models.GoldSilverItem).options(
        joinedload(models.GoldSilverItem.customer),
        joinedload(models.GoldSilverItem.locker)
    ).filter(models.GoldSilverItem.is_active == True)

    if not include_private:
        gold_query = gold_query.filter(models.GoldItem.is_privet == False)
        silver_query = silver_query.filter(models.SilverItem.is_privet == False)
        gs_query = gs_query.filter(models.GoldSilverItem.is_privet == False)

    gold_items = gold_query.all()
    silver_items = silver_query.all()
    gs_items = gs_query.all()

    loans_by_item = _prefetch_item_loan_status(
        db,
        [g.id for g in gold_items],
        [s.id for s in silver_items],
        [gs.id for gs in gs_items],
    )

    locker_map = {}
    for lck in lockers:
        locker_map[lck.id] = {
            "id": lck.id,
            "name": lck.name,
            "status": lck.status,
            "is_activate": lck.is_activate,
            "gold_count": 0,
            "silver_count": 0,
            "gold_silver_count": 0,
            "total_items": 0,
            "closed_items_count": 0,
            "gold_gross_weight": 0.0,
            "gold_net_weight": 0.0,
            "gold_pure_weight": 0.0,
            "silver_gross_weight": 0.0,
            "silver_net_weight": 0.0,
            "silver_pure_weight": 0.0,
            "total_loan_amount": 0.0,
            "items": [],
        }

    unassigned_bucket = {
        "id": None,
        "name": "Unassigned",
        "status": "active",
        "is_activate": True,
        "gold_count": 0,
        "silver_count": 0,
        "gold_silver_count": 0,
        "total_items": 0,
        "closed_items_count": 0,
        "gold_gross_weight": 0.0,
        "gold_net_weight": 0.0,
        "gold_pure_weight": 0.0,
        "silver_gross_weight": 0.0,
        "silver_net_weight": 0.0,
        "silver_pure_weight": 0.0,
        "total_loan_amount": 0.0,
        "items": [],
    }

    def add_item_to_bucket(item, item_type: str):
        bucket = locker_map.get(item.locker_id, unassigned_bucket)
        item_dict = _build_inventory_item(
            item,
            item_type,
            loans_by_item.get((item.id, item_type), []),
            bucket["name"]
        )
        bucket["items"].append(item_dict)

        if item_dict["loan_status"] == "OPEN":
            bucket["total_items"] += 1
            bucket["total_loan_amount"] = round(bucket["total_loan_amount"] + item_dict["outstanding_principal"], 2)
            if item_type == "gold":
                bucket["gold_count"] += 1
                bucket["gold_gross_weight"] = round(bucket["gold_gross_weight"] + item_dict["gross_weight"], 3)
                bucket["gold_net_weight"] = round(bucket["gold_net_weight"] + item_dict["net_weight"], 3)
                bucket["gold_pure_weight"] = round(bucket["gold_pure_weight"] + item_dict["pure_weight"], 3)
            elif item_type == "silver":
                bucket["silver_count"] += 1
                bucket["silver_gross_weight"] = round(bucket["silver_gross_weight"] + item_dict["gross_weight"], 3)
                bucket["silver_net_weight"] = round(bucket["silver_net_weight"] + item_dict["net_weight"], 3)
                bucket["silver_pure_weight"] = round(bucket["silver_pure_weight"] + item_dict["pure_weight"], 3)
            else:
                bucket["gold_silver_count"] += 1
                bucket["gold_gross_weight"] = round(bucket["gold_gross_weight"] + item_dict["gold_gross_weight"], 3)
                bucket["gold_net_weight"] = round(bucket["gold_net_weight"] + item_dict["gold_net_weight"], 3)
                bucket["gold_pure_weight"] = round(bucket["gold_pure_weight"] + item_dict["gold_pure_weight"], 3)
                bucket["silver_gross_weight"] = round(bucket["silver_gross_weight"] + item_dict["silver_gross_weight"], 3)
                bucket["silver_net_weight"] = round(bucket["silver_net_weight"] + item_dict["silver_net_weight"], 3)
                bucket["silver_pure_weight"] = round(bucket["silver_pure_weight"] + item_dict["silver_pure_weight"], 3)
        else:
            bucket["closed_items_count"] += 1

    for g in gold_items:
        add_item_to_bucket(g, "gold")
    for s in silver_items:
        add_item_to_bucket(s, "silver")
    for gs in gs_items:
        add_item_to_bucket(gs, "gold_silver")

    locker_list = list(locker_map.values())
    if unassigned_bucket["items"]:
        locker_list.append(unassigned_bucket)

    # Sort items inside each locker: OPEN first, then gold / gold_silver / silver, newest first
    order_map = {"gold": 0, "gold_silver": 1, "silver": 2}
    for lck in locker_list:
        lck["items"].sort(
            key=lambda x: (
                0 if x["loan_status"] == "OPEN" else 1,
                order_map.get(x["item_type"], 3),
                -(x["id"] or 0)
            )
        )

    real_lockers = [l for l in locker_list if l["id"] is not None]
    occupied_lockers = sum(1 for l in real_lockers if l["total_items"] > 0)

    return {
        "summary": {
            "total_lockers": len(real_lockers),
            "occupied_lockers": occupied_lockers,
            "empty_lockers": max(0, len(real_lockers) - occupied_lockers),
            "total_items": sum(l["total_items"] for l in locker_list),
            "total_closed_items": sum(l["closed_items_count"] for l in locker_list),
            "total_gold_items": sum(l["gold_count"] for l in locker_list),
            "total_silver_items": sum(l["silver_count"] for l in locker_list),
            "total_gold_silver_items": sum(l["gold_silver_count"] for l in locker_list),
            "total_gold_net_weight_g": round(sum(l["gold_net_weight"] for l in locker_list), 3),
            "total_silver_net_weight_g": round(sum(l["silver_net_weight"] for l in locker_list), 3),
            "total_outstanding_loan": round(sum(l["total_loan_amount"] for l in locker_list), 2),
        },
        "lockers": locker_list,
    }
