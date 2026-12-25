import uuid
from datetime import date, datetime
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.auth import current_user
from app.database.session import get_db
from app.models.pharmacy import Batch, CreditPayment, Customer, Medicine, Purchase, Sale, SaleItem, Supplier

router = APIRouter(prefix="/pharmacy", tags=["pharmacy"])


def require_admin(user=Depends(current_user)):
    allowed = {"ADMIN", "SUPER_ADMIN", "OWNER", "STORE_MANAGER"}
    if str(user.role.value) not in allowed:
        raise HTTPException(403, "Administrative permission required")
    return user


class SupplierIn(BaseModel):
    name: str = Field(min_length=1)
    gstin: str | None = None
    drug_license: str | None = None
    phone: str | None = None
    email: str | None = None
    address: str | None = None
    opening_balance: Decimal = Decimal("0")


class CustomerIn(BaseModel):
    name: str = Field(min_length=1)
    phone: str | None = None
    address: str | None = None
    credit_limit: Decimal = Decimal("0")


class MedicineIn(BaseModel):
    name: str = Field(min_length=1)
    generic_name: str | None = None
    manufacturer: str | None = None
    category: str | None = None
    strength: str | None = None
    dosage_form: str | None = None
    hsn: str | None = None
    gst_rate: Decimal = Decimal("0")
    mrp: Decimal = Decimal("0")
    selling_price: Decimal = Decimal("0")
    reorder_level: int = 0
    rack_number: str | None = None
    prescription_required: bool = False
    schedule_category: str | None = None


class BatchIn(BaseModel):
    medicine_id: uuid.UUID
    batch_number: str
    expiry_date: date
    purchase_rate: Decimal = Decimal("0")
    mrp: Decimal = Decimal("0")
    quantity: int = Field(ge=0)


class StockAdjustmentIn(BaseModel):
    medicine_id: uuid.UUID
    quantity: int = Field(gt=0)


class StockReturnIn(BaseModel):
    medicine_id: uuid.UUID
    quantity: int = Field(gt=0)
    reason: str | None = None


class SaleLine(BaseModel):
    medicine_id: uuid.UUID
    batch_id: uuid.UUID | None = None
    quantity: int = Field(gt=0)
    unit_price: Decimal = Field(gt=0)
    discount: Decimal = Decimal("0")


class SaleIn(BaseModel):
    customer_id: uuid.UUID | None = None
    payment_mode: str
    lines: list[SaleLine] = Field(min_length=1)


class PurchaseLine(BaseModel):
    medicine_id: uuid.UUID
    quantity: int = Field(gt=0)
    purchase_rate: Decimal = Field(gt=0)


class PurchaseIn(BaseModel):
    supplier_id: uuid.UUID
    supplier_invoice: str | None = None
    purchase_date: date
    lines: list[PurchaseLine] = Field(min_length=1)


class CreditPaymentIn(BaseModel):
    sale_id: uuid.UUID
    amount: Decimal = Field(gt=0)
    payment_mode: str = "Cash"
    reference: str | None = None


def _json(obj):
    return {column.name: getattr(obj, column.name) for column in obj.__table__.columns}


@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db), _: object = Depends(require_admin)):
    medicine_count = db.scalar(select(func.count()).select_from(Medicine)) or 0
    batch_quantity = db.scalar(select(func.coalesce(func.sum(Batch.quantity), 0))) or 0
    today = date.today()
    today_sales = db.scalar(select(func.coalesce(func.sum(Sale.total), 0)).where(func.date(Sale.created_at) == today)) or 0
    supplier_outstanding = db.scalar(select(func.coalesce(func.sum(Supplier.outstanding), 0))) or 0
    customer_outstanding = db.scalar(select(func.coalesce(func.sum(Customer.outstanding), 0))) or 0
    low_stock = len([b for b in db.scalars(select(Batch).where(Batch.quantity <= 10)).all()])
    expiring = len([b for b in db.scalars(select(Batch).where(Batch.expiry_date <= date.today().replace(year=date.today().year + 1))).all()])
    expired = len([b for b in db.scalars(select(Batch).where(Batch.expiry_date < date.today())).all()])
    return {"today_sales": str(today_sales), "medicine_count": medicine_count, "inventory_quantity": batch_quantity,
            "low_stock": low_stock, "near_expiry": expiring, "expired": expired,
            "supplier_outstanding": str(supplier_outstanding), "customer_outstanding": str(customer_outstanding)}


@router.get("/suppliers")
def suppliers(db: Session = Depends(get_db), _: object = Depends(require_admin)):
    return [_json(x) for x in db.scalars(select(Supplier).order_by(Supplier.name)).all()]


@router.post("/suppliers")
def create_supplier(payload: SupplierIn, db: Session = Depends(get_db), _: object = Depends(require_admin)):
    item = Supplier(**payload.model_dump(), outstanding=payload.opening_balance)
    db.add(item); db.commit(); db.refresh(item); return _json(item)


@router.get("/customers")
def customers(db: Session = Depends(get_db), _: object = Depends(current_user)):
    return [_json(x) for x in db.scalars(select(Customer).order_by(Customer.name)).all()]


@router.post("/customers")
def create_customer(payload: CustomerIn, db: Session = Depends(get_db), _: object = Depends(current_user)):
    item = Customer(**payload.model_dump())
    db.add(item); db.commit(); db.refresh(item); return _json(item)


@router.get("/medicines")
def medicines(q: str | None = Query(default=None), db: Session = Depends(get_db), _: object = Depends(current_user)):
    statement = select(Medicine)
    if q:
        statement = statement.where(Medicine.name.ilike(f"%{q}%"))
    return [_json(x) for x in db.scalars(statement.order_by(Medicine.name)).all()]


@router.post("/medicines")
def create_medicine(payload: MedicineIn, db: Session = Depends(get_db), _: object = Depends(require_admin)):
    item = Medicine(**payload.model_dump())
    db.add(item); db.commit(); db.refresh(item); return _json(item)


@router.get("/batches")
def batches(db: Session = Depends(get_db), _: object = Depends(current_user)):
    return [_json(x) for x in db.scalars(select(Batch).order_by(Batch.expiry_date)).all()]


@router.post("/batches")
def create_batch(payload: BatchIn, db: Session = Depends(get_db), _: object = Depends(require_admin)):
    if not db.get(Medicine, payload.medicine_id):
        raise HTTPException(404, "Medicine not found")
    item = Batch(**payload.model_dump())
    db.add(item); db.commit(); db.refresh(item); return _json(item)


@router.post("/stock-adjustment")
def stock_adjustment(payload: StockAdjustmentIn, db: Session = Depends(get_db), _: object = Depends(require_admin)):
    medicine = db.get(Medicine, payload.medicine_id)
    if not medicine:
        raise HTTPException(404, "Medicine not found")
    existing = db.scalar(
        select(Batch).where(Batch.medicine_id == payload.medicine_id, Batch.batch_number == "GENERAL")
    )
    if existing:
        existing.quantity += payload.quantity
        db.commit()
        db.refresh(existing)
        return _json(existing)
    item = Batch(
        medicine_id=payload.medicine_id,
        batch_number="GENERAL",
        expiry_date=date(2099, 12, 31),
        purchase_rate=Decimal("0"),
        mrp=medicine.mrp,
        quantity=payload.quantity,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return _json(item)


@router.post("/stock-return")
def stock_return(payload: StockReturnIn, db: Session = Depends(get_db), _: object = Depends(require_admin)):
    medicine = db.get(Medicine, payload.medicine_id)
    if not medicine:
        raise HTTPException(404, "Medicine not found")

    available = db.scalar(
        select(func.coalesce(func.sum(Batch.quantity), 0)).where(Batch.medicine_id == payload.medicine_id)
    ) or 0
    if payload.quantity > available:
        raise HTTPException(409, f"Stock return exceeds available quantity ({available})")

    remaining = payload.quantity
    batches = db.scalars(
        select(Batch)
        .where(Batch.medicine_id == payload.medicine_id, Batch.quantity > 0)
        .order_by(Batch.expiry_date)
    ).all()
    for batch in batches:
        if remaining <= 0:
            break
        deducted = min(batch.quantity, remaining)
        batch.quantity -= deducted
        remaining -= deducted

    db.commit()
    return {"medicine_id": str(payload.medicine_id), "returned_quantity": payload.quantity,
            "reason": payload.reason, "remaining_quantity": available - payload.quantity}


@router.post("/sales")
def create_sale(payload: SaleIn, db: Session = Depends(get_db), _: object = Depends(current_user)):
    subtotal = Decimal("0"); tax = Decimal("0")
    for line in payload.lines:
        batch = db.get(Batch, line.batch_id) if line.batch_id else db.scalar(
            select(Batch)
            .where(Batch.medicine_id == line.medicine_id, Batch.quantity > 0, Batch.recalled.is_(False), Batch.expiry_date >= date.today())
            .order_by(Batch.expiry_date)
        )
        medicine = db.get(Medicine, line.medicine_id)
        if not batch or not medicine or batch.medicine_id != line.medicine_id:
            raise HTTPException(400, "Invalid medicine/batch combination")
        if batch.recalled or batch.expiry_date < date.today():
            raise HTTPException(400, "Expired or recalled batch cannot be sold")
        if batch.quantity < line.quantity:
            raise HTTPException(409, f"Insufficient stock for batch {batch.batch_number}")
        net = (line.unit_price * line.quantity) - line.discount
        subtotal += net
        tax += net * medicine.gst_rate / Decimal("100")

    if payload.payment_mode.lower() == "credit" and payload.customer_id:
        customer = db.get(Customer, payload.customer_id)
        if not customer:
            raise HTTPException(404, "Customer not found")
        if customer.outstanding + subtotal + tax > customer.credit_limit:
            raise HTTPException(409, "Customer credit limit exceeded")

    invoice = f"INV-{datetime.now().strftime('%Y%m%d%H%M%S')}-{uuid.uuid4().hex[:6].upper()}"
    sale = Sale(invoice_number=invoice, customer_id=payload.customer_id, payment_mode=payload.payment_mode,
                subtotal=subtotal, discount=sum((x.discount for x in payload.lines), Decimal("0")),
                tax=tax, total=subtotal + tax)
    db.add(sale); db.flush()
    for line in payload.lines:
        batch = db.get(Batch, line.batch_id) if line.batch_id else db.scalar(
            select(Batch)
            .where(Batch.medicine_id == line.medicine_id, Batch.quantity > 0, Batch.recalled.is_(False), Batch.expiry_date >= date.today())
            .order_by(Batch.expiry_date)
        )
        if not batch:
            raise HTTPException(409, "No eligible FEFO batch available")
        batch.quantity -= line.quantity
        net = (line.unit_price * line.quantity) - line.discount
        tax_amount = net * db.get(Medicine, line.medicine_id).gst_rate / Decimal("100")
        db.add(SaleItem(sale_id=sale.id, medicine_id=line.medicine_id, batch_id=batch.id,
                        quantity=line.quantity, unit_price=line.unit_price, discount=line.discount,
                        tax=tax_amount, line_total=net + tax_amount))
    if payload.customer_id and payload.payment_mode.lower() == "credit":
        customer = db.get(Customer, payload.customer_id)
        customer.outstanding += sale.total
    db.commit(); db.refresh(sale)
    return _json(sale)


@router.get("/sales")
def sales(db: Session = Depends(get_db), _: object = Depends(current_user)):
    result = []
    for sale in db.scalars(select(Sale).order_by(Sale.created_at.desc()).limit(50)).all():
        row = _json(sale)
        row["items"] = [_json(item) for item in db.scalars(select(SaleItem).where(SaleItem.sale_id == sale.id)).all()]
        result.append(row)
    return result


@router.get("/credit-bills")
def credit_bills(db: Session = Depends(get_db), _: object = Depends(require_admin)):
    credit_sales = db.scalars(
        select(Sale).where(Sale.payment_mode.ilike("credit")).order_by(Sale.created_at.desc())
    ).all()
    result = []
    for sale in credit_sales:
        paid = db.scalar(
            select(func.coalesce(func.sum(CreditPayment.amount), 0)).where(CreditPayment.sale_id == sale.id)
        ) or Decimal("0")
        balance = sale.total - paid
        customer = db.get(Customer, sale.customer_id) if sale.customer_id else None
        result.append({
            "id": str(sale.id),
            "invoice_number": sale.invoice_number,
            "customer_id": str(sale.customer_id) if sale.customer_id else None,
            "customer_name": customer.name if customer else "Walk-in / Unknown",
            "customer_mobile": customer.phone if customer else "",
            "created_at": sale.created_at.isoformat() if sale.created_at else None,
            "total": str(sale.total),
            "paid": str(paid),
            "balance": str(balance),
            "status": "Paid" if balance <= 0 else "Part-paid" if paid > 0 else "Unpaid",
        })
    return result


@router.post("/credit-payments")
def credit_payment(payload: CreditPaymentIn, db: Session = Depends(get_db), _: object = Depends(require_admin)):
    sale = db.get(Sale, payload.sale_id)
    if not sale:
        raise HTTPException(404, "Credit bill not found")
    if not sale.payment_mode.lower() == "credit" or not sale.customer_id:
        raise HTTPException(400, "Sale is not a customer credit bill")
    paid = db.scalar(
        select(func.coalesce(func.sum(CreditPayment.amount), 0)).where(CreditPayment.sale_id == sale.id)
    ) or Decimal("0")
    balance = sale.total - paid
    if payload.amount > balance:
        raise HTTPException(409, f"Collection exceeds bill balance ({balance})")
    customer = db.get(Customer, sale.customer_id)
    if not customer:
        raise HTTPException(404, "Customer not found")
    db.add(CreditPayment(
        sale_id=sale.id,
        customer_id=sale.customer_id,
        amount=payload.amount,
        payment_mode=payload.payment_mode,
        reference=payload.reference,
    ))
    customer.outstanding = max(Decimal("0"), customer.outstanding - payload.amount)
    db.commit()
    remaining = balance - payload.amount
    return {"sale_id": str(sale.id), "collected": str(payload.amount), "balance": str(remaining)}


@router.get("/purchases")
def purchases(db: Session = Depends(get_db), _: object = Depends(require_admin)):
    return [_json(purchase) for purchase in db.scalars(select(Purchase).order_by(Purchase.created_at.desc())).all()]


@router.post("/purchases")
def create_purchase(payload: PurchaseIn, db: Session = Depends(get_db), _: object = Depends(require_admin)):
    if not db.get(Supplier, payload.supplier_id):
        raise HTTPException(404, "Supplier not found")
    subtotal = sum((line.purchase_rate * line.quantity for line in payload.lines), Decimal("0"))
    purchase = Purchase(
        purchase_number=f"PO-{datetime.now().strftime('%Y%m%d%H%M%S')}-{uuid.uuid4().hex[:5].upper()}",
        supplier_id=payload.supplier_id,
        supplier_invoice=payload.supplier_invoice,
        purchase_date=payload.purchase_date,
        subtotal=subtotal,
        tax=Decimal("0"),
        total=subtotal,
    )
    db.add(purchase)
    db.flush()
    for line in payload.lines:
        medicine = db.get(Medicine, line.medicine_id)
        if not medicine:
            raise HTTPException(404, "Medicine not found")
        existing = db.scalar(
            select(Batch).where(Batch.medicine_id == line.medicine_id, Batch.batch_number == "GENERAL")
        )
        if existing:
            existing.quantity += line.quantity
        else:
            db.add(Batch(
                medicine_id=line.medicine_id,
                batch_number="GENERAL",
                expiry_date=date(2099, 12, 31),
                purchase_rate=line.purchase_rate,
                mrp=medicine.mrp,
                quantity=line.quantity,
            ))
    db.commit()
    db.refresh(purchase)
    return _json(purchase)


@router.put("/sales/{sale_id}")
def edit_sale(sale_id: uuid.UUID, payload: SaleIn, db: Session = Depends(get_db), _: object = Depends(current_user)):
    sale = db.get(Sale, sale_id)
    if not sale:
        raise HTTPException(404, "Sale not found")
    old_items = db.scalars(select(SaleItem).where(SaleItem.sale_id == sale_id)).all()
    for old in old_items:
        batch = db.get(Batch, old.batch_id)
        if batch:
            batch.quantity += old.quantity
        db.delete(old)
    db.flush()

    subtotal = Decimal("0")
    tax = Decimal("0")
    prepared = []
    for line in payload.lines:
        batch = db.scalar(select(Batch).where(Batch.medicine_id == line.medicine_id, Batch.quantity >= line.quantity,
                                               Batch.recalled.is_(False), Batch.expiry_date >= date.today()).order_by(Batch.expiry_date))
        medicine = db.get(Medicine, line.medicine_id)
        if not batch or not medicine:
            raise HTTPException(409, "No eligible stock available")
        net = line.unit_price * line.quantity - line.discount
        line_tax = net * medicine.gst_rate / Decimal("100")
        subtotal += net
        tax += line_tax
        prepared.append((batch, medicine, line, net, line_tax))

    sale.customer_id = payload.customer_id
    sale.payment_mode = payload.payment_mode
    sale.subtotal = subtotal
    sale.discount = sum((line.discount for line in payload.lines), Decimal("0"))
    sale.tax = tax
    sale.total = subtotal + tax
    for batch, medicine, line, net, line_tax in prepared:
        batch.quantity -= line.quantity
        db.add(SaleItem(sale_id=sale.id, medicine_id=line.medicine_id, batch_id=batch.id,
                        quantity=line.quantity, unit_price=line.unit_price, discount=line.discount,
                        tax=line_tax, line_total=net + line_tax))
    db.commit()
    db.refresh(sale)
    return _json(sale)
