import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { taskUpdateSchema } from "@/lib/validation";
import { toAssignmentView } from "@/lib/serialize";
import type { AssignmentView } from "@/lib/types";

export const dynamic = "force-dynamic";

const fullInclude: Prisma.AssignmentInclude = {
  course: true,
  tasks: { orderBy: [{ targetDate: "asc" }, { title: "asc" }] },
};

async function assignmentViewById(assignmentId: string): Promise<AssignmentView | null> {
  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    include: fullInclude,
  });
  return assignment ? toAssignmentView(assignment, assignment.course) : null;
}

async function assignmentViewByTaskId(taskId: string): Promise<AssignmentView | null> {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: { assignment: { include: fullInclude } },
  });
  return task ? toAssignmentView(task.assignment, task.assignment.course) : null;
}

function isNotFound(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025";
}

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

  const parsed = taskUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "invalid request body" }, { status: 400 });
  }

  try {
    await prisma.task.update({ where: { id }, data: { done: parsed.data.done } });
    const assignment = await assignmentViewByTaskId(id);
    if (!assignment) return NextResponse.json({ error: "task not found" }, { status: 404 });
    return NextResponse.json({ ok: true, id, assignment });
  } catch (error) {
    if (isNotFound(error)) return NextResponse.json({ error: "task not found" }, { status: 404 });
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const task = await prisma.task.findUnique({ where: { id }, select: { assignmentId: true } });
    if (!task) return NextResponse.json({ error: "task not found" }, { status: 404 });
    await prisma.task.delete({ where: { id } });
    const assignment = await assignmentViewById(task.assignmentId);
    return NextResponse.json({ ok: true, id, assignment });
  } catch (error) {
    if (isNotFound(error)) return NextResponse.json({ error: "task not found" }, { status: 404 });
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
