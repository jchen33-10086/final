import type { DayTask, WeekView } from "@/lib/types";

export default function WeekGrid({
  week,
  onToggleTask,
  onOpenAssignment,
}: {
  week: WeekView;
  onToggleTask: (task: DayTask) => void;
  onOpenAssignment: (assignmentId: string) => void;
}) {
  return (
    <section className="days" aria-label="Week grid">
      {week.days.map((day) => (
        <article key={day.date} className="day">
          <h2>
            {day.label} <span className="dom">{day.dayOfMonth}</span>
          </h2>
          {day.tasks.length === 0 ? (
            <p className="empty">No tasks</p>
          ) : (
            <ul>
              {day.tasks.map((task) => (
                <li key={task.id} className={task.done ? "task done" : "task"}>
                  <input
                    type="checkbox"
                    checked={task.done}
                    onChange={() => onToggleTask(task)}
                    aria-label={`Mark ${task.title} ${task.done ? "not done" : "done"}`}
                  />
                  <span className="task-title">{task.title}</span>
                  <button
                    type="button"
                    className="task-meta linklike"
                    onClick={() => onOpenAssignment(task.assignmentId)}
                    title={`Open ${task.assignmentTitle} details`}
                  >
                    <i className="dot" style={{ background: task.courseColor }} />
                    {task.assignmentTitle}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </article>
      ))}
    </section>
  );
}
