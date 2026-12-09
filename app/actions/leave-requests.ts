"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/dal";
import { notifyStaff, notifyUsers } from "@/lib/notifications";

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid leave date")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Enter a valid leave date")
  .transform((value) => new Date(`${value}T00:00:00.000Z`));

const submitLeaveSchema = z
  .object({
    fromDate: dateSchema,
    toDate: dateSchema,
    reason: z.string().trim().min(10, "Reason must be at least 10 characters").max(1000),
  })
  .refine((data) => data.toDate >= data.fromDate, {
    message: "The return date cannot be before the departure date.",
  });

const updateLeaveSchema = z.object({
  leaveRequestId: z.string().min(1, "Leave request ID is required"),
  status: z.enum(["APPROVED", "REJECTED", "PENDING"]),
});

function redirectWithError(path: string, message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

export async function submitLeaveRequest(formData: FormData) {
  const user = await requireRole("STUDENT");
  const parsed = submitLeaveSchema.safeParse({
    fromDate: formData.get("fromDate"),
    toDate: formData.get("toDate"),
    reason: formData.get("reason"),
  });

  if (!parsed.success) {
    redirectWithError("/leave-requests", parsed.error.issues[0].message);
  }

  const student = await prisma.student.findUnique({
    where: { userId: user.id },
    select: { id: true, userId: true },
  });

  if (!student) {
    redirectWithError("/leave-requests", "Student profile not found.");
  }

  const overlappingRequest = await prisma.leaveRequest.findFirst({
    where: {
      studentId: student.id,
      status: { in: ["PENDING", "APPROVED"] },
      fromDate: { lte: parsed.data.toDate },
      toDate: { gte: parsed.data.fromDate },
    },
    select: { id: true },
  });

  if (overlappingRequest) {
    redirectWithError(
      "/leave-requests",
      "A pending or approved leave request already overlaps these dates.",
    );
  }

  try {
    await prisma.leaveRequest.create({
      data: {
        studentId: student.id,
        fromDate: parsed.data.fromDate,
        toDate: parsed.data.toDate,
        reason: parsed.data.reason,
        status: "PENDING",
      },
    });
    await notifyStaff({
      title: "New leave request",
      message: `${user.name} submitted a leave request from ${parsed.data.fromDate.toISOString().slice(0, 10)}.`,
      link: "/leave-requests",
      type: "LEAVE",
    });
  } catch (error) {
    console.error("Leave request submission failed:", error);
    redirectWithError("/leave-requests", "Unable to submit your leave request.");
  }

  revalidatePath("/leave-requests");
  revalidatePath("/dashboard");
  redirect("/leave-requests?success=Leave%20request%20submitted");
}

export async function updateLeaveRequest(formData: FormData) {
  await requireRole("ADMIN", "WARDEN");
  const parsed = updateLeaveSchema.safeParse({
    leaveRequestId: formData.get("leaveRequestId"),
    status: formData.get("status"),
  });

  if (!parsed.success) {
    redirectWithError("/leave-requests", parsed.error.issues[0].message);
  }

  const leaveRequest = await prisma.leaveRequest.findUnique({
    where: { id: parsed.data.leaveRequestId },
    select: {
      id: true,
      studentId: true,
      fromDate: true,
      toDate: true,
      status: true,
      student: { select: { userId: true } },
    },
  });

  if (!leaveRequest) {
    redirectWithError("/leave-requests", "Leave request not found.");
  }

  if (parsed.data.status === "APPROVED") {
    const overlappingApproval = await prisma.leaveRequest.findFirst({
      where: {
        id: { not: leaveRequest.id },
        studentId: leaveRequest.studentId,
        status: "APPROVED",
        fromDate: { lte: leaveRequest.toDate },
        toDate: { gte: leaveRequest.fromDate },
      },
      select: { id: true },
    });

    if (overlappingApproval) {
      redirectWithError(
        "/leave-requests",
        "This request overlaps another approved leave request.",
      );
    }
  }

  try {
    await prisma.leaveRequest.update({
      where: { id: leaveRequest.id },
      data: { status: parsed.data.status },
    });
    await notifyUsers([leaveRequest.student.userId], {
      title: `Leave request ${parsed.data.status.toLowerCase()}`,
      message: `Your leave request for ${leaveRequest.fromDate.toISOString().slice(0, 10)} to ${leaveRequest.toDate.toISOString().slice(0, 10)} was ${parsed.data.status.toLowerCase()}.`,
      link: "/dashboard",
      type: "LEAVE",
    });
  } catch (error) {
    console.error("Leave request update failed:", error);
    redirectWithError("/leave-requests", "Unable to update the leave request.");
  }

  revalidatePath("/leave-requests");
  revalidatePath("/dashboard");
  redirect("/leave-requests?success=Leave%20request%20updated");
}
