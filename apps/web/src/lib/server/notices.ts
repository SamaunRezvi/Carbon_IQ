import { markRead, notificationsOf, type UserRecord } from "@carbon-iq/db";
import type { Locale } from "@/lib/i18n";
import { noticeText } from "@/lib/messages/notify";
import { database } from "./db";

export interface NoticeView {
  readonly id: string;
  readonly text: string;
  readonly link: string;
  readonly at: string;
  readonly read: boolean;
}

export interface NoticesView {
  readonly unread: number;
  readonly items: readonly NoticeView[];
}

const EMPTY: NoticesView = { unread: 0, items: [] };

/**
 * The signed-in person's own notices, worded in their language. Only rows addressed to this
 * account are read. Before the table exists the list is empty and nothing fails.
 */
export async function noticesFor(user: UserRecord, locale: Locale): Promise<NoticesView> {
  const db = database();
  if (db === null) return EMPTY;
  try {
    const { unread, items } = await notificationsOf(db, user.id, 20);
    return {
      unread,
      items: items.map((n) => ({
        id: n.id,
        text: noticeText(locale, n.kind, n.params),
        link: n.link,
        at: n.createdAt,
        read: n.read,
      })),
    };
  } catch (error) {
    if ((error as { code?: string }).code !== "42P01") console.error("Notices failed", error);
    return EMPTY;
  }
}

export async function markNoticesRead(
  user: UserRecord,
  ids: readonly string[] | "all",
): Promise<void> {
  const db = database();
  if (db === null) return;
  await markRead(db, user.id, ids);
}
