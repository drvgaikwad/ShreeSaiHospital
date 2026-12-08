-- A parcel cannot have multiple concurrent unpaid purchase orders.
CREATE UNIQUE INDEX "ParcelPurchaseOrder_one_pending_per_customer_parcel_key"
ON "ParcelPurchaseOrder"("accountId", "parcelId")
WHERE "status" IN ('CREATED', 'PENDING');
