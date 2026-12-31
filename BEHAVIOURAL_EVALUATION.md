# P08 · Reproducible synthetic policy comparison

Run python backend/behaviour_benchmark.py from the installed repository. Synthetic/1 is an independent extension of the earlier research kit. The manuscript's eight actions, 304 selection replays and archived results remain separate. No historical experiments were replaced.

Four seeds (7, 42, 91, 608) generate 300 daily opportunities each per policy and setting. The five features are intercept, budget use, recurrent share, goal progress and simulated preference. The three non-silent actions require at least 80% budget use, above 15% recurrent share or above 70% goal progress. Simulated quiet opportunities occur with probability .18. A seven-day cap of three and a three-day topic cooldown depend on selected history. These are research settings independent of production defaults.

The target maximises eligible synthetic utility. Budget and goal fractions and twice the recurrent share are multiplied by preference. Silence utility changes from .36 to .80. Matching intervention earns +1, wrong intervention −1, silence zero. Do not interpret these as observed human rewards. Disjoint ridge matrices start at identity. LinUCB uses .35 exploration bonus. Both learned policies use 10% uniform exploration and log exact selection probability. Silence has fixed score zero. Feedback is applied once per selected day. Replay reruns the seeded history and compares every record, including draws and probabilities.

All rates below are percentages of 1,200 opportunities per row. Wrong means a non-silent mismatch. Missed includes any missed non-silent target. Repeat means the previous selected topic repeats within seven days. Suppression counts hard blocks. Time is the median across four runs of local simulation microseconds per day, including feedback, excluding replay and network.

| Setting | Policy | Sent | Silent | Suppressed | Wrong | Missed | Repeat | Reward | µs |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Base | Silent | 0 | 100 | 19 | 0 | 31.08 | 0 | 0 | 4.30 |
| Base | Budget | 12.50 | 87.50 | 19 | 5.58 | 22.75 | 6.33 | 16 | 14.63 |
| Base | Rules | 35.83 | 64.17 | 44.08 | 21.42 | 3.75 | 9.17 | −84 | 16.88 |
| Base | ε-greedy | 13.75 | 86.25 | 22.33 | 5.25 | 19.67 | 3.83 | 39 | 19.20 |
| Base | LinUCB | 20.92 | 79.08 | 25.17 | 8.17 | 13.67 | 4.25 | 55 | 16.86 |
| Shift | Silent | 0 | 100 | 19 | 0 | 3.25 | 0 | 0 | 2.14 |
| Shift | Budget | 12.50 | 87.50 | 19 | 11 | 1.33 | 6.33 | −114 | 3.77 |
| Shift | Rules | 35.83 | 64.17 | 44.08 | 34.67 | 0.25 | 9.17 | −402 | 18.39 |
| Shift | ε-greedy | 4 | 96 | 19 | 3.58 | 2.67 | 0.58 | −38 | 15.02 |
| Shift | LinUCB | 5.25 | 94.75 | 19.58 | 4.58 | 2.42 | 0.42 | −47 | 23.27 |

12,000 of 12,000 records reproduced, zero blocked selections. 1,687 selected events had a duplicate update rejected. LinUCB led base reward but sent more incorrect suggestions than ε-greedy. All active policies scored below silence after the shift. Availability changes with previous selections, so missed rates depend on the policy. Four synthetic seeds and immediate feedback cannot establish effectiveness, calibration, clinical benefit or production latency.
