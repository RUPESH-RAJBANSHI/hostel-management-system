import { updateComplaint } from "@/app/actions/complaints";
import StaffNav from "@/app/components/StaffNav";
import { requireRole } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

const statusStyles: Record<string, string> = {
  OPEN: "bg-red-50 text-red-700",
  IN_PROGRESS: "bg-amber-50 text-amber-700",
  RESOLVED: "bg-green-50 text-green-700",
  CLOSED: "bg-gray-100 text-gray-700",
};

function formatDate(date: Date) {
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default async function ComplaintsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const user = await requireRole("ADMIN", "WARDEN");
  const params = await searchParams;
  const complaints = await prisma.complaint.findMany({
    include: {
      student: {
        select: {
          studentCode: true,
          user: { select: { name: true, email: true } },
        },
      },
      room: {
        select: {
          roomNumber: true,
          building: { select: { name: true } },
        },
      },
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });

  const openCount = complaints.filter(
    (complaint) =>
      complaint.status === "OPEN" || complaint.status === "IN_PROGRESS",
  ).length;

  return (
    <>
      <StaffNav user={user} />
      <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">
              Complaints
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Review student issues and record their resolution.
            </p>
          </div>
          <p className="rounded-lg bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-700">
            {openCount} Open or in progress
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

        {complaints.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
            No complaints have been submitted.
          </div>
        ) : (
          <div className="space-y-4">
            {complaints.map((complaint) => (
              <article
                key={complaint.id}
                className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold text-gray-900">
                      {complaint.title}
                    </h2>
                    <p className="mt-1 text-sm text-gray-600">
                      {complaint.description}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[complaint.status]}`}
                  >
                    {complaint.status.replace("_", " ")}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-500">
                  <span>
                    {complaint.student.user.name} (
                    {complaint.student.studentCode})
                  </span>
                  <span>{complaint.student.user.email}</span>
                  <span>Priority: {complaint.priority}</span>
                  <span>Submitted: {formatDate(complaint.createdAt)}</span>
                  {complaint.room && (
                    <span>
                      {complaint.room.building.name}, room{" "}
                      {complaint.room.roomNumber}
                    </span>
                  )}
                </div>

                <form
                  action={updateComplaint}
                  className="mt-5 grid gap-3 border-t border-gray-100 pt-4 sm:grid-cols-[200px_1fr_auto]"
                >
                  <input
                    type="hidden"
                    name="complaintId"
                    value={complaint.id}
                  />
                  <div>
                    <label
                      htmlFor={`status-${complaint.id}`}
                      className="mb-1 block text-xs font-medium text-gray-600"
                    >
                      Status
                    </label>
                    <select
                      id={`status-${complaint.id}`}
                      name="status"
                      defaultValue={complaint.status}
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="OPEN">Open</option>
                      <option value="IN_PROGRESS">In progress</option>
                      <option value="RESOLVED">Resolved</option>
                      <option value="CLOSED">Closed</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor={`resolution-${complaint.id}`}
                      className="mb-1 block text-xs font-medium text-gray-600"
                    >
                      Resolution note
                    </label>
                    <input
                      id={`resolution-${complaint.id}`}
                      name="resolution"
                      maxLength={1000}
                      defaultValue={complaint.resolution ?? ""}
                      placeholder="Required when resolving or closing"
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 sm:w-auto"
                    >
                      Save update
                    </button>
                  </div>
                </form>

                {complaint.resolvedAt && (
                  <p className="mt-3 text-xs text-gray-500">
                    Resolved: {formatDate(complaint.resolvedAt)}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
