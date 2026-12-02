export type DayTask = {
  id: string;
  title: string;
  done: boolean;
  date: string;
  assignmentId: string;
  assignmentTitle: string;
  courseName: string;
  courseColor: string;
};

export type DayView = {
  date: string;
  label: string;
  dayOfMonth: number;
  tasks: DayTask[];
};

export type AssignmentProgress = { done: number; total: number; pct: number };

export type AssignmentView = {
  id: string;
  title: string;
  dueDate: string;
  courseId: string;
  courseName: string;
  courseColor: string;
  progress: AssignmentProgress;
  tasks: { id: string; title: string; done: boolean; targetDate: string }[];
};

export type WeekView = {
  start: string;
  end: string;
  days: DayView[];
  assignments: AssignmentView[];
};

export type CourseOption = { id: string; name: string; color: string };

export type ApiError = { error: string };
