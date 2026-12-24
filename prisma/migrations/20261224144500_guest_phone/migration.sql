BEGIN;

LOCK TABLE "Guest" IN ACCESS EXCLUSIVE MODE;

CREATE TABLE "GuestPhone" (
    "id" SERIAL NOT NULL,
    "guestId" INTEGER NOT NULL,
    "number" TEXT NOT NULL,
    CONSTRAINT "GuestPhone_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "GuestPhone_guestId_fkey" FOREIGN KEY ("guestId")
        REFERENCES "Guest"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "GuestPhone_guestId_number_key" ON "GuestPhone"("guestId", "number");

INSERT INTO "GuestPhone" ("guestId", "number")
SELECT g."id", p."number"
FROM "Guest" AS g
CROSS JOIN LATERAL unnest(g."phones") WITH ORDINALITY AS p("number", pos)
WHERE p."number" IS NOT NULL
GROUP BY g."id", p."number"
ORDER BY g."id", MIN(p.pos);

ALTER TABLE "Guest" DROP COLUMN "phones";

COMMIT;
