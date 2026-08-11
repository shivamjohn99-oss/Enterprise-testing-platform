import { getStoredThreshold, setStoredThreshold } from "../database/healingConfigRepository.js";

/** Per the architecture proposal's "configurable confidence thresholds" requirement — not hardcoded. */
const DEFAULT_CONFIDENCE_THRESHOLD = 0.75;

export function getConfidenceThreshold(): number {
  return getStoredThreshold() ?? DEFAULT_CONFIDENCE_THRESHOLD;
}

export function setConfidenceThreshold(value: number): number {
  const clamped = Math.max(0, Math.min(1, value));
  setStoredThreshold(clamped);
  return clamped;
}
