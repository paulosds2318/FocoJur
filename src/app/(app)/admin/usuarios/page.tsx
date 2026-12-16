import { canManageUser, type PermUser } from '@/lib/auth/permissions';
import { requireAdmin, roleLabel } from '@/lib/auth/session';
import { listUsers } from '@/server/users';
import { toggleActiveAction } from './actions';
import { CreateUserForm, EditUserForm, ResetPasswordButton } from './forms';
import { ConfirmButton } from '@/components/confirm-button';

function situation(u: Awaited<ReturnType<typeof listUsers>>[number]) {
  if (u.active === false) return { text: 'Desativado', cls: 'b-gray' };
  if (u.mustChangePassword) {
    const exp = u.tempPasswordExpiresAt;
    if (exp && exp < new Date()) return { text: 'Senha temporária expirada', cls: 'b-red' };
    return { text: 'Aguardando primeiro acesso', cls: 'b-yel' };
  }
  return { text: 'Ativo', cls: 'b-teal' };
}

export default async function UsuariosPage() {
  const session = await requireAdmin();
  const users = await listUsers();
  const actor = session.user as typeof session.user & PermUser;
  const isMaster = !!actor.isMaster;
  return (
    <>
      <header className="flex flex-col gap-1.5">
        <h1 className="text-[28px] font-extrabold">Usuários</h1>
        <p className="text-[15px] text-text-muted">
          Não existe cadastro aberto: só um admin cria contas. A pessoa entra com a senha temporária e cria a definitiva no primeiro acesso. Um admin só altera advogado(a) e leitura; quem altera outros admins é o admin master, e a conta master não é alterada por ninguém.
        </p>
      </header>
      <div className="flex flex-wrap items-start gap-5">
        <div className="flex-[1_1_320px]"><CreateUserForm canCreateAdmin={isMaster} /></div>
        <section className="card flex min-w-0 flex-[3_1_560px] flex-col gap-2 pt-5" aria-labelledby="h-users">
          <h2 id="h-users" className="mx-3 text-[17px] font-extrabold">Pessoas</h2>
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>Nome</th><th>Perfil</th><th>Situação</th><th>Ações</th></tr></thead>
              <tbody>
                {users.map((u) => {
                  const s = situation(u);
                  const active = u.active !== false;
                  const manage = canManageUser(actor, u);
                  return (
                    <tr key={u.id}>
                      <td><div className="font-extrabold">{u.name}</div><div className="text-xs text-text-muted">{u.email}</div></td>
                      <td>{roleLabel(u.role)}{u.isMaster && <span className="badge b-teal ml-2">Master</span>}</td>
                      <td><span className={`badge ${s.cls}`}>{s.text}</span></td>
                      <td className="whitespace-nowrap">
                        {!manage && <span className="text-xs text-text-muted">{u.isMaster ? 'Conta protegida' : 'Sem permissão'}</span>}
                        {manage && <EditUserForm user={{ id: u.id, name: u.name, email: u.email, role: u.role }} canAssignAdmin={isMaster} />}
                        {manage && <ResetPasswordButton userId={u.id} label="Nova senha temporária" />}
                        {manage && u.id !== session.user.id && (
                          <form action={toggleActiveAction} className="inline">
                            <input type="hidden" name="userId" value={u.id} />
                            <input type="hidden" name="active" value={String(!active)} />
                            <ConfirmButton className="btn-ghost" title={active ? 'Desativar este usuário?' : 'Reativar este usuário?'} message={active ? 'Ele não consegue mais entrar no FocoJur.' : 'Ele volta a conseguir entrar no FocoJur.'} confirmLabel={active ? 'Desativar' : 'Reativar'}>{active ? 'Desativar' : 'Reativar'}</ConfirmButton>
                          </form>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
