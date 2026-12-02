"use client";

import { useState } from "react";
import type { AssignmentView, CourseOption } from "@/lib/types";
import { formatShort } from "@/lib/week";

function Overlay({ children, title }: { children: React.ReactNode; title: string }) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={title}>
      <div className="dialog">
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="field-error" role="alert">{message}</p>;
}

export function AddAssignmentDialog({
  courses,
  onClose,
  onCreate,
}: {
  courses: CourseOption[];
  onClose: () => void;
  onCreate: (payload: {
    courseId: string;
    title: string;
    dueDate: string;
    tasks: { title: string; targetDate: string }[];
  }) => Promise<void>;
}) {
  const [courseId, setCourseId] = useState(courses[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [tasks, setTasks] = useState([{ title: "", targetDate: "" }]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const next: Record<string, string> = {};
    if (!courseId) next.courseId = "pick a course";
    if (!title.trim()) next.title = "assignment title is required";
    if (!dueDate) next.dueDate = "due date is required";
    tasks.forEach((t, i) => {
      if (!t.title.trim()) next[`taskTitle${i}`] = "task title is required";
      if (!t.targetDate) next[`taskDate${i}`] = "task date is required";
    });
    setErrors(next);
    setApiError(null);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    try {
      await onCreate({
        courseId,
        title: title.trim(),
        dueDate,
        tasks: tasks.map((t) => ({ title: t.title.trim(), targetDate: t.targetDate })),
      });
    } catch (error) {
      setApiError((error as Error).message);
      setBusy(false);
    }
  }

  return (
    <Overlay title="Add assignment">
      {apiError && <p className="banner error small-banner" role="alert">{apiError}</p>}
      <label>
        Course
        <select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
          <option value="" disabled>
            Select course…
          </option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <FieldError message={errors.courseId} />
      </label>
      <label>
        Assignment title
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Lab Report"
          maxLength={120}
        />
        <FieldError message={errors.title} />
      </label>
      <label>
        Due date
        <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        <FieldError message={errors.dueDate} />
      </label>

      <fieldset>
        <legend>Tasks (each gets its own calendar day)</legend>
        {tasks.map((t, i) => (
          <div className="task-row" key={i}>
            <input
              value={t.title}
              placeholder={`Task ${i + 1} title`}
              onChange={(e) =>
                setTasks(tasks.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))
              }
            />
            <input
              type="date"
              value={t.targetDate}
              onChange={(e) =>
                setTasks(tasks.map((x, j) => (j === i ? { ...x, targetDate: e.target.value } : x)))
              }
            />
            <button
              type="button"
              className="btn small danger"
              onClick={() => setTasks(tasks.filter((_, j) => j !== i))}
              disabled={tasks.length === 1}
              aria-label={`Remove task ${i + 1}`}
            >
              ✕
            </button>
            <FieldError message={errors[`taskTitle${i}`] ?? errors[`taskDate${i}`]} />
          </div>
        ))}
        <button
          type="button"
          className="btn small"
          onClick={() => setTasks([...tasks, { title: "", targetDate: "" }])}
        >
          + Add task
        </button>
      </fieldset>

      <div className="dialog-actions">
        <button className="btn" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button className="btn primary" onClick={submit} disabled={busy}>
          {busy ? "Saving…" : "Create assignment"}
        </button>
      </div>
    </Overlay>
  );
}

export function EditAssignmentDialog({
  assignment,
  onClose,
  onSave,
}: {
  assignment: AssignmentView;
  onClose: () => void;
  onSave: (id: string, payload: { title?: string; dueDate?: string }) => Promise<void>;
}) {
  const [title, setTitle] = useState(assignment.title);
  const [dueDate, setDueDate] = useState(assignment.dueDate);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const next: Record<string, string> = {};
    if (!title.trim()) next.title = "assignment title is required";
    if (!dueDate) next.dueDate = "due date is required";
    setErrors(next);
    setApiError(null);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    try {
      await onSave(assignment.id, { title: title.trim(), dueDate });
    } catch (error) {
      setApiError((error as Error).message);
      setBusy(false);
    }
  }

  return (
    <Overlay title={`Edit “${assignment.title}”`}>
      {apiError && <p className="banner error small-banner" role="alert">{apiError}</p>}
      <label>
        Assignment title
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
        <FieldError message={errors.title} />
      </label>
      <label>
        Due date
        <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        <FieldError message={errors.dueDate} />
      </label>
      <div className="dialog-actions">
        <button className="btn" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button className="btn primary" onClick={submit} disabled={busy}>
          {busy ? "Saving…" : "Save changes"}
        </button>
      </div>
    </Overlay>
  );
}

export function DetailsDialog({
  assignment,
  onClose,
  onToggleTask,
  onDeleteTask,
}: {
  assignment: AssignmentView;
  onClose: () => void;
  onToggleTask: (task: { id: string; title: string; done: boolean; assignmentId: string }) => void;
  onDeleteTask: (task: { id: string; title: string }) => void;
}) {
  return (
    <Overlay title="Assignment details">
      <p className="course">
        <i className="dot" style={{ background: assignment.courseColor }} />
        {assignment.courseName}
      </p>
      <p className="detail-title">{assignment.title}</p>
      <p className="due">
        due {formatShort(assignment.dueDate)} · {assignment.progress.done}/{assignment.progress.total} tasks done (
        {assignment.progress.pct}%)
      </p>
      <div className="progress">
        <div className="fill" style={{ width: `${assignment.progress.pct}%` }} />
      </div>
      {assignment.tasks.length === 0 ? (
        <p className="empty">This assignment has no tasks.</p>
      ) : (
        <ul className="detail-tasks">
          {assignment.tasks.map((t) => (
            <li key={t.id} className={t.done ? "task done" : "task"}>
              <input
                type="checkbox"
                checked={t.done}
                onChange={() => onToggleTask({ ...t, assignmentId: assignment.id })}
                aria-label={`Mark ${t.title} ${t.done ? "not done" : "done"}`}
              />
              <span className="task-title">{t.title}</span>
              <span className="task-meta">{formatShort(t.targetDate)}</span>
              <button
                type="button"
                className="btn small danger"
                onClick={() => onDeleteTask({ id: t.id, title: t.title })}
                aria-label={`Delete task ${t.title}`}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="dialog-actions">
        <button className="btn primary" onClick={onClose}>
          Close
        </button>
      </div>
    </Overlay>
  );
}
