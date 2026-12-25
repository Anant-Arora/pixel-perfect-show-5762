import unittest
import pandas as pd
from app.preprocessing.explanations import audit_debits, observations


class Checks(unittest.TestCase):
    def test_time(self):
        df = pd.DataFrame(dict(amount=[100]*8+[200,250], direction="debit", category="test",
                               txn_date=list(pd.date_range("2025-01-01", periods=9))+[pd.Timestamp("2025-01-09")]))
        self.assertEqual([r["count"] for _,r in observations(df) if r], [8,8])
        self.assertEqual(audit_debits(df)["above_robust_band"],2)
        df.loc[9,"amount"]=999
        self.assertEqual(dict(observations(df))[8]["z"],10)
        self.assertNotIn("test", str(audit_debits(df)))

    def test_no_credits(self):
        df = pd.DataFrame(dict(amount=[100]*12, direction="credit", txn_date=["2025-01-01"]*12))
        self.assertEqual(audit_debits(df)["evaluated"],0)
