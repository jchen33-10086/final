import type { AssignmentView, WeekView } from "@/lib/types";
import { formatShort } from "@/lib/week";

export default function AssignmentsPanel({
  week,
  onOpen,
  onEdit,
  onDelete,
  onAdd,
}: {
  week: WeekView;
  onOpen: (a: AssignmentView) => void;
  onEdit: (a: AssignmentView) => void;
  onDelete: (a: AssignmentView) => void;
  onAdd: () => void;
}) {
  return (
    <aside className="assignments" aria-label="Assignments">
      <h2>Assignments</h2>
      {week.assignments.length === 0 ? (
        <p className="empty card">
          No assignments yet.
          <button className="btn" onClick={onAdd}>
            Add the first one
          </button>
        </p>
      ) : (
        week.assignments.map((a) => (
          <article key={a.id} className="card">
            <p className="course">
              <i className="dot" style={{ background: a.courseColor }} />
              {a.courseName}
            </p>
            <h3>
              <button type="button" className="linklike" onClick={() => onOpen(a)} title="View details">
                {a.title}
              </button>
            </h3>
            <p className="due">due {formatShort(a.dueDate)}</p>
            <div
              className="progress"
              role="progressbar"
              aria-valuenow={a.progress.pct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="fill" style={{ width: `${a.progress.pct}%` }} />
            </div>
            <p className="count">
              {a.progress.done}/{a.progress.total} tasks · {a.progress.pct}%
            </p>
            <div className="card-actions">
              <button className="btn small" onClick={() => onOpen(a)}>
                Details
              </button>
              <button className="btn small" onClick={() => onEdit(a)}>
                Edit
              </button>
              <button className="btn small danger" onClick={() => onDelete(a)}>
                Delete
              </button>
            </div>
          </article>
        ))
      )}
    </aside>
  );
}
