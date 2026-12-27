import { apiRequest } from "@/lib/api";
import { base, type Account, type Range } from "@/components/cashronicle/ledger/model";
export type Receipt = {
  rows_accepted: number;
  rows_rejected: number;
  period_start: string;
  period_end: string;
  revision: number;
};
export type Batch = Range & {
  id: string;
  source: string;
  state: string;
  revision: number;
  receipt: Receipt | null;
  overlap: boolean;
};
export type Preview = Batch & {
  quality: {
    counts: Record<string, number>;
    credit_minor: number;
    debit_minor: number;
    net_minor: number;
  };
  rows: {
    line: number;
    status: string;
    error?: string;
    warning?: string;
    date?: string;
    minor?: number;
    direction?: string;
    merchant?: string;
  }[];
};
export function validate(file: File) {
  if (!/\.csv$/i.test(file.name) || file.size === 0 || file.size > 5 * 1024 * 1024)
    throw Error("Choose a non-empty CSV up to 5 MiB.");
}
export async function preview(a: Account, file: File, options: object) {
  validate(file);
  const body = new FormData();
  body.append("file", file, "statement.csv");
  body.append("options", JSON.stringify(options));
  return apiRequest<Preview>(base(a) + "/imports/preview", { method: "POST", body });
}
export function confirmBatch(a: Account, b: Preview, keep: number[]) {
  return apiRequest<Receipt>(base(a) + "/imports/" + b.id + "/confirm", {
    method: "POST",
    body: JSON.stringify({ revision: b.revision, keep }),
  });
}
