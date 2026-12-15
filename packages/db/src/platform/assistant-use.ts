import type { Db } from "../db.js";

/**
 * Counts one model reply for the person today and says whether it is within the daily limit.
 * The count is taken before the model is asked, so a failed call still counts and cost stays
 * bounded. One atomic statement, so two requests at once cannot both slip under the limit.
 */
export async function takeAssistantQuota(
  db: Db,
  userId: string,
  limit: number,
): Promise<{ readonly allowed: boolean; readonly used: number }> {
  const result = await db.query<{ n: number }>(
    `INSERT INTO assistant_use (user_id, day, n) VALUES ($1, (now() AT TIME ZONE 'UTC')::date, 1)
     ON CONFLICT (user_id, day) DO UPDATE SET n = assistant_use.n + 1
     RETURNING n`,
    [userId],
  );
  const used = result.rows[0]?.n ?? 1;
  return { allowed: used <= limit, used };
}
