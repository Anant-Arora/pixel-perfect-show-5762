import { AskScreen } from "@/components/cashronicle/ask/ask-screen";
import { useCashronicleAuth } from "@/lib/cashronicle/auth-context";

export function AskApiPage() {
  const { user } = useCashronicleAuth();
  return (
    <main className="cr-content ak-wide">
      <AskScreen name={user?.name ?? ""} />
    </main>
  );
}