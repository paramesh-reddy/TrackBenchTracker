import enum
from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Enum, Integer, String

from app.database import Base


class EquipmentStatus(str, enum.Enum):
    AVAILABLE = "Available"
    IN_USE = "In Use"
    MAINTENANCE = "Maintenance"
    RETIRED = "Retired"


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Equipment(Base):
    __tablename__ = "equipment"

    id = Column(Integer, primary_key=True, index=True)
    asset_code = Column(String(32), unique=True, index=True, nullable=False)
    name = Column(String(120), nullable=False, index=True)
    type = Column(String(80), nullable=False, index=True)
    status = Column(
        Enum(EquipmentStatus, name="equipment_status_enum"),
        nullable=False,
        default=EquipmentStatus.AVAILABLE,
        index=True,
    )
    location = Column(String(100), nullable=False, default="Main Lab")
    notes = Column(String(400), nullable=False, default="")
    updated_by = Column(String(80), nullable=False, default="System")
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        default=utc_now,
        onupdate=utc_now,
        nullable=False,
    )
