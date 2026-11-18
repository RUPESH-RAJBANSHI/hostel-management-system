import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import StaffNav from "@/app/components/StaffNav";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function AllocationDetailsPage({ params }: Props) {
  const currentUser = await requireRole("ADMIN", "WARDEN");
  const { id } = await params;

  const allocation = await prisma.allocation.findUnique({
    where: { id },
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
  });

  if (!allocation) {
    notFound();
  }

  const details = [
    ["Student Name", allocation.student.user.name],
    ["Student Code", allocation.student.studentCode],
    ["Student Email", allocation.student.user.email],
    ["Phone", allocation.student.phone],
    ["Building", allocation.bed.room.building.name],
    ["Room", allocation.bed.room.roomNumber],
    ["Bed", allocation.bed.label],
    ["Status", allocation.status],
    ["Start Date", allocation.startDate.toLocaleDateString()],
    [
      "End Date",
      allocation.endDate
        ? allocation.endDate.toLocaleDateString()
        : "Not checked out",
    ],
    ["Notes", allocation.notes || "No notes available"],
  ];

  return (
    <main className="min-h-screen bg-gray-50">
      <StaffNav
        user={{
          name: currentUser.name,
          role: currentUser.role,
        }}
      />

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <Link
            href="/allocations"
            className="text-sm font-medium text-indigo-600 hover:text-indigo-800"
          >
            ← Back to Allocations
          </Link>

          <h1 className="mt-4 text-2xl font-bold text-gray-900">
            Allocation Details
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            View student room and bed allocation information.
          </p>
        </div>

        <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-gray-900">
              Allocation Information
            </h2>

            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                allocation.status === "ACTIVE"
                  ? "bg-green-100 text-green-700"
                  : "bg-gray-100 text-gray-700"
              }`}
            >
              {allocation.status}
            </span>
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            {details.map(([label, value]) => (
              <div key={label} className="border-b border-gray-100 pb-3">
                <p className="text-sm text-gray-500">{label}</p>
                <p className="mt-1 font-medium text-gray-900">{value}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
