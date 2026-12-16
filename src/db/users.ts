import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { scans, users } from './schema.ts';

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null,
  photoUrl?: string | null,
) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? null,
        photoUrl: photoUrl ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName: displayName ?? null,
          photoUrl: photoUrl ?? null,
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function updateUserPreferences(
  uid: string,
  preferences: Record<string, unknown>,
) {
  try {
    const result = await db
      .update(users)
      .set({ preferences })
      .where(eq(users.uid, uid))
      .returning();
    return result[0] ?? null;
  } catch (error) {
    console.error('Database preferences update failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function listScansForUid(uid: string) {
  try {
    return await db
      .select({
        id: scans.id,
        clientId: scans.clientId,
        objectName: scans.objectName,
        category: scans.category,
        subcategory: scans.subcategory,
        imageDataUrl: scans.imageDataUrl,
        analysisJson: scans.analysisJson,
        conditionJson: scans.conditionJson,
        internalsJson: scans.internalsJson,
        chatHistoryJson: scans.chatHistoryJson,
        isFavorite: scans.isFavorite,
        createdAt: scans.createdAt,
        updatedAt: scans.updatedAt,
      })
      .from(scans)
      .innerJoin(users, eq(scans.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(scans.createdAt));
  } catch (error) {
    console.error('Database list scans failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getScanByClientId(uid: string, clientId: string) {
  try {
    const rows = await db
      .select({
        id: scans.id,
        clientId: scans.clientId,
        objectName: scans.objectName,
        category: scans.category,
        subcategory: scans.subcategory,
        imageDataUrl: scans.imageDataUrl,
        analysisJson: scans.analysisJson,
        conditionJson: scans.conditionJson,
        internalsJson: scans.internalsJson,
        chatHistoryJson: scans.chatHistoryJson,
        isFavorite: scans.isFavorite,
        createdAt: scans.createdAt,
        updatedAt: scans.updatedAt,
      })
      .from(scans)
      .innerJoin(users, eq(scans.userId, users.id))
      .where(and(eq(users.uid, uid), eq(scans.clientId, clientId)))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database get scan failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export interface UpsertScanInput {
  clientId: string;
  objectName: string;
  category: string;
  subcategory?: string | null;
  imageDataUrl: string;
  analysisJson: Record<string, unknown>;
  conditionJson?: Record<string, unknown> | null;
  internalsJson?: Record<string, unknown> | null;
  chatHistoryJson?: Array<Record<string, unknown>>;
  isFavorite?: boolean;
}

export async function upsertScanForUid(uid: string, email: string, input: UpsertScanInput) {
  try {
    const user = await getOrCreateUser(uid, email);
    const result = await db
      .insert(scans)
      .values({
        clientId: input.clientId,
        userId: user.id,
        objectName: input.objectName,
        category: input.category,
        subcategory: input.subcategory ?? null,
        imageDataUrl: input.imageDataUrl,
        analysisJson: input.analysisJson,
        conditionJson: input.conditionJson ?? null,
        internalsJson: input.internalsJson ?? null,
        chatHistoryJson: input.chatHistoryJson ?? [],
        isFavorite: input.isFavorite ?? false,
      })
      .onConflictDoUpdate({
        target: scans.clientId,
        set: {
          objectName: input.objectName,
          category: input.category,
          subcategory: input.subcategory ?? null,
          analysisJson: input.analysisJson,
          conditionJson: input.conditionJson ?? null,
          internalsJson: input.internalsJson ?? null,
          chatHistoryJson: input.chatHistoryJson ?? [],
          isFavorite: input.isFavorite ?? false,
          updatedAt: new Date(),
        },
        where: eq(scans.userId, user.id),
      })
      .returning();
    return result[0] ?? null;
  } catch (error) {
    console.error('Database upsert scan failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function deleteScanForUid(uid: string, clientId: string) {
  try {
    const existing = await getScanByClientId(uid, clientId);
    if (!existing) return false;
    await db.delete(scans).where(eq(scans.id, existing.id));
    return true;
  } catch (error) {
    console.error('Database delete scan failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
