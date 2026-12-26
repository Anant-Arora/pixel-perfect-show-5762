export const demoScenarios = [
  "General mixed spending",
  "Possible recurring payment",
  "Possible price change",
  "Possible unusual expense",
  "No high-priority suggestion",
] as const;

let selectedScenario: (typeof demoScenarios)[number] = demoScenarios[0];

export function getSelectedScenario() {
  return selectedScenario;
}

export function setSelectedScenario(value: (typeof demoScenarios)[number]) {
  selectedScenario = value;
}
