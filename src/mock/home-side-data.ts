// Demo data. Later, the real version will come from the backend summary endpoint.
export const statementInfo = {
  source: "ICICI statement",
  range: "1 Jan to 31 Jan 2026",
  count: 41,
  updated: "Updated today",
};

export const calendarMonth = { year: 2026, month: 0, label: "January 2026" };

export const dailySpend: number[] = [
  450, 360, 499, 1200, 1899, 2300, 0, 2000, 980, 0,
  799, 1750, 1150, 0, 1245, 0, 2100, 5000, 0, 320,
  640, 0, 1400, 0, 1500, 1100, 0, 350, 0, 1408, 0,
];

export const upcoming = [
  { name: "Netflix", amount: 499, inDays: 3 },
  { name: "FitZone Gym", amount: 1500, inDays: 6 },
  { name: "Spotify", amount: 119, inDays: 9 },
];

export const goal = { name: "Emergency fund", saved: 42000, target: 100000 };