import csv
from pathlib import Path

OUT = Path("tests/sample_data/messy_test.csv")
OUT.parent.mkdir(parents=True, exist_ok=True)

HEADER = ["Txn Date", "Narration", "Chq/Ref No", "Withdrawal Amt", "Deposit Amt", "Closing Balance"]

# (date, narration, ref, debit, credit)
rows = [
    # ---- January ----
    ("01/01/2026", "UPI/400100100101/SWIGGY/swiggy@ybl", "400100100101", "450.00", ""),
    ("02/01/2026", "UPI/400100100102/BREW AND CO CAFE/brewco@okaxis", "400100100102", "180.00", ""),
    ("02/01/2026", "UPI/400100100103/BREW AND CO CAFE/brewco@okaxis", "400100100103", "180.00", ""),  # legit repeat, different ref
    ("03/01/2026", "POS 4567XX NETFLIX COM MUMBAI", "POS0001", "499.00", ""),
    ("05/01/2026", "UPI/400100100104/MYNTRA DESIGNS PVT LTD/myntra@axis", "400100100104", "1,899.00", ""),
    ("05/01/2026", "UPI/400100100104/MYNTRA DESIGNS PVT LTD/myntra@axis", "400100100104", "1,899.00", ""),  # EXACT DUPLICATE
    ("07/01/2026", "NEFT-SALARY-DEMO TECH PVT LTD", "NEFT0001", "", "45,000.00"),
    ("10/01/2026", "UPI/400100100105/RAHUL SHARMA/rahul123@okicici", "400100100105", "2,000.00", ""),  # personal transfer
    ("12/01/2026", "AMZN Mktp IN*2K4LM", "AMZ0001", "Rs. 799.00", ""),
    ("15/01/2026", "UPI/400100100106/BIGBASKET/bigbasket@icici", "400100100106", "1,245.50", ""),
    ("18/01/2026", "ATM WDL 1234XX MUMBAI", "ATM0001", "5,000.00", ""),
    ("20/01/2026", "UPI/400100100107/UBER INDIA/uber@paytm", "400100100107", "320.00", ""),
    ("25/01/2026", "FITZONE GYM MEMBERSHIP", "GYM0001", "1,500.00", ""),
    ("28/01/2026", "UPI/400100100108/ZOMATO/zomato@hdfcbank", "400100100108", "", ""),  # MISSING AMOUNT (blank)
    # ---- February ----
    ("01/02/2026", "UPI/400200200101/SWIGGY/swiggy@ybl", "400200200101", "₹520.00", ""),
    ("03/02/2026", "POS 4567XX NETFLIX COM MUMBAI", "POS0002", "499.00", ""),
    ("05/02/2026", "UPI/400200200102/BREW AND CO CAFE/brewco@okaxis", "400200200102", "190.00", ""),
    ("07/02/2026", "NEFT-SALARY-DEMO TECH PVT LTD", "NEFT0002", "", "45,000.00"),
    ("10/02/2026", "SPOTIFY INDIA", "SPO0001", "119.00", ""),
    ("12/02/2026", "AMZN Mktp IN*8P1QZ", "AMZ0002", "1,150.00", ""),
    ("14/02/2026", "UPI/400200200103/PHARMAPLUS/pharma@ybl", "400200200103", "640.00", ""),
    ("20/02/2026", "UPI/400200200104/UBER INDIA/uber@paytm", "400200200104", "295.00", ""),
    ("25/02/2026", "FITZONE GYM MEMBERSHIP", "GYM0002", "1,500.00", ""),
    ("27/02/2026", "UPI/400200200105/FRESHCART/freshcart@ybl", "400200200105", "N/A", ""),  # MISSING AMOUNT (text)
    ("31/02/2026", "UPI/400200200106/SWIGGY/swiggy@ybl", "400200200106", "300.00", ""),  # INVALID DATE
    # ---- March ----
    ("01/03/2026", "UPI/400300300101/SWIGGY/swiggy@ybl", "400300300101", "480.00", ""),
    ("03/03/2026", "POS 4567XX NETFLIX COM MUMBAI", "POS0003", "649.00", ""),  # PRICE CHANGE
    ("05/03/2026", "UPI/400300300102/BREW AND CO CAFE/brewco@okaxis", "400300300102", "185.00", ""),
    ("07/03/2026", "NEFT-SALARY-DEMO TECH PVT LTD", "NEFT0003", "", "45,000.00"),
    ("10/03/2026", "SPOTIFY INDIA", "SPO0002", "119.00", ""),
    ("12/03/2026", "", "400300300103", "350.00", ""),  # MISSING DESCRIPTION
    ("15/03/2026", "UPI/400300300104/ELECTRONICS HUB/elechub@okaxis", "400300300104", "84,999.00", ""),  # UNUSUAL
    ("18/03/2026", "UPI/400300300105/UBER INDIA/uber@paytm", "400300300105", "310.00", ""),
    ("22/03/2026", "UPI/400300300106/BIGBASKET/bigbasket@icici", "400300300106", "1,310.25", ""),
    ("25/03/2026", "FITZONE GYM MEMBERSHIP", "GYM0003", "1,500.00", ""),
    ("28/03/2026", "AMZN REFUND", "AMZ0003", "", "799.00"),  # refund
    ("15/12/2030", "UPI/400300300107/SWIGGY/swiggy@ybl", "400300300107", "250.00", ""),  # FUTURE DATE
]

with open(OUT, "w", newline="", encoding="utf-8-sig") as f:
    w = csv.writer(f)
    # junk lines above the header, like real bank statements
    w.writerow(["DEMO BANK STATEMENT"])
    w.writerow(["Account No: XXXXXX1234"])
    w.writerow(["Period: 01/01/2026 to 31/03/2026"])
    w.writerow([])
    w.writerow(HEADER)
    for r in rows:
        w.writerow([*r, "50000.00"])
    # footer row that should be ignored
    w.writerow(["TOTAL", "", "", "100000.00", "135799.00", ""])

print(f"Created {OUT} with {len(rows)} data rows")