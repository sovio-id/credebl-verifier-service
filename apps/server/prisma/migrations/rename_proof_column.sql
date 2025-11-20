-- SQLite doesn't support ALTER TABLE RENAME COLUMN directly
-- We need to recreate the table

-- Step 1: Create new table with new column name
CREATE TABLE "verification_purpose_new" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "intent" TEXT NOT NULL,
    "verificationTemplate" TEXT NOT NULL
);

-- Step 2: Copy data from old table
INSERT INTO "verification_purpose_new" ("id", "intent", "verificationTemplate")
SELECT "id", "intent", "proof" FROM "verification_purpose";

-- Step 3: Drop old table
DROP TABLE "verification_purpose";

-- Step 4: Rename new table
ALTER TABLE "verification_purpose_new" RENAME TO "verification_purpose";

-- Step 5: Recreate index
CREATE INDEX "verification_purpose_intent_idx" ON "verification_purpose"("intent");
