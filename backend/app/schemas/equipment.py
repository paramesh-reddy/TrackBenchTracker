from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field

from app.models.equipment import EquipmentStatus


class EquipmentBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    type: str = Field(..., min_length=2, max_length=80)
    status: EquipmentStatus = EquipmentStatus.AVAILABLE
    location: str = Field(default="Main Lab", max_length=100)
    notes: str = Field(default="", max_length=400)


class EquipmentCreate(EquipmentBase):
    asset_code: Optional[str] = Field(default=None, max_length=32)


class EquipmentUpdate(EquipmentBase):
    asset_code: Optional[str] = Field(default=None, max_length=32)


class EquipmentStatusUpdate(BaseModel):
    status: EquipmentStatus


class EquipmentResponse(EquipmentBase):
    id: int
    asset_code: str
    updated_by: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class EquipmentCounts(BaseModel):
    total: int
    available: int
    in_use: int
    maintenance: int
    retired: int


class EquipmentListResponse(BaseModel):
    items: list[EquipmentResponse]
    counts: EquipmentCounts
