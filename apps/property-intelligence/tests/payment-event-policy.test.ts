import test from "node:test";
import assert from "node:assert/strict";
import {
  isVerifiedFullRefundMatch,
  isVerifiedPaymentMatch,
  type PaymentOrderSnapshot
} from "../lib/payments/payment-event-policy";

const order: PaymentOrderSnapshot = {
  provider: "EXAMPLE_GATEWAY",
  providerOrderId: "order_123",
  providerPaymentId: null,
  status: "PENDING",
  amountPaise: 70000,
  currency: "INR",
  refundedAt: null
};

const payment = {
  signatureVerified: true,
  provider: "EXAMPLE_GATEWAY",
  providerOrderId: "order_123",
  providerPaymentId: "pay_456",
  amountPaise: 70000,
  currency: "inr"
};

test("accepts an exact verified payment match", () => {
  assert.equal(isVerifiedPaymentMatch(order, payment), true);
});

test("rejects unsigned, wrong-provider, wrong-order, wrong-amount and wrong-currency events", () => {
  assert.equal(isVerifiedPaymentMatch(order, { ...payment, signatureVerified: false }), false);
  assert.equal(isVerifiedPaymentMatch(order, { ...payment, provider: "OTHER" }), false);
  assert.equal(isVerifiedPaymentMatch(order, { ...payment, providerOrderId: "other" }), false);
  assert.equal(isVerifiedPaymentMatch(order, { ...payment, amountPaise: 69999 }), false);
  assert.equal(isVerifiedPaymentMatch(order, { ...payment, currency: "USD" }), false);
});

test("rejects payment events for terminal or already refunded orders", () => {
  assert.equal(isVerifiedPaymentMatch({ ...order, status: "FAILED" }, payment), false);
  assert.equal(isVerifiedPaymentMatch({ ...order, refundedAt: new Date() }, payment), false);
});

test("accepts only a verified full refund matching the paid payment", () => {
  const paid = { ...order, status: "PAID", providerPaymentId: "pay_456" };
  const refund = {
    signatureVerified: true,
    provider: "EXAMPLE_GATEWAY",
    providerPaymentId: "pay_456",
    amountPaise: 70000,
    currency: "INR"
  };
  assert.equal(isVerifiedFullRefundMatch(paid, refund), true);
  assert.equal(isVerifiedFullRefundMatch(paid, { ...refund, amountPaise: 1000 }), false);
  assert.equal(isVerifiedFullRefundMatch(paid, { ...refund, providerPaymentId: "other" }), false);
  assert.equal(isVerifiedFullRefundMatch(paid, { ...refund, signatureVerified: false }), false);
  assert.equal(isVerifiedFullRefundMatch({ ...paid, refundedAt: new Date() }, refund), false);
});
