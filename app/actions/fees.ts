"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/dal";
import { notifyUsers } from "@/lib/notifications";

const moneySchema = z
  .string()
  .trim()
  .regex(/^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/, "Enter a valid amount")
  .transform((value) => {
    const [whole, fraction = ""] = value.split(".");
    return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  })
  .refine((cents) => cents > 0, "Amount must be greater than zero");

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid due date")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return (
      !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
    );
  }, "Enter a valid due date")
  .transform((value) => new Date(`${value}T00:00:00.000Z`));

const feeSchema = z.object({
  studentId: z.string().min(1, "Select a student"),
  title: z.string().trim().min(1, "Enter a fee title").max(100),
  amount: moneySchema,
  dueDate: dateSchema,
});

const paymentSchema = z.object({
  feeId: z.string().min(1, "Select a fee"),
  amount: moneySchema,
  method: z.enum(["CASH", "BANK_TRANSFER", "CARD", "ONLINE"]),
  reference: z.string().trim().max(100).optional(),
});

function centsToDecimal(cents: number) {
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

function decimalToCents(value: string) {
  const [whole, fraction = ""] = value.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

function getFeeStatus(amountCents: number, paidCents: number, dueDate: Date) {
  if (paidCents >= amountCents) return "PAID";

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const dueDay = new Date(dueDate);
  dueDay.setUTCHours(0, 0, 0, 0);

  if (dueDay < today) return "OVERDUE";
  return paidCents > 0 ? "PARTIAL" : "PENDING";
}

function showError(message: string): never {
  redirect(`/fees?error=${encodeURIComponent(message)}`);
}

export async function createFee(formData: FormData) {
  await requireRole("ADMIN", "WARDEN");

  const parsed = feeSchema.safeParse({
    studentId: formData.get("studentId"),
    title: formData.get("title"),
    amount: formData.get("amount"),
    dueDate: formData.get("dueDate"),
  });

  if (!parsed.success) showError(parsed.error.issues[0].message);

  const student = await prisma.student.findUnique({
    where: { id: parsed.data.studentId },
    select: { id: true, userId: true },
  });

  if (!student) showError("Student not found.");

  try {
    await prisma.fee.create({
      data: {
        studentId: student.id,
        title: parsed.data.title,
        amount: centsToDecimal(parsed.data.amount),
        dueDate: parsed.data.dueDate,
        status: getFeeStatus(parsed.data.amount, 0, parsed.data.dueDate),
      },
    });
    await notifyUsers([student.userId], {
      title: "New hostel fee",
      message: `${parsed.data.title} — ${centsToDecimal(parsed.data.amount)} due ${parsed.data.dueDate.toISOString().slice(0, 10)}.`,
      link: "/dashboard",
      type: "FEE",
    });
  } catch (error) {
    console.error("Fee creation failed:", error);
    showError("Unable to create the fee.");
  }

  revalidatePath("/fees");
  redirect("/fees?success=Fee%20created");
}

export async function recordPayment(formData: FormData) {
  const user = await requireRole("ADMIN", "WARDEN");
  let paymentNotification:
    | { userId: string; title: string; amountCents: number }
    | undefined;

  const parsed = paymentSchema.safeParse({
    feeId: formData.get("feeId"),
    amount: formData.get("amount"),
    method: formData.get("method"),
    reference: String(formData.get("reference") ?? "").trim() || undefined,
  });

  if (!parsed.success) showError(parsed.error.issues[0].message);

  try {
    await prisma.$transaction(
      async (tx) => {
        const fee = await tx.fee.findUnique({
          where: { id: parsed.data.feeId },
          include: {
            payments: { select: { amount: true } },
            student: { select: { userId: true } },
          },
        });

        if (!fee) throw new Error("Fee not found.");

        const amountCents = decimalToCents(fee.amount.toFixed(2));
        const paidCents = fee.payments.reduce(
          (sum, payment) => sum + decimalToCents(payment.amount.toFixed(2)),
          0,
        );
        const paymentCents = parsed.data.amount;

        if (paymentCents > amountCents - paidCents) {
          throw new Error("Payment exceeds the remaining balance.");
        }

        const newPaidCents = paidCents + paymentCents;

        await tx.payment.create({
          data: {
            feeId: fee.id,
            amount: centsToDecimal(paymentCents),
            method: parsed.data.method,
            reference: parsed.data.reference,
            receivedById: user.id,
          },
        });

        await tx.fee.update({
          where: { id: fee.id },
          data: {
            status: getFeeStatus(amountCents, newPaidCents, fee.dueDate),
          },
        });
        paymentNotification = {
          userId: fee.student.userId,
          title: fee.title,
          amountCents: paymentCents,
        };
      },
      { isolationLevel: "Serializable" },
    );
  } catch (error) {
    console.error("Payment recording failed:", error);
    showError(
      error instanceof Error ? error.message : "Unable to record payment.",
    );
  }

  if (paymentNotification) {
    try {
      await notifyUsers([paymentNotification.userId], {
        title: "Payment recorded",
        message: `A payment of NPR ${centsToDecimal(paymentNotification.amountCents)} was recorded for ${paymentNotification.title}.`,
        link: "/dashboard",
        type: "PAYMENT",
      });
    } catch (error) {
      console.error("Payment notification failed:", error);
    }
  }

  revalidatePath("/fees");
  redirect("/fees?success=Payment%20recorded");
}
