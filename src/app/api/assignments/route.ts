import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { assignmentCreateSchema } from "@/lib/validation";
import { toAssignmentView } from "@/lib/serialize";
import { parseIsoDate } from "@/lib/week";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "request body must be valid JSON" }, { status: 400 });
  }

  const parsed = assignmentCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "invalid request body" },
      { status: 400 },
    );
  }

  const { courseId, title, dueDate, tasks } = parsed.data;
  const due = parseIsoDate(dueDate);
  if (!due) return NextResponse.json({ error: `invalid dueDate: ${dueDate}` }, { status: 400 });

  try {
    const course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course) return NextResponse.json({ error: "course not found" }, { status: 404 });

    const created = await prisma.assignment.create({
      data: {
        courseId,
        title,
        dueDate: due,
        tasks: {
          create: tasks.map((t) => ({
            title: t.title,
            targetDate: parseIsoDate(t.targetDate)!,
            done: t.done,
          })),
        },
      },
      include: { course: true, tasks: { orderBy: [{ targetDate: "asc" }, { title: "asc" }] } },
    });

    return NextResponse.json({ assignment: toAssignmentView(created, created.course) }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { error: "an assignment with this title already exists in this course" },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
