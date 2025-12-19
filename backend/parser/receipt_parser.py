import cv2
import numpy as np
import re
import pytesseract
from ultralytics import YOLO
from data.schema import Receipt, ReceiptItem

model = YOLO("../model/runs/detect/train/weights/best.pt")


def ocr_image(cropped_image):
    rgb = cv2.cvtColor(cropped_image, cv2.COLOR_BGR2RGB)
    text = pytesseract.image_to_string(rgb, config="--psm 6")
    return text.strip()


def parse_number(text: str) -> float:
    if not text:
        return 0.0
    text = text.strip()

    text = text.replace("O", "0").replace("o", "0")
    text = text.replace(".", "")
    text = text.replace(",", "")
    text = re.sub(r"[^\d]", "", text)
    try:
        return float(text)
    except ValueError:
        return 0.0


def parse_receipt(file: bytes) -> Receipt:
    nparr = np.frombuffer(file, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

    results = model.predict(img, imgsz=640)
    detections = results[0].boxes.data.cpu().numpy()

    items_by_y = []
    total = 0.0

    for det in detections:
        x1, y1, x2, y2, score, cls = det
        cls = int(cls)
        cropped = img[int(y1) : int(y2), int(x1) : int(x2)]
        text = ocr_image(cropped).strip()
        items_by_y.append({"y": y1, "cls": cls, "text": text})

    items_by_y.sort(key=lambda d: d["y"])

    item_names = []
    item_quantities = []
    item_prices = []
    item_subtotals = []

    for d in items_by_y:
        cls = d["cls"]
        text = d["text"]
        if cls == 0:
            item_prices.append(parse_number(text))
        elif cls == 1:
            total = parse_number(text)
        elif cls == 2:
            item_subtotals.append(parse_number(text))
        elif cls == 3:
            item_quantities.append(parse_number(text))
        elif cls == 4:
            item_names.append(text)

    max_len = max(
        len(item_names), len(item_quantities), len(item_prices), len(item_subtotals)
    )

    item_names += [""] * (max_len - len(item_names))
    item_quantities += [0.0] * (max_len - len(item_quantities))
    item_prices += [0.0] * (max_len - len(item_prices))
    item_subtotals += [0.0] * (max_len - len(item_subtotals))

    items = []
    for i in range(max_len):
        items.append(
            ReceiptItem(
                name=item_names[i],
                quantity=item_quantities[i],
                price=item_prices[i],
                subtotal=item_subtotals[i],
            )
        )

    return Receipt(total=total, items=items)
