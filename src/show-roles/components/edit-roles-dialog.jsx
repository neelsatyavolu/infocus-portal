import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";

import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Modal } from "./ui/simple-modal";
import { MAX_BACKUPS, MAX_ROLE_NAME_LENGTH, MAX_ROLES, isBackupRole } from "../lib/constants";

/** Problem with the draft in plain words, or null when it can be saved. */
function draftProblem(roles) {
  const names = roles.map((role) => role.trim());
  if (names.length === 0) return "Keep at least one role.";
  if (names.some((name) => !name)) return "Role names can't be empty.";
  if (new Set(names.map((name) => name.toLowerCase())).size !== names.length) return "Each role needs a different name.";
  if (names.some(isBackupRole)) return "Backups are set by the backup count, not as a role.";
  return null;
}

/**
 * Edit The Show's crew roles: add, rename, reorder, remove, and set how many numbered backups.
 * Saved shows keep their assignments; a removed role just stops showing.
 */
export function EditRolesDialog({ open, config, onClose, onSave }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit show roles"
      description="Changes apply to every show. Saved shows keep their picks; a removed role just stops showing."
    >
      {/* Mounted per opening, so each edit starts from the saved roles. */}
      {open ? <EditRolesForm config={config} onClose={onClose} onSave={onSave} /> : null}
    </Modal>
  );
}

function EditRolesForm({ config, onClose, onSave }) {
  const [roles, setRoles] = useState(config.roles);
  const [backupCount, setBackupCount] = useState(config.backupCount);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const problem = draftProblem(roles);

  function rename(index, value) {
    setRoles((previous) => previous.map((role, at) => (at === index ? value : role)));
  }

  function move(index, offset) {
    setRoles((previous) => {
      const target = index + offset;
      if (target < 0 || target >= previous.length) return previous;
      const next = [...previous];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function save() {
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSave({ roles: roles.map((role) => role.trim()), backupCount });
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save the roles.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <ol className="space-y-2">
        {roles.map((role, index) => (
          <li key={index} className="flex items-center gap-1.5">
            <span className="w-6 flex-shrink-0 font-mono-broadcast text-[11px] text-muted-foreground">
              {String(index + 1).padStart(2, "0")}
            </span>
            <Input
              aria-label={`Role ${index + 1} name`}
              value={role}
              maxLength={MAX_ROLE_NAME_LENGTH}
              onChange={(event) => rename(index, event.target.value)}
              className="interactive-surface h-9"
            />
            <Button variant="ghost" size="icon" aria-label={`Move ${role || "role"} up`} disabled={index === 0} onClick={() => move(index, -1)}>
              <ArrowUp className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Move ${role || "role"} down`}
              disabled={index === roles.length - 1}
              onClick={() => move(index, 1)}
            >
              <ArrowDown className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Remove ${role || "role"}`}
              disabled={roles.length === 1}
              onClick={() => setRoles((previous) => previous.filter((_, at) => at !== index))}
            >
              <X className="h-4 w-4" />
            </Button>
          </li>
        ))}
      </ol>
      <Button
        variant="ghost"
        className="mt-2"
        disabled={roles.length >= MAX_ROLES}
        onClick={() => setRoles((previous) => [...previous, ""])}
      >
        <Plus className="mr-2 h-4 w-4" />
        Add role
      </Button>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
        <label htmlFor="backup-count" className="text-sm font-medium">
          Backups
        </label>
        <select
          id="backup-count"
          value={backupCount}
          onChange={(event) => setBackupCount(Number(event.target.value))}
          className="interactive-surface h-9 rounded-md border border-border bg-[var(--ink)] px-2 text-sm"
        >
          {Array.from({ length: MAX_BACKUPS + 1 }, (_, count) => (
            <option key={count} value={count}>
              {count}
            </option>
          ))}
        </select>
      </div>

      {error ? <p role="alert" className="mt-3 text-sm text-[var(--brand-red)]">{error}</p> : null}

      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button variant="warning" onClick={save} disabled={saving || Boolean(problem)}>
          {saving ? "Saving…" : "Save roles"}
        </Button>
      </div>
    </>
  );
}
