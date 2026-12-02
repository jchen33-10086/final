import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { CourseOption } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const courses = await prisma.course.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, color: true },
    });
    const payload: CourseOption[] = courses;
    return NextResponse.json({ courses: payload });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
