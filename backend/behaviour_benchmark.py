"""P08 synthetic decision lab. No connection to the application or manuscript results."""
import json
import random
from time import perf_counter_ns
from statistics import median
import numpy as np

VERSION = "synthetic/1"
POLICIES = ("silent","budget","rules","greedy","linucb")


class Learner:
    def __init__(self):
        self.a=np.tile(np.eye(5),(4,1,1))
        self.b=np.zeros((4,5))
        self.seen=set()

    def update(self,key,arm,x,reward):
        if not arm or key in self.seen:
            return False
        self.seen.add(key)
        self.a[arm]+=np.outer(x,x)
        self.b[arm]+=reward*np.asarray(x)
        return True

    def choose(self,policy,ids,x,draw):
        if policy=="silent" or len(ids)==1:
            return 0,1.
        if policy=="budget":
            return (1 if 1 in ids else 0),1.
        if policy=="rules":
            return ids[1],1.
        scores={0:0.}
        for i in ids[1:]:
            v=np.linalg.solve(self.a[i],x)
            scores[i]=float(self.b[i]@v + (.35 if policy=="linucb" else 0)*np.sqrt(x@v))
        best=max(scores,key=scores.get)
        arm=ids[int(draw*len(ids)*10)] if draw<.1 else best
        return arm,.1/len(ids)+.9*(arm==best)


def run(policy,seed,shift,n=300):
    rng=random.Random(seed)
    model=Learner()
    log=[]
    prior=[]
    for day in range(n):
        # Budget used, recurring share, goal fraction and simulated availability preference.
        x=[1.,rng.random(),rng.random()*.4,rng.random(),rng.random()]
        quiet,draw=rng.random()<.18,rng.random()
        blocked=quiet or len([d for d,a in prior if day-d<7])>=3
        ids=[0]
        for i,flag in enumerate([x[1]>=.8,x[2]>.15,x[3]>.7],1):
            if flag and not blocked and not any(a==i and day-d<3 for d,a in prior):
                ids.append(i)
        target=max(ids,key=lambda i:[.8 if shift else .36,x[1]*x[4],2*x[2]*x[4],x[3]*x[4]][i])
        arm,prob=model.choose(policy,ids,x,draw)
        reward=0 if not arm else 1 if arm==target else -1
        repeated=bool(arm and prior and prior[-1][1]==arm and day-prior[-1][0]<7)
        if arm:
            prior.append((day,arm))
            applied=model.update(day,arm,x,reward)
            assert applied
            assert not model.update(day,arm,x,reward)
        log.append(dict(version=VERSION,day=day,x=x,ids=ids,draw=draw,arm=arm,prob=prob,
                        blocked=blocked,target=target,reward=reward,repeated=repeated))
    return log


def evaluate(n=300):
    results=[]
    for shifted in [False,True]:
        for policy in POLICIES:
            rows=[]
            times=[]
            matches=0
            for seed in [7,42,91,608]:
                start=perf_counter_ns()
                first=run(policy,seed,shifted,n)
                times.append((perf_counter_ns()-start)/n/1000)
                second=run(policy,seed,shifted,n)
                assert len(first)==len(second)==n
                matches+=sum(a==b for a,b in zip(first,second,strict=True))
                rows.extend(first)
            assert matches==len(rows) and all(r["arm"] in r["ids"] and not (r["blocked"] and r["arm"]) for r in rows)
            count=len(rows)
            def rate(test):
                return round(sum(bool(test(r)) for r in rows)/count,5)
            results.append(dict(shift=shifted,policy=policy,n=count,replay=matches,
                intervention=rate(lambda r:r["arm"]),silent=rate(lambda r:not r["arm"]),
                suppressed=rate(lambda r:r["blocked"]),incorrect=rate(lambda r:r["reward"]<0),
                missed=rate(lambda r:r["target"] and r["arm"]!=r["target"]),
                repeated=rate(lambda r:r["repeated"]),feedback=sum(bool(r["arm"]) for r in rows),
                utility=sum(r["reward"] for r in rows),median_run_us_per_day=round(median(times),2)))
    return results


if __name__=="__main__":
    report=evaluate()
    assert [r["utility"] for r in report]==[0,16,-84,39,55,0,-114,-402,-38,-47], report
    print(json.dumps(report,indent=2))
