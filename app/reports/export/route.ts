import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

function csvEscape(value: unknown) {
  const text = value == null ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function csv(rows: unknown[][]) {
  return "\uFEFF" + rows.map((row) => row.map(csvEscape).join(",")).join("\r\n");
}

export async function GET(request: NextRequest) {
  await requireRole("ADMIN", "WARDEN");
  const type = request.nextUrl.searchParams.get("type") ?? "";
  let rows: unknown[][] = [];
  let filename = "hostel-report.csv";

  if (type === "students") {
    const data = await prisma.student.findMany({
      include: { user: { select: { name: true, email: true, isActive: true } } },
      orderBy: { studentCode: "asc" },
    });
    rows = [["Student Code", "Name", "Email", "Phone", "Guardian", "Active"], ...data.map((item) => [
      item.studentCode, item.user.name, item.user.email, item.phone,
      item.guardianName, item.user.isActive ? "Yes" : "No",
    ])];
  } else if (type === "occupancy") {
    const buildings = await prisma.building.findMany({
      include: { rooms: { include: { beds: true } } },
      orderBy: { name: "asc" },
    });
    rows = [["Building", "Room", "Bed", "Status"], ...buildings.flatMap((building) =>
      building.rooms.flatMap((room) =>
        room.beds.map((bed) => [building.name, room.roomNumber, bed.label, bed.status]),
      ),
    )];
  } else if (type === "fees" || type === "outstanding" || type === "payments") {
    const fees = await prisma.fee.findMany({
      include: {
        student: { include: { user: { select: { name: true } } } },
        payments: { select: { amount: true, method: true, reference: true, paidAt: true } },
      },
      orderBy: { dueDate: "asc" },
    });

    if (type === "payments") {
      rows = [["Student", "Fee", "Amount", "Method", "Reference", "Paid At"], ...fees.flatMap((fee) =>
        fee.payments.map((payment) => [
          fee.student.user.name, fee.title, payment.amount.toFixed(2), payment.method,
          payment.reference ?? "", payment.paidAt.toISOString(),
        ]),
      )];
    } else {
      rows = [["Student", "Student Code", "Fee", "Amount", "Paid", "Balance", "Due Date", "Status"], ...fees
        .map((fee) => {
          const amount = Number(fee.amount);
          const paid = fee.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
          const balance = Math.max(0, amount - paid);
          return [fee, amount, paid, balance] as const;
        })
        .filter(([, , , balance]) => type === "fees" || balance > 0)
        .map(([fee, amount, paid, balance]) => [
          fee.student.user.name,
          fee.student.studentCode,
          fee.title,
          amount.toFixed(2),
          paid.toFixed(2),
          balance.toFixed(2),
          fee.dueDate.toISOString().slice(0, 10),
          balance <= 0 ? "PAID" : "OUTSTANDING",
        ])];
    }
  } else if (type === "complaints") {
    const complaints = await prisma.complaint.findMany({
      include: {
        student: { include: { user: { select: { name: true } } } },
        room: { include: { building: { select: { name: true } } } },
      },
      orderBy: { createdAt: "desc" },
    });
    rows = [["Student", "Title", "Description", "Priority", "Status", "Room", "Submitted", "Resolution"], ...complaints.map((item) => [
      item.student.user.name, item.title, item.description, item.priority, item.status,
      item.room ? `${item.room.building.name} / ${item.room.roomNumber}` : "",
      item.createdAt.toISOString(), item.resolution ?? "",
    ])];
  } else if (type === "visitors") {
    const visitors = await prisma.visitor.findMany({
      include: { student: { include: { user: { select: { name: true } } } } },
      orderBy: { checkIn: "desc" },
    });
    rows = [["Visitor", "Phone", "Relation", "Student", "Purpose", "Check In", "Check Out"], ...visitors.map((item) => [
      item.name, item.phone ?? "", item.relation ?? "", item.student.user.name, item.purpose ?? "",
      item.checkIn.toISOString(), item.checkOut?.toISOString() ?? "",
    ])];
  } else {
    return NextResponse.json({ error: "Unknown report type" }, { status: 400 });
  }

  filename = `hostel-${type}-report.csv`;
  return new NextResponse(csv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
