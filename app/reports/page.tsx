import StaffNav from "@/app/components/StaffNav";
import { requireRole } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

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

export default async function ReportsPage() {
  const user = await requireRole("ADMIN", "WARDEN");
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const yearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));

  const [
    students,
    buildings,
    fees,
    complaints,
    visitors,
    allocations,
    monthlyPayments,
    yearlyPayments,
  ] = await Promise.all([
    prisma.student.findMany({
      include: { user: { select: { name: true, email: true, isActive: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.building.findMany({
      include: {
        rooms: {
          include: { beds: true },
        },
      },
      orderBy: { name: "asc" },
    }),
    prisma.fee.findMany({
      include: {
        student: { include: { user: { select: { name: true } } } },
        payments: { select: { amount: true } },
      },
      orderBy: { dueDate: "asc" },
    }),
    prisma.complaint.findMany({
      include: {
        student: { include: { user: { select: { name: true } } } },
        room: { include: { building: { select: { name: true } } } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.visitor.findMany({
      include: {
        student: { include: { user: { select: { name: true } } } },
      },
      orderBy: { checkIn: "desc" },
    }),
    prisma.allocation.findMany({
      include: {
        student: { include: { user: { select: { name: true } } } },
        bed: { include: { room: { include: { building: { select: { name: true } } } } } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.payment.aggregate({
      where: { paidAt: { gte: monthStart } },
      _sum: { amount: true },
    }),
    prisma.payment.aggregate({
      where: { paidAt: { gte: yearStart } },
      _sum: { amount: true },
    }),
  ]);

  const allRooms = buildings.flatMap((building) => building.rooms);
  const allBeds = allRooms.flatMap((room) => room.beds);
  const occupiedBeds = allBeds.filter((bed) => bed.status === "OCCUPIED").length;
  const occupancy = allBeds.length ? Math.round((occupiedBeds / allBeds.length) * 100) : 0;

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const feeRows = fees.map((fee) => {
    const amount = Number(fee.amount);
    const paid = fee.payments.reduce((total, payment) => total + Number(payment.amount), 0);
    const balance = Math.max(0, amount - paid);
    const dueDate = new Date(fee.dueDate);
    dueDate.setUTCHours(0, 0, 0, 0);
    return { fee, amount, paid, balance };
  });
  const totalCollected = feeRows.reduce((total, row) => total + row.paid, 0);
  const outstandingAmount = feeRows.reduce((total, row) => total + row.balance, 0);
  const overdueFees = feeRows.filter(({ fee, balance }) => {
    const dueDate = new Date(fee.dueDate);
    dueDate.setUTCHours(0, 0, 0, 0);
    return balance > 0 && dueDate < today;
  }).length;

  const activeComplaints = complaints.filter(
    (complaint) => complaint.status === "OPEN" || complaint.status === "IN_PROGRESS",
  ).length;
  const activeVisitors = visitors.filter((visitor) => !visitor.checkOut).length;
  const activeAllocations = allocations.filter((allocation) => allocation.status === "ACTIVE").length;

  const cards = [
    { label: "Registered students", value: String(students.length) },
    { label: "Bed occupancy", value: `${occupiedBeds}/${allBeds.length} (${occupancy}%)` },
    { label: "Fee collections", value: formatMoney(totalCollected) },
    { label: "Outstanding balance", value: formatMoney(outstandingAmount) },
    { label: "Overdue fees", value: String(overdueFees) },
    { label: "Active complaints", value: String(activeComplaints) },
  ];

  const exportTypes = [
    ["students", "Student report"],
    ["occupancy", "Room occupancy"],
    ["fees", "Fee collection"],
    ["outstanding", "Outstanding payments"],
    ["complaints", "Complaint report"],
    ["payments", "Payment history"],
    ["visitors", "Visitor history"],
  ];

  return (
    <>
      <StaffNav user={user} />
      <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 print:p-0">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">Reports and Analytics</h1>
            <p className="mt-1 text-sm text-gray-500">Operational summaries and CSV exports.</p>
          </div>
        </div>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) => (
            <article key={card.label} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <p className="text-sm text-gray-500">{card.label}</p>
              <p className="mt-2 text-2xl font-bold text-gray-900">{card.value}</p>
            </article>
          ))}
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <article className="rounded-xl border border-gray-200 bg-white p-5">
            <p className="text-sm text-gray-500">This month</p>
            <p className="mt-2 text-xl font-bold text-gray-900">
              {formatMoney(monthlyPayments._sum.amount ?? 0)}
            </p>
          </article>
          <article className="rounded-xl border border-gray-200 bg-white p-5">
            <p className="text-sm text-gray-500">This year</p>
            <p className="mt-2 text-xl font-bold text-gray-900">
              {formatMoney(yearlyPayments._sum.amount ?? 0)}
            </p>
          </article>
          <article className="rounded-xl border border-gray-200 bg-white p-5">
            <p className="text-sm text-gray-500">Active visitors</p>
            <p className="mt-2 text-xl font-bold text-gray-900">{activeVisitors}</p>
          </article>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <article className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
              <h2 className="font-semibold text-gray-900">Room occupancy</h2>
              <a href="/reports/export?type=occupancy" className="text-sm font-medium text-indigo-700 hover:underline">
                Export CSV
              </a>
            </div>
            <div className="divide-y divide-gray-100">
              {buildings.map((building) => {
                const beds = building.rooms.flatMap((room) => room.beds);
                const occupied = beds.filter((bed) => bed.status === "OCCUPIED").length;
                return (
                  <div key={building.id} className="flex items-center justify-between px-5 py-3 text-sm">
                    <span className="font-medium text-gray-800">{building.name}</span>
                    <span className="text-gray-500">{occupied}/{beds.length} occupied</span>
                  </div>
                );
              })}
              {buildings.length === 0 && (
                <p className="px-5 py-8 text-center text-sm text-gray-500">No buildings recorded.</p>
              )}
            </div>
          </article>

          <article className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
              <h2 className="font-semibold text-gray-900">Outstanding fee balances</h2>
              <a href="/reports/export?type=outstanding" className="text-sm font-medium text-indigo-700 hover:underline">
                Export CSV
              </a>
            </div>
            <div className="divide-y divide-gray-100">
              {feeRows.filter(({ balance }) => balance > 0).slice(0, 8).map(({ fee, balance }) => (
                <div key={fee.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <div>
                    <p className="font-medium text-gray-800">{fee.student.user.name}</p>
                    <p className="text-xs text-gray-500">{fee.title}</p>
                  </div>
                  <span className="shrink-0 font-semibold text-red-700">{formatMoney(balance)}</span>
                </div>
              ))}
              {feeRows.every(({ balance }) => balance <= 0) && (
                <p className="px-5 py-8 text-center text-sm text-gray-500">No outstanding balances.</p>
              )}
            </div>
          </article>

          <article className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
              <h2 className="font-semibold text-gray-900">Complaint status</h2>
              <a href="/reports/export?type=complaints" className="text-sm font-medium text-indigo-700 hover:underline">
                Export CSV
              </a>
            </div>
            <div className="divide-y divide-gray-100">
              {(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"] as const).map((status) => (
                <div key={status} className="flex items-center justify-between px-5 py-3 text-sm">
                  <span className="font-medium text-gray-800">{status.replace("_", " ")}</span>
                  <span className="text-gray-500">
                    {complaints.filter((complaint) => complaint.status === status).length}
                  </span>
                </div>
              ))}
            </div>
          </article>

          <article className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
              <h2 className="font-semibold text-gray-900">Recent allocations</h2>
              <span className="text-sm text-gray-500">{activeAllocations} active</span>
            </div>
            <div className="divide-y divide-gray-100">
              {allocations.slice(0, 8).map((allocation) => (
                <div key={allocation.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <div>
                    <p className="font-medium text-gray-800">{allocation.student.user.name}</p>
                    <p className="text-xs text-gray-500">
                      {allocation.bed.room.building.name}, room {allocation.bed.room.roomNumber}, bed {allocation.bed.label}
                    </p>
                  </div>
                  <span className="text-xs text-gray-500">{formatDate(allocation.createdAt)}</span>
                </div>
              ))}
              {allocations.length === 0 && (
                <p className="px-5 py-8 text-center text-sm text-gray-500">No allocations recorded.</p>
              )}
            </div>
          </article>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-gray-900">CSV exports</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {exportTypes.map(([type, label]) => (
              <a
                key={type}
                href={`/reports/export?type=${type}`}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                {label}
              </a>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}
