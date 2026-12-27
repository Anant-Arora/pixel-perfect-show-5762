import { useState } from "react";
import { apiRequest } from "@/lib/api";
import { useAction } from "../ledger/use-action";
import { minor } from "../ledger/model";
import { classes, type Kind, type Holding, type TwinState } from "./model";

export function Editor({
  s,
  item,
  close,
  saved,
}: {
  s: TwinState;
  item: Partial<Holding>;
  close: () => void;
  saved: () => Promise<void>;
}) {
  const [kind, choose] = useState<Kind>(item.kind ?? "asset");
  const act = useAction();
  const previous = s.events.filter((e) => e.entity === item.entity).at(-1);
  const [archive, setArchive] = useState(false);
  const scope = kind === "scope";
  const [entity] = useState(() => item.entity ?? crypto.randomUUID());
  const [request] = useState(() => crypto.randomUUID());
  return (
    <form
      className="panel tw-edit"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const field = (n: string) => String(f.get(n) ?? "").trim();
        void act.run(async () => {
          const raw = field("amount");
          const magnitude = raw.replace(/^-/, "");
          const value = !raw
            ? null
            : /^0(?:\.0+)?$/.test(magnitude)
              ? 0
              : minor(magnitude, s.scale) * (raw.startsWith("-") ? -1 : 1);
          if (value != null && value < 0 && kind !== "account")
            throw Error("Only an account balance can be negative.");
          const data = {
            currency: s.currency,
            label: scope ? "Inventory" : (item.label ?? field("label")),
            class_name:
              item.class_name === "ledger" || !item.class_name ? field("class") : item.class_name,
            minor: value,
            archived: archive,
            due: field("due") || null,
            until: field("until") || null,
            cadence: field("cadence") || "once",
          };
          await apiRequest("/v1/twin/events", {
            method: "POST",
            body: JSON.stringify({
              entity,
              account_id: kind === "account" ? entity : null,
              kind,
              effective: field("date"),
              revision: s.revision,
              request_id: request,
              data,
            }),
          });
          await saved();
          close();
        });
      }}
    >
      <header>
        <h2>
          {scope ? "Confirm your inventory" : item.entity ? "Update " + item.label : "Add a record"}
        </h2>
        <button type="button" onClick={close}>
          Cancel
        </button>
      </header>
      <div className="fields">
        {!item.kind && (
          <label>
            Record type
            <select value={kind} onChange={(e) => choose(e.target.value as Kind)}>
              {(["asset", "debt", "reserve", "commitment"] as const).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
        )}
        {!item.entity && !scope && (
          <label>
            Name
            <input name="label" pattern="[A-Za-z][ A-Za-z0-9.\-]{0,63}" maxLength={64} required />
          </label>
        )}
        {(!item.class_name || item.class_name === "ledger") && (
          <label>
            Classification
            <select key={kind} name="class">
              {classes[kind].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
        )}
        <label>
          Effective date
          <input name="date" type="date" max={s.ends} defaultValue={s.ends} required />
        </label>
        {!scope && !archive && (
          <label>
            {kind === "account" ? "Opening balance" : kind === "debt" ? "Outstanding" : "Amount"} (
            {s.currency})
            <input
              inputMode="decimal"
              name="amount"
              placeholder="0"
              required={kind === "reserve" || kind === "commitment" || kind === "account"}
            />
          </label>
        )}
        {kind === "commitment" && !archive && (
          <>
            <label>
              First due
              <input name="due" type="date" defaultValue={previous?.data.due ?? s.ends} required />
            </label>
            <label>
              Repeat
              <select name="cadence" defaultValue={previous?.data.cadence ?? "monthly"}>
                {["once", "weekly", "monthly", "quarterly", "annual"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Last due (optional)
              <input name="until" type="date" defaultValue={previous?.data.until ?? ""} />
            </label>
          </>
        )}
      </div>
      {scope ? (
        <label>
          <input type="checkbox" required /> I have included all assets and debts in {s.currency} as
          of this date. No listed debts means none outstanding.
        </label>
      ) : (
        <p>
          {kind === "account"
            ? "Balance at the start of this day. Archiving excludes the account from wealth without deleting its history."
            : kind === "commitment"
              ? "Confirmed dues stay separate from posted payments."
              : kind === "reserve"
                ? "A reserve earmarks existing cash. It does not add to wealth."
                : "Leave the amount blank only if unknown. Use a unique name. Do not re-enter a linked account."}
        </p>
      )}
      <div className="fields">
        {item.entity && (
          <label>
            <span>
              <input
                type="checkbox"
                checked={archive}
                onChange={(e) => setArchive(e.target.checked)}
              />{" "}
              {scope ? "Withdraw confirmation" : "Archive from this date"}
            </span>
          </label>
        )}
        <button disabled={act.busy} className="accent">
          Save record
        </button>
      </div>
      {act.status}
    </form>
  );
}
