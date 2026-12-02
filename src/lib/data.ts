import { prisma } from "./prisma";
import { toAssignmentView } from "./serialize";
import type { WeekView } from "./types";
import { addDays, isoDate, mondayOf, parseIsoDate, weekDays, DAY_LABELS } from "./week";

export async function getWeekView(startIso?: string): Promise<WeekView> {
  let start: Date;
  if (startIso) {
    const parsed = parseIsoDate(startIso);
    if (!parsed) throw new Error(`invalid start date: ${startIso} (expected YYYY-MM-DD)`);
    start = parsed;
  } else {
    start = mondayOf(new Date());
  }

  const courses = await prisma.course.findMany({
    orderBy: { name: "asc" },
    include: {
      assignments: {
        orderBy: { dueDate: "asc" },
        include: {
          tasks: { orderBy: [{ targetDate: "asc" }, { title: "asc" }] },
        },
      },
    },
  });

  const days: WeekView["days"] = weekDays(start).map((d) => ({
    date: isoDate(d),
    label: DAY_LABELS[d.getUTCDay()],
    dayOfMonth: d.getUTCDate(),
    tasks: [],
  }));
  const tasksByDate = new Map(days.map((d) => [d.date, d.tasks]));

  const assignments: WeekView["assignments"] = [];
  for (const course of courses) {
    for (const assignment of course.assignments) {
      const view = toAssignmentView(assignment, course);
      assignments.push(view);
      for (const task of view.tasks) {
        tasksByDate.get(task.targetDate)?.push({
          id: task.id,
          title: task.title,
          done: task.done,
          date: task.targetDate,
          assignmentId: assignment.id,
          assignmentTitle: assignment.title,
          courseName: course.name,
          courseColor: course.color,
        });
      }
    }
  }

  return { start: isoDate(start), end: isoDate(addDays(start, 6)), days, assignments };
}
