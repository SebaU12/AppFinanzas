"""
Demo seed — datos ficticios para desarrollo y pruebas.

Crea:
  - 2 participantes (Lucero y Sebastian)
  - Categorías con padre/hijo (Ingresos, Vivienda, Alimentación, etc.)
  - 1 tarjeta de débito por participante
  - 1 tarjeta de crédito por participante
  - Presupuestos para Oct, Nov y Dic 2026
  - Transacciones para Oct, Nov y Dic 2026
  - Cuotas de tarjeta de crédito (TV 3 cuotas, Laptop 6 cuotas)
  - Tipo de cambio USD→PEN para los 3 meses

Uso (desde backend/ con venv activo o dentro del contenedor):
    python seeds/demo_seed.py

El script es idempotente: si los datos ya existen los omite.
"""

import sys
import os
import datetime

# Allow running from backend/ or project root
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.database import SessionLocal, engine, Base
from models import (
    Participant, Category, MonthlyBudget,
    Transaction, PaymentMethod, CreditCard, DebitCard,
    CardInstallment, ExchangeRate,
)

# ── helpers ────────────────────────────────────────────────────────────────

def get_or_create(db, model, defaults=None, **kwargs):
    """Fetch by kwargs or create with defaults merged in. Returns (instance, created)."""
    instance = db.query(model).filter_by(**kwargs).first()
    if instance:
        return instance, False
    params = {**kwargs, **(defaults or {})}
    instance = model(**params)
    db.add(instance)
    db.flush()
    return instance, True


def d(year, month, day):
    return datetime.date(year, month, day)


# ── main ───────────────────────────────────────────────────────────────────

def run():
    db = SessionLocal()
    try:
        seed(db)
        db.commit()
        print("✓ Demo seed completado correctamente.")
    except Exception as e:
        db.rollback()
        print(f"✗ Error durante el seed: {e}")
        raise
    finally:
        db.close()


def seed(db):
    # ── 1. Participantes ─────────────────────────────────────────────────
    lucero, _ = get_or_create(db, Participant, name="Lucero", defaults={"default_percentage": 50.0, "active": True})
    sebastian, _ = get_or_create(db, Participant, name="Sebastian", defaults={"default_percentage": 50.0, "active": True})
    print(f"  Participantes: Lucero ({lucero.id}), Sebastian ({sebastian.id})")

    # ── 2. Categorías ────────────────────────────────────────────────────
    # Formato: (nombre_padre, type_str, is_personal, allows_credit, children)
    # type_str usa los valores del enum en minúsculas: "income" / "expense"

    cat_tree = [
        ("Ingresos", "income", False, False, [
            ("Sueldo Lucero",   "income", False, False),
            ("Sueldo Sebastian","income", False, False),
            ("Freelance",       "income", False, False),
            ("Bonos y extras",  "income", False, False),
        ]),
        ("Vivienda", "expense", False, False, [
            ("Alquiler",                    "expense", False, False),
            ("Servicios (luz, internet)",   "expense", False, False),
            ("Mantenimiento",               "expense", False, True),
        ]),
        ("Alimentación", "expense", False, True, [
            ("Supermercado",    "expense", False, True),
            ("Delivery",        "expense", False, True),
            ("Restaurantes",    "expense", False, True),
        ]),
        ("Transporte", "expense", False, False, [
            ("Bus / Metro / Taxi",  "expense", False, False),
            ("Gasolina",            "expense", False, True),
        ]),
        ("Entretenimiento", "expense", False, True, [
            ("Suscripciones",   "expense", False, True),
            ("Salidas / Citas", "expense", False, True),
            ("Regalos",         "expense", False, True),
        ]),
        ("Salud", "expense", False, True, [
            ("Consultas médicas",   "expense", False, True),
            ("Farmacia",            "expense", False, True),
        ]),
        ("Ahorro", "expense", False, False, [
            ("Aporte Lucero",   "expense", False, False),
            ("Aporte Sebastian","expense", False, False),
        ]),
        ("Personal", "expense", True, True, [
            ("Gastos Lucero",   "expense", True, True),
            ("Gastos Sebastian","expense", True, True),
        ]),
        ("Tecnología", "expense", False, True, [
            ("Electrónica",     "expense", False, True),
            ("Software / Apps", "expense", False, True),
        ]),
    ]

    cats = {}  # name → Category
    for parent_name, p_type, p_personal, p_credit, children in cat_tree:
        parent, _ = get_or_create(
            db, Category, name=parent_name,
            defaults={"type": p_type, "is_personal": p_personal, "allows_credit": p_credit, "parent_id": None}
        )
        cats[parent_name] = parent
        for child_name, c_type, c_personal, c_credit in children:
            child, _ = get_or_create(
                db, Category, name=child_name,
                defaults={"type": c_type, "is_personal": c_personal, "allows_credit": c_credit, "parent_id": parent.id}
            )
            cats[child_name] = child

    print(f"  Categorías: {len(cats)} creadas/existentes")

    # ── 3. Tarjetas de débito ────────────────────────────────────────────
    deb_lucero, _ = get_or_create(
        db, DebitCard, name="BCP Lucero",
        defaults={"participant_id": lucero.id, "initial_balance": 3500.00, "last_four_digits": "1234", "active": True, "currency": "PEN"}
    )
    deb_sebastian, _ = get_or_create(
        db, DebitCard, name="Interbank Sebastian",
        defaults={"participant_id": sebastian.id, "initial_balance": 4200.00, "last_four_digits": "5678", "active": True, "currency": "PEN"}
    )
    print(f"  Tarjetas débito: {deb_lucero.name}, {deb_sebastian.name}")

    # ── 4. Tarjetas de crédito ───────────────────────────────────────────
    cc_lucero, _ = get_or_create(
        db, CreditCard, name="Visa BCP Lucero",
        defaults={"participant_id": lucero.id, "closing_day": 15, "payment_day": 5, "credit_limit": 5000.00, "currency": "PEN"}
    )
    cc_sebastian, _ = get_or_create(
        db, CreditCard, name="Mastercard Interbank Sebastian",
        defaults={"participant_id": sebastian.id, "closing_day": 20, "payment_day": 10, "credit_limit": 8000.00, "currency": "PEN"}
    )
    print(f"  Tarjetas crédito: {cc_lucero.name}, {cc_sebastian.name}")

    # ── 5. Tipos de cambio ───────────────────────────────────────────────
    for month, rate in [("2026-10", 3.82), ("2026-11", 3.79), ("2026-12", 3.75)]:
        get_or_create(
            db, ExchangeRate, month=month, from_currency="USD", to_currency="PEN",
            defaults={"rate": rate}
        )
    print("  Tipos de cambio: 2026-10, 2026-11, 2026-12")

    # ── 6. Presupuestos ──────────────────────────────────────────────────
    budgets = [
        # (category_name, amount)
        ("Sueldo Lucero",           3200.00),
        ("Sueldo Sebastian",        4500.00),
        ("Alquiler",                1500.00),
        ("Servicios (luz, internet)", 180.00),
        ("Supermercado",             700.00),
        ("Delivery",                 250.00),
        ("Restaurantes",             150.00),
        ("Bus / Metro / Taxi",       120.00),
        ("Gasolina",                 200.00),
        ("Suscripciones",             80.00),
        ("Salidas / Citas",          200.00),
        ("Consultas médicas",        100.00),
        ("Aporte Lucero",            400.00),
        ("Aporte Sebastian",         400.00),
        ("Gastos Lucero",            300.00),
        ("Gastos Sebastian",         300.00),
    ]
    budget_count = 0
    for month in ["2026-10", "2026-11", "2026-12"]:
        for cat_name, amount in budgets:
            if cat_name in cats:
                _, created = get_or_create(
                    db, MonthlyBudget, month=month, category_id=cats[cat_name].id,
                    defaults={"budgeted_amount": amount}
                )
                if created:
                    budget_count += 1
    print(f"  Presupuestos: {budget_count} creados")

    # ── 7. Transacciones ─────────────────────────────────────────────────
    def tx(description, amount, date, category_name, participant,
           method=PaymentMethod.DEBIT, card_id=None, debit_card_id=None,
           is_credit=False, installment_count=None, currency="PEN"):
        existing = db.query(Transaction).filter_by(
            description=description, date=date, amount=amount
        ).first()
        if existing:
            return existing, False
        t = Transaction(
            description=description,
            amount=amount,
            date=date,
            category_id=cats[category_name].id,
            participant_id=participant.id,
            payment_method=method,
            card_id=card_id,
            debit_card_id=debit_card_id,
            is_credit=is_credit,
            installment_count=installment_count,
            currency=currency,
        )
        db.add(t)
        db.flush()
        return t, True

    tx_count = 0

    # ── Octubre 2026 ──────────────────────────────────────────────────────
    for t, created in [
        tx("Sueldo octubre Lucero",    3200, d(2026,10,1),  "Sueldo Lucero",    lucero,   PaymentMethod.DEBIT, debit_card_id=deb_lucero.id),
        tx("Sueldo octubre Sebastian", 4500, d(2026,10,1),  "Sueldo Sebastian", sebastian,PaymentMethod.DEBIT, debit_card_id=deb_sebastian.id),
        tx("Alquiler octubre",         1500, d(2026,10,5),  "Alquiler",         lucero,   PaymentMethod.DEBIT, debit_card_id=deb_lucero.id),
        tx("Servicios oct",             165, d(2026,10,8),  "Servicios (luz, internet)", sebastian, PaymentMethod.DEBIT, debit_card_id=deb_sebastian.id),
        tx("Plaza Vea semana 1",        230, d(2026,10,6),  "Supermercado",     lucero,   PaymentMethod.DEBIT, debit_card_id=deb_lucero.id),
        tx("Plaza Vea semana 3",        210, d(2026,10,20), "Supermercado",     sebastian,PaymentMethod.DEBIT, debit_card_id=deb_sebastian.id),
        tx("Rappi pizza viernes",        45, d(2026,10,10), "Delivery",         lucero,   PaymentMethod.CREDIT, card_id=cc_lucero.id, is_credit=True),
        tx("PedidosYa cena",             38, d(2026,10,24), "Delivery",         sebastian,PaymentMethod.CREDIT, card_id=cc_sebastian.id, is_credit=True),
        tx("Cena aniversario",          180, d(2026,10,15), "Restaurantes",     lucero,   PaymentMethod.CREDIT, card_id=cc_lucero.id, is_credit=True),
        tx("Netflix + Spotify",          62, d(2026,10,2),  "Suscripciones",    sebastian,PaymentMethod.CREDIT, card_id=cc_sebastian.id, is_credit=True),
        tx("Taxi fin de semana",         55, d(2026,10,19), "Bus / Metro / Taxi",lucero,  PaymentMethod.CASH),
        tx("Gasolina oct",              150, d(2026,10,12), "Gasolina",         sebastian,PaymentMethod.DEBIT, debit_card_id=deb_sebastian.id),
        tx("Farmacia vitaminas",         48, d(2026,10,22), "Farmacia",         lucero,   PaymentMethod.CREDIT, card_id=cc_lucero.id, is_credit=True),
        tx("Aporte ahorro Lucero oct",  400, d(2026,10,30), "Aporte Lucero",    lucero,   PaymentMethod.DEBIT, debit_card_id=deb_lucero.id),
        tx("Aporte ahorro Seba oct",    400, d(2026,10,30), "Aporte Sebastian", sebastian,PaymentMethod.DEBIT, debit_card_id=deb_sebastian.id),
        tx("Gastos personales Luc oct", 280, d(2026,10,25), "Gastos Lucero",    lucero,   PaymentMethod.DEBIT, debit_card_id=deb_lucero.id),
        tx("Gastos personales Seb oct", 310, d(2026,10,25), "Gastos Sebastian", sebastian,PaymentMethod.DEBIT, debit_card_id=deb_sebastian.id),
    ]:
        if created: tx_count += 1

    # ── Compra a crédito: TV 3 cuotas (Lucero, oct) ───────────────────────
    tv_tx, tv_created = tx(
        "Smart TV 55'' Samsung", 1200, d(2026,10,18),
        "Electrónica", lucero,
        PaymentMethod.CREDIT, card_id=cc_lucero.id,
        is_credit=True, installment_count=3
    )
    if tv_created:
        tx_count += 1
        for i, month in enumerate(["2026-10", "2026-11", "2026-12"], 1):
            inst = CardInstallment(
                transaction_id=tv_tx.id,
                credit_card_id=cc_lucero.id,
                installment_number=i,
                month=month,
                amount=400.00,
                paid=(i == 1),
            )
            db.add(inst)
        db.flush()

    # ── Noviembre 2026 ────────────────────────────────────────────────────
    for t, created in [
        tx("Sueldo noviembre Lucero",    3200, d(2026,11,1),  "Sueldo Lucero",    lucero,   PaymentMethod.DEBIT, debit_card_id=deb_lucero.id),
        tx("Sueldo noviembre Sebastian", 4500, d(2026,11,1),  "Sueldo Sebastian", sebastian,PaymentMethod.DEBIT, debit_card_id=deb_sebastian.id),
        tx("Freelance noviembre",         800, d(2026,11,15), "Freelance",        sebastian,PaymentMethod.DEBIT, debit_card_id=deb_sebastian.id),
        tx("Alquiler noviembre",         1500, d(2026,11,5),  "Alquiler",         lucero,   PaymentMethod.DEBIT, debit_card_id=deb_lucero.id),
        tx("Servicios nov",               172, d(2026,11,8),  "Servicios (luz, internet)", sebastian, PaymentMethod.DEBIT, debit_card_id=deb_sebastian.id),
        tx("Supermercado nov sem 1",      245, d(2026,11,3),  "Supermercado",     lucero,   PaymentMethod.CREDIT, card_id=cc_lucero.id, is_credit=True),
        tx("Supermercado nov sem 3",      198, d(2026,11,17), "Supermercado",     sebastian,PaymentMethod.DEBIT, debit_card_id=deb_sebastian.id),
        tx("Delivery nov varias",          92, d(2026,11,12), "Delivery",         lucero,   PaymentMethod.CREDIT, card_id=cc_lucero.id, is_credit=True),
        tx("Netflix + Spotify nov",        62, d(2026,11,2),  "Suscripciones",    sebastian,PaymentMethod.CREDIT, card_id=cc_sebastian.id, is_credit=True),
        tx("Salida cine + cena",           95, d(2026,11,8),  "Salidas / Citas",  lucero,   PaymentMethod.CREDIT, card_id=cc_lucero.id, is_credit=True),
        tx("Taxi nov",                     48, d(2026,11,22), "Bus / Metro / Taxi",sebastian,PaymentMethod.CASH),
        tx("Gasolina nov",                145, d(2026,11,14), "Gasolina",         sebastian,PaymentMethod.DEBIT, debit_card_id=deb_sebastian.id),
        tx("Consulta médica Lucero",       80, d(2026,11,20), "Consultas médicas",lucero,   PaymentMethod.DEBIT, debit_card_id=deb_lucero.id),
        tx("Farmacia antibiótico",         35, d(2026,11,21), "Farmacia",         lucero,   PaymentMethod.DEBIT, debit_card_id=deb_lucero.id),
        tx("Regalo cumple amigo",          75, d(2026,11,25), "Regalos",          sebastian,PaymentMethod.CREDIT, card_id=cc_sebastian.id, is_credit=True),
        tx("Aporte ahorro Lucero nov",    400, d(2026,11,30), "Aporte Lucero",    lucero,   PaymentMethod.DEBIT, debit_card_id=deb_lucero.id),
        tx("Aporte ahorro Seba nov",      400, d(2026,11,30), "Aporte Sebastian", sebastian,PaymentMethod.DEBIT, debit_card_id=deb_sebastian.id),
        tx("Gastos personales Luc nov",   265, d(2026,11,26), "Gastos Lucero",    lucero,   PaymentMethod.DEBIT, debit_card_id=deb_lucero.id),
        tx("Gastos personales Seb nov",   290, d(2026,11,26), "Gastos Sebastian", sebastian,PaymentMethod.DEBIT, debit_card_id=deb_sebastian.id),
    ]:
        if created: tx_count += 1

    # ── Compra a crédito: Laptop 6 cuotas (Sebastian, nov) ───────────────
    laptop_tx, laptop_created = tx(
        "Laptop Lenovo IdeaPad", 3000, d(2026,11,10),
        "Electrónica", sebastian,
        PaymentMethod.CREDIT, card_id=cc_sebastian.id,
        is_credit=True, installment_count=6
    )
    if laptop_created:
        tx_count += 1
        for i, month in enumerate(["2026-11","2026-12","2027-01","2027-02","2027-03","2027-04"], 1):
            inst = CardInstallment(
                transaction_id=laptop_tx.id,
                credit_card_id=cc_sebastian.id,
                installment_number=i,
                month=month,
                amount=500.00,
                paid=(i == 1),
            )
            db.add(inst)
        db.flush()

    # ── Diciembre 2026 ────────────────────────────────────────────────────
    for t, created in [
        tx("Sueldo diciembre Lucero",    3200, d(2026,12,1),  "Sueldo Lucero",    lucero,   PaymentMethod.DEBIT, debit_card_id=deb_lucero.id),
        tx("Sueldo diciembre Sebastian", 4500, d(2026,12,1),  "Sueldo Sebastian", sebastian,PaymentMethod.DEBIT, debit_card_id=deb_sebastian.id),
        tx("Alquiler diciembre",         1500, d(2026,12,5),  "Alquiler",         lucero,   PaymentMethod.DEBIT, debit_card_id=deb_lucero.id),
        tx("Servicios dic",               190, d(2026,12,8),  "Servicios (luz, internet)", sebastian, PaymentMethod.DEBIT, debit_card_id=deb_sebastian.id),
        tx("Supermercado dic sem 1",      260, d(2026,12,2),  "Supermercado",     lucero,   PaymentMethod.CREDIT, card_id=cc_lucero.id, is_credit=True),
        tx("Supermercado dic sem 2",      215, d(2026,12,9),  "Supermercado",     sebastian,PaymentMethod.DEBIT, debit_card_id=deb_sebastian.id),
        tx("Cena navideña familia",       320, d(2026,12,24), "Restaurantes",     sebastian,PaymentMethod.CREDIT, card_id=cc_sebastian.id, is_credit=True),
        tx("Delivery dic",                 88, d(2026,12,11), "Delivery",         lucero,   PaymentMethod.CREDIT, card_id=cc_lucero.id, is_credit=True),
        tx("Netflix + Spotify dic",        62, d(2026,12,2),  "Suscripciones",    sebastian,PaymentMethod.CREDIT, card_id=cc_sebastian.id, is_credit=True),
        tx("Regalos Navidad",             450, d(2026,12,20), "Regalos",          lucero,   PaymentMethod.CREDIT, card_id=cc_lucero.id, is_credit=True),
        tx("Taxi dic nochebuena",          65, d(2026,12,24), "Bus / Metro / Taxi",sebastian,PaymentMethod.CASH),
        tx("Gasolina dic",                155, d(2026,12,13), "Gasolina",         sebastian,PaymentMethod.DEBIT, debit_card_id=deb_sebastian.id),
        tx("Farmacia dic",                 28, d(2026,12,15), "Farmacia",         lucero,   PaymentMethod.DEBIT, debit_card_id=deb_lucero.id),
        tx("Aporte ahorro Lucero dic",    400, d(2026,12,31), "Aporte Lucero",    lucero,   PaymentMethod.DEBIT, debit_card_id=deb_lucero.id),
        tx("Aporte ahorro Seba dic",      400, d(2026,12,31), "Aporte Sebastian", sebastian,PaymentMethod.DEBIT, debit_card_id=deb_sebastian.id),
        tx("Gastos personales Luc dic",   320, d(2026,12,27), "Gastos Lucero",    lucero,   PaymentMethod.CREDIT, card_id=cc_lucero.id, is_credit=True),
        tx("Gastos personales Seb dic",   340, d(2026,12,27), "Gastos Sebastian", sebastian,PaymentMethod.CREDIT, card_id=cc_sebastian.id, is_credit=True),
    ]:
        if created: tx_count += 1

    print(f"  Transacciones: {tx_count} creadas")
    print("  Cuotas: TV 3x400 (Lucero), Laptop 6x500 (Sebastian)")


if __name__ == "__main__":
    run()
