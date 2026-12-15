// New checkouts use the current campaign. Existing records retain their cohort.
export const currentQueueCohort = "Production batch queue";
export { queueContractVersion as currentQueueTermsVersion } from "./contract-text";

export function recordedQueueCohort(selectionJson: string): string | null {
  try {
    const value = JSON.parse(selectionJson).queueCohort;
    return typeof value === "string" && value.length <= 100 ? value : null;
  } catch { return null; }
}
