"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  updateOwnProfile,
  type StudentFormState,
} from "@/app/actions/students";

type Profile = {
  name: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  gender: string | null;
  address: string | null;
  institution: string | null;
  guardianName: string;
  guardianPhone: string;
  guardianRelation: string | null;
};

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "Saving..." : "Save changes"}
    </button>
  );
}

export default function ProfileForm({ profile }: { profile: Profile }) {
  const [state, formAction] = useActionState<StudentFormState, FormData>(
    updateOwnProfile,
    {},
  );

  const inputClass = (field: string) =>
    `mt-1 w-full rounded-lg border px-3 py-2.5 text-sm text-gray-900 outline-none focus:ring-2 ${
      state.fieldErrors?.[field]
        ? "border-red-500 focus:ring-red-100"
        : "border-gray-300 focus:border-indigo-500 focus:ring-indigo-100"
    }`;

  function field(name: string, label: string, type = "text", required = false) {
    const value =
      state.values?.[name] ??
      String(profile[name as keyof Profile] ?? "");

    return (
      <div>
        <label htmlFor={name} className="text-sm font-medium text-gray-700">
          {label}
          {required && <span className="ml-1 text-red-500">*</span>}
        </label>
        <input
          id={name}
          name={name}
          type={type}
          required={required}
          defaultValue={value}
          className={inputClass(name)}
        />
        {state.fieldErrors?.[name] && (
          <p className="mt-1 text-xs text-red-600">
            {state.fieldErrors[name]}
          </p>
        )}
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-6">
      {state.error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {state.error}
        </div>
      )}
      {state.success && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {state.success}
        </div>
      )}

      <section className="rounded-xl border border-gray-200 bg-white p-6">
        <h2 className="mb-5 text-lg font-semibold text-gray-900">
          Personal Information
        </h2>
        <div className="grid gap-5 sm:grid-cols-2">
          {field("name", "Full Name", "text", true)}
          {field("email", "Email Address", "email", true)}
          {field("phone", "Phone Number", "tel", true)}
          {field("dateOfBirth", "Date of Birth", "date")}

          <div>
            <label htmlFor="gender" className="text-sm font-medium text-gray-700">
              Gender
            </label>
            <select
              id="gender"
              name="gender"
              defaultValue={state.values?.gender ?? profile.gender ?? ""}
              className={inputClass("gender")}
            >
              <option value="">Select Gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>

          {field("institution", "Institution")}

          <div className="sm:col-span-2">
            <label htmlFor="address" className="text-sm font-medium text-gray-700">
              Address
            </label>
            <textarea
              id="address"
              name="address"
              rows={3}
              defaultValue={
                state.values?.address ?? profile.address ?? ""
              }
              className={inputClass("address")}
            />
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-6">
        <h2 className="mb-5 text-lg font-semibold text-gray-900">
          Guardian Information
        </h2>
        <div className="grid gap-5 sm:grid-cols-2">
          {field("guardianName", "Guardian Name", "text", true)}
          {field("guardianPhone", "Guardian Phone", "tel", true)}
          {field("guardianRelation", "Relationship")}
        </div>
      </section>

      <div className="flex justify-end">
        <SubmitButton />
      </div>
    </form>
  );
}
