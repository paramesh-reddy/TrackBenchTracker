import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import Base, SessionLocal, engine
from app.models.equipment import Equipment, EquipmentStatus
from app.routes import auth, equipment, websocket

SAMPLE_EQUIPMENT = [
    {
        "asset_code": "EQ-1001",
        "name": "Rigol DS1054Z Oscilloscope",
        "type": "Oscilloscope",
        "status": EquipmentStatus.AVAILABLE,
        "location": "Electronics Bench A",
        "notes": "4-channel 50 MHz scope with standard probe set.",
    },
    {
        "asset_code": "EQ-1002",
        "name": "MacBook Pro 14-inch (M3)",
        "type": "Laptop",
        "status": EquipmentStatus.IN_USE,
        "location": "QA Desk 03",
        "notes": "Assigned for browser compatibility testing.",
    },
    {
        "asset_code": "EQ-1003",
        "name": "Keysight E36312A Power Supply",
        "type": "Power Supply",
        "status": EquipmentStatus.MAINTENANCE,
        "location": "Calibration Shelf 2",
        "notes": "Scheduled for annual voltage calibration check.",
    },
    {
        "asset_code": "EQ-1004",
        "name": "Prusa MK4 3D Printer",
        "type": "3D Printer",
        "status": EquipmentStatus.IN_USE,
        "location": "Fabrication Corner",
        "notes": "Printing enclosure prototypes in PETG.",
    },
    {
        "asset_code": "EQ-1005",
        "name": "Fluke 87V Industrial Multimeter",
        "type": "Multimeter",
        "status": EquipmentStatus.AVAILABLE,
        "location": "Tool Cabinet B",
        "notes": "Fresh battery installed with silicone test leads.",
    },
    {
        "asset_code": "EQ-1006",
        "name": "Epson PowerLite X49 Projector",
        "type": "Projector",
        "status": EquipmentStatus.RETIRED,
        "location": "Storage Annex",
        "notes": "Replaced by laser display in Conference Room B.",
    },
]


def seed_sample_equipment() -> None:
    """Populate initial test rows only when the equipment table is empty."""
    db = SessionLocal()
    try:
        if db.query(Equipment).count() == 0:
            for entry in SAMPLE_EQUIPMENT:
                db.add(Equipment(**entry, updated_by="System"))
            db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    seed_sample_equipment()
    yield


app = FastAPI(
    title="Equipment Tracker API",
    description="REST API and WebSocket backend for tracking shared equipment in real time.",
    version="1.0.0",
    lifespan=lifespan,
)

cors_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(auth.router)
app.include_router(equipment.router)
app.include_router(websocket.router)


@app.get("/api/health", tags=["Health"])
def health_check():
    return {"status": "ok"}
