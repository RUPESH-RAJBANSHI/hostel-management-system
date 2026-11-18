"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/dal";

export type AllocationFormState =
  | {
      error?: string;
      success?: string;
    }
  | undefined;

const allocationSchema = z.object({
  studentId: z.string().min(1, "Please select a student"),
  bedId: z.string().min(1, "Please select a bed"),
  startDate: z.string().min(1, "Please select an allocation date"),
  notes: z.string().trim().max(500).optional(),
});

function refresh() {
  revalidatePath("/allocations");
  revalidatePath("/rooms");
  revalidatePath("/dashboard");
}

function parseDate(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid date");
  }

  return date;
}

export async function createAllocation(
  _prev: AllocationFormState,
  formData: FormData,
): Promise<AllocationFormState> {
  const user = await requireRole("ADMIN", "WARDEN");

  const parsed = allocationSchema.safeParse({
    studentId: formData.get("studentId"),
    bedId: formData.get("bedId"),
    startDate: formData.get("startDate"),
    notes: formData.get("notes") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  try {
    const data = parsed.data;
    const startDate = parseDate(data.startDate);

    await prisma.$transaction(
      async (tx) => {
        const student = await tx.student.findUnique({
          where: { id: data.studentId },
          include: {
            user: true,
            allocations: {
              where: { status: "ACTIVE" },
              select: { id: true },
            },
          },
        });

        if (!student || !student.user.isActive) {
          throw new Error("Student not found or inactive");
        }

        if (student.allocations.length > 0) {
          throw new Error("This student already has an active allocation");
        }

        const bed = await tx.bed.findFirst({
          where: {
            id: data.bedId,
            status: "AVAILABLE",
            room: {
              isActive: true,
            },
          },
          include: {
            room: true,
          },
        });

        if (!bed) {
          throw new Error("Selected bed is no longer available");
        }

        const claimed = await tx.bed.updateMany({
          where: {
            id: data.bedId,
            status: "AVAILABLE",
          },
          data: {
            status: "OCCUPIED",
          },
        });

        if (claimed.count !== 1) {
          throw new Error("This bed has already been assigned");
        }

        await tx.allocation.create({
          data: {
            studentId: data.studentId,
            bedId: data.bedId,
            startDate,
            notes: data.notes || null,
            allocatedById: user.id,
            status: "ACTIVE",
          },
        });
      },
      {
        isolationLevel: "Serializable",
      },
    );

    refresh();

    return { success: "Student allocated successfully" };
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : "Unable to create allocation",
    };
  }
}

export async function checkoutStudent(formData: FormData) {
  await requireRole("ADMIN", "WARDEN");

  const allocationId = String(formData.get("allocationId") ?? "");
  const checkoutDateValue = String(formData.get("checkoutDate") ?? "");

  if (!allocationId) {
    redirect("/allocations?error=Invalid allocation");
  }

  try {
    await prisma.$transaction(
      async (tx) => {
        const allocation = await tx.allocation.findFirst({
          where: {
            id: allocationId,
            status: "ACTIVE",
          },
        });

        if (!allocation) {
          throw new Error("Active allocation not found");
        }

        const checkoutDate = checkoutDateValue
          ? parseDate(checkoutDateValue)
          : new Date();

        if (checkoutDate < allocation.startDate) {
          throw new Error("Checkout date cannot be before allocation date");
        }

        const ended = await tx.allocation.updateMany({
          where: {
            id: allocationId,
            status: "ACTIVE",
          },
          data: {
            status: "ENDED",
            endDate: checkoutDate,
          },
        });

        if (ended.count !== 1) {
          throw new Error("Allocation has already ended");
        }

        await tx.bed.updateMany({
          where: {
            id: allocation.bedId,
            status: "OCCUPIED",
          },
          data: {
            status: "AVAILABLE",
          },
        });

        await tx.student.update({
          where: { id: allocation.studentId },
          data: { checkOutDate: checkoutDate },
        });
      },
      {
        isolationLevel: "Serializable",
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Checkout failed";

    redirect(`/allocations?error=${encodeURIComponent(message)}`);
  }

  refresh();
  redirect("/allocations?success=Student checked out successfully");
}

export async function transferStudent(formData: FormData) {
  const user = await requireRole("ADMIN", "WARDEN");

  const allocationId = String(formData.get("allocationId") ?? "");
  const targetBedId = String(formData.get("targetBedId") ?? "");
  const transferDateValue = String(formData.get("transferDate") ?? "");

  if (!allocationId || !targetBedId) {
    redirect("/allocations?error=Invalid transfer details");
  }

  try {
    await prisma.$transaction(
      async (tx) => {
        const allocation = await tx.allocation.findFirst({
          where: {
            id: allocationId,
            status: "ACTIVE",
          },
        });

        if (!allocation) {
          throw new Error("Active allocation not found");
        }

        if (allocation.bedId === targetBedId) {
          throw new Error("Student is already assigned to this bed");
        }

        const transferDate = transferDateValue
          ? parseDate(transferDateValue)
          : new Date();

        if (transferDate < allocation.startDate) {
          throw new Error("Transfer date cannot be before allocation date");
        }

        const targetBed = await tx.bed.findFirst({
          where: {
            id: targetBedId,
            status: "AVAILABLE",
            room: {
              isActive: true,
            },
          },
        });

        if (!targetBed) {
          throw new Error("Selected bed is not available");
        }

        const claimed = await tx.bed.updateMany({
          where: {
            id: targetBedId,
            status: "AVAILABLE",
          },
          data: {
            status: "OCCUPIED",
          },
        });

        if (claimed.count !== 1) {
          throw new Error("Selected bed has already been assigned");
        }

        const ended = await tx.allocation.updateMany({
          where: {
            id: allocationId,
            status: "ACTIVE",
          },
          data: {
            status: "ENDED",
            endDate: transferDate,
            notes: "Ended due to room transfer",
          },
        });

        if (ended.count !== 1) {
          throw new Error("Allocation has already changed");
        }

        await tx.bed.updateMany({
          where: {
            id: allocation.bedId,
            status: "OCCUPIED",
          },
          data: {
            status: "AVAILABLE",
          },
        });

        await tx.allocation.create({
          data: {
            studentId: allocation.studentId,
            bedId: targetBedId,
            startDate: transferDate,
            status: "ACTIVE",
            allocatedById: user.id,
            notes: "Transferred from previous allocation",
          },
        });
      },
      {
        isolationLevel: "Serializable",
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Transfer failed";

    redirect(`/allocations?error=${encodeURIComponent(message)}`);
  }

  refresh();
  redirect("/allocations?success=Student transferred successfully");
}
