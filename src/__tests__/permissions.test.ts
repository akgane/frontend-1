import { canAccess, hasPermission, ROLE_PERMISSIONS } from '../core/auth/permissions';
import { ACCESS } from '../app/access';

describe('спецификация ролей', () => {
  it('права вложены: user ⊂ manager ⊂ admin', () => {
    expect(ROLE_PERMISSIONS.user.every((p) => ROLE_PERMISSIONS.manager.includes(p))).toBe(true);
    expect(ROLE_PERMISSIONS.manager.every((p) => ROLE_PERMISSIONS.admin.includes(p))).toBe(true);
  });

  it('матрица доступа к модулям', () => {
    const matrix = Object.fromEntries(
      (['user', 'manager', 'admin'] as const).map((r) => [r, Object.keys(ACCESS).filter((k) => canAccess(r, ACCESS[k as keyof typeof ACCESS]))]),
    );
    expect(matrix.user).toEqual(['dashboard', 'profiles']);
    expect(matrix.manager).toEqual(['dashboard', 'profiles', 'review', 'settings', 'admin', 'adminAudit']);
    expect(matrix.admin).toEqual(Object.keys(ACCESS));
  });

  it('гость не имеет никаких прав', () => {
    expect(hasPermission(null, 'profiles:read')).toBe(false);
    expect(canAccess(undefined, {})).toBe(false);
  });
});
