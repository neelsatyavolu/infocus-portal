"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Wand2 } from "lucide-react";
import { toast } from "sonner";

import { GeneratorAppSkeleton } from "@/app/(app)/show-roles/show-skeleton";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { AnchorRequests } from "./components/anchor-requests";
import { EditRolesDialog } from "./components/edit-roles-dialog";
import { AnchorHistoryDialog, ManualPickDialog, NewShowDialog } from "./components/generator-dialogs";
import { MemberPool } from "./components/member-pool";
import { RoleList } from "./components/role-list";
import { ShowCard } from "./components/show-card";
import { DEFAULT_SHOW_ROLES_CONFIG, backupRoleNames } from "./lib/constants";
import {
  emptyShow,
  generateAssignments,
  getAnchorHistory,
  getRecencyByMember,
  getRecentAssigneesByFilmingDate,
  getShowByDate,
  getSuggestedAnchors,
  manualCandidates,
  normalizeHistory,
  repickRole,
  upsertShow,
} from "./lib/assignments";
import { formatDate, formatReadableDate, getCurrentShowDate, isShowDay, nextShowDate, parseDate } from "./lib/date";
import {
  checkSession,
  loadCastPool,
  loadHistory,
  loadNonAnchors,
  loadShowRolesConfig,
  saveHistory,
  saveNonAnchors,
  saveShowRolesConfig,
} from "./lib/api";

/** How often a visible tab checks for other people's show-role edits. */
const HISTORY_POLL_MS = 20_000;

function showSortDesc(a, b) {
  return b.date.localeCompare(a.date);
}

function draftShow(show, dateStr) {
  const source = show ?? emptyShow(dateStr);
  return {
    ...source,
    assignments: { ...(source.assignments || {}) },
    anchors: [...(source.anchors || [])],
    confirmed: { ...(source.confirmed || {}) },
  };
}

function normalizeAnchors(anchorA, anchorB) {
  const unique = [];
  if (anchorA) unique.push(anchorA);
  if (anchorB && anchorB !== anchorA) unique.push(anchorB);
  return unique;
}

function diffInDays(targetStr) {
  if (!targetStr) return null;
  const target = parseDate(targetStr);
  if (!target) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  const ms = target.getTime() - today.getTime();
  return Math.round(ms / 86_400_000);
}

function showDayMeta(dateStr) {
  const days = diffInDays(dateStr);
  if (days === null) return null;
  if (days === 0) return { kind: "live", label: "Live today" };
  if (days > 0)
    return { kind: "upcoming", label: `Live in ${days} day${days === 1 ? "" : "s"}` };
  return { kind: "past", label: `Aired ${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} ago` };
}

export default function App() {
  const [sessionReady, setSessionReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  const [history, setHistory] = useState({ shows: [] });
  const [currentShowDate, setCurrentShowDate] = useState("");
  const [viewDate, setViewDate] = useState("");

  const [loadingHistory, setLoadingHistory] = useState(false);
  const [saving, setSaving] = useState(false);

  const [manualRole, setManualRole] = useState("");
  const [manualOpen, setManualOpen] = useState(false);

  const [newShowOpen, setNewShowOpen] = useState(false);
  const [newShowDate, setNewShowDate] = useState("");
  const [newShowProblem, setNewShowProblem] = useState(null);
  const [clearOpen, setClearOpen] = useState(false);

  const [members, setMembers] = useState([]);
  const [randomExempt, setRandomExempt] = useState([]);
  const [nonAnchors, setNonAnchors] = useState([]);
  const [anchorHistoryOpen, setAnchorHistoryOpen] = useState(false);
  const [savingNonAnchors, setSavingNonAnchors] = useState(false);
  const [roleConfig, setRoleConfig] = useState(DEFAULT_SHOW_ROLES_CONFIG);
  const [editRolesOpen, setEditRolesOpen] = useState(false);
  const ROLES = roleConfig.roles;
  const BACKUP_ROLES = useMemo(() => backupRoleNames(roleConfig.backupCount), [roleConfig.backupCount]);
  // Roles The Show lists now; picks saved under a removed role are ignored.
  const visibleRoles = useMemo(() => new Set([...roleConfig.roles, ...BACKUP_ROLES]), [roleConfig.roles, BACKUP_ROLES]);

  const fileInputRef = useRef(null);

  const activeDate = viewDate || currentShowDate;
  const activeShow = useMemo(() => {
    if (!activeDate) return emptyShow("");
    return getShowByDate(history, activeDate) ?? emptyShow(activeDate);
  }, [activeDate, history]);

  const anchor1 = activeShow.anchors?.[0] ?? "";
  const anchor2 = activeShow.anchors?.[1] ?? "";

  const sortedShows = useMemo(() => [...history.shows].sort(showSortDesc), [history]);

  const exemptSet = useMemo(() => new Set(randomExempt), [randomExempt]);

  const anchorOptions = useMemo(
    () => [{ value: "none", label: "None" }, ...members.map((member) => ({ value: member, label: member }))],
    [members],
  );

  const setFlash = useCallback((variant, title, description) => {
    if (variant === "error") toast.error(title, { description });
    else toast.success(description);
  }, []);

  const persistHistory = useCallback(
    async (nextHistory, successMessage) => {
      setSaving(true);
      try {
        const saved = await saveHistory(nextHistory);
        const normalized = normalizeHistory(saved);
        setHistory(normalized);
        if (successMessage) setFlash("success", "Saved", successMessage);
        return normalized;
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to save changes.";
        setFlash("error", "Save failed", message);
        const lower = message.toLowerCase();
        if (lower.includes("session") || lower.includes("access denied")) setAuthenticated(false);
        throw error;
      } finally {
        setSaving(false);
      }
    },
    [setFlash],
  );

  const loadAppData = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const [loaded, castPool, roles] = await Promise.all([
        loadHistory(),
        loadCastPool(),
        // The defaults stand in if the roles can't load; the next poll tries again.
        loadShowRolesConfig().catch(() => null),
      ]);
      if (roles) setRoleConfig(roles);
      setMembers(castPool.members);
      setRandomExempt(castPool.randomExempt);
      const computedCurrent = formatDate(getCurrentShowDate());
      let next = normalizeHistory(loaded);
      if (!getShowByDate(next, computedCurrent)) {
        next = upsertShow(next, emptyShow(computedCurrent));
        next = await persistHistory(next);
      } else {
        setHistory(next);
      }
      setCurrentShowDate(computedCurrent);
      setViewDate((previous) => {
        if (previous && getShowByDate(next, previous)) return previous;
        return computedCurrent;
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load data.";
      setFlash("error", "Load failed", message);
      const lower = message.toLowerCase();
      if (lower.includes("session") || lower.includes("access denied")) setAuthenticated(false);
    } finally {
      setLoadingHistory(false);
    }
  }, [persistHistory, setFlash]);

  const loadNonAnchorList = useCallback(async () => {
    try {
      const list = await loadNonAnchors();
      setNonAnchors(list);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load non-anchors.";
      const lower = message.toLowerCase();
      if (lower.includes("session") || lower.includes("access denied")) setAuthenticated(false);
    }
  }, []);

  const toggleNonAnchor = useCallback(
    async (name) => {
      const next = nonAnchors.includes(name)
        ? nonAnchors.filter((entry) => entry !== name)
        : [...nonAnchors, name];
      setNonAnchors(next);
      setSavingNonAnchors(true);
      try {
        const saved = await saveNonAnchors(next);
        setNonAnchors(saved);
      } catch (error) {
        setNonAnchors(nonAnchors);
        const message = error instanceof Error ? error.message : "Failed to update non-anchors.";
        setFlash("error", "Save failed", message);
        const lower = message.toLowerCase();
        if (lower.includes("session") || lower.includes("access denied")) setAuthenticated(false);
      } finally {
        setSavingNonAnchors(false);
      }
    },
    [nonAnchors, setFlash],
  );

  const mutateActiveShow = useCallback(
    async (mutator, successMessage) => {
      if (!activeDate) return;
      const sourceHistory = normalizeHistory(history);
      const draft = draftShow(getShowByDate(sourceHistory, activeDate), activeDate);
      mutator(draft);
      const next = upsertShow(sourceHistory, draft);
      await persistHistory(next, successMessage);
    },
    [activeDate, history, persistHistory],
  );

  useEffect(() => {
    let cancelled = false;
    async function hydrateSession() {
      try {
        const result = await checkSession();
        if (!cancelled) {
          setAuthenticated(Boolean(result.authenticated));
          // The only place a session starts, so the first data load starts here too.
          if (result.authenticated) {
            loadAppData();
            loadNonAnchorList();
          }
        }
      } catch {
        if (!cancelled) setAuthenticated(false);
      } finally {
        if (!cancelled) setSessionReady(true);
      }
    }
    hydrateSession();
    return () => {
      cancelled = true;
    };
    // Both loaders are stable (useCallback over stable deps), so this still runs once.
  }, [loadAppData, loadNonAnchorList]);

  useEffect(() => {
    if (!authenticated) return undefined;
    async function poll() {
      // Hidden tabs skip the poll; becoming visible refreshes right away.
      if (document.visibilityState !== "visible") return;
      try {
        const [loaded, roles] = await Promise.all([loadHistory(), loadShowRolesConfig().catch(() => null)]);
        const fresh = normalizeHistory(loaded);
        setHistory((previous) => {
          if (JSON.stringify(previous) === JSON.stringify(fresh)) return previous;
          return fresh;
        });
        if (roles) {
          setRoleConfig((previous) => (JSON.stringify(previous) === JSON.stringify(roles) ? previous : roles));
        }
      } catch (error) {
        if (error instanceof Error) {
          const message = error.message.toLowerCase();
          if (message.includes("session") || message.includes("access denied")) setAuthenticated(false);
        }
      }
    }
    const timer = setInterval(poll, HISTORY_POLL_MS);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [authenticated]);

  // A viewed show that no longer exists falls back to the current show.
  if (viewDate && viewDate !== currentShowDate && history.shows.length && !getShowByDate(history, viewDate)) {
    setViewDate(currentShowDate);
  }

  async function handleAnchorChange(slot, value) {
    const first = slot === 0 ? value : anchor1;
    const second = slot === 1 ? value : anchor2;
    const nextAnchors = normalizeAnchors(first, second);
    try {
      await mutateActiveShow((draft) => {
        draft.anchors = nextAnchors;
      }, "Anchor preferences updated.");
      if (activeDate) {
        const response = await fetch("/api/show-roles/anchors", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date: activeDate, names: nextAnchors, source: "manual" })
        });
        if (!response.ok) {
          const payload = await response.json().catch(() => ({}));
          setFlash("error", "Calendar sync", payload.error?.message ?? "Could not save anchors to the calendar.");
        }
      }
    } catch {
      // persist layer surfaced error
    }
  }

  async function handleGenerateAssignments() {
    if (!activeDate) return;
    try {
      const generated = generateAssignments({
        history,
        dateStr: activeDate,
        anchors: activeShow.anchors || [],
        members,
        exempt: randomExempt,
        roles: ROLES,
        backupRoles: BACKUP_ROLES,
      });
      await mutateActiveShow((draft) => {
        draft.assignments = generated;
        draft.confirmed = {};
      }, `Generated assignments for ${formatReadableDate(parseDate(activeDate))}.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to generate assignments.";
      setFlash("error", "Generation failed", message);
    }
  }

  async function handleRepick(role) {
    const replacement = repickRole({
      history,
      dateStr: activeDate,
      role,
      anchors: activeShow.anchors || [],
      assignments: Object.fromEntries(
        Object.entries(activeShow.assignments || {}).filter(([roleName]) => visibleRoles.has(roleName)),
      ),
      members,
      exempt: randomExempt,
    });
    if (!replacement) {
      setFlash("error", "No candidates", "No eligible replacement is available for that role.");
      return;
    }
    try {
      await mutateActiveShow((draft) => {
        draft.assignments[role] = replacement;
        draft.confirmed[role] = false;
      }, `${role} reassigned to ${replacement}.`);
    } catch {
      // persist layer surfaced error
    }
  }

  async function handleManualSelect(person) {
    if (!manualRole) return;
    const existingRole = Object.keys(activeShow.assignments || {}).find(
      (roleName) => visibleRoles.has(roleName) && activeShow.assignments[roleName] === person,
    );
    try {
      await mutateActiveShow((draft) => {
        const previousPerson = draft.assignments[manualRole];
        if (existingRole && existingRole !== manualRole) {
          draft.assignments[existingRole] = previousPerson;
          draft.confirmed[existingRole] = false;
        }
        draft.assignments[manualRole] = person;
        draft.confirmed[manualRole] = false;
      }, existingRole ? `${person} swapped into ${manualRole}.` : `${person} assigned to ${manualRole}.`);
      setManualOpen(false);
    } catch {
      // persist layer surfaced error
    }
  }

  async function handleToggleConfirm(role) {
    try {
      await mutateActiveShow((draft) => {
        const current = Boolean(draft.confirmed[role]);
        draft.confirmed[role] = !current;
      }, `Updated confirmation for ${role}.`);
    } catch {
      // persist layer surfaced error
    }
  }

  async function handleConfirmAll() {
    const filledRoles = [...ROLES, ...BACKUP_ROLES].filter(
      (role) => Boolean(activeShow.assignments?.[role]),
    );
    if (!filledRoles.length) {
      setFlash("error", "No assignments", "Generate assignments before confirming all roles.");
      return;
    }
    try {
      await mutateActiveShow((draft) => {
        filledRoles.forEach((role) => {
          draft.confirmed[role] = true;
        });
      }, `Confirmed ${filledRoles.length} role${filledRoles.length === 1 ? "" : "s"}.`);
    } catch {
      // persist layer surfaced error
    }
  }

  async function handleCreateNewShow() {
    const todayStr = formatDate(new Date());
    if (!newShowDate) {
      setNewShowProblem("Select a date for the new show.");
      return;
    }
    if (newShowDate < todayStr) {
      setNewShowProblem("Choose today or a future date.");
      return;
    }
    if (!isShowDay(newShowDate)) {
      setNewShowProblem("Shows can only be created for a Wednesday or Friday school day.");
      return;
    }
    if (getShowByDate(history, newShowDate)) {
      setNewShowProblem("A show already exists for that date.");
      return;
    }
    try {
      const source = normalizeHistory(history);
      const next = upsertShow(source, emptyShow(newShowDate));
      await persistHistory(next, `Created new show for ${formatReadableDate(parseDate(newShowDate))}.`);
      setCurrentShowDate(newShowDate);
      setViewDate(newShowDate);
      setNewShowOpen(false);
    } catch {
      // persist layer surfaced error
    }
  }

  function openNewShow() {
    setNewShowDate(formatDate(nextShowDate(parseDate(currentShowDate || formatDate(new Date())))));
    setNewShowProblem(null);
    setNewShowOpen(true);
  }

  async function handleClearHistory() {
    try {
      const currentDate = formatDate(getCurrentShowDate());
      let next = { shows: [] };
      next = upsertShow(next, emptyShow(currentDate));
      await persistHistory(next, "History cleared.");
      setCurrentShowDate(currentDate);
      setViewDate(currentDate);
    } catch {
      // persist layer surfaced error
    }
  }

  function handleImportClick() {
    fileInputRef.current?.click();
  }

  async function handleImportFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const incomingShows = Array.isArray(parsed?.shows) ? parsed.shows : null;
      if (!incomingShows) {
        setFlash("error", "Invalid file", "JSON must include a shows array.");
        return;
      }
      const byDate = new Map(history.shows.map((show) => [show.date, show]));
      let added = 0;
      incomingShows.forEach((show) => {
        if (!show?.date || byDate.has(show.date)) return;
        byDate.set(show.date, {
          date: show.date,
          assignments: show.assignments || {},
          anchors: Array.isArray(show.anchors) ? show.anchors.filter(Boolean).slice(0, 2) : [],
          confirmed: show.confirmed || {},
        });
        added += 1;
      });
      if (added === 0) {
        setFlash("error", "No new shows", "The file does not contain any new show dates.");
        return;
      }
      const merged = { shows: Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date)) };
      await persistHistory(merged, `Imported ${added} show${added === 1 ? "" : "s"}.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Import failed.";
      setFlash("error", "Import failed", message);
    }
  }

  async function handleDownloadBackup() {
    const payload = {
      metadata: {
        backupDate: new Date().toISOString(),
        currentShowDate,
        totalShows: history.shows.length,
        version: "2.0",
      },
      shows: history.shows,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const href = URL.createObjectURL(blob);
    const dateStamp = formatDate(new Date());
    const link = document.createElement("a");
    link.href = href;
    link.download = `show_roles_backup_${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(href);
    setFlash("success", "Backup downloaded", "JSON backup exported successfully.");
  }

  const anchorHistoryRows = useMemo(
    () => getAnchorHistory(history, nonAnchors, members, randomExempt),
    [history, nonAnchors, members, randomExempt],
  );

  const suggestedAnchors = useMemo(
    () => getSuggestedAnchors(anchorHistoryRows, 2),
    [anchorHistoryRows],
  );

  const manualCandidatesForRole = useMemo(() => {
    if (!manualRole) return [];
    return manualCandidates(activeShow.anchors || [], activeShow.assignments?.[manualRole] || "", members);
  }, [manualRole, activeShow, members]);

  // Member pool grouping
  const pool = useMemo(() => {
    const assignedNames = new Set([
      ...(activeShow.anchors || []),
      ...Object.entries(activeShow.assignments || {})
        .filter(([role, name]) => visibleRoles.has(role) && name)
        .map(([, name]) => name),
    ]);
    const cooldownNames = getRecentAssigneesByFilmingDate(history, activeDate, activeDate);
    const recency = getRecencyByMember(history, activeDate, members);
    const priorShowCount = history.shows.filter((show) => show.date < activeDate).length;
    const groups = { assigned: [], available: [], cooldown: [], exempt: [] };
    members.forEach((member) => {
      const entry = { name: member, recency: recency[member] <= priorShowCount ? recency[member] : null };
      if (assignedNames.has(member)) {
        groups.assigned.push(entry);
      } else if (exemptSet.has(member)) {
        groups.exempt.push(entry);
      } else if (cooldownNames.has(member)) {
        groups.cooldown.push(entry);
      } else {
        groups.available.push(entry);
      }
    });
    return groups;
  }, [activeShow, history, activeDate, members, exemptSet, visibleRoles]);

  const roleOf = useMemo(() => {
    const map = {};
    Object.entries(activeShow.assignments || {}).forEach(([role, person]) => {
      if (person && visibleRoles.has(role)) map[person] = role;
    });
    if (anchor1) map[anchor1] = "Anchor 1";
    if (anchor2) map[anchor2] = "Anchor 2";
    return map;
  }, [activeShow, anchor1, anchor2, visibleRoles]);

  const showStatus = showDayMeta(activeDate);
  const filledRoles = ROLES.filter((role) => Boolean(activeShow.assignments?.[role])).length;
  const confirmedCount = ROLES.filter((role) => Boolean(activeShow.confirmed?.[role])).length;
  const roleRows = [...ROLES, ...BACKUP_ROLES].map((role) => {
    const assignee = activeShow.assignments?.[role] ?? "";
    return {
      role,
      assignee,
      confirmed: Boolean(activeShow.confirmed?.[role]),
      recency: pool.assigned.find((entry) => entry.name === assignee)?.recency,
    };
  });

  // The first load has nothing to show yet; later refreshes keep the page as it is.
  if (!sessionReady || (authenticated && loadingHistory && !history.shows.length)) {
    return <GeneratorAppSkeleton />;
  }

  if (!authenticated) {
    return (
      <section className="route-enter w-full max-w-md space-y-5 rounded-xl bg-card p-6">
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold leading-snug">Sign in to use the generator</h1>
          <p className="text-sm text-muted-foreground">It reads this year&apos;s assignments and schedule.</p>
        </div>
        <Button
          className="w-full"
          type="button"
          onClick={() => window.location.assign("/sign-in?returnTo=%2Fshow-roles")}
        >
          Sign in with Google
        </Button>
      </section>
    );
  }

  return (
    <div className="route-enter space-y-6">
      <PageHeader
        title="Show Roles Generator"
        description="Rotates crew roles for each show. Anchors come from the Master Calendar."
        actions={
          <Button
            type="button"
            onClick={handleGenerateAssignments}
            disabled={saving || loadingHistory || !activeDate || members.length === 0}
          >
            <Wand2 />
            Generate roles
          </Button>
        }
      />

      {activeDate ? <AnchorRequests showDate={activeDate} /> : null}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-4">
          <ShowCard
            date={activeDate}
            currentDate={currentShowDate}
            shows={sortedShows}
            status={showStatus}
            filled={filledRoles}
            roleCount={ROLES.length}
            anchors={[anchor1, anchor2]}
            anchorOptions={anchorOptions}
            saving={saving}
            loading={loadingHistory}
            onView={setViewDate}
            onAnchorChange={handleAnchorChange}
            onNewShow={openNewShow}
            onAnchorHistory={() => setAnchorHistoryOpen(true)}
            onRefresh={loadAppData}
            onImport={handleImportClick}
            onBackup={handleDownloadBackup}
            onClear={() => setClearOpen(true)}
          />
          <RoleList
            roles={roleRows}
            confirmedCount={confirmedCount}
            roleCount={ROLES.length}
            saving={saving}
            loading={loadingHistory}
            onConfirmAll={handleConfirmAll}
            onEditRoles={() => setEditRolesOpen(true)}
            onRepick={handleRepick}
            onPick={(role) => {
              setManualRole(role);
              setManualOpen(true);
            }}
            onToggleConfirm={handleToggleConfirm}
          />
        </div>
        <MemberPool pool={pool} memberCount={members.length} roleOf={roleOf} />
      </div>

      <input ref={fileInputRef} type="file" accept="application/json,.json" className="hidden" onChange={handleImportFile} />

      <ManualPickDialog
        open={manualOpen}
        role={manualRole}
        candidates={manualCandidatesForRole}
        assignments={activeShow.assignments || {}}
        onClose={() => setManualOpen(false)}
        onSelect={handleManualSelect}
      />
      <AnchorHistoryDialog
        open={anchorHistoryOpen}
        rows={anchorHistoryRows}
        suggested={suggestedAnchors}
        nonAnchorCount={nonAnchors.length}
        saving={savingNonAnchors}
        onToggle={toggleNonAnchor}
        onClose={() => setAnchorHistoryOpen(false)}
      />
      <NewShowDialog
        open={newShowOpen}
        date={newShowDate}
        problem={newShowProblem}
        saving={saving}
        onDateChange={(next) => {
          setNewShowDate(next);
          setNewShowProblem(null);
        }}
        onCreate={handleCreateNewShow}
        onClose={() => setNewShowOpen(false)}
      />
      <ConfirmDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title="Clear all saved shows?"
        description="Only the current show is kept, empty. This cannot be undone."
        confirmLabel="Clear history"
        cancelLabel="Keep them"
        busyLabel="Clearing…"
        onConfirm={handleClearHistory}
      />
      <EditRolesDialog
        open={editRolesOpen}
        config={roleConfig}
        onClose={() => setEditRolesOpen(false)}
        onSave={async (next) => {
          const saved = await saveShowRolesConfig(next);
          setRoleConfig(saved);
          setFlash("success", "Roles saved", `The Show now lists ${saved.roles.length} role${saved.roles.length === 1 ? "" : "s"}.`);
        }}
      />
    </div>
  );
}
