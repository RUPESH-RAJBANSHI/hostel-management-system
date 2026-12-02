import Link from "next/link";
import ComplaintForm from "@/app/components/ComplaintForm";
import { requireRole } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

export default async function NewComplaintPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const user = await requireRole("STUDENT");
  const params = await searchParams;
  const student = await prisma.student.findUnique({
    where: { userId: user.id },
    select: { id: true },
  });

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
      <div>
        <Link
          href="/dashboard"
          className="text-sm font-medium text-indigo-600 hover:underline"
        >
          Back to dashboard
        </Link>
        <h1 className="mt-3 text-2xl font-bold text-gray-900">
          Submit a Complaint
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Describe the issue and hostel staff will review it.
        </p>
      </div>

      {!student ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Your student profile could not be found. Please contact hostel staff.
        </p>
      ) : (
        <ComplaintForm error={params.error} success={params.success} />
      )}
    </main>
  );
}
