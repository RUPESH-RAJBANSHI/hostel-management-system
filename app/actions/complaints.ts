"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/dal";
import { notifyStaff, notifyUsers } from "@/lib/notifications";

const complaintSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(100),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters")
    .max(2000),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]),
});

const updateComplaintSchema = z.object({
  complaintId: z.string().min(1, "Complaint ID is required"),
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]),
  resolution: z.string().trim().max(1000).optional(),
});

function redirectWithError(path: string, message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

export async function submitComplaint(formData: FormData) {
  const user = await requireRole("STUDENT");
  const parsed = complaintSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    priority: formData.get("priority"),
  });

  if (!parsed.success) {
    redirectWithError("/complaints/new", parsed.error.issues[0].message);
  }

  const student = await prisma.student.findUnique({
    where: { userId: user.id },
    select: { id: true, userId: true },
  });

  if (!student) {
    redirectWithError("/complaints/new", "Student profile not found.");
  }

  try {
    await prisma.complaint.create({
      data: {
        studentId: student.id,
        title: parsed.data.title,
        description: parsed.data.description,
        priority: parsed.data.priority,
      },
    });
    await notifyStaff({
      title: "New complaint submitted",
      message: `${user.name} submitted: ${parsed.data.title}`,
      link: "/complaints",
      type: "COMPLAINT",
    });
  } catch (error) {
    console.error("Complaint submission failed:", error);
    redirectWithError(
      "/complaints/new",
      "Unable to submit your complaint. Please try again.",
    );
  }

  revalidatePath("/dashboard");
  revalidatePath("/complaints");
  redirect("/complaints/new?success=Complaint%20submitted");
}

export async function updateComplaint(formData: FormData) {
  await requireRole("ADMIN", "WARDEN");

  const parsed = updateComplaintSchema.safeParse({
    complaintId: formData.get("complaintId"),
    status: formData.get("status"),
    resolution: String(formData.get("resolution") ?? "").trim() || undefined,
  });

  if (!parsed.success) {
    redirectWithError("/complaints", parsed.error.issues[0].message);
  }

  const isResolved =
    parsed.data.status === "RESOLVED" || parsed.data.status === "CLOSED";

  if (isResolved && !parsed.data.resolution) {
    redirectWithError(
      "/complaints",
      "Add a resolution before resolving or closing a complaint.",
    );
  }

  const complaint = await prisma.complaint.findUnique({
    where: { id: parsed.data.complaintId },
    select: {
      id: true,
      title: true,
      resolvedAt: true,
      student: { select: { userId: true } },
    },
  });

  if (!complaint) {
    redirectWithError("/complaints", "Complaint not found.");
  }

  try {
    await prisma.complaint.update({
      where: { id: complaint.id },
      data: {
        status: parsed.data.status,
        resolution: parsed.data.resolution ?? null,
        resolvedAt: isResolved ? (complaint.resolvedAt ?? new Date()) : null,
      },
    });
    await notifyUsers([complaint.student.userId], {
      title: `Complaint ${parsed.data.status.toLowerCase().replace("_", " ")}`,
      message: `${complaint.title}${parsed.data.resolution ? ` — ${parsed.data.resolution}` : ""}`,
      link: "/dashboard",
      type: "COMPLAINT",
    });
  } catch (error) {
    console.error("Complaint update failed:", error);
    redirectWithError("/complaints", "Unable to update the complaint.");
  }

  revalidatePath("/complaints");
  revalidatePath("/dashboard");
  redirect("/complaints?success=Complaint%20updated");
}