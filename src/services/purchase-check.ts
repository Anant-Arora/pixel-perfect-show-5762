export interface PurchaseCheck {
  verdict: "go_ahead" | "think_twice" | "skip";
  message: string;
}

// Mock. The real version will call the backend POST /nudge with the user's login token.
export async function checkPurchase(merchant: string, amount: number): Promise<PurchaseCheck> {
  await new Promise((r) => setTimeout(r, 700));
  if (/myntra/i.test(merchant)) {
    return {
      verdict: "think_twice",
      message: "Based on the uploaded data, you have bought from this merchant 3 times in 12 months. You may want to review before buying again.",
    };
  }
  if (amount > 10000) {
    return {
      verdict: "think_twice",
      message: "This is larger than your typical purchase. Take a moment to review it. The choice is yours.",
    };
  }
  return {
    verdict: "go_ahead",
    message: "Nothing in the uploaded data suggests a concern. This is optional guidance only.",
  };
}