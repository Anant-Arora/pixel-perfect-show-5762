export type AcceptedTransaction = {
  txn_date: string;
  merchant: string;
  category: string;
  amount: number;
  direction: "debit" | "credit";
};

export type UploadResult = {
  file_name: string;
  rows_found: number;
  rows_accepted: number;
  rows_rejected: number;
  duplicates_removed: number;
  possible_duplicates: number;
  amounts_filled: number;
  date_range: { start: string; end: string };
  total_debit: number;
  total_credit: number;
  rejection_reasons: { reason: string; count: number }[];
  accepted_preview: AcceptedTransaction[];
  rejected_preview: { row_number: number; reason: string }[];
  context: {
    transaction_count: number;
    top_category: string;
    possible_recurring_count: number;
    possible_unusual_count: number;
  };
};

type ParsedRow = AcceptedTransaction & { row_number: number; fingerprint: string };

const pause = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"') {
      if (quoted && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }
  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

function cleanHeader(value: string) {
  return value
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function columnIndex(headers: string[], aliases: string[]) {
  return headers.findIndex((header) => aliases.includes(cleanHeader(header)));
}

function parseAmount(value: string | undefined): number | undefined {
  if (!value?.trim()) return undefined;
  const cleaned = value.replace(/[₹$€£,\s]/g, "").replace(/^rs\.?/i, "");
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return undefined;
  const amount = Number(cleaned);
  return Number.isFinite(amount) ? Math.abs(amount) : undefined;
}

function parseDate(value: string): string | undefined {
  const trimmed = value.trim();
  const local = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  let year: number;
  let month: number;
  let day: number;
  if (local) {
    day = Number(local[1]);
    month = Number(local[2]);
    year = Number(local[3]);
  } else {
    const iso = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!iso) return undefined;
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  )
    return undefined;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function classify(merchant: string) {
  const value = merchant.toLowerCase();
  if (/salary|payroll|refund/.test(value)) return "Income";
  if (/grocery|market|basket|fresh|bigbasket|freshcart/.test(value)) return "Groceries";
  if (/cafe|coffee|swiggy|zomato|restaurant|food/.test(value)) return "Food & drink";
  if (/uber|taxi|metro|fuel|travel/.test(value)) return "Transport";
  if (/netflix|spotify|subscription/.test(value)) return "Subscriptions";
  if (/pharma|clinic|health/.test(value)) return "Health";
  if (/gym|fitness/.test(value)) return "Wellbeing";
  return "Shopping";
}

function safeMerchant(description: string) {
  const pieces = description
    .split(/[/*]/)
    .map((piece) => piece.trim())
    .filter(Boolean);
  return (pieces[1] ?? pieces[0] ?? "Transaction").replace(/\s+/g, " ").slice(0, 48);
}

function buildResult(fileName: string, rows: string[][]): UploadResult {
  const headerIndex = rows.findIndex((row) => {
    const headers = row.map(cleanHeader);
    return (
      headers.some((header) => header === "date" || header.includes("date")) &&
      headers.some((header) =>
        ["description", "narration", "particulars", "details", "remarks"].some((alias) =>
          header.includes(alias),
        ),
      )
    );
  });
  const accepted: ParsedRow[] = [];
  const rejected: { row_number: number; reason: string }[] = [];
  const reasons = new Map<string, number>();
  let found = 0;
  let duplicatesRemoved = 0;
  let amountsFilled = 0;

  const reject = (rowNumber: number, reason: string) => {
    rejected.push({ row_number: rowNumber, reason });
    reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
  };

  const headerRow = rows[headerIndex];
  if (!headerRow) {
    found = 1;
    reject(1, "Transaction columns could not be identified.");
  } else {
    const headers = headerRow.map(cleanHeader);
    const dateColumn = columnIndex(headers, ["date", "txn date", "transaction date", "value date"]);
    const descriptionColumn = columnIndex(headers, [
      "description",
      "narration",
      "particulars",
      "details",
      "remarks",
    ]);
    const debitColumn = columnIndex(headers, [
      "debit",
      "dr",
      "withdrawal",
      "withdrawal amt",
      "amount dr",
    ]);
    const creditColumn = columnIndex(headers, [
      "credit",
      "cr",
      "deposit",
      "deposit amt",
      "amount cr",
    ]);
    const amountColumn = columnIndex(headers, [
      "amount",
      "amt",
      "txn amount",
      "transaction amount",
    ]);
    const fingerprints = new Set<string>();

    for (let index = headerIndex + 1; index < rows.length; index += 1) {
      const row = rows[index];
      if (!row) continue;
      const dateRaw = row[dateColumn]?.trim() ?? "";
      if (/^total\b/i.test(dateRaw) || !row.some((value) => value.trim())) continue;
      found += 1;
      const rowNumber = index + 1;
      const description = row[descriptionColumn]?.trim() ?? "";
      const date = parseDate(dateRaw);
      const debit = parseAmount(row[debitColumn]);
      const credit = parseAmount(row[creditColumn]);
      const flatAmount = parseAmount(row[amountColumn]);
      const direction: AcceptedTransaction["direction"] =
        credit !== undefined && debit === undefined ? "credit" : "debit";
      const amount = direction === "credit" ? credit : debit;
      const resolvedAmount = amount ?? flatAmount;

      if (!date) {
        reject(rowNumber, "Date is missing or could not be read.");
        continue;
      }
      if (!description) {
        reject(rowNumber, "Description is missing.");
        continue;
      }
      if (resolvedAmount === undefined) {
        reject(rowNumber, "Amount is missing or could not be read.");
        continue;
      }

      const fingerprint = row.map((value) => value.trim().toLowerCase()).join("\u001f");
      if (fingerprints.has(fingerprint)) {
        duplicatesRemoved += 1;
        continue;
      }
      fingerprints.add(fingerprint);
      if (amount !== undefined) amountsFilled += 1;
      const merchant = safeMerchant(description);
      accepted.push({
        row_number: rowNumber,
        fingerprint,
        txn_date: date,
        merchant,
        category: classify(merchant),
        amount: resolvedAmount,
        direction,
      });
    }
    if (found === 0) reject(headerIndex + 1, "No transaction rows were found below the header.");
  }

  const repeatedKeys = new Set<string>();
  const seenPossible = new Set<string>();
  for (const transaction of accepted) {
    const key = `${transaction.txn_date}|${transaction.merchant.toLowerCase()}|${transaction.amount}|${transaction.direction}`;
    if (seenPossible.has(key)) repeatedKeys.add(key);
    seenPossible.add(key);
  }
  const possibleDuplicates = repeatedKeys.size;
  const categoryCounts = new Map<string, number>();
  const merchantCounts = new Map<string, number>();
  let totalDebit = 0;
  let totalCredit = 0;
  let unusualCount = 0;
  for (const transaction of accepted) {
    categoryCounts.set(transaction.category, (categoryCounts.get(transaction.category) ?? 0) + 1);
    merchantCounts.set(transaction.merchant, (merchantCounts.get(transaction.merchant) ?? 0) + 1);
    if (transaction.direction === "credit") totalCredit += transaction.amount;
    else totalDebit += transaction.amount;
    if (transaction.amount >= 50_000) unusualCount += 1;
  }
  const dates = accepted.map((transaction) => transaction.txn_date).sort();
  const topCategory =
    [...categoryCounts.entries()].sort((left, right) => right[1] - left[1])[0]?.[0] ?? "—";
  const recurringCount = [...merchantCounts.values()].filter((count) => count >= 3).length;

  return {
    file_name: fileName,
    rows_found: found,
    rows_accepted: accepted.length,
    rows_rejected: rejected.length,
    duplicates_removed: duplicatesRemoved,
    possible_duplicates: possibleDuplicates,
    amounts_filled: amountsFilled,
    date_range: { start: dates[0] ?? "", end: dates[dates.length - 1] ?? "" },
    total_debit: Number(totalDebit.toFixed(2)),
    total_credit: Number(totalCredit.toFixed(2)),
    rejection_reasons: [
      ...[...reasons.entries()].map(([reason, count]) => ({ reason, count })),
      ...(duplicatesRemoved
        ? [{ reason: "Exact duplicate removed.", count: duplicatesRemoved }]
        : []),
    ],
    accepted_preview: accepted
      .slice(0, 10)
      .map(({ txn_date, merchant, category, amount, direction }) => ({
        txn_date,
        merchant,
        category,
        amount,
        direction,
      })),
    rejected_preview: rejected,
    context: {
      transaction_count: accepted.length,
      top_category: topCategory,
      possible_recurring_count: recurringCount,
      possible_unusual_count: unusualCount,
    },
  };
}

export async function uploadTransactions(
  file: File,
  onProgress: (progress: number) => void,
): Promise<UploadResult> {
  // The real version will send the file to the backend upload endpoint with the user's login token and return this same shape.
  for (const progress of [7, 19, 34, 49, 66, 81, 93, 100]) {
    await pause(85);
    onProgress(progress);
  }
  const text = await file.text();
  return buildResult(file.name, parseCsv(text.replace(/^\uFEFF/, "")));
}
