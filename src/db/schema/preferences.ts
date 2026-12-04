import { boolean, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { user } from './access';

/** Preferências de cada pessoa. Sem linha = padrão (resumo diário de prazos por e-mail ligado). */
export const userPreference = pgTable('user_preference', {
  userId: text('user_id').primaryKey().references(() => user.id, { onDelete: 'cascade' }),
  dailyDigest: boolean('daily_digest').default(true).notNull(),
  /** quando a pessoa concluiu ou pulou o tour guiado de boas-vindas; vazio = ainda vai aparecer no primeiro acesso */
  onboardingDoneAt: timestamp('onboarding_done_at', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});
