import { requireRole } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

import StaffNav from "@/app/components/StaffNav";
import AllocationForm from "@/app/components/AllocationForm";
import { checkoutStudent, transferStudent } from "@/app/actions/allocations";

const statusStyle: Record<string, string> = {
  ACTIVE: "bg-green-50 text-green-700",
  ENDED: "bg-gray-100 text-gray-600",
};

function Stat({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div
      className={`rounded-xl border border-gray-200 border-l-4 ${color} bg-white p-4 shadow-sm`}
    >
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="mt-1 text-xs font-medium text-gray-500">{label}</p>
    </div>
  );
}

export default async function AllocationsPage({
  searchParams,
}: {
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
}) {
  const user = await requireRole("ADMIN", "WARDEN");

  const params = await searchParams;

  const [
    students,
    availableBeds,
    activeAllocations,
    history,
    totalBeds,
    occupiedBeds,
    maintenanceBeds,
  ] = await Promise.all([
    prisma.student.findMany({
      where: {
        user: {
          isActive: true,
        },
        allocations: {
          none: {
            status: "ACTIVE",
          },
        },
      },
      include: {
        user: {
          select: {
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        user: {
          name: "asc",
        },
      },
    }),

    prisma.bed.findMany({
      where: {
        status: "AVAILABLE",
        room: {
          isActive: true,
        },
      },
      select: {
        id: true,
        label: true,
        room: {
          select: {
            roomNumber: true,
            building: {
              select: {
                name: true,
              },
            },
          },
        },
      },
      orderBy: [
        {
          room: {
            roomNumber: "asc",
          },
        },
        {
          label: "asc",
        },
      ],
    }),

    prisma.allocation.findMany({
      where: {
        status: "ACTIVE",
      },
      include: {
        student: {
          include: {
            user: {
              select: {
                name: true,
                email: true,
              },
            },
          },
        },
        bed: {
          include: {
            room: {
              include: {
                building: true,
              },
            },
          },
        },
      },
      orderBy: {
        startDate: "desc",
      },
    }),

    prisma.allocation.findMany({
      take: 30,
      orderBy: {
        createdAt: "desc",
      },
      include: {
        student: {
          include: {
            user: {
              select: {
                name: true,
                email: true,
              },
            },
          },
        },
        bed: {
          include: {
            room: {
              include: {
                building: true,
              },
            },
          },
        },
      },
    }),

    prisma.bed.count(),

    prisma.bed.count({
      where: {
        status: "OCCUPIED",
      },
    }),

    prisma.bed.count({
      where: {
        status: "MAINTENANCE",
      },
    }),
  ]);

  const availableBedCount = await prisma.bed.count({
    where: {
      status: "AVAILABLE",
    },
  });

  return (
    <>
      <StaffNav user={user} />

      <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">
              Room & Bed Allocation
            </h1>

            <p className="mt-1 text-sm text-gray-500">
              Manage student room assignments, transfers, and checkouts.
            </p>
          </div>

          <div className="rounded-lg bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-700">
            {activeAllocations.length} Active Allocations
          </div>
        </div>

        {params.error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {params.error}
          </div>
        )}

        {params.success && (
          <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
            {params.success}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat
            label="Total Beds"
            value={totalBeds}
            color="border-l-indigo-500"
          />

          <Stat
            label="Available"
            value={availableBedCount}
            color="border-l-green-500"
          />

          <Stat
            label="Occupied"
            value={occupiedBeds}
            color="border-l-red-500"
          />

          <Stat
            label="Maintenance"
            value={maintenanceBeds}
            color="border-l-amber-500"
          />
        </div>

        <AllocationForm students={students} beds={availableBeds} />

        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-100 px-4 py-4 sm:px-5">
            <h2 className="font-semibold text-gray-900">Active Allocations</h2>

            <p className="mt-1 text-xs text-gray-500">
              Students currently assigned to hostel beds.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-sm">
              <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Student Code</th>
                  <th className="px-4 py-3">Building</th>
                  <th className="px-4 py-3">Room</th>
                  <th className="px-4 py-3">Bed</th>
                  <th className="px-4 py-3">Allocated Date</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>

              <tbody>
                {activeAllocations.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-12 text-center text-gray-500"
                    >
                      No active allocations found.
                    </td>
                  </tr>
                )}

                {activeAllocations.map((allocation) => (
                  <tr
                    key={allocation.id}
                    className="border-t border-gray-100 hover:bg-gray-50"
                  >
                    <td className="px-4 py-4">
                      <p className="font-semibold text-gray-900">
                        {allocation.student.user.name}
                      </p>

                      <p className="text-xs text-gray-500">
                        {allocation.student.user.email}
                      </p>
                    </td>

                    <td className="px-4 py-4 text-gray-600">
                      {allocation.student.studentCode}
                    </td>

                    <td className="px-4 py-4 text-gray-600">
                      {allocation.bed.room.building.name}
                    </td>

                    <td className="px-4 py-4 text-gray-600">
                      {allocation.bed.room.roomNumber}
                    </td>

                    <td className="px-4 py-4 font-medium text-gray-800">
                      {allocation.bed.label}
                    </td>

                    <td className="px-4 py-4 text-gray-600">
                      {allocation.startDate.toLocaleDateString()}
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex flex-col gap-2">
                        <form action={checkoutStudent}>
                          <input
                            type="hidden"
                            name="allocationId"
                            value={allocation.id}
                          />

                          <button
                            type="submit"
                            className="w-full rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                          >
                            Check Out
                          </button>
                        </form>

                        {availableBeds.length > 0 && (
                          <form action={transferStudent} className="flex gap-1">
                            <input
                              type="hidden"
                              name="allocationId"
                              value={allocation.id}
                            />

                            <select
                              name="targetBedId"
                              required
                              defaultValue=""
                              className="min-w-0 flex-1 rounded-md border border-gray-200 px-2 py-1.5 text-xs"
                            >
                              <option value="" disabled>
                                Transfer to
                              </option>

                              {availableBeds
                                .filter((bed) => bed.id !== allocation.bedId)
                                .map((bed) => (
                                  <option key={bed.id} value={bed.id}>
                                    {bed.room.building.name} /{" "}
                                    {bed.room.roomNumber} / {bed.label}
                                  </option>
                                ))}
                            </select>

                            <button
                              type="submit"
                              className="rounded-md bg-indigo-600 px-2 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                            >
                              Move
                            </button>
                          </form>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-100 px-4 py-4 sm:px-5">
            <h2 className="font-semibold text-gray-900">Allocation History</h2>

            <p className="mt-1 text-xs text-gray-500">
              Recent student allocation records, including transfers and
              checkouts.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-sm">
              <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Building</th>
                  <th className="px-4 py-3">Room / Bed</th>
                  <th className="px-4 py-3">Start Date</th>
                  <th className="px-4 py-3">End Date</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>

              <tbody>
                {history.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-gray-500"
                    >
                      No allocation history available.
                    </td>
                  </tr>
                )}

                {history.map((allocation) => (
                  <tr key={allocation.id} className="border-t border-gray-100">
                    <td className="px-4 py-3 font-medium text-gray-800">
                      {allocation.student.user.name}
                    </td>

                    <td className="px-4 py-3 text-gray-600">
                      {allocation.bed.room.building.name}
                    </td>

                    <td className="px-4 py-3 text-gray-600">
                      {allocation.bed.room.roomNumber} / {allocation.bed.label}
                    </td>

                    <td className="px-4 py-3 text-gray-600">
                      {allocation.startDate.toLocaleDateString()}
                    </td>

                    <td className="px-4 py-3 text-gray-600">
                      {allocation.endDate?.toLocaleDateString() ?? "—"}
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyle[allocation.status]}`}
                      >
                        {allocation.status}
                      </span>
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
