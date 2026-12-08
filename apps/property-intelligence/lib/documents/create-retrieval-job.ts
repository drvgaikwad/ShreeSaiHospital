import { Prisma, type PrismaClient } from "@prisma/client";
import { authenticateCustomerSession } from "@/lib/auth/customer-session";
import { authorizeParcelAccessByPurchase } from "@/lib/payments/parcel-access";
import { evaluateRetrievalSourcePolicy } from "./retrieval-source-policy";

export type CreateRetrievalJobResult =
  | { outcome: "JOB_CREATED"; jobId: string; status: "QUEUED" | "MANUAL_REVIEW"; reused: boolean }
  | { outcome: "AUTHENTICATION_REQUIRED" | "ACCESS_DENIED" | "INVALID_REQUEST" | "SOURCE_NOT_FOUND" | "SOURCE_DISABLED" | "SOURCE_TERMS_NOT_REVIEWED" | "ACCESS_METHOD_MISMATCH" | "STATE_SCOPE_MISMATCH" | "UNSUPPORTED_ACCESS_METHOD" | "CUSTOMER_AUTHORIZATION_REQUIRED" | "IDEMPOTENCY_CONFLICT" | "MANUAL_REVIEW" };

/**
 * Creates a retrieval request only after paid parcel entitlement and source
 * approval checks. It queues a job; it does not access a government portal.
 */
export async function createDocumentRetrievalJob(
  db: PrismaClient,
  input: {
    sessionToken: string | null;
    purchaseOrderId: string;
    sourceRegistryId: string;
    requestedRecordType: string;
    idempotencyKey: string;
    customerAuthorizationConfirmed?: boolean;
    authorizationReference?: string;
  },
  now = new Date()
): Promise<CreateRetrievalJobResult> {
  const requestedRecordType = input.requestedRecordType?.trim();
  const authorizationReference = input.authorizationReference?.trim();
  if (!input.sourceRegistryId || input.sourceRegistryId.length > 128
      || !/^[A-Z0-9_./ -]{2,80}$/i.test(requestedRecordType ?? "")
      || !/^[A-Za-z0-9_-]{16,128}$/.test(input.idempotencyKey ?? "")) {
    return { outcome: "INVALID_REQUEST" };
  }
  const customer = await authenticateCustomerSession(db, input.sessionToken, now);
  if (!customer) return { outcome: "AUTHENTICATION_REQUIRED" };

  const access = await authorizeParcelAccessByPurchase(db, {
    sessionToken: input.sessionToken,
    purchaseOrderId: input.purchaseOrderId
  }, now);
  if (access.outcome !== "ENTITLED") {
    return { outcome: access.outcome === "AUTHENTICATION_REQUIRED" ? "AUTHENTICATION_REQUIRED" : "ACCESS_DENIED" };
  }

  const existing = await db.documentRetrievalJob.findUnique({
    where: { accountId_idempotencyKey: { accountId: customer.accountId, idempotencyKey: input.idempotencyKey } },
    select: {
      id: true, purchaseOrderId: true, parcelId: true, sourceRegistryId: true,
      requestedRecordType: true, authorizationReference: true, status: true
    }
  });
  if (existing) {
    const same = existing.purchaseOrderId === input.purchaseOrderId
      && existing.parcelId === access.parcelId
      && existing.sourceRegistryId === input.sourceRegistryId
      && existing.requestedRecordType === requestedRecordType
      && (existing.authorizationReference ?? null) === (authorizationReference || null);
    return same
      ? { outcome: "JOB_CREATED", jobId: existing.id, status: existing.status === "MANUAL_REVIEW" ? "MANUAL_REVIEW" : "QUEUED", reused: true }
      : { outcome: "IDEMPOTENCY_CONFLICT" };
  }

  const [source, parcel] = await Promise.all([
    db.sourceRegistry.findUnique({
      where: { id: input.sourceRegistryId },
      select: { id: true, enabled: true, termsReviewed: true, accessMethod: true, stateCode: true }
    }),
    db.propertyParcel.findUnique({
      where: { id: access.parcelId },
      select: { village: { select: { taluka: { select: { district: { select: { state: { select: { code: true } } } } } } } } }
    })
  ]);
  if (!source) return { outcome: "SOURCE_NOT_FOUND" };
  if (!parcel?.village?.taluka?.district?.state?.code) return { outcome: "MANUAL_REVIEW" };

  const policy = evaluateRetrievalSourcePolicy({
    enabled: source.enabled,
    termsReviewed: source.termsReviewed,
    registryAccessMethod: source.accessMethod,
    sourceStateCode: source.stateCode,
    parcelStateCode: parcel.village.taluka.district.state.code,
    customerAuthorizationConfirmed: input.customerAuthorizationConfirmed === true,
    authorizationReference: authorizationReference || null
  });
  if (!policy.allowed) return { outcome: policy.reason };

  try {
    const job = await db.$transaction(async tx => {
      const created = await tx.documentRetrievalJob.create({
        data: {
          accountId: customer.accountId,
          parcelId: access.parcelId,
          purchaseOrderId: input.purchaseOrderId,
          sourceRegistryId: source.id,
          requestedRecordType,
          accessMethod: source.accessMethod,
          ...(authorizationReference ? { authorizationReference } : {}),
          ...(source.accessMethod === "CUSTOMER_AUTHORISATION" ? { customerAuthorizationConfirmedAt: now } : {}),
          idempotencyKey: input.idempotencyKey,
          status: policy.initialStatus
        },
        select: { id: true, status: true }
      });
      await tx.documentRetrievalEvent.create({
        data: {
          retrievalJobId: created.id,
          eventType: policy.initialStatus === "MANUAL_REVIEW" ? "OPERATOR_REVIEW_REQUIRED" : "REQUEST_ACCEPTED",
          detail: policy.initialStatus === "MANUAL_REVIEW"
            ? "Permitted portal workflow requires an authorised operator; no automated portal access was attempted."
            : "Request accepted under the approved source registry policy."
        }
      });
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return { outcome: "JOB_CREATED", jobId: job.id, status: job.status, reused: false };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const raced = await db.documentRetrievalJob.findUnique({
        where: { accountId_idempotencyKey: { accountId: customer.accountId, idempotencyKey: input.idempotencyKey } },
        select: { id: true, purchaseOrderId: true, parcelId: true, sourceRegistryId: true, requestedRecordType: true, authorizationReference: true, status: true }
      });
      if (raced && raced.purchaseOrderId === input.purchaseOrderId && raced.parcelId === access.parcelId
          && raced.sourceRegistryId === input.sourceRegistryId && raced.requestedRecordType === requestedRecordType
          && (raced.authorizationReference ?? null) === (authorizationReference || null)) {
        return { outcome: "JOB_CREATED", jobId: raced.id, status: raced.status === "MANUAL_REVIEW" ? "MANUAL_REVIEW" : "QUEUED", reused: true };
      }
      return { outcome: "IDEMPOTENCY_CONFLICT" };
    }
    return { outcome: "MANUAL_REVIEW" };
  }
}
