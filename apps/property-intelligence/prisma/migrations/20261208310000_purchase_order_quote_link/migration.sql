ALTER TABLE "ParcelPurchaseOrder" ADD COLUMN "checkoutQuoteId" TEXT;
CREATE UNIQUE INDEX "ParcelPurchaseOrder_checkoutQuoteId_key" ON "ParcelPurchaseOrder"("checkoutQuoteId");
ALTER TABLE "ParcelPurchaseOrder" ADD CONSTRAINT "ParcelPurchaseOrder_checkoutQuoteId_fkey"
FOREIGN KEY ("checkoutQuoteId") REFERENCES "ParcelCheckoutQuote"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
