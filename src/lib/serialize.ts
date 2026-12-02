import type { AssignmentProgress, AssignmentView } from "./types";
import { isoDate } from "./week";

type TaskRow = { id: string; title: string; done: boolean; targetDate: Date };
type AssignmentRow = { id: string; title: string; dueDate: Date; tasks: TaskRow[] };
type CourseRow = { id: string; name: string; color: string };

export function progressOf(tasks: { done: boolean }[]): AssignmentProgress {
  const total = tasks.length;
  const done = tasks.filter((t) => t.done).length;
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}

export function toAssignmentView(assignment: AssignmentRow, course: CourseRow): AssignmentView {
  return {
    id: assignment.id,
    title: assignment.title,
    dueDate: isoDate(assignment.dueDate),
    courseId: course.id,
    courseName: course.name,
    courseColor: course.color,
    progress: progressOf(assignment.tasks),
    tasks: assignment.tasks.map((t) => ({
      id: t.id,
      title: t.title,
      done: t.done,
      targetDate: isoDate(t.targetDate),
    })),
  };
}
