from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.equipment import Equipment, EquipmentStatus
from app.models.user import User
from app.schemas.equipment import (
    EquipmentCounts,
    EquipmentCreate,
    EquipmentListResponse,
    EquipmentResponse,
    EquipmentStatusUpdate,
    EquipmentUpdate,
)
from app.services.auth_service import get_current_user
from app.services.websocket_manager import manager

router = APIRouter(prefix="/api/equipment", tags=["Equipment"])


def get_counts(db: Session) -> EquipmentCounts:
    rows = (
        db.query(Equipment.status, func.count(Equipment.id))
        .group_by(Equipment.status)
        .all()
    )
    grouped = {row[0]: row[1] for row in rows}
    available = grouped.get(EquipmentStatus.AVAILABLE, 0)
    in_use = grouped.get(EquipmentStatus.IN_USE, 0)
    maintenance = grouped.get(EquipmentStatus.MAINTENANCE, 0)
    retired = grouped.get(EquipmentStatus.RETIRED, 0)
    return EquipmentCounts(
        total=available + in_use + maintenance + retired,
        available=available,
        in_use=in_use,
        maintenance=maintenance,
        retired=retired,
    )


def generate_asset_code(db: Session) -> str:
    last_id = db.query(func.max(Equipment.id)).scalar() or 0
    return f"EQ-{1041 + last_id}"


def serialize_equipment(item: Equipment) -> dict:
    return EquipmentResponse.model_validate(item).model_dump(mode="json")


@router.get("", response_model=EquipmentListResponse)
def list_equipment(
    search: Optional[str] = Query(default=None, max_length=100),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
):
    query = db.query(Equipment)

    if status_filter and status_filter != "All":
        try:
            enum_status = EquipmentStatus(status_filter)
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid status filter value.",
            )
        query = query.filter(Equipment.status == enum_status)

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Equipment.name.ilike(pattern),
                Equipment.type.ilike(pattern),
                Equipment.asset_code.ilike(pattern),
                Equipment.location.ilike(pattern),
            )
        )

    items = query.order_by(Equipment.updated_at.desc()).all()
    return EquipmentListResponse(items=items, counts=get_counts(db))


@router.get("/{equipment_id}", response_model=EquipmentResponse)
def get_equipment(equipment_id: int, db: Session = Depends(get_db)):
    item = db.query(Equipment).filter(Equipment.id == equipment_id).first()
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Equipment item not found.",
        )
    return item


@router.post("", response_model=EquipmentResponse, status_code=status.HTTP_201_CREATED)
async def create_equipment(
    payload: EquipmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    asset_code = (
        payload.asset_code.strip().upper()
        if payload.asset_code and payload.asset_code.strip()
        else generate_asset_code(db)
    )
    if db.query(Equipment).filter(Equipment.asset_code == asset_code).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Asset code {asset_code} is already assigned.",
        )

    item = Equipment(
        asset_code=asset_code,
        name=payload.name.strip(),
        type=payload.type.strip(),
        status=payload.status,
        location=payload.location.strip() or "Main Lab",
        notes=payload.notes.strip(),
        updated_by=current_user.name,
    )
    db.add(item)
    db.commit()
    db.refresh(item)

    await manager.broadcast(
        {
            "type": "equipment:created",
            "item": serialize_equipment(item),
            "counts": get_counts(db).model_dump(),
            "actor": current_user.name,
        }
    )
    return item


@router.put("/{equipment_id}", response_model=EquipmentResponse)
async def update_equipment(
    equipment_id: int,
    payload: EquipmentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    item = db.query(Equipment).filter(Equipment.id == equipment_id).first()
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Equipment item not found.",
        )

    asset_code = (
        payload.asset_code.strip().upper()
        if payload.asset_code and payload.asset_code.strip()
        else item.asset_code
    )
    if asset_code != item.asset_code:
        duplicate = (
            db.query(Equipment)
            .filter(Equipment.asset_code == asset_code, Equipment.id != equipment_id)
            .first()
        )
        if duplicate:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Asset code {asset_code} is already assigned.",
            )

    previous_status = item.status
    item.asset_code = asset_code
    item.name = payload.name.strip()
    item.type = payload.type.strip()
    item.status = payload.status
    item.location = payload.location.strip() or item.location
    item.notes = payload.notes.strip()
    item.updated_by = current_user.name

    db.commit()
    db.refresh(item)

    await manager.broadcast(
        {
            "type": "equipment:updated",
            "item": serialize_equipment(item),
            "counts": get_counts(db).model_dump(),
            "previousStatus": (
                previous_status.value if previous_status != item.status else None
            ),
            "actor": current_user.name,
        }
    )
    return item


@router.patch("/{equipment_id}/status", response_model=EquipmentResponse)
async def update_equipment_status(
    equipment_id: int,
    payload: EquipmentStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    item = db.query(Equipment).filter(Equipment.id == equipment_id).first()
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Equipment item not found.",
        )

    previous_status = item.status
    item.status = payload.status
    item.updated_by = current_user.name

    db.commit()
    db.refresh(item)

    if previous_status != item.status:
        await manager.broadcast(
            {
                "type": "equipment:updated",
                "item": serialize_equipment(item),
                "counts": get_counts(db).model_dump(),
                "previousStatus": previous_status.value,
                "actor": current_user.name,
            }
        )
    return item


@router.delete("/{equipment_id}")
async def delete_equipment(
    equipment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    item = db.query(Equipment).filter(Equipment.id == equipment_id).first()
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Equipment item not found.",
        )

    removed_name = item.name
    db.delete(item)
    db.commit()

    await manager.broadcast(
        {
            "type": "equipment:deleted",
            "id": equipment_id,
            "name": removed_name,
            "counts": get_counts(db).model_dump(),
            "actor": current_user.name,
        }
    )
    return {"message": "Equipment deleted.", "id": equipment_id}
