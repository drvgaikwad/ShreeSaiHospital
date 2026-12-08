export type ParcelUnlockPrice = {
  amountPaise: number;
  currency: "INR";
  version: string;
};

/** Pricing is disabled unless a valid server environment configuration exists. */
export function getParcelUnlockPrice(config: {
  amountPaise?: string;
  version?: string;
}): ParcelUnlockPrice | null {
  const raw = config.amountPaise?.trim() ?? "";
  const version = config.version?.trim() ?? "";
  if (!raw || !version || version.length > 40 || !/^[A-Za-z0-9._-]+$/.test(version)) return null;
  if (!/^\d+$/.test(raw)) return null;
  const amountPaise = Number(raw);
  if (!Number.isSafeInteger(amountPaise) || amountPaise < 1 || amountPaise > 100_000_000) return null;
  return { amountPaise, currency: "INR", version };
}
