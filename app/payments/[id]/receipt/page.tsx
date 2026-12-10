import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import PrintButton from "./PrintButton";

function formatDate(date: Date) {
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatMoney(amount: unknown) {
  return `NPR ${Number(amount).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default async function PaymentReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole("ADMIN", "WARDEN");
  const { id } = await params;
  const payment = await prisma.payment.findUnique({
    where: { id },
    include: {
      fee: {
        include: {
          student: {
            include: {
              user: {
                select: { name: true, email: true },
              },
            },
          },
        },
      },
      receivedBy: {
        select: { name: true },
      },
    },
  });

  if (!payment) notFound();

  return (
    <main className="min-h-screen bg-gray-100 p-4 sm:p-8 print:bg-white print:p-0">
      <div className="mx-auto mb-4 max-w-2xl print:hidden">
        <Link href="/fees" className="text-sm font-medium text-indigo-700 hover:underline">
          &larr; Back to fees
        </Link>
      </div>

      <article className="mx-auto max-w-2xl rounded-xl border border-gray-200 bg-white p-6 shadow-sm sm:p-10 print:border-0 print:shadow-none">
        <header className="border-b border-gray-200 pb-6">
          <p className="text-sm font-semibold uppercase tracking-widest text-indigo-700">
            Hostel Manager
          </p>
          <h1 className="mt-2 text-3xl font-bold text-gray-900">Payment Receipt</h1>
          <p className="mt-2 text-sm text-gray-500">
            Receipt no. <span className="font-medium text-gray-700">{payment.id.slice(-10).toUpperCase()}</span>
          </p>
        </header>

        <dl className="mt-6 grid gap-5 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase text-gray-500">Student</dt>
            <dd className="mt-1 font-medium text-gray-900">{payment.fee.student.user.name}</dd>
            <dd className="text-sm text-gray-600">{payment.fee.student.studentCode}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase text-gray-500">Email</dt>
            <dd className="mt-1 text-sm text-gray-700">{payment.fee.student.user.email}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase text-gray-500">Fee</dt>
            <dd className="mt-1 font-medium text-gray-900">{payment.fee.title}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase text-gray-500">Payment date</dt>
            <dd className="mt-1 text-sm text-gray-700">{formatDate(payment.paidAt)}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase text-gray-500">Method</dt>
            <dd className="mt-1 text-sm text-gray-700">{payment.method.replace("_", " ")}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase text-gray-500">Reference</dt>
            <dd className="mt-1 text-sm text-gray-700">{payment.reference ?? "-"}</dd>
          </div>
        </dl>

        <div className="mt-8 flex items-center justify-between rounded-lg bg-indigo-50 px-5 py-4">
          <span className="font-semibold text-gray-700">Amount received</span>
          <strong className="text-2xl text-indigo-800">{formatMoney(payment.amount)}</strong>
        </div>

        <footer className="mt-8 flex items-end justify-between gap-4 border-t border-gray-200 pt-6 text-sm text-gray-500">
          <div>
            Received by
            <p className="mt-1 font-medium text-gray-800">{payment.receivedBy?.name ?? "Hostel staff"}</p>
          </div>
          <PrintButton />
        </footer>
      </article>
    </main>
  );
}
