"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AssignmentView, CourseOption, DayTask, WeekView } from "@/lib/types";
import { addDays, formatShort, isoDate, mondayOf } from "@/lib/week";
import WeekGrid from "@/components/WeekGrid";
import AssignmentsPanel from "@/components/AssignmentsPanel";
import { AddAssignmentDialog, DetailsDialog, EditAssignmentDialog } from "@/components/dialogs";

type Toast = { id: number; kind: "success" | "error"; text: string };
type Dialog =
  | { type: "add" }
  | { type: "edit"; assignment: AssignmentView }
  | { type: "details"; assignment: AssignmentView }
  | null;

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
  });
  const data: unknown = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = (data as { error?: string }).error ?? `request failed (HTTP ${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export default function Home() {
  const [week, setWeek] = useState<WeekView | null>(null);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [startISO, setStartISO] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [banner, setBanner] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dialog, setDialog] = useState<Dialog>(null);
  const toastId = useRef(0);

  const pushToast = useCallback((kind: Toast["kind"], text: string) => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);

  const load = useCallback(async (start: string | null) => {
    setBanner(null);
    try {
      const query = start ? `?start=${start}` : "";
      const data = await api<WeekView>(`/api/week${query}`);
      setWeek(data);
    } catch (error) {
      setBanner((error as Error).message);
    }
  }, []);

  useEffect(() => {
    load(startISO);
  }, [load, startISO, refreshTick]);

  const ensureCourses = useCallback(async () => {
    try {
      const data = await api<{ courses: CourseOption[] }>("/api/courses");
      setCourses(data.courses);
      return data.courses;
    } catch (error) {
      pushToast("error", (error as Error).message);
      return [];
    }
  }, [pushToast]);

  const openAdd = useCallback(() => {
    ensureCourses();
    setDialog({ type: "add" });
  }, [ensureCourses]);

  // Replace one assignment everywhere it appears (cards + day grid).
  const applyAssignment = useCallback((updated: AssignmentView) => {
    setWeek((prev) => {
      if (!prev) return prev;
      const assignments = [...prev.assignments.filter((a) => a.id !== updated.id), updated].sort(
        (a, b) => a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title),
      );
      const days = prev.days.map((day) => {
        const kept = day.tasks.filter((t) => t.assignmentId !== updated.id);
        const fresh = updated.tasks
          .filter((t) => t.targetDate === day.date)
          .map<DayTask>((t) => ({
            id: t.id,
            title: t.title,
            done: t.done,
            date: day.date,
            assignmentId: updated.id,
            assignmentTitle: updated.title,
            courseName: updated.courseName,
            courseColor: updated.courseColor,
          }));
        return { ...day, tasks: [...kept, ...fresh].sort((a, b) => a.title.localeCompare(b.title)) };
      });
      return { ...prev, assignments, days };
    });
    setDialog((d) =>
      d && (d.type === "details" || d.type === "edit") && d.assignment.id === updated.id
        ? { type: d.type, assignment: updated }
        : d,
    );
  }, []);

  const removeAssignment = useCallback((id: string) => {
    setWeek((prev) =>
      prev
        ? {
            ...prev,
            assignments: prev.assignments.filter((a) => a.id !== id),
            days: prev.days.map((day) => ({
              ...day,
              tasks: day.tasks.filter((t) => t.assignmentId !== id),
            })),
          }
        : prev,
    );
    setDialog((d) => (d && "assignment" in d && d.assignment.id === id ? null : d));
  }, []);

  const toggleTask = useCallback(
    async (task: { id: string; title: string; done: boolean; assignmentId: string }) => {
      const assignment = week?.assignments.find((a) => a.id === task.assignmentId);
      const setDone = (done: boolean) => {
        if (assignment) {
          applyAssignment({
            ...assignment,
            tasks: assignment.tasks.map((t) => (t.id === task.id ? { ...t, done } : t)),
          });
        }
      };
      const next = !task.done;
      setDone(next); // optimistic
      try {
        const res = await api<{ assignment: AssignmentView }>(`/api/tasks/${task.id}`, {
          method: "PATCH",
          body: JSON.stringify({ done: next }),
        });
        applyAssignment(res.assignment);
      } catch (error) {
        setDone(task.done); // revert
        pushToast("error", (error as Error).message);
      }
    },
    [week, applyAssignment, pushToast],
  );

  const deleteTask = useCallback(
    async (task: { id: string; title: string }) => {
      try {
        const res = await api<{ assignment: AssignmentView }>(`/api/tasks/${task.id}`, { method: "DELETE" });
        applyAssignment(res.assignment);
        pushToast("success", `Task “${task.title}” deleted`);
      } catch (error) {
        pushToast("error", (error as Error).message);
      }
    },
    [applyAssignment, pushToast],
  );

  const createAssignment = useCallback(
    async (payload: {
      courseId: string;
      title: string;
      dueDate: string;
      tasks: { title: string; targetDate: string }[];
    }) => {
      const res = await api<{ assignment: AssignmentView }>("/api/assignments", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      applyAssignment(res.assignment);
      setDialog(null);
      pushToast("success", `Assignment “${res.assignment.title}” created`);
    },
    [applyAssignment, pushToast],
  );

  const updateAssignment = useCallback(
    async (id: string, payload: { title?: string; dueDate?: string }) => {
      const res = await api<{ assignment: AssignmentView }>(`/api/assignments/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      applyAssignment(res.assignment);
      setDialog(null);
      pushToast("success", `Assignment “${res.assignment.title}” updated`);
    },
    [applyAssignment, pushToast],
  );

  const deleteAssignment = useCallback(
    async (assignment: AssignmentView) => {
      if (!window.confirm(`Delete assignment “${assignment.title}” and its ${assignment.progress.total} task(s)?`)) {
        return;
      }
      try {
        await api(`/api/assignments/${assignment.id}`, { method: "DELETE" });
        removeAssignment(assignment.id);
        pushToast("success", `Assignment “${assignment.title}” deleted`);
      } catch (error) {
        pushToast("error", (error as Error).message);
      }
    },
    [removeAssignment, pushToast],
  );

  const shiftWeek = (days: number) => {
    const base = startISO ? new Date(`${startISO}T00:00:00.000Z`) : mondayOf(new Date());
    setStartISO(isoDate(addDays(base, days)));
  };

  const detailsAssignment = dialog?.type === "details" ? dialog.assignment : null;
  const editAssignment = dialog?.type === "edit" ? dialog.assignment : null;

  return (
    <main className="shell">
      <header className="topbar">
        <div>
          <h1>Student Assignment Tracker</h1>
          {week && (
            <p className="range">
              Week of {formatShort(week.start)} – {formatShort(week.end)}
            </p>
          )}
        </div>
        <div className="weeknav">
          <button className="btn" onClick={() => shiftWeek(-7)} aria-label="Previous week">
            ‹ Prev
          </button>
          <button className="btn" onClick={() => { setStartISO(null); setRefreshTick((t) => t + 1); }}>
            This week
          </button>
          <button className="btn" onClick={() => shiftWeek(7)} aria-label="Next week">
            Next ›
          </button>
          <button className="btn primary" onClick={openAdd}>
            + Add assignment
          </button>
        </div>
      </header>

      {banner && (
        <div role="alert" className="banner error">
          <span>{banner}</span>
          <button className="btn" onClick={() => load(startISO)}>
            Retry
          </button>
        </div>
      )}
      {!week && !banner && <p className="loading">Loading week…</p>}

      {week && (
        <div className="layout">
          <WeekGrid week={week} onToggleTask={toggleTask} onOpenAssignment={(id) => {
            const a = week.assignments.find((x) => x.id === id);
            if (a) setDialog({ type: "details", assignment: a });
          }} />
          <AssignmentsPanel
            week={week}
            onOpen={(a) => setDialog({ type: "details", assignment: a })}
            onEdit={(a) => setDialog({ type: "edit", assignment: a })}
            onDelete={deleteAssignment}
            onAdd={openAdd}
          />
        </div>
      )}

      {dialog?.type === "add" && (
        <AddAssignmentDialog
          courses={courses}
          onClose={() => setDialog(null)}
          onCreate={createAssignment}
        />
      )}
      {editAssignment && (
        <EditAssignmentDialog
          assignment={editAssignment}
          onClose={() => setDialog(null)}
          onSave={updateAssignment}
        />
      )}
      {detailsAssignment && (
        <DetailsDialog
          assignment={detailsAssignment}
          onClose={() => setDialog(null)}
          onToggleTask={toggleTask}
          onDeleteTask={deleteTask}
        />
      )}

      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>
            {t.kind === "success" ? "✓ " : "⚠ "}
            {t.text}
          </div>
        ))}
      </div>
    </main>
  );
}
