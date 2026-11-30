import { describe, expect, it } from 'vitest';
import { canAssignRole, canManageUser } from '@/lib/auth/permissions';

const master = { id: 'm', role: 'admin', isMaster: true };
const adminA = { id: 'a', role: 'admin', isMaster: false };
const adminB = { id: 'b', role: 'admin', isMaster: false };
const lawyer = { id: 'l', role: 'lawyer', isMaster: false };
const viewer = { id: 'v', role: 'viewer' };

describe('canManageUser', () => {
  it('ninguém altera a conta master, nem ela mesma', () => {
    expect(canManageUser(adminA, master)).toBe(false);
    expect(canManageUser(master, master)).toBe(false);
    expect(canManageUser(lawyer, master)).toBe(false);
  });
  it('a master altera os outros admins e qualquer perfil', () => {
    expect(canManageUser(master, adminA)).toBe(true);
    expect(canManageUser(master, lawyer)).toBe(true);
  });
  it('admin comum não mexe em outro admin, mas mexe em advogado(a) e leitura', () => {
    expect(canManageUser(adminA, adminB)).toBe(false);
    expect(canManageUser(adminA, adminA)).toBe(false);
    expect(canManageUser(adminA, lawyer)).toBe(true);
    expect(canManageUser(adminA, viewer)).toBe(true);
  });
  it('advogado(a) e leitura não gerenciam ninguém', () => {
    expect(canManageUser(lawyer, viewer)).toBe(false);
    expect(canManageUser(viewer, lawyer)).toBe(false);
  });
});

describe('canAssignRole', () => {
  it('só a master atribui admin', () => {
    expect(canAssignRole(master, 'admin')).toBe(true);
    expect(canAssignRole(adminA, 'admin')).toBe(false);
  });
  it('admin atribui advogado(a) e leitura; advogado(a) não atribui nada', () => {
    expect(canAssignRole(adminA, 'lawyer')).toBe(true);
    expect(canAssignRole(adminA, 'viewer')).toBe(true);
    expect(canAssignRole(lawyer, 'lawyer')).toBe(false);
  });
});
