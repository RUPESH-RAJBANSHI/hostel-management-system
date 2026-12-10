import { createFee, recordPayment } from "@/app/actions/fees";
import StaffNav from "@/app/components/StaffNav";
import { requireRole } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

const statusStyles: Record<string, string> = {
  PENDING: "bg-gray-100 text-gray-700",
  PARTIAL: "bg-amber-50 text-amber-700",
  PAID: "bg-green-50 text-green-700",
  OVERDUE: "bg-red-50 text-red-700",
};

function decimalToCents(value: string) {
  const [whole, fraction = ""] = value.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

function centsToDecimal(cents: number) {
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

function formatDate(date: Date) {
  return date.toLocaleDateString("en-CA", { timeZone: "UTC" });
}

export default async function FeesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const user = await requireRole("ADMIN", "WARDEN");
  const params = await searchParams;

  const [students, fees] = await Promise.all([
    prisma.student.findMany({
      where: { user: { isActive: true } },
      select: {
        id: true,
        studentCode: true,
        user: { select: { name: true } },
      },
      orderBy: { user: { name: "asc" } },
    }),
    prisma.fee.findMany({
      include: {
        student: {
          select: {
            studentCode: true,
            user: { select: { name: true } },
          },
        },
        payments: {
          orderBy: { paidAt: "desc" },
          select: {
            id: true,
            amount: true,
            method: true,
            reference: true,
            paidAt: true,
          },
        },
      },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    }),
  ]);

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const feeRows = fees.map((fee) => {
    const amountCents = decimalToCents(fee.amount.toFixed(2));
    const paidCents = fee.payments.reduce(
      (total, payment) => total + decimalToCents(payment.amount.toFixed(2)),
      0,
    );
    const dueDay = new Date(fee.dueDate);
    dueDay.setUTCHours(0, 0, 0, 0);
    const status =
      paidCents >= amountCents
        ? "PAID"
        : dueDay < today
          ? "OVERDUE"
          : paidCents > 0
            ? "PARTIAL"
            : "PENDING";

    return {
      fee,
      amountCents,
      paidCents,
      balanceCents: Math.max(0, amountCents - paidCents),
      status,
    };
  });

  const outstandingCents = feeRows.reduce(
    (total, row) => total + row.balanceCents,
    0,
  );
  const overdueCount = feeRows.filter((row) => row.status === "OVERDUE").length;

  return (
    <>
      <StaffNav user={user} />

      <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Fees and Payments
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Issue student fees and record payments.
          </p>
        </div>

        {params.error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {params.error}
          </div>
        )}
        {params.success && (
          <div
            role="status"
            className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
          >
            {params.success}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border bg-white p-4 shadow-sm">
            <p className="text-2xl font-bold text-gray-900">{fees.length}</p>
            <p className="mt-1 text-xs font-medium text-gray-500">Total Fees</p>
          </div>
          <div className="rounded-xl border bg-white p-4 shadow-sm">
            <p className="text-2xl font-bold text-gray-900">
              {centsToDecimal(outstandingCents)}
            </p>
            <p className="mt-1 text-xs font-medium text-gray-500">
              Outstanding Balance
            </p>
          </div>
          <div className="rounded-xl border bg-white p-4 shadow-sm">
            <p className="text-2xl font-bold text-gray-900">{overdueCount}</p>
            <p className="mt-1 text-xs font-medium text-gray-500">
              Overdue Fees
            </p>
          </div>
        </div>

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">Issue a Fee</h2>
          <form action={createFee} className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="studentId"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                Student
              </label>
              <select
                id="studentId"
                name="studentId"
                required
                defaultValue=""
                disabled={students.length === 0}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"
              >
                <option value="" disabled>
                  Choose a student
                </option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.user.name} ({student.studentCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="title"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                Fee title
              </label>
              <input
                id="title"
                name="title"
                required
                maxLength={100}
                placeholder="e.g. Monthly accommodation"
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="amount"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                Amount
              </label>
              <input
                id="amount"
                name="amount"
                type="number"
                min="0.01"
                step="0.01"
                required
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="dueDate"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                Due date
              </label>
              <input
                id="dueDate"
                name="dueDate"
                type="date"
                required
                defaultValue={new Date().toISOString().slice(0, 10)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={students.length === 0}
                className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Create Fee
              </button>
              {students.length === 0 && (
                <p className="mt-2 text-sm text-amber-700">
                  Register an active student before issuing a fee.
                </p>
              )}
            </div>
          </form>
        </section>

        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-100 px-4 py-4 sm:px-5">
            <h2 className="font-semibold text-gray-900">Fee Register</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Fee</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Paid</th>
                  <th className="px-4 py-3">Balance</th>
                  <th className="px-4 py-3">Due</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Payment</th>
                </tr>
              </thead>
              <tbody>
                {feeRows.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                      No fees have been created yet.
                    </td>
                  </tr>
                )}
                {feeRows.map(({ fee, amountCents, paidCents, balanceCents, status }) => (
                  <tr key={fee.id} className="border-t border-gray-100 align-top">
                    <td className="px-4 py-4">
                      <p className="font-medium text-gray-900">
                        {fee.student.user.name}
                      </p>
                      <p className="text-xs text-gray-500">
                        {fee.student.studentCode}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-gray-700">{fee.title}</td>
                    <td className="px-4 py-4">{centsToDecimal(amountCents)}</td>
                    <td className="px-4 py-4">{centsToDecimal(paidCents)}</td>
                    <td className="px-4 py-4 font-medium">
                      {centsToDecimal(balanceCents)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4">
                      {formatDate(fee.dueDate)}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[status]}`}
                      >
                        {status}
                      </span>
                      {fee.payments.length > 0 && (
                        <details className="mt-2">
                          <summary className="cursor-pointer text-xs text-indigo-700">
                            Payment history ({fee.payments.length})
                          </summary>
                          <ul className="mt-2 space-y-1 text-xs text-gray-600">
                            {fee.payments.map((payment) => (
                              <li key={payment.id}>
                                {centsToDecimal(
                                  decimalToCents(payment.amount.toFixed(2)),
                                )}{" "}
                                · {payment.method} ·{" "}
                                {payment.paidAt.toLocaleDateString()}
                                {payment.reference
                                  ? ` · Ref: ${payment.reference}`
                                  : ""}
                                {" "}
                                <a
                                  href={`/payments/${payment.id}/receipt`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-medium text-indigo-700 underline"
                                >
                                  Receipt
                                </a>
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </td>
                    <td className="min-w-52 px-4 py-4">
                      {balanceCents > 0 ? (
                        <details>
                          <summary className="cursor-pointer font-medium text-indigo-700">
                            Record payment
                          </summary>
                          <form action={recordPayment} className="mt-3 space-y-2">
                            <input type="hidden" name="feeId" value={fee.id} />
                            <label
                              htmlFor={`payment-amount-${fee.id}`}
                              className="sr-only"
                            >
                              Payment amount
                            </label>
                            <input
                              id={`payment-amount-${fee.id}`}
                              name="amount"
                              type="number"
                              min="0.01"
                              max={centsToDecimal(balanceCents)}
                              step="0.01"
                              required
                              defaultValue={centsToDecimal(balanceCents)}
                              className="w-full rounded border border-gray-300 px-2 py-1.5"
                            />
                            <label
                              htmlFor={`payment-method-${fee.id}`}
                              className="sr-only"
                            >
                              Payment method
                            </label>
                            <select
                              id={`payment-method-${fee.id}`}
                              name="method"
                              required
                              defaultValue="CASH"
                              className="w-full rounded border border-gray-300 bg-white px-2 py-1.5"
                            >
                              <option value="CASH">Cash</option>
                              <option value="BANK_TRANSFER">Bank transfer</option>
                              <option value="CARD">Card</option>
                              <option value="ONLINE">Online</option>
                            </select>
                            <label
                              htmlFor={`payment-reference-${fee.id}`}
                              className="sr-only"
                            >
                              Payment reference (optional)
                            </label>
                            <input
                              id={`payment-reference-${fee.id}`}
                              name="reference"
                              maxLength={100}
                              placeholder="Reference (optional)"
                              className="w-full rounded border border-gray-300 px-2 py-1.5"
                            />
                            <button
                              type="submit"
                              className="rounded bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                            >
                              Save Payment
                            </button>
                          </form>
                        </details>
                      ) : (
                        <span className="text-green-700">Paid in full</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </>
  );
}