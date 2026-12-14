import type { Role } from "@carbon-iq/core";
import type { Db, Queryable } from "../db.js";

/** Every kind of notice. The wording lives in the web app; here only the meaning is fixed. */
export type NoticeKind =
  | "access.requested"
  | "access.approved"
  | "access.rejected"
  | "unit.to_verify"
  | "unit.verified"
  | "unit.to_authorize"
  | "unit.issued"
  | "unit.authorized"
  | "unit.retired"
  | "unit.rejected"
  | "loop.submitted"
  | "sale.listed"
  | "sale.paid"
  | "sale.confirmed"
  | "sale.declined"
  | "haggle.offer"
  | "haggle.counter"
  | "haggle.agreed"
  | "haggle.refused"
  | "haggle.expired"
  | "alert.critical";

export type NoticeParams = Readonly<Record<string, string>>;

export interface Notice {
  readonly kind: NoticeKind;
  readonly params: NoticeParams;
  /** A page on this site, starting with a slash. */
  readonly link: string;
}

export interface NoticeRow {
  readonly id: string;
  readonly kind: string;
  readonly params: NoticeParams;
  readonly link: string;
  readonly createdAt: string;
  readonly read: boolean;
}

let counter = 0;

/**
 * Runs a notification write so that a failure never undoes the real work around it. It sits in a
 * savepoint: if the notice cannot be written (for example before its table exists), only the
 * notice is rolled back and the action goes on.
 */
async function guarded(tx: Queryable, write: () => Promise<void>): Promise<void> {
  counter += 1;
  const name = `notify_${String(counter)}`;
  await tx.query(`SAVEPOINT ${name}`);
  try {
    await write();
    await tx.query(`RELEASE SAVEPOINT ${name}`);
  } catch {
    await tx.query(`ROLLBACK TO SAVEPOINT ${name}`);
  }
}

/** A link must stay on this site: one slash, then a path. "//host" would leave it. */
const SAFE_LINK = /^\/([A-Za-z0-9_.-][A-Za-z0-9/_.-]*)?$/;

const clip = (params: NoticeParams): NoticeParams =>
  Object.fromEntries(Object.entries(params).map(([k, v]) => [k, v.slice(0, 300)]));

/** Tells one account. Disabled and test accounts are skipped. */
export async function notifyUser(
  tx: Queryable,
  userId: string,
  notice: Notice,
  exceptUserId: string | null = null,
): Promise<void> {
  if (userId === exceptUserId || !SAFE_LINK.test(notice.link)) return;
  await guarded(tx, async () => {
    await tx.query(
      `INSERT INTO notification (user_id, kind, params, link)
       SELECT u.id, $2, $3::jsonb, $4 FROM app_user u
        WHERE u.id::text = $1 AND NOT u.is_test AND u.disabled_at IS NULL`,
      [userId, notice.kind, JSON.stringify(clip(notice.params)), notice.link],
    );
  });
}

/** Tells every active person who holds the role, one notice each, except the one who acted. */
export async function notifyRole(
  tx: Queryable,
  role: Role,
  notice: Notice,
  exceptUserId: string | null = null,
): Promise<void> {
  if (!SAFE_LINK.test(notice.link)) return;
  await guarded(tx, async () => {
    await tx.query(
      `INSERT INTO notification (user_id, kind, params, link)
       SELECT u.id, $2, $3::jsonb, $4
         FROM app_user u JOIN user_role r ON r.user_id = u.id
        WHERE r.role::text = $1 AND NOT u.is_test AND u.disabled_at IS NULL
          AND ($5::text IS NULL OR u.id::text <> $5)`,
      [role, notice.kind, JSON.stringify(clip(notice.params)), notice.link, exceptUserId],
    );
  });
}

/** The newest notices of one account, and how many are still unread. */
export async function notificationsOf(
  db: Queryable,
  userId: string,
  limit = 20,
): Promise<{ unread: number; items: NoticeRow[] }> {
  const count = await db.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM notification WHERE user_id::text = $1 AND read_at IS NULL",
    [userId],
  );
  const rows = await db.query<{
    id: string;
    kind: string;
    params: NoticeParams;
    link: string;
    created_at: Date | string;
    read_at: Date | string | null;
  }>(
    `SELECT id::text AS id, kind, params, link, created_at, read_at FROM notification
      WHERE user_id::text = $1 ORDER BY created_at DESC, id DESC LIMIT $2`,
    [userId, Math.min(Math.max(limit, 1), 50)],
  );
  return {
    unread: count.rows[0]?.n ?? 0,
    items: rows.rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      params: r.params,
      link: r.link,
      createdAt: new Date(r.created_at).toISOString(),
      read: r.read_at !== null,
    })),
  };
}

/** Marks notices read. Only the owner's own rows can change, whatever ids are sent. */
export async function markRead(
  db: Db,
  userId: string,
  ids: readonly string[] | "all",
): Promise<void> {
  if (ids === "all") {
    await db.query(
      "UPDATE notification SET read_at = now() WHERE user_id::text = $1 AND read_at IS NULL",
      [userId],
    );
    return;
  }
  const clean = ids.filter((i) => /^\d{1,18}$/.test(i)).slice(0, 100);
  if (clean.length === 0) return;
  await db.query(
    `UPDATE notification SET read_at = now()
      WHERE user_id::text = $1 AND read_at IS NULL AND id::text = ANY($2::text[])`,
    [userId, clean],
  );
}
