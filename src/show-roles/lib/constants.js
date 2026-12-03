/** Crew roles until producers change them (Edit roles on The Show; saved in ProgramSetting.config.showRoles). */
export const DEFAULT_ROLES = ["Show Director", "Tech Director", "Floor Director"];
export const DEFAULT_BACKUP_COUNT = 2;
export const DEFAULT_SHOW_ROLES_CONFIG = { roles: DEFAULT_ROLES, backupCount: DEFAULT_BACKUP_COUNT };
export const MAX_ROLES = 12;
export const MAX_BACKUPS = 4;
export const MAX_ROLE_NAME_LENGTH = 40;

/** "Backup #1" … "Backup #n". Backups are numbered, never named. */
export function backupRoleNames(count) {
  return Array.from({ length: count }, (_, index) => `Backup #${index + 1}`);
}

export function isBackupRole(role) {
  return /^backup #\d+$/i.test(String(role).trim());
}

/** A saved config (possibly malformed) → { roles, backupCount }, falling back to the defaults. */
export function normalizeShowRolesConfig(value) {
  const seen = new Set();
  const roles = (Array.isArray(value?.roles) ? value.roles : [])
    .filter((role) => typeof role === "string")
    .map((role) => role.trim().slice(0, MAX_ROLE_NAME_LENGTH))
    .filter((role) => {
      const key = role.toLowerCase();
      if (!role || isBackupRole(role) || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, MAX_ROLES);
  const count = Number(value?.backupCount);
  const backupCount = Number.isInteger(count) ? Math.min(MAX_BACKUPS, Math.max(0, count)) : DEFAULT_BACKUP_COUNT;
  return roles.length ? { roles, backupCount } : { roles: [...DEFAULT_ROLES], backupCount };
}

/** Fallback roster when a caller does not pass registered users. */
export const MEMBERS = [
  "Abby",
  "Alma",
  "Celia",
  "Colin",
  "Emma",
  "Iris",
  "Kira",
  "Lena",
  "Mabel",
  "Otto",
  "Sage",
  "Toby",
];

export const EXEMPT = [];

export const STORAGE_KEY = "show_roles_history_v2";


