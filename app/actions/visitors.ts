"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/dal";

const checkInSchema = z.object({
  studentId: z.string().min(1, "Select a student"),
  name: z.string().trim().min(2, "Visitor name must be at least 2 characters").max(100),
  phone: z.string().trim().max(30).optional(),
  relation: z.string().trim().max(100).optional(),
  purpose: z.string().trim().max(500).optional(),
});

const checkOutSchema = z.object({
  visitorId: z.string().min(1, "Visitor ID is required"),
});

function showError(message: string): never {
  redirect(`/visitors?error=${encodeURIComponent(message)}`);
}

export async function checkInVisitor(formData: FormData) {
  await requireRole("ADMIN", "WARDEN");

  const parsed = checkInSchema.safeParse({
    studentId: formData.get("studentId"),
    name: formData.get("name"),
    phone: String(formData.get("phone") ?? "").trim() || undefined,
    relation: String(formData.get("relation") ?? "").trim() || undefined,
    purpose: String(formData.get("purpose") ?? "").trim() || undefined,
  });

  if (!parsed.success) showError(parsed.error.issues[0].message);

  const student = await prisma.student.findUnique({
    where: { id: parsed.data.studentId },
    select: { id: true },
  });

  if (!student) showError("Student not found.");

  try {
    await prisma.visitor.create({
      data: {
        studentId: student.id,
        name: parsed.data.name,
        phone: parsed.data.phone,
        relation: parsed.data.relation,
        purpose: parsed.data.purpose,
        checkIn: new Date(),
      },
    });
  } catch (error) {
    console.error("Visitor check-in failed:", error);
    showError("Unable to check in the visitor.");
  }

  revalidatePath("/visitors");
  revalidatePath("/dashboard");
  redirect("/visitors?success=Visitor%20checked%20in");
}

export async function checkOutVisitor(formData: FormData) {
  await requireRole("ADMIN", "WARDEN");

  const parsed = checkOutSchema.safeParse({
    visitorId: formData.get("visitorId"),
  });

  if (!parsed.success) showError(parsed.error.issues[0].message);

  const visitor = await prisma.visitor.findUnique({
    where: { id: parsed.data.visitorId },
    select: { id: true, checkOut: true },
  });

  if (!visitor) showError("Visitor record not found.");
  if (visitor.checkOut) showError("Visitor is already checked out.");

  try {
    await prisma.visitor.update({
      where: { id: visitor.id },
      data: { checkOut: new Date() },
    });
  } catch (error) {
    console.error("Visitor check-out failed:", error);
    showError("Unable to check out the visitor.");
  }

  revalidatePath("/visitors");
  revalidatePath("/dashboard");
  redirect("/visitors?success=Visitor%20checked%20out");
}
