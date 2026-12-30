import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Modal } from "./modal";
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
      {/* The dialog mounts its content per opening, so each edit starts from the saved roles. */}
      <EditRolesForm config={config} onClose={onClose} onSave={onSave} />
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
          <li key={index} className="flex items-center gap-0.5">
            <span className="w-6 shrink-0 text-[13px] tabular-nums text-muted-foreground">{index + 1}</span>
            <Input
              aria-label={`Role ${index + 1} name`}
              value={role}
              maxLength={MAX_ROLE_NAME_LENGTH}
              onChange={(event) => rename(index, event.target.value)}
              className="mr-1"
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
        variant="outline"
        className="justify-self-start"
        disabled={roles.length >= MAX_ROLES}
        onClick={() => setRoles((previous) => [...previous, ""])}
      >
        <Plus />
        Add role
      </Button>

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium">Backups</p>
        <Select value={String(backupCount)} onValueChange={(next) => setBackupCount(Number(next))}>
          <SelectTrigger aria-label="Backups" className="w-24">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Array.from({ length: MAX_BACKUPS + 1 }, (_, count) => (
              <SelectItem key={count} value={String(count)}>
                {count}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-danger">{error}</p>
      ) : problem ? (
        <p className="text-[13px] text-muted-foreground">{problem}</p>
      ) : null}

      <DialogFooter sticky>
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={save} disabled={saving || Boolean(problem)}>
          {saving ? "Saving…" : "Save roles"}
        </Button>
      </DialogFooter>
    </>
  );
}
