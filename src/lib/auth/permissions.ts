/**
 * Quem pode mexer em quem na tela de Usuários (regra de 30/11/2026):
 * - a conta mestre (is_master) não é alterada por ninguém;
 * - só a mestre altera outros admins, cria admin ou promove alguém a admin;
 * - um admin comum mexe apenas em advogado(a) e leitura, nunca em outro admin.
 */
export type PermUser = { id: string; role?: string | null; isMaster?: boolean | null };

export function canManageUser(actor: PermUser, target: PermUser): boolean {
  if (target.isMaster) return false;
  if (actor.isMaster) return true;
  if (actor.role === 'admin') return target.role !== 'admin';
  return false;
}

/** Perfil que o ator pode atribuir (criar ou editar): admin só a mestre atribui. */
export function canAssignRole(actor: PermUser, role: string): boolean {
  if (role === 'admin') return !!actor.isMaster;
  return actor.role === 'admin' || !!actor.isMaster;
}
