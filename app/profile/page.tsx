import Link from "next/link";
import { notFound } from "next/navigation";
import ProfileForm from "@/app/components/ProfileForm";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/dal";

export default async function ProfilePage() {
  const user = await requireRole("STUDENT");
  const student = await prisma.student.findUnique({
    where: { userId: user.id },
  });

  if (!student) notFound();

  const dateOfBirth = student.dateOfBirth
    ? student.dateOfBirth.toISOString().split("T")[0]
    : "";

  return (
    <main className="min-h-screen bg-[#F7F8FC]">
      <div className="mx-auto max-w-4xl px-4 py-8">
        <Link
          href="/dashboard"
          className="text-sm font-medium text-indigo-600 hover:underline"
        >
          &larr; Back to dashboard
        </Link>

        <div className="mt-4 mb-6">
          <h1 className="text-2xl font-bold text-[#17143A]">My Profile</h1>
          <p className="mt-1 text-sm text-gray-500">
            Update your personal and guardian information.
          </p>
        </div>

        <ProfileForm
          profile={{
            name: user.name,
            email: user.email,
            phone: student.phone,
            dateOfBirth,
            gender: student.gender,
            address: student.address,
            institution: student.institution,
            guardianName: student.guardianName,
            guardianPhone: student.guardianPhone,
            guardianRelation: student.guardianRelation,
          }}
        />
      </div>
    </main>
  );
}
