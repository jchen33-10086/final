import { PrismaClient } from "@prisma/client";
import { addDays, mondayOf } from "../src/lib/week";

const prisma = new PrismaClient();

async function main() {
  const existing = await prisma.course.count();
  if (existing > 0) {
    console.log(`Seed skipped: database already contains data (${existing} course(s)); user edits are preserved`);
    return;
  }

  const monday = mondayOf(new Date());
  const tue = addDays(monday, 1);
  const wed = addDays(monday, 2);
  const fri = addDays(monday, 4);
  const nextWed = addDays(monday, 9);

  const isba = await prisma.course.upsert({
    where: { name: "ISBA2438" },
    update: {},
    create: { name: "ISBA2438", color: "#2563eb" },
  });
  const mgmt = await prisma.course.upsert({
    where: { name: "MGMT1050" },
    update: {},
    create: { name: "MGMT1050", color: "#d97706" },
  });

  const caseStudy = await prisma.assignment.upsert({
    where: { courseId_title: { courseId: isba.id, title: "Case Study" } },
    update: {},
    create: { courseId: isba.id, title: "Case Study", dueDate: fri },
  });
  const finalProject = await prisma.assignment.upsert({
    where: { courseId_title: { courseId: isba.id, title: "Final Project" } },
    update: {},
    create: { courseId: isba.id, title: "Final Project", dueDate: nextWed },
  });
  const quiz = await prisma.assignment.upsert({
    where: { courseId_title: { courseId: mgmt.id, title: "Quiz 3" } },
    update: {},
    create: { courseId: mgmt.id, title: "Quiz 3", dueDate: wed },
  });

  const tasks = [
    { assignmentId: caseStudy.id, title: "Read ch. 4", targetDate: monday, done: true },
    { assignmentId: caseStudy.id, title: "Draft outline", targetDate: monday, done: true },
    { assignmentId: caseStudy.id, title: "Write intro", targetDate: tue, done: false },
    { assignmentId: caseStudy.id, title: "Review rubric", targetDate: wed, done: false },
    { assignmentId: quiz.id, title: "Review slides", targetDate: monday, done: false },
    { assignmentId: quiz.id, title: "Practice problems", targetDate: tue, done: false },
    { assignmentId: quiz.id, title: "Flashcards", targetDate: wed, done: false },
    { assignmentId: finalProject.id, title: "Pick topic", targetDate: nextWed, done: false },
  ];

  for (const task of tasks) {
    await prisma.task.upsert({
      where: { assignmentId_title: { assignmentId: task.assignmentId, title: task.title } },
      update: {},
      create: task,
    });
  }

  console.log(`Seed complete: 2 courses, 3 assignments, ${tasks.length} tasks (week of ${monday.toISOString().slice(0, 10)})`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
