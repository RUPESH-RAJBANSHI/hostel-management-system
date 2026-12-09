import Link from "next/link";
import StaffNav from "@/app/components/StaffNav";
import {
  markAllNotificationsRead,
  markNotificationRead,
} from "@/app/actions/notifications";
import { requireUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

const typeStyles: Record<string, string> = {
  COMPLAINT: "bg-red-50 text-red-700",
  LEAVE: "bg-amber-50 text-amber-700",
  FEE: "bg-orange-50 text-orange-700",
  PAYMENT: "bg-green-50 text-green-700",
  ALLOCATION: "bg-blue-50 text-blue-700",
  INFO: "bg-indigo-50 text-indigo-700",
};

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const notifications = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: [{ isRead: "asc" }, { createdAt: "desc" }],
    take: 100,
  });
  const unreadCount = notifications.filter((item) => !item.isRead).length;

  return (
    <main className="min-h-screen bg-[#F7F8FC]">
      {user.role !== "STUDENT" && (
        <StaffNav user={{ name: user.name, role: user.role }} />
      )}

      <div className="mx-auto max-w-4xl px-4 py-8">
        {user.role === "STUDENT" ? (
          <Link
            href="/dashboard"
            className="text-sm font-medium text-indigo-600 hover:underline"
          >
            &larr; Back to dashboard
          </Link>
        ) : (
          <Link
            href="/dashboard"
            className="text-sm font-medium text-indigo-600 hover:underline"
          >
            &larr; Back to dashboard
          </Link>
        )}

        <div className="mt-4 mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#17143A]">Notifications</h1>
            <p className="mt-1 text-sm text-gray-500">
              {unreadCount === 0
                ? "You are all caught up."
                : `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`}
            </p>
          </div>

          {unreadCount > 0 && (
            <form action={markAllNotificationsRead}>
              <button className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50">
                Mark all as read
              </button>
            </form>
          )}
        </div>

        {params.error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {params.error}
          </div>
        )}

        {notifications.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
            No notifications yet.
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((notification) => (
              <article
                key={notification.id}
                className={`rounded-xl border p-4 ${
                  notification.isRead
                    ? "border-gray-200 bg-white"
                    : "border-indigo-200 bg-indigo-50/30"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-semibold ${typeStyles[notification.type] ?? typeStyles.INFO}`}
                      >
                        {notification.type}
                      </span>
                      {!notification.isRead && (
                        <span className="h-2 w-2 rounded-full bg-indigo-600" />
                      )}
                    </div>
                    <h2 className="mt-2 font-semibold text-gray-900">
                      {notification.title}
                    </h2>
                    <p className="mt-1 text-sm text-gray-600">
                      {notification.message}
                    </p>
                    <p className="mt-2 text-xs text-gray-400">
                      {notification.createdAt.toLocaleString()}
                    </p>
                  </div>

                  <div className="flex gap-2">
                    {notification.link && (
                      <Link
                        href={notification.link}
                        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                      >
                        View
                      </Link>
                    )}
                    {!notification.isRead && (
                      <form action={markNotificationRead}>
                        <input
                          type="hidden"
                          name="notificationId"
                          value={notification.id}
                        />
                        <button className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700">
                          Mark read
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
