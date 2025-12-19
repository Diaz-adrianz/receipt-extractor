from datetime import datetime
from pydantic import BaseModel
from typing import List


class ReceiptItem(BaseModel):
    name: str
    qty: int | None = 1
    price: float | None = 0.0
    subtotal: float | None = 0.0

    class Config:
        orm_mode = True


class Receipt(BaseModel):
    id: int | None = None
    date: datetime | None = None
    total: float | None = 0.0
    items: List[ReceiptItem]

    class Config:
        orm_mode = True
