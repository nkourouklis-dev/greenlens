export const scoringVersion = "2026.12.1";

// Shared by the Worker, consumer-facing labels and the methodology screen.
export const scoreScale = [
  { minimum: 85, band: "excellent" },
  { minimum: 70, band: "good" },
  { minimum: 50, band: "moderate" },
  { minimum: 30, band: "attention" },
  { minimum: 0, band: "high_attention" },
] as const;

export function bandForScore(score: number) {
  return scoreScale.find(({ minimum }) => score >= minimum)?.band ?? "high_attention";
}
