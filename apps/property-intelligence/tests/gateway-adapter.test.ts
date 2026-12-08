import test from "node:test";
import assert from "node:assert/strict";
import { validateGatewayOrderResponse, type PaymentGatewayAdapter, type GatewayOrderRequest } from "../lib/payments/gateway-adapter";

const adapter: PaymentGatewayAdapter = {
  provider: "TEST_GATEWAY",
  checkoutHosts: ["checkout.example.test"],
  createOrder: async () => ({
    providerOrderId: "provider-order-123",
    amountPaise: 70000,
    currency: "INR",
    checkoutUrl: "https://checkout.example.test/pay/123"
  })
};
const request: GatewayOrderRequest = {
  idempotencyKey: "internal-order-1",
  internalOrderId: "order-1",
  amountPaise: 70000,
  currency: "INR",
  description: "Parcel information"
};

test("gateway response must echo the exact server amount and INR currency", () => {
  assert.equal(validateGatewayOrderResponse(adapter, request, {
    providerOrderId: "provider-order-123", amountPaise: 70000, currency: "INR"
  }), true);
  assert.equal(validateGatewayOrderResponse(adapter, request, {
    providerOrderId: "provider-order-123", amountPaise: 69900, currency: "INR"
  }), false);
  assert.equal(validateGatewayOrderResponse(adapter, request, {
    providerOrderId: "provider-order-123", amountPaise: 70000, currency: "USD"
  }), false);
});

test("checkout redirect must use HTTPS and an explicitly allowed hostname", () => {
  assert.equal(validateGatewayOrderResponse(adapter, request, {
    providerOrderId: "provider-order-123", amountPaise: 70000, currency: "INR",
    checkoutUrl: "https://checkout.example.test/pay/123"
  }), true);
  for (const checkoutUrl of [
    "http://checkout.example.test/pay/123",
    "https://evil.example.test/pay/123",
    "javascript:alert(1)",
    "not a url"
  ]) {
    assert.equal(validateGatewayOrderResponse(adapter, request, {
      providerOrderId: "provider-order-123", amountPaise: 70000, currency: "INR", checkoutUrl
    }), false, checkoutUrl);
  }
});
