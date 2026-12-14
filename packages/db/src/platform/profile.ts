import { DomainError } from "@carbon-iq/core";
import type { Db } from "../db.js";
import { audit, first } from "./context.js";
import { actorOf, type UserRecord } from "./users.js";

const GOOGLE_PHOTO = /^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//;
const UPLOAD = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;
/** About 160 KB of image once encoded. */
export const MAX_PHOTO_CHARS = 220_000;
export const MAX_NAME = 80;

export const isGooglePhoto = (url: string): boolean => url.length <= 2000 && GOOGLE_PHOTO.test(url);

/** The picture to show, or null. */
export async function photoOf(db: Db, userId: string): Promise<string | null> {
  const row = await first<{ photo: string | null }>(
    db,
    "SELECT photo FROM user_profile WHERE user_id::text = $1",
    [userId],
  );
  return row?.photo ?? null;
}

/** Keeps Google's picture current, unless the person chose one of their own. */
export async function saveGooglePhoto(db: Db, userId: string, url: string): Promise<void> {
  if (!isGooglePhoto(url)) return;
  await db.query(
    `INSERT INTO user_profile (user_id, photo, custom) VALUES ($1, $2, false)
     ON CONFLICT (user_id) DO UPDATE SET photo = $2, updated_at = now() WHERE NOT user_profile.custom`,
    [userId, url],
  );
}

/** Saves the person's own picture. Only a small PNG, JPEG or WebP image is accepted. */
export async function setOwnPhoto(db: Db, user: UserRecord, dataUri: string): Promise<void> {
  if (dataUri.length > MAX_PHOTO_CHARS || !UPLOAD.test(dataUri))
    throw new DomainError("INVALID_INPUT", "The picture must be a small PNG, JPEG or WebP image.");
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO user_profile (user_id, photo, custom) VALUES ($1, $2, true)
       ON CONFLICT (user_id) DO UPDATE SET photo = $2, custom = true, updated_at = now()`,
      [user.id, dataUri],
    );
    await audit(tx, actorOf(user), null, "user.photo_set", { type: "user", id: user.id });
  });
}

/** Removes the picture. Google's is not put back until the next Google sign-in. */
export async function removePhoto(db: Db, user: UserRecord): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO user_profile (user_id, photo, custom) VALUES ($1, NULL, false)
       ON CONFLICT (user_id) DO UPDATE SET photo = NULL, custom = false, updated_at = now()`,
      [user.id],
    );
    await audit(tx, actorOf(user), null, "user.photo_removed", { type: "user", id: user.id });
  });
}

/** Changes the display name. */
export async function renameUser(db: Db, user: UserRecord, name: string): Promise<void> {
  const clean = name.trim().replace(/\s+/g, " ");
  if (clean === "" || clean.length > MAX_NAME)
    throw new DomainError("INVALID_INPUT", `The name must be 1 to ${String(MAX_NAME)} characters.`);
  await db.transaction(async (tx) => {
    await tx.query("UPDATE app_user SET name = $2 WHERE id::text = $1", [user.id, clean]);
    await audit(tx, actorOf(user), null, "user.renamed", { type: "user", id: user.id });
  });
}
