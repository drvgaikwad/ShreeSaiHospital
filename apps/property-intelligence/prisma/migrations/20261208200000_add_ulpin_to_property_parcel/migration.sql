ALTER TABLE "PropertyParcel"
ADD COLUMN "ulpin" VARCHAR(40);

CREATE UNIQUE INDEX "PropertyParcel_ulpin_key"
ON "PropertyParcel"("ulpin")
WHERE "ulpin" IS NOT NULL;
