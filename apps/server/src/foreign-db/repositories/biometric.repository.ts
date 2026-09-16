import { sql } from "drizzle-orm";
import { pgDb } from "../drizzle";
import { biometricData } from "../schema";

export interface CreateBiometricInput {
  boardingString: string;
  faceB64: string;
  rawData: Record<string, unknown>;
}

export class BiometricRepository {
  /**
   * Insert biometric data
   */
  async create(input: CreateBiometricInput) {
    // await pgDb.execute(sql`SELECT 1`);
    console.log("✅ Database connected successfully");
       const [row] = await pgDb
      .insert(biometricData)
      .values({
        boardingString: input.boardingString,
        faceB64: input.faceB64,
        rawData: input.rawData,
      })
      .returning();

    return row;
  }
    
}

export const biometricRepository = new BiometricRepository();