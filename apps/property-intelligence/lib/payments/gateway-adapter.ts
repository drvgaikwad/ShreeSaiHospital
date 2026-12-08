export type GatewayOrderRequest = {
  /** Stable key: provider must return the same order for retries. */
  idempotencyKey: string;
  internalOrderId: string;
  amountPaise: number;
  currency: "INR";
  description: string;
};

export type GatewayOrderResponse = {
  providerOrderId: string;
  amountPaise: number;
  currency: string;
  checkoutUrl?: string;
};

export interface PaymentGatewayAdapter {
  /** Uppercase stable identifier, e.g. RAZORPAY or CASHFREE. */
  readonly provider: string;
  /** Hostnames are explicit; checkout redirects must use HTTPS and one of these. */
  readonly checkoutHosts: readonly string[];
  createOrder(request: GatewayOrderRequest): Promise<GatewayOrderResponse>;
}

export function validateGatewayOrderResponse(
  adapter: PaymentGatewayAdapter,
  request: GatewayOrderRequest,
  response: GatewayOrderResponse
): boolean {
  if (!/^[A-Z0-9_-]{2,40}$/.test(adapter.provider)) return false;
  if (!response || typeof response.providerOrderId !== "string"
      || response.providerOrderId.length < 1 || response.providerOrderId.length > 180
      || response.providerOrderId.trim() !== response.providerOrderId) return false;
  if (response.amountPaise !== request.amountPaise
      || response.currency.toUpperCase() !== request.currency) return false;
  if (response.checkoutUrl !== undefined) {
    try {
      const url = new URL(response.checkoutUrl);
      if (url.protocol !== "https:" || !adapter.checkoutHosts.includes(url.hostname)) return false;
    } catch {
      return false;
    }
  }
  return true;
}
