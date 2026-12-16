import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  photoUrl: text('photo_url'),
  preferences: jsonb('preferences').$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const scans = pgTable('scans', {
  id: serial('id').primaryKey(),
  clientId: text('client_id').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  objectName: text('object_name').notNull(),
  category: text('category').notNull(),
  subcategory: text('subcategory'),
  imageDataUrl: text('image_data_url').notNull(),
  analysisJson: jsonb('analysis_json').$type<Record<string, unknown>>().notNull(),
  conditionJson: jsonb('condition_json').$type<Record<string, unknown> | null>(),
  internalsJson: jsonb('internals_json').$type<Record<string, unknown> | null>(),
  chatHistoryJson: jsonb('chat_history_json').$type<Array<Record<string, unknown>>>().default([]).notNull(),
  isFavorite: boolean('is_favorite').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  scans: many(scans),
}));

export const scansRelations = relations(scans, ({ one }) => ({
  owner: one(users, {
    fields: [scans.userId],
    references: [users.id],
  }),
}));
