import { checkInVisitor, checkOutVisitor } from "@/app/actions/visitors";
import StaffNav from "@/app/components/StaffNav";
import { requireRole } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

function formatDateTime(date: Date) {
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function VisitorsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const user = await requireRole("ADMIN", "WARDEN");
  const params = await searchParams;

  const [students, visitors] = await Promise.all([
    prisma.student.findMany({
      where: { user: { isActive: true } },
      select: {
        id: true,
        studentCode: true,
        user: { select: { name: true } },
      },
      orderBy: { user: { name: "asc" } },
    }),
    prisma.visitor.findMany({
      include: {
        student: {
          select: {
            studentCode: true,
            user: { select: { name: true } },
          },
        },
      },
      orderBy: [{ checkOut: "asc" }, { checkIn: "desc" }],
    }),
  ]);

  const activeVisitors = visitors.filter((visitor) => !visitor.checkOut).length;

  return (
    <>
      <StaffNav user={user} />
      <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">
              Visitors
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Check visitors in and out for hostel students.
            </p>
          </div>
          <p className="rounded-lg bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-700">
            {activeVisitors} Currently inside
          </p>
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

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">Visitor check-in</h2>
          <form action={checkInVisitor} className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="studentId" className="mb-1.5 block text-sm font-medium text-gray-700">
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
                <option value="" disabled>Choose a student</option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.user.name} ({student.studentCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-gray-700">
                Visitor name
              </label>
              <input id="name" name="name" required minLength={2} maxLength={100} className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm" />
            </div>
            <div>
              <label htmlFor="phone" className="mb-1.5 block text-sm font-medium text-gray-700">
                Phone
              </label>
              <input id="phone" name="phone" maxLength={30} className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm" />
            </div>
            <div>
              <label htmlFor="relation" className="mb-1.5 block text-sm font-medium text-gray-700">
                Relationship
              </label>
              <input id="relation" name="relation" maxLength={100} className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="purpose" className="mb-1.5 block text-sm font-medium text-gray-700">
                Purpose
              </label>
              <textarea id="purpose" name="purpose" maxLength={500} rows={3} className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <button type="submit" disabled={students.length === 0} className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">
                Check in visitor
              </button>
            </div>
          </form>
        </section>

        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-100 px-5 py-4">
            <h2 className="font-semibold text-gray-900">Visitor log</h2>
          </div>
          {visitors.length === 0 ? (
            <p className="p-8 text-center text-sm text-gray-500">No visitors have been recorded.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-5 py-3">Visitor</th>
                    <th className="px-5 py-3">Student</th>
                    <th className="px-5 py-3">Purpose</th>
                    <th className="px-5 py-3">Check-in</th>
                    <th className="px-5 py-3">Check-out</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {visitors.map((visitor) => (
                    <tr key={visitor.id} className="hover:bg-gray-50">
                      <td className="px-5 py-4">
                        <p className="font-medium text-gray-900">{visitor.name}</p>
                        <p className="mt-1 text-xs text-gray-500">
                          {[visitor.relation, visitor.phone].filter(Boolean).join(" · ") || "No details"}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-gray-900">{visitor.student.user.name}</p>
                        <p className="mt-1 text-xs text-gray-500">{visitor.student.studentCode}</p>
                      </td>
                      <td className="px-5 py-4 text-gray-600">{visitor.purpose || "-"}</td>
                      <td className="px-5 py-4 text-gray-600">{formatDateTime(visitor.checkIn)}</td>
                      <td className="px-5 py-4">
                        {visitor.checkOut ? (
                          <span className="text-gray-600">{formatDateTime(visitor.checkOut)}</span>
                        ) : (
                          <span className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-medium text-green-700">Inside</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {!visitor.checkOut && (
                          <form action={checkOutVisitor}>
                            <input type="hidden" name="visitorId" value={visitor.id} />
                            <button type="submit" className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50">
                              Check out
                            </button>
                          </form>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </>
  );
}
