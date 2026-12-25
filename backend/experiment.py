"""Synthetic chronological anomaly experiment. Run inside backend/."""
import json
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.metrics import average_precision_score
from app.preprocessing.explanations import observations


def evaluate(seed):
    rng = np.random.default_rng(seed)
    df = pd.DataFrame({"txn_date":pd.date_range("2024-01-01",periods=720),
                       "category":rng.choice(["transit","food","utilities"],720),
                       "direction":"debit"})
    df["amount"] = df.category.map({"transit":80,"food":350,"utilities":1300})*rng.lognormal(0,.35,len(df))
    anomalies = rng.choice(np.arange(480,720),24,replace=False)
    df.loc[anomalies,"amount"] *= rng.uniform(1.6,4,len(anomalies))
    features = pd.DataFrame({i:r for i,r in observations(df) if r is not None}).T
    train, test = features[features.index<480], features[features.index>=480]
    truth = test.index.isin(anomalies)
    columns = ["z","ratio"]
    forest = IsolationForest(n_estimators=128,random_state=seed).fit(train[columns])
    score = -forest.score_samples(test[columns])
    # Counterfactual replacement measures change in score, without causal claims.
    baseline = test[columns].copy()
    baseline["z"], baseline["ratio"] = 0.,1.
    def predict(x):
        return -forest.score_samples(x)
    ref = predict(baseline)
    only_z = predict(baseline.assign(z=test.z))
    only_ratio = predict(baseline.assign(ratio=test.ratio))
    phi_z = .5*((only_z-ref)+(score-only_ratio))
    phi_ratio = .5*((only_ratio-ref)+(score-only_z))
    assert np.allclose(ref+phi_z+phi_ratio,score)
    return dict(seed=seed,train=len(train),test=len(test),injected=int(truth.sum()),
                forest_ap=round(float(average_precision_score(truth,score)),4),
                robust_ap=round(float(average_precision_score(truth,test.z)),4),
                mean_abs_z=round(float(np.abs(phi_z).mean()),5),
                mean_abs_ratio=round(float(np.abs(phi_ratio).mean()),5))


if __name__ == "__main__":
    print(json.dumps([evaluate(s) for s in (7,42,91)], indent=2))
