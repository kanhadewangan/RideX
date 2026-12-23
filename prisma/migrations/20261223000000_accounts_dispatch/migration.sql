ALTER TABLE "User" RENAME COLUMN "passsword" TO "passwordHash";
ALTER TABLE "Rider" ALTER COLUMN "walletAddress" DROP NOT NULL;
ALTER TABLE "AuthNonce" ADD COLUMN "riderId" TEXT;

CREATE TABLE "Session" (
    "tokenHash" TEXT NOT NULL PRIMARY KEY,
    "riderId" TEXT NOT NULL REFERENCES "Rider"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");
CREATE INDEX "Session_riderId_idx" ON "Session"("riderId");
CREATE INDEX "Ride_status_createdAt_idx" ON "Ride"("status", "createdAt");

-- Guard competing requests even when two API workers race.
CREATE UNIQUE INDEX "Ride_active_driver" ON "Ride"("driverId")
  WHERE "status" IN ('ACCEPTED', 'ARRIVING', 'IN_PROGRESS');
CREATE UNIQUE INDEX "Ride_active_rider" ON "Ride"("riderId")
  WHERE "status" IN ('REQUESTED', 'ACCEPTED', 'ARRIVING', 'IN_PROGRESS');
