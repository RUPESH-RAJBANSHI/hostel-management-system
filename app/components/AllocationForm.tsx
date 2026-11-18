"use client";

import { useActionState } from "react";
import {
  createAllocation,
  type AllocationFormState,
} from "@/app/actions/allocations";

type StudentOption = {
  id: string;
  studentCode: string;
  user: {
    name: string;
    email: string;
  };
};

type BedOption = {
  id: string;
  label: string;
  room: {
    roomNumber: string;
    building: {
      name: string;
    };
  };
};

type Props = {
  students: StudentOption[];
  beds: BedOption[];
};

const initialState: AllocationFormState = undefined;

export default function AllocationForm({ students, beds }: Props) {
  const [state, action, pending] = useActionState(
    createAllocation,
    initialState,
  );

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-gray-900">
          New Bed Allocation
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          Assign a student to an available hostel bed.
        </p>
      </div>

      <form action={action} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="studentId"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              Select Student
            </label>

            <select
              id="studentId"
              name="studentId"
              required
              defaultValue=""
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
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
              htmlFor="bedId"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              Select Available Bed
            </label>

            <select
              id="bedId"
              name="bedId"
              required
              defaultValue=""
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            >
              <option value="" disabled>
                Choose a bed
              </option>

              {beds.map((bed) => (
                <option key={bed.id} value={bed.id}>
                  {bed.room.building.name} - Room {bed.room.roomNumber} - Bed{" "}
                  {bed.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="startDate"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              Allocation Date
            </label>

            <input
              id="startDate"
              name="startDate"
              type="date"
              required
              defaultValue={new Date().toISOString().slice(0, 10)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label
              htmlFor="notes"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              Notes
            </label>

            <input
              id="notes"
              name="notes"
              type="text"
              maxLength={500}
              placeholder="Optional allocation notes"
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        {state?.error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {state.error}
          </div>
        )}

        {state?.success && (
          <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
            {state.success}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={pending || students.length === 0 || beds.length === 0}
            className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? "Allocating..." : "Confirm Allocation"}
          </button>
        </div>

        {students.length === 0 && (
          <p className="text-sm text-amber-600">
            No eligible students available for allocation.
          </p>
        )}

        {beds.length === 0 && (
          <p className="text-sm text-amber-600">
            No available beds. Please check room availability.
          </p>
        )}
      </form>
    </section>
  );
}
