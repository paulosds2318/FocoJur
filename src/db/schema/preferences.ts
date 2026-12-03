import { boolean, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { user } from './access';

/** Preferências de cada pessoa. Sem linha = padrão (resumo diário de prazos por e-mail ligado). */
export const userPreference = pgTable('user_preference', {
  userId: text('user_id').primaryKey().references(() => user.id, { onDelete: 'cascade' }),
  dailyDigest: boolean('daily_digest').default(true).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});
