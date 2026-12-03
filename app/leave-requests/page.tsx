import { submitLeaveRequest, updateLeaveRequest } from "@/app/actions/leave-requests";
import StaffNav from "@/app/components/StaffNav";
import { requireUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import Link from "next/link";

const statusStyles: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-700",
  APPROVED: "bg-green-50 text-green-700",
  REJECTED: "bg-red-50 text-red-700",
};

function formatDate(date: Date) {
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default async function LeaveRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;

  if (user.role === "STUDENT") {
    const student = await prisma.student.findUnique({
      where: { userId: user.id },
      include: {
        leaveRequests: {
          orderBy: [{ status: "asc" }, { createdAt: "desc" }],
        },
      },
    });

    return (
      <main className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
        <div>
          <Link
            href="/dashboard"
            className="text-sm font-medium text-indigo-600 hover:underline"
          >
            Back to dashboard
          </Link>
          <h1 className="mt-3 text-2xl font-bold text-gray-900">
            Leave Requests
          </h1>
        </div>

        {params.error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {params.error}
          </div>
        )}
        {params.success && (
          <div role="status" className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
            {params.success}
          </div>
        )}

        {!student ? (
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            Your student profile could not be found.
          </p>
        ) : (
          <>
            <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <h2 className="font-semibold text-gray-900">Submit a leave request</h2>
              <form action={submitLeaveRequest} className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="fromDate" className="mb-1.5 block text-sm font-medium text-gray-700">
                    Departure date
                  </label>
                  <input id="fromDate" name="fromDate" type="date" required className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm" />
                </div>
                <div>
                  <label htmlFor="toDate" className="mb-1.5 block text-sm font-medium text-gray-700">
                    Return date
                  </label>
                  <input id="toDate" name="toDate" type="date" required className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="reason" className="mb-1.5 block text-sm font-medium text-gray-700">
                    Reason
                  </label>
                  <textarea id="reason" name="reason" required minLength={10} maxLength={1000} rows={4} className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <button type="submit" className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
                    Submit request
                  </button>
                </div>
              </form>
            </section>

            <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <h2 className="font-semibold text-gray-900">My requests</h2>
              {student.leaveRequests.length === 0 ? (
                <p className="mt-3 text-sm text-gray-500">You have not submitted any leave requests.</p>
              ) : (
                <div className="mt-4 space-y-3">
                  {student.leaveRequests.map((request) => (
                    <article key={request.id} className="rounded-lg border border-gray-100 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-medium text-gray-800">{request.reason}</p>
                          <p className="mt-1 text-xs text-gray-500">
                            {formatDate(request.fromDate)} – {formatDate(request.toDate)}
                          </p>
                        </div>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[request.status] ?? "bg-gray-100 text-gray-700"}`}>
                          {request.status}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    );
  }

  const leaveRequests = await prisma.leaveRequest.findMany({
    include: {
      student: {
        select: {
          studentCode: true,
          user: { select: { name: true, email: true } },
        },
      },
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });
  const pendingCount = leaveRequests.filter((request) => request.status === "PENDING").length;

  return (
    <>
      <StaffNav user={user} />
      <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">Leave Requests</h1>
            <p className="mt-1 text-sm text-gray-500">Review and update student leave requests.</p>
          </div>
          <p className="rounded-lg bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-700">
            {pendingCount} Pending
          </p>
        </div>

        {params.error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{params.error}</div>}
        {params.success && <div role="status" className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">{params.success}</div>}

        {leaveRequests.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">No leave requests have been submitted.</div>
        ) : (
          <div className="space-y-4">
            {leaveRequests.map((request) => (
              <article key={request.id} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold text-gray-900">{request.student.user.name}</h2>
                    <p className="mt-1 text-sm text-gray-600">{request.reason}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[request.status] ?? "bg-gray-100 text-gray-700"}`}>
                    {request.status}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-500">
                  <span>{request.student.studentCode}</span>
                  <span>{request.student.user.email}</span>
                  <span>{formatDate(request.fromDate)} – {formatDate(request.toDate)}</span>
                  <span>Submitted: {formatDate(request.createdAt)}</span>
                </div>
                <form action={updateLeaveRequest} className="mt-5 flex flex-wrap items-end gap-3 border-t border-gray-100 pt-4">
                  <input type="hidden" name="leaveRequestId" value={request.id} />
                  <div>
                    <label htmlFor={`status-${request.id}`} className="mb-1 block text-xs font-medium text-gray-600">Status</label>
                    <select id={`status-${request.id}`} name="status" defaultValue={request.status} className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm">
                      <option value="PENDING">Pending</option>
                      <option value="APPROVED">Approved</option>
                      <option value="REJECTED">Rejected</option>
                    </select>
                  </div>
                  <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
                    Save update
                  </button>
                </form>
              </article>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
