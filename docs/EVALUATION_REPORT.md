# P06 · Measured synthetic results

28 December 2026 · synthetic-v1 · 504 eligible test forecasts per target and horizon. Monetary metrics below use **INR**. Runner JSON uses paise. "Pass" means the two numeric comparison criteria and minimum sample size only. Selection also considers operating cost, failure modes and reproducibility. CI bounds are paired 95% user-block bootstrap bounds on candidate minus seasonal mean pinball.

## Frozen model comparison

| Days | Target | Model | MAE | RMSE | MASE | Pinball | 80% hit | 95% hit | Width 80 / 95 | Interval score 80 / 95 | Difference CI | Gate |
|---|---|---|---:|---:|---:|---:|---:|---:|---|---|---|---|
| 7 | income | ridge | 8792.89 | 12605.44 | 0.526 | 2185.28 | 85.91% | 95.04% | 34586 / 53532 | 47551 / 70994 | -3926.0 to -2584.0 | Hold |
| 7 | income | boost | 5346.40 | 9142.25 | 0.348 | 1568.76 | 81.15% | 95.44% | 21217 / 55864 | 34308 / 69593 | -4604.4 to -3089.1 | Pass |
| 7 | income | quantile | 11086.02 | 23239.67 | 0.605 | 1862.27 | 96.63% | 99.21% | 24544 / 43068 | 26631 / 44211 | -4182.4 to -2958.9 | Hold |
| 7 | income | no_calendar | 8692.01 | 12545.04 | 0.521 | 2168.04 | 85.71% | 95.04% | 33333 / 52532 | 47215 / 70908 | -3943.9 to -2586.8 | Hold |
| 7 | income | seasonal | 20105.89 | 31381.34 | 1.092 | 5405.10 | 73.61% | 93.25% | 71989 / 140564 | 128812 / 163653 | 0.0 to 0.0 | Reference |
| 7 | income | median | 11099.19 | 22853.64 | 0.610 | 3061.89 | 84.52% | 91.47% | 48388 / 75734 | 71262 / 105344 | -2946.1 to -1787.3 | Selected |
| 7 | income | ew | 15411.70 | 23226.68 | 0.841 | 3614.25 | 79.17% | 92.46% | 58566 / 82508 | 77936 / 102873 | -2260.0 to -1390.6 | Pass |
| 7 | income | joint | 10833.65 | 22750.72 | 0.597 | 2226.24 | 86.11% | 95.44% | 40029 / 45277 | 44740 / 49616 | -3770.1 to -2633.5 | Hold |
| 7 | spend | ridge | 5540.20 | 6494.30 | 0.625 | 1296.83 | 51.19% | 85.12% | 13082 / 23329 | 27330 / 39240 | -37.1 to 185.5 | Hold |
| 7 | spend | boost | 2435.00 | 4280.72 | 0.253 | 673.97 | 76.19% | 92.86% | 7887 / 16342 | 15179 / 25377 | -632.6 to -471.7 | Pass |
| 7 | spend | quantile | 2353.33 | 4352.11 | 0.248 | 627.97 | 70.63% | 82.54% | 9796 / 17817 | 13805 / 23309 | -654.3 to -549.3 | Hold |
| 7 | spend | no_calendar | 5329.84 | 6377.16 | 0.583 | 1262.10 | 51.98% | 86.11% | 12234 / 23386 | 26724 / 38926 | -80.3 to 159.3 | Hold |
| 7 | spend | seasonal | 4016.52 | 5635.92 | 0.458 | 1228.60 | 96.63% | 99.60% | 28059 / 46820 | 29483 / 47456 | 0.0 to 0.0 | Reference |
| 7 | spend | median | 4417.93 | 5346.66 | 0.502 | 1039.59 | 75.20% | 89.68% | 15313 / 25940 | 21052 / 35350 | -254.4 to -115.3 | Pass |
| 7 | spend | ew | 5313.92 | 6148.26 | 0.579 | 1136.23 | 83.13% | 94.84% | 17257 / 29212 | 21792 / 33801 | -148.8 to -26.8 | Pass |
| 7 | spend | joint | 2667.95 | 4342.69 | 0.270 | 685.41 | 79.37% | 93.85% | 12390 / 18284 | 15400 / 22120 | -604.5 to -481.6 | Selected |
| 7 | net | ridge | 11067.17 | 15034.27 | 0.434 | 2603.49 | 83.13% | 94.25% | 37883 / 63591 | 54838 / 80000 | -3777.6 to -2408.4 | Pass |
| 7 | net | boost | 6936.99 | 10636.31 | 0.282 | 1845.24 | 86.71% | 95.83% | 26631 / 57969 | 39699 / 71510 | -4566.3 to -3112.5 | Hold |
| 7 | net | quantile | 6458.16 | 11320.46 | 0.245 | 1703.30 | 80.75% | 98.02% | 23926 / 62100 | 36165 / 66836 | -4676.5 to -3280.4 | Pass |
| 7 | net | no_calendar | 11341.86 | 15276.94 | 0.448 | 2639.79 | 82.94% | 95.04% | 37683 / 64277 | 55387 / 79572 | -3704.5 to -2376.6 | Pass |
| 7 | net | seasonal | 21902.78 | 32161.21 | 0.792 | 5666.95 | 75.20% | 93.65% | 76972 / 140192 | 131015 / 171275 | 0.0 to 0.0 | Reference |
| 7 | net | median | 12743.22 | 23270.49 | 0.463 | 3420.15 | 87.70% | 93.85% | 59513 / 80973 | 78801 / 113962 | -2856.5 to -1714.7 | Hold |
| 7 | net | ew | 15539.70 | 25015.39 | 0.585 | 3840.54 | 86.71% | 94.84% | 64692 / 91341 | 83892 / 121746 | -2377.3 to -1356.6 | Hold |
| 7 | net | joint | 12272.95 | 22891.98 | 0.443 | 2660.97 | 80.56% | 92.26% | 46103 / 57646 | 54870 / 67255 | -3627.0 to -2488.2 | Selected |
| 30 | income | ridge | 11126.30 | 19301.09 | 0.159 | 3249.59 | 82.74% | 94.05% | 40268 / 89586 | 74666 / 128727 | -13740.6 to -9309.7 | Selected |
| 30 | income | boost | 10538.93 | 18329.49 | 0.160 | 3089.13 | 82.74% | 95.44% | 39172 / 93564 | 71337 / 121699 | -13915.8 to -9435.8 | Pass |
| 30 | income | quantile | 9874.48 | 18918.83 | 0.150 | 2596.84 | 77.78% | 97.22% | 33886 / 89032 | 53467 / 108010 | -14432.9 to -9958.8 | Pass |
| 30 | income | no_calendar | 11014.45 | 19189.03 | 0.157 | 3226.06 | 83.33% | 95.04% | 41547 / 91113 | 74373 / 127431 | -13766.4 to -9330.8 | Pass |
| 30 | income | seasonal | 60386.11 | 97948.61 | 0.841 | 14621.51 | 72.62% | 94.64% | 155002 / 317276 | 324623 / 418089 | 0.0 to 0.0 | Reference |
| 30 | income | median | 9579.09 | 18765.23 | 0.143 | 3145.68 | 85.52% | 95.04% | 44872 / 94514 | 75987 / 133607 | -13836.9 to -9419.0 | Hold |
| 30 | income | ew | 19911.65 | 28370.21 | 0.268 | 4847.62 | 84.52% | 95.24% | 63285 / 125793 | 97780 / 180172 | -11860.4 to -7989.4 | Pass |
| 30 | income | joint | 8698.90 | 17534.83 | 0.127 | 2422.23 | 66.27% | 83.73% | 20242 / 50259 | 48156 / 117845 | -14462.9 to -10222.6 | Hold |
| 30 | spend | ridge | 9424.67 | 12009.20 | 0.244 | 2336.22 | 65.48% | 86.51% | 29503 / 47093 | 49847 / 79363 | -1940.9 to -1405.2 | Hold |
| 30 | spend | boost | 9313.16 | 11936.13 | 0.237 | 2276.80 | 65.28% | 83.53% | 26506 / 43528 | 47845 / 77716 | -1970.0 to -1480.5 | Hold |
| 30 | spend | quantile | 9065.30 | 11520.89 | 0.240 | 1997.71 | 78.77% | 91.47% | 30092 / 52985 | 39065 / 61979 | -2210.1 to -1819.8 | Pass |
| 30 | spend | no_calendar | 9658.82 | 12275.41 | 0.253 | 2327.45 | 68.65% | 89.68% | 29437 / 51160 | 49205 / 75493 | -1936.4 to -1415.1 | Hold |
| 30 | spend | seasonal | 17298.36 | 21455.80 | 0.456 | 4006.90 | 94.25% | 99.21% | 73700 / 126978 | 81495 / 129435 | 0.0 to 0.0 | Reference |
| 30 | spend | median | 8360.56 | 11986.75 | 0.197 | 2075.17 | 82.14% | 96.23% | 29220 / 55381 | 43693 / 73049 | -2201.7 to -1624.4 | Selected |
| 30 | spend | ew | 8588.37 | 11538.02 | 0.211 | 2105.44 | 90.28% | 96.83% | 37497 / 58038 | 45359 / 67887 | -2084.7 to -1721.0 | Hold |
| 30 | spend | joint | 8248.46 | 12278.84 | 0.191 | 2086.95 | 59.92% | 75.00% | 18663 / 24612 | 42537 / 82275 | -2193.7 to -1640.7 | Hold |
| 30 | net | ridge | 15538.70 | 22972.80 | 0.138 | 3987.44 | 77.38% | 93.85% | 43640 / 91546 | 85654 / 144100 | -14112.3 to -9489.6 | Selected |
| 30 | net | boost | 15717.67 | 22713.38 | 0.136 | 3923.82 | 79.17% | 95.04% | 46673 / 94769 | 82487 / 140463 | -14246.6 to -9592.9 | Pass |
| 30 | net | quantile | 14621.56 | 22010.67 | 0.131 | 3453.59 | 73.02% | 93.45% | 40979 / 76626 | 70901 / 114685 | -14726.3 to -10075.5 | Hold |
| 30 | net | no_calendar | 15814.41 | 23044.28 | 0.140 | 4007.97 | 77.78% | 94.05% | 44821 / 92631 | 85363 / 143856 | -14115.7 to -9459.7 | Pass |
| 30 | net | seasonal | 61469.11 | 100231.84 | 0.548 | 15636.32 | 78.57% | 96.23% | 174150 / 379018 | 360307 / 456653 | 0.0 to 0.0 | Reference |
| 30 | net | median | 14925.13 | 22853.27 | 0.130 | 3953.73 | 84.92% | 95.04% | 53145 / 103236 | 86834 / 144908 | -14200.5 to -9600.1 | Pass |
| 30 | net | ew | 20464.04 | 29726.62 | 0.175 | 5079.37 | 82.14% | 94.84% | 70923 / 126602 | 107575 / 176291 | -12897.2 to -8687.6 | Pass |
| 30 | net | joint | 14405.52 | 22134.28 | 0.123 | 3695.14 | 60.71% | 83.53% | 33182 / 60457 | 77402 / 141310 | -14323.9 to -9961.6 | Hold |

## Served marginal estimates

Rounded to minor units with nonnegative income support. Projected balances and liquidity translate the net distribution by a known constant, so their errors equal net errors only under fixed reserves and no additional movements.

| Days | Target | MAE | Pinball | 80% hit | 95% hit |
|---|---|---:|---:|---:|---:|
| 7 | income | 11099.19 | 3023.12 | 84.52% | 91.47% |
| 7 | spend | 2667.95 | 685.41 | 79.37% | 93.85% |
| 7 | net | 12272.95 | 2660.97 | 80.56% | 92.26% |
| 30 | income | 11126.30 | 3209.17 | 82.74% | 94.05% |
| 30 | spend | 8360.56 | 2075.17 | 82.14% | 96.23% |
| 30 | net | 15538.70 | 3987.44 | 77.38% | 93.85% |

## Cohort errors

Each cell gives selected pre-rounding MAE / mean pinball / 80% coverage for 72 cases. Full JSON includes all reported metrics for each model and cohort. Sparse users abstained.

| Profile | 7 income | 7 spend | 7 net | 30 income | 30 spend | 30 net |
|---|---|---|---|---|---|---|
| freelance | 12594 / 3996 / 56.9% | 1974 / 548 / 86.1% | 11108 / 2499 / 79.2% | 27504 / 7436 / 45.8% | 5910 / 1548 / 91.7% | 31297 / 8684 / 44.4% |
| irregular | 4989 / 2002 / 90.3% | 2457 / 607 / 83.3% | 6107 / 1641 / 83.3% | 18066 / 4230 / 61.1% | 7965 / 1787 / 81.9% | 18468 / 4082 / 63.9% |
| obligations | 17018 / 3531 / 81.9% | 2654 / 761 / 81.9% | 18443 / 3589 / 76.4% | 11033 / 3522 / 87.5% | 7984 / 1858 / 86.1% | 14424 / 3955 / 79.2% |
| salary | 11152 / 2888 / 91.7% | 2898 / 748 / 83.3% | 13206 / 2974 / 77.8% | 4659 / 1746 / 97.2% | 7796 / 1859 / 80.6% | 9395 / 2344 / 93.1% |
| seasonal | 10294 / 2889 / 88.9% | 3195 / 814 / 56.9% | 11872 / 2894 / 86.1% | 5115 / 1775 / 98.6% | 10951 / 2547 / 65.3% | 14239 / 2931 / 80.6% |
| shift | 15259 / 4142 / 81.9% | 4433 / 1077 / 83.3% | 18321 / 3704 / 79.2% | 8931 / 2514 / 90.3% | 14019 / 3675 / 69.4% | 15000 / 3991 / 80.6% |
| student | 6389 / 1985 / 100.0% | 1065 / 243 / 80.6% | 6853 / 1325 / 81.9% | 2576 / 1523 / 98.6% | 3897 / 1251 / 100.0% | 5947 / 1925 / 100.0% |

## Risk diagnostics

Scenario events use closing liquidity below zero, negative net flow, any negative daily close before the first positive income day, spending above a historical pace cap, grocery spending above pace and any day above the historical 95th percentile. Diagnostic opening liquidity is ₹6,000. A supplemental calendar test uses an independent group, origins 481, 511 and 541, with the preceding 30 days as monthly limit. Each bin below gives mean predicted probability → event frequency (count). Ten equal-width bins, empty bins omitted.

| Days | Event | Brier | ECE | Reliability bins |
|---|---|---:|---:|---|
| 7 | negative | 0.1424 | 0.1181 | 0.03→0.00 (64) · 0.15→0.10 (89) · 0.25→0.12 (128) · 0.35→0.17 (105) · 0.44→0.25 (57) · 0.54→0.52 (50) · 0.63→0.20 (10) · 0.73→0.00 (1) |
| 7 | deficit | 0.2136 | 0.0503 | 0.24→0.00 (1) · 0.36→0.42 (12) · 0.45→0.33 (30) · 0.55→0.58 (26) · 0.65→0.55 (20) · 0.77→0.73 (394) · 0.83→0.80 (20) · 0.91→0.00 (1) |
| 7 | before_income | 0.1529 | 0.1398 | 0.03→0.00 (58) · 0.15→0.02 (53) · 0.26→0.13 (114) · 0.35→0.20 (112) · 0.44→0.18 (76) · 0.55→0.44 (59) · 0.64→0.58 (26) · 0.73→0.17 (6) |
| 7 | budget | 0.1785 | 0.2017 | 0.29→0.14 (36) · 0.35→0.16 (346) · 0.42→0.19 (120) · 0.52→0.00 (2) |
| 7 | category | 0.2495 | 0.0416 | 0.38→0.52 (58) · 0.45→0.43 (384) · 0.52→0.42 (62) |
| 7 | pressure | 0.1598 | 0.1813 | 0.29→0.08 (49) · 0.33→0.16 (455) |
| 7 | calendar_budget | 0.0704 | 0.1097 | 0.03→0.00 (59) · 0.16→0.03 (29) · 0.25→0.02 (57) · 0.35→0.08 (25) · 0.45→0.12 (17) · 0.56→0.50 (12) · 0.64→0.22 (9) · 0.77→0.50 (8) · 0.84→0.64 (11) · 1.00→0.99 (151) |
| 30 | negative | 0.1092 | 0.0605 | 0.03→0.08 (331) · 0.15→0.16 (61) · 0.25→0.19 (26) · 0.35→0.12 (25) · 0.46→0.40 (10) · 0.54→0.69 (13) · 0.65→0.44 (18) · 0.72→0.71 (7) · 0.83→0.75 (8) · 0.93→1.00 (5) |
| 30 | deficit | 0.1389 | 0.0690 | 0.04→0.11 (262) · 0.15→0.16 (82) · 0.24→0.27 (45) · 0.34→0.16 (25) · 0.43→0.21 (24) · 0.55→0.50 (16) · 0.67→0.62 (8) · 0.75→0.79 (19) · 0.82→0.77 (13) · 0.95→0.90 (10) |
| 30 | before_income | 0.2039 | 0.1057 | 0.09→0.67 (3) · 0.16→0.20 (15) · 0.26→0.35 (17) · 0.35→0.21 (38) · 0.45→0.38 (56) · 0.55→0.28 (50) · 0.65→0.49 (81) · 0.75→0.67 (126) · 0.84→0.88 (94) · 0.94→0.96 (24) |
| 30 | budget | 0.2669 | 0.1385 | 0.09→1.00 (1) · 0.17→0.57 (7) · 0.27→0.47 (30) · 0.36→0.53 (140) · 0.45→0.38 (203) · 0.54→0.37 (99) · 0.63→0.43 (23) · 0.70→0.00 (1) |
| 30 | category | 0.2665 | 0.1066 | 0.18→1.00 (2) · 0.27→0.56 (16) · 0.36→0.53 (85) · 0.45→0.49 (187) · 0.54→0.43 (171) · 0.63→0.53 (40) · 0.73→0.00 (3) |
| 30 | pressure | 0.0445 | 0.0282 | 0.60→1.00 (2) · 0.77→0.73 (11) · 0.85→0.71 (17) · 0.99→0.96 (474) |
| 30 | calendar_budget | 0.0713 | 0.1111 | 0.03→0.00 (58) · 0.17→0.06 (33) · 0.26→0.02 (50) · 0.34→0.03 (29) · 0.43→0.12 (16) · 0.56→0.33 (12) · 0.64→0.40 (10) · 0.77→0.50 (6) · 0.83→0.58 (12) · 0.99→0.99 (152) |

The calendar test overestimates several middle probability bins. Historical frequencies are exploratory and unsuitable for automatic decisions. Income sparsity and seasonality produce large cohort differences. The raw 30-day joint intervals miss the required coverage range on every target. Do not substitute daily descriptive ribbons for calibrated endpoint intervals. Neither 95% coverage nor individual subgroup coverage is guaranteed.

## Offline computation

Training includes validation search and refit. Prediction is amortised per row in a batch. Serialized bytes measure in-memory estimators for comparison only. No pickle is loaded. Joint, rolling, EW and seasonal references use no iterative fit.

| Days | Target | Candidate | Parameter | Train s | Predict ms | Bytes |
|---|---|---|---:|---:|---:|---:|
| 7 | income | ridge | 1 | 0.0295 | 0.001446 | 4054 |
| 7 | income | boost | 7 | 0.4981 | 0.004391 | 213159 |
| 7 | income | quantile | 7 | 0.7693 | 0.010306 | 1002297 |
| 7 | income | no_calendar | 1 | 0.0095 | 0.004051 | 3798 |
| 7 | spend | ridge | 100 | 0.0112 | 0.000685 | 4054 |
| 7 | spend | boost | 15 | 0.6162 | 0.003918 | 253479 |
| 7 | spend | quantile | 15 | 1.9023 | 0.019757 | 1251099 |
| 7 | spend | no_calendar | 100 | 0.0114 | 0.001922 | 3798 |
| 7 | net | ridge | 1 | 0.0117 | 0.000988 | 4054 |
| 7 | net | boost | 7 | 0.5365 | 0.003804 | 213159 |
| 7 | net | quantile | 15 | 1.8623 | 0.017123 | 1248411 |
| 7 | net | no_calendar | 1 | 0.0129 | 0.001024 | 3798 |
| 30 | income | ridge | 100 | 0.0163 | 0.000499 | 4054 |
| 30 | income | boost | 7 | 0.4954 | 0.004932 | 213159 |
| 30 | income | quantile | 15 | 1.4900 | 0.014385 | 1189714 |
| 30 | income | no_calendar | 100 | 0.0098 | 0.000839 | 3798 |
| 30 | spend | ridge | 100 | 0.0089 | 0.000596 | 4054 |
| 30 | spend | boost | 7 | 0.5286 | 0.003233 | 213159 |
| 30 | spend | quantile | 7 | 1.1833 | 0.012328 | 1057536 |
| 30 | spend | no_calendar | 100 | 0.0092 | 0.000646 | 3798 |
| 30 | net | ridge | 100 | 0.0088 | 0.000523 | 4054 |
| 30 | net | boost | 7 | 0.4746 | 0.003914 | 213159 |
| 30 | net | quantile | 7 | 1.1469 | 0.015556 | 1057872 |
| 30 | net | no_calendar | 100 | 0.0102 | 0.001285 | 3798 |

Full offline evaluation took 21.33 s. Serving measurements below are local mean milliseconds excluding SQL, network and rendering. Synthetic panel has 186 postings. Dense extraction repeats these 50 times. Refresh recomputes after changing the revision without a result cache. Four account calls run serially. Replay times cover 504 specified test origins.

| Days | Features | Estimate | Full inference | Gap abstention | Dense panel | Refresh | Four accounts | Replay |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 7 | 0.831 | 1.188 | 4.630 | 1.425 | 66.291 | 7.041 | 26.065 | 1070.315 |
| 30 | 1.330 | 1.821 | 8.254 | 1.522 | 94.273 | 7.848 | 30.654 | 1137.465 |
