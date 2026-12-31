# P08 · Deterministic in-app policy habits/1

A user-requested purchase calculation needs financial processing only. It does not create a recommendation. Opening the purchase workspace can display one reminder only when the user has opted in and enabled topics. No device push, email, scheduler or external model runs.

1. Require current financial, behavioural, recommendation and notification grants. Reject inaccessible data before analysis. An explicit eligibility check without notification consent yields silence. Disabled preferences, pause, quiet hours and exhausted rolling caps force silence.
2. Quiet time defaults to 22:00 inclusive until 07:00 exclusive in the configured IANA zone. Equal endpoints disable quiet time. Caps count selected in-app messages per account over the previous 24 and 168 hours, default 1 and 3. UTC elapsed time prevents daylight-saving resets.
3. Consider pressure from seven-day commitments, an upcoming commitment, at least 80% of monthly budget used, a recurring price increase, a recurring stream, completed goal, goal due within 30 days, spending growth of at least 25%, three merchant purchases and four positive savings weeks, in that order. Thresholds are product rules, not psychological classifications.
4. Exclude unselected topics, topics shown this account month and topics still in cooldown. The default is 72 hours. Snooze, dismissal and irrelevance also pause the topic for 72 hours. Choose the first remaining rule or none.
5. Store a UUID, account, local period, source revisions, policy version, timestamp, scope subset, minimum replay inputs, eligible and excluded topics, reasons and feedback. Recheck before returning a card. Duplicate keys return silence. Racing writes fail with a conflict. First feedback wins. Selection does not establish that a person saw or acted on a message.

Replay reconstructs selection from stored facts and prior delivery metadata. It cannot attest to the original ledger or prevent database administrator changes. Keep habits/1 executable before introducing another policy. Disabling notifications removes their records and limits. Re-enabling requires fresh settings. No live exploration.
