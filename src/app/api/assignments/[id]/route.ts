import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { assignmentUpdateSchema } from "@/lib/validation";
import { toAssignmentView } from "@/lib/serialize";
import { parseIsoDate } from "@/lib/week";

export const dynamic = "force-dynamic";

const includeFull = { course: true, tasks: { orderBy: [{ targetDate: "asc" }, { title: "asc" }] } } satisfies Prisma.AssignmentInclude;

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "request body must be valid JSON" }, { status: 400 });
  }

  const parsed = assignmentUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "invalid request body" },
      { status: 400 },
    );
  }

  const data: { title?: string; dueDate?: Date } = {};
  if (parsed.data.title !== undefined) data.title = parsed.data.title;
  if (parsed.data.dueDate !== undefined) {
    const due = parseIsoDate(parsed.data.dueDate);
    if (!due) return NextResponse.json({ error: `invalid dueDate: ${parsed.data.dueDate}` }, { status: 400 });
    data.dueDate = due;
  }

  try {
    const updated = await prisma.assignment.update({
      where: { id },
      data,
      include: includeFull,
    });
    return NextResponse.json({ assignment: toAssignmentView(updated, updated.course) });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return NextResponse.json({ error: "assignment not found" }, { status: 404 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { error: "an assignment with this title already exists in this course" },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    await prisma.assignment.delete({ where: { id } });
    return NextResponse.json({ ok: true, id });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return NextResponse.json({ error: "assignment not found" }, { status: 404 });
    }
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
