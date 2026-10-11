// Demo data. Later, the real version will come from the backend summary endpoint.
export const homeData = {
  user: "Aarav",
  period: "Jan 2026",
  spent: 28450,
  changePct: -8,
  income: 45000,
  budget: 37500,
  bars: [40, 65, 35, 80, 50, 90, 60, 100, 70],
  categories: [
    { name: "Shopping", pct: 29, color: "#E8E21A" },
    { name: "Food", pct: 21, color: "#F5A524" },
    { name: "Transport", pct: 14, color: "#27B59A" },
  ],
  recurring: [
    { name: "Netflix", amount: 499, freq: "monthly" },
    { name: "FitZone Gym", amount: 1500, freq: "monthly" },
  ],
  recent: [
    { name: "Swiggy", category: "Food", amount: -450 },
    { name: "Uber", category: "Transport", amount: -320 },
    { name: "Myntra", category: "Shopping", amount: -1899 },
    { name: "Salary", category: "Income", amount: 45000 },
  ],
  nudge:
    "You have bought from Myntra 3 times in 12 months. You may want to review before buying again.",
};

export const inr = (n: number) => "₹" + Math.abs(n).toLocaleString("en-IN");