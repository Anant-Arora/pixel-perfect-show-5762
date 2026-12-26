"""Strict, bounded CSV adapter. Persist only allow-listed labels and salted digests."""

import csv
import hashlib
import json
import re
from datetime import date, datetime
from decimal import Decimal
from io import StringIO
from zoneinfo import ZoneInfo

from rapidfuzz import fuzz, process

SCALES = {
    "INR": 2,
    "USD": 2,
    "EUR": 2,
    "GBP": 2,
    "CAD": 2,
    "AUD": 2,
    "JPY": 0,
    "KWD": 3,
}
MERCHANTS = {
    "Amazon": ("Shopping", "amazon amzn amazonpay"),
    "Flipkart": ("Shopping", "flipkart fkrt"),
    "Swiggy": ("Food and dining", "swiggy"),
    "Zomato": ("Food and dining", "zomato"),
    "Uber": ("Transport", "uber ubertrip"),
    "Netflix": ("Subscriptions", "netflix"),
    "Spotify": ("Subscriptions", "spotify"),
    "BigBasket": ("Groceries", "bigbasket"),
    "Myntra": ("Shopping", "myntra"),
    "Ola": ("Transport", "ola"),
}
ALIASES = {alias: m for m, (_, names) in MERCHANTS.items() for alias in names.split()}
RULES = {
    "Healthcare": "hospital pharmacy clinic medical",
    "Education": "tuition school university college",
    "Utilities": "electricity water gas broadband utility",
    "Rent": "rent",
    "Savings and investments": "investment sip savings",
    "Entertainment": "cinema movie theatre",
    "Subscriptions": "subscription membership",
    "Groceries": "grocery groceries supermarket",
    "Transport": "taxi metro bus",
    "Food and dining": "restaurant cafe food",
    "Financial transfers": "transfer neft imps rtgs",
    "Shopping": "shopping store",
}
CATEGORIES = sorted([*RULES, "Salary", "Income", "Refunds", "Uncategorized"])
HEADERS = {
    "date": (
        "date",
        "txndate",
        "transactiondate",
        "postingdate",
        "valuedate",
        "booked",
    ),
    "description": (
        "description",
        "narration",
        "merchant",
        "particulars",
        "details",
        "memo",
        "payee",
    ),
    "reference": ("reference", "chqrefno", "ref", "transactionid", "utr"),
    "debit": ("debit", "withdrawal", "withdrawalamt", "moneyout", "debitamount"),
    "credit": ("credit", "deposit", "depositamt", "moneyin", "creditamount"),
    "amount": ("amount", "signedamount", "value"),
    "direction": ("direction", "type", "drcr", "crdr"),
    "currency": ("currency", "ccy"),
    "balance": ("balance", "closingbalance", "runningbalance"),
}
DIRECTIONS = {
    "credit": "credit",
    "cr": "credit",
    "c": "credit",
    "debit": "debit",
    "d": "debit",
    "dr": "debit",
}


def digest(*parts):
    return hashlib.sha256(
        json.dumps(parts, sort_keys=True, default=str).encode()
    ).hexdigest()


def identify(description, direction, account, aliases):
    clean = re.sub(r"\S+@\S+|\b\w*\d\w*\b", " ", description.lower())
    words = [
        s
        for s in re.findall("[a-z]+", clean)
        if s not in {"upi", "pos", "ref", "pvt", "ltd"}
    ]
    alias = digest(account, " ".join(words)) if words else None
    merchant, reason, score = "Unknown", "unknown", None
    if alias in aliases:
        merchant, reason = aliases[alias]["merchant"], "user"
    else:
        for word in words:
            if word in ALIASES:
                merchant, reason, score = ALIASES[word], "alias", 100
                break
        if not score:
            for word in words:
                match = (
                    process.extractOne(
                        word, ALIASES.keys(), scorer=fuzz.ratio, score_cutoff=84
                    )
                    if len(word) >= 5
                    else None
                )
                if match:
                    merchant, reason, score = (
                        ALIASES[match[0]],
                        "similarity",
                        round(match[1], 1),
                    )
                    break
    tokens = set(words)
    source = "rule"
    if "internal transfer" in " ".join(words) or "self transfer" in " ".join(words):
        kind, category = "internal", "Financial transfers"
    elif tokens & {"reversal", "reversed"}:
        kind, category = "reversal", "Refunds"
    elif "refund" in tokens and direction == "credit":
        kind, category = "refund", "Refunds"
    elif direction == "credit" and tokens & {"salary", "payroll"}:
        kind, category = "income", "Salary"
    elif direction == "credit":
        kind, category = (
            ("transfer", "Financial transfers")
            if tokens & {"transfer", "neft", "imps"}
            else ("income", "Income")
        )
    else:
        category = next(
            (k for k, v in RULES.items() if tokens.intersection(v.split())), None
        )
        if reason == "user":
            category, source = aliases[alias]["category"], "user"
        elif not category:
            category, source = MERCHANTS.get(merchant, ("Uncategorized",))[0], reason
        kind = "transfer" if category == "Financial transfers" else "expense"
    return (
        merchant,
        category,
        kind,
        dict(source=source, match=reason, similarity=score, version=1, alias=alias),
    )


def money(raw, currency, comma=False):
    s = raw.strip()
    for marker, code in (
        ("₹", "INR"),
        ("Rs.", "INR"),
        ("$", "USD"),
        ("€", "EUR"),
        ("£", "GBP"),
    ):
        if s.startswith(marker):
            if code != currency:
                raise ValueError("currency")
            s = s[len(marker) :].strip()
    if comma:
        s = s.translate(str.maketrans(".,", ",."))
    if len(s) > 26 or not re.fullmatch(
        r"[+-]?(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d+)?", s
    ):
        raise ValueError("amount")
    value = Decimal(s.replace(",", "")) * 10 ** SCALES[currency]
    if value != value.to_integral_value() or abs(value) > 10**15:
        raise ValueError("precision_or_range")
    return int(value)


def posting(data, account, aliases, line, comma=False):
    currency = account["currency"]
    aid = account["id"]
    if data.get("currency") and data["currency"].upper() != currency:
        raise ValueError("currency")
    dr, cr = data.get("debit"), data.get("credit")
    raw = data.get("amount", "")
    declared = data.get("direction", "").lower()
    if declared and declared not in DIRECTIONS:
        raise ValueError("direction")
    if dr or cr:
        if raw:
            raise ValueError("conflicting_amount")
        debit = money(dr, currency, comma) if dr else 0
        credit = money(cr, currency, comma) if cr else 0
        if debit < 0 or credit < 0 or (debit and credit):
            raise ValueError("direction")
        value = credit - debit
    else:
        value = money(raw, currency, comma)
        if declared and DIRECTIONS[declared] == "debit" and not raw.startswith("+"):
            value = -abs(value)
    direction = "credit" if value > 0 else "debit"
    if not value or declared and DIRECTIONS[declared] != direction:
        raise ValueError("direction")
    merchant, category, kind, classification = identify(
        data.get("description", ""), direction, aid, aliases
    )
    ref = digest(aid, data["reference"]) if data.get("reference") else None
    fp = digest(aid, data["date"], value, ref or classification["alias"])
    balance = money(data["balance"], currency, comma) if data.get("balance") else None
    return dict(
        line=line,
        date=data["date"],
        minor=abs(value),
        direction=direction,
        merchant=merchant,
        category=category,
        kind=kind,
        classification=classification,
        reference=ref,
        fingerprint=fp,
        balance=balance,
    )


def columns(row, mapping):
    names = [re.sub("[^a-z0-9]", "", x.lower()) for x in row]
    result = {}
    for field, options in HEADERS.items():
        hits = [
            i
            for i, n in enumerate(names)
            if (row[i] == mapping[field] if field in mapping else n in options)
        ]
        if len(hits) > 1:
            raise ValueError("ambiguous_header")
        if hits:
            result[field] = hits[0]
    if "date" in result and result.keys() & {"amount", "credit", "debit"}:
        if len(set(result.values())) != len(result) or mapping.keys() - result.keys():
            raise ValueError("mapping")
        return result


def parse_day(raw, order, zone="UTC"):
    if re.match(r"^\d{4}-\d{2}-\d{2}T", raw):
        try:
            stamp = datetime.fromisoformat(raw)
            if not stamp.tzinfo:
                raise ValueError
            return stamp.astimezone(ZoneInfo(zone)).date()
        except (ValueError, OverflowError):
            raise ValueError("timestamp") from None
    for fmt in (
        "%Y-%m-%d",
        "%Y/%m/%d",
        "%d-%b-%Y",
        ("%m/%d/%Y" if order == "MDY" else "%d/%m/%Y"),
    ):
        try:
            return datetime.strptime(
                raw.replace("-", "/") if fmt.endswith("/%Y") else raw, fmt
            ).date()
        except ValueError:
            pass
    raise ValueError("date")


def parse(blob, account, aliases, options):
    try:
        text = blob.decode("utf-8-sig")
        if "\x00" in text:
            raise ValueError("encoding")
        if text.count("\n") + text.count("\r") - text.count("\r\n") > 20016:
            raise ValueError("row_limit")
        lines = StringIO(text, newline="").readlines()
        mapping = options.get("mapping", {})
        for idx, line in enumerate(lines[:16]):
            for sep in (",", ";", "\t"):
                header = next(csv.reader([line], delimiter=sep))
                cols = columns([s.strip() for s in header], mapping)
                if cols:
                    break
            if cols:
                break
        else:
            raise ValueError("header")
        period = re.search(r"(?i)period\s*:\s*(\S+)\s+to\s+(\S+)", "".join(lines[:idx]))
        start, end = options.get("starts"), options.get("ends")
        order = options.get("order")
        if not order:
            # Infer month-first only from unambiguous evidence in the date column.
            seen = set()
            for cells in csv.reader(lines[idx + 1 : idx + 101], delimiter=sep):
                if len(cells) > cols["date"]:
                    match = re.fullmatch(
                        r"(\d{1,2})[/-](\d{1,2})[/-]\d{4}", cells[cols["date"]].strip()
                    )
                    if match:
                        x, y = map(int, match.groups())
                        if 12 < x <= 31 and y <= 12:
                            seen.add("DMY")
                        if 12 < y <= 31 and x <= 12:
                            seen.add("MDY")
            if len(seen) > 1:
                raise ValueError("date_order_conflict")
            order = next(iter(seen), "DMY")
        if bool(start) != bool(end):
            raise ValueError("period")
        if not period and re.search(r"(?i)period\s*:", "".join(lines[:idx])):
            raise ValueError("period")
        if period:
            bounds = tuple(parse_day(s, order) for s in period.groups())
            if start and bounds != (start, end):
                raise ValueError("period_conflict")
            start, end = bounds
        if start and (start > end or (end - start).days > 3660):
            raise ValueError("period")
        reader = csv.reader(
            StringIO("".join(lines[idx + 1 :])), delimiter=sep, strict=True
        )
        rows = []
        for cells in reader:
            if len(rows) >= 10000:
                raise ValueError("row_limit")
            number = idx + 1 + reader.line_num
            try:
                if len(cells) != len(header) or any(len(s) > 2048 for s in cells):
                    raise ValueError("shape")
                data = {k: cells[j].strip() for k, j in cols.items()}
                day = parse_day(data["date"], order, account.get("zone", "UTC"))
                if day.year < 1900 or day.year > 9998:
                    raise ValueError("date")
                if "direction" in cols and not data["direction"]:
                    raise ValueError("direction")
                if start and not start <= day <= end:
                    raise ValueError("out_of_period")
                data["date"] = day.isoformat()
                rows.append(
                    posting(
                        data,
                        account,
                        aliases,
                        number,
                        options.get("decimal_comma", False),
                    )
                )
            except ValueError as exc:
                rows.append({"line": number, "error": str(exc)})
        dates = [r["date"] for r in rows if "date" in r]
        if not rows or not dates and not start:
            raise ValueError("no_usable_period")
        if (
            dates
            and (date.fromisoformat(max(dates)) - date.fromisoformat(min(dates))).days
            > 3660
        ):
            raise ValueError("period")
        previous = None
        for row in rows:
            if (
                row.get("balance") is not None
                and previous
                and previous.get("balance") is not None
            ):
                delta = row["minor"] if row["direction"] == "credit" else -row["minor"]
                if (
                    row["date"] >= previous["date"]
                    and row["balance"] != previous["balance"] + delta
                ):
                    row["warning"] = "balance_mismatch"
            previous = row
        return dict(
            rows=rows,
            starts=str(start or min(dates)),
            ends=str(end or max(dates)),
            declared=bool(start),
        )
    except (csv.Error, UnicodeError):
        raise ValueError("malformed_csv") from None
