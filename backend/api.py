from fastapi import FastAPI, UploadFile, File, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from parser.receipt_parser import parse_receipt
from typing import List

from data.schema import Receipt
from data.db import ReceiptDB, ReceiptItemDB, get_db, Session, engine, Base


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.post("/process_receipt", response_model=Receipt)
async def process_receipt_endpoint(file: UploadFile = File(...)):
    file_bytes = await file.read()
    try:
        result = parse_receipt(file_bytes)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/receipts", response_model=List[Receipt])
def get_receipts(db: Session = Depends(get_db)):
    data = db.query(ReceiptDB).all()
    return data


@app.post("/receipts", response_model=Receipt)
def save_receipt(payload: Receipt, db: Session = Depends(get_db)):

    receipt = ReceiptDB(total=payload.total)
    db.add(receipt)
    db.commit()
    db.refresh(receipt)

    for item in payload.items:
        record = ReceiptItemDB(
            receipt_id=receipt.id,
            name=item.name,
            qty=item.qty,
            price=item.price,
            total=item.subtotal,
        )
        db.add(record)

    db.commit()
    db.refresh(receipt)
    return receipt


@app.delete("/receipts/{receipt_id}")
def delete_receipt(receipt_id: int, db: Session = Depends(get_db)):
    row = db.query(ReceiptDB).filter(ReceiptDB.id == receipt_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Receipt not found")

    db.delete(row)
    db.commit()
    return {"message": "deleted"}
