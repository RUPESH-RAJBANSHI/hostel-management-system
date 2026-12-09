import { test, expect, type Page } from "@playwright/test";
import "dotenv/config";
import bcrypt from "bcryptjs";
import { Client } from "pg";

const adminEmail = "admin@hostel.local";
const studentEmail = "e2e.student@hostel.local";
const password = "ChangeMe123!";
const studentId = "e2e-test-student";

async function withDatabase<T>(
  fn: (client: Client) => Promise<T>,
): Promise<T> {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

async function prepareTestAccounts() {
  await withDatabase(async (client) => {
    const adminHash = await bcrypt.hash(password, 10);
    const studentHash = await bcrypt.hash(password, 10);

    await client.query(
      `INSERT INTO "User" ("id","email","passwordHash","name","role","isActive","createdAt","updatedAt")
       VALUES ('e2e-test-admin',$1,$2,'E2E Admin','ADMIN',true,NOW(),NOW())
       ON CONFLICT ("email") DO UPDATE SET "passwordHash"=$2,"isActive"=true,"updatedAt"=NOW()`,
      [adminEmail, adminHash],
    );

    await client.query(
      `INSERT INTO "User" ("id","email","passwordHash","name","role","isActive","createdAt","updatedAt")
       VALUES ($1,$2,$3,'E2E Student','STUDENT',true,NOW(),NOW())
       ON CONFLICT ("email") DO UPDATE SET "passwordHash"=$3,"name"='E2E Student',"isActive"=true,"updatedAt"=NOW()
       RETURNING "id"`,
      [studentId + "-user", studentEmail, studentHash],
    );

    const studentUser = await client.query(
      `SELECT "id" FROM "User" WHERE "email"=$1`,
      [studentEmail],
    );
    const studentUserId = studentUser.rows[0].id as string;

    await client.query(
      `DELETE FROM "Notification" WHERE "userId"=$1`,
      [studentUserId],
    );
    await client.query(
      `DELETE FROM "Notification"
       WHERE "userId"=(SELECT "id" FROM "User" WHERE "email"=$1)`,
      [adminEmail],
    );
    await client.query(
      `DELETE FROM "Payment" WHERE "feeId" IN (SELECT "id" FROM "Fee" WHERE "studentId"=$1)`,
      [studentId],
    );
    await client.query(`DELETE FROM "Fee" WHERE "studentId"=$1`, [studentId]);
    await client.query(`DELETE FROM "Complaint" WHERE "studentId"=$1`, [studentId]);
    await client.query(`DELETE FROM "LeaveRequest" WHERE "studentId"=$1`, [studentId]);

    await client.query(
      `INSERT INTO "Student" ("id","userId","studentCode","phone","guardianName","guardianPhone","createdAt","updatedAt")
       VALUES ($1,$2,'E2E-001','9800000000','E2E Guardian','9800000001',NOW(),NOW())
       ON CONFLICT ("userId") DO UPDATE SET "phone"='9800000000',"guardianName"='E2E Guardian',"guardianPhone"='9800000001',"updatedAt"=NOW()`,
      [studentId, studentUserId],
    );
  });
}

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

async function logout(page: Page) {
  await page.context().clearCookies();
  await page.goto("/login");
  await expect(page).toHaveURL(/\/login$/);
}

test.beforeAll(async () => {
  await prepareTestAccounts();
});

test("complaint updates notify staff and student", async ({ page }) => {
  await login(page, studentEmail);
  await page.goto("/complaints/new");
  await page.getByLabel("Complaint title").fill("E2E water issue");
  await page
    .getByLabel("Describe the issue")
    .fill("The bathroom tap is leaking and needs repair.");
  await page.getByLabel("Priority").selectOption("HIGH");
  await page.getByRole("button", { name: "Submit complaint" }).click();
  await expect(page.getByRole("status")).toContainText("Complaint submitted");

  await logout(page);
  await login(page, adminEmail);
  await page.goto("/notifications");
  await expect(page.getByText("New complaint submitted")).toBeVisible();
  await page.goto("/complaints");

  const complaint = page
    .getByRole("article")
    .filter({ hasText: "E2E water issue" });
  await complaint.getByLabel("Status").selectOption("RESOLVED");
  await complaint
    .getByLabel("Resolution note")
    .fill("The tap has been repaired.");
  await complaint.getByRole("button", { name: "Save update" }).click();
  await expect(page.getByRole("status")).toContainText("Complaint updated");

  await logout(page);
  await login(page, studentEmail);
  await page.goto("/notifications");
  await expect(page.getByText("Complaint resolved")).toBeVisible();
  await expect(page.getByText(/tap has been repaired/i)).toBeVisible();
});

test("leave request approval creates student notification", async ({ page }) => {
  await login(page, studentEmail);
  await page.goto("/leave-requests");
  await page.getByLabel("Departure date").fill("2026-12-20");
  await page.getByLabel("Return date").fill("2026-12-22");
  await page
    .getByLabel("Reason")
    .fill("Family event requiring travel out of the hostel.");
  await page.getByRole("button", { name: "Submit request" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Leave request submitted",
  );

  await logout(page);
  await login(page, adminEmail);
  await page.goto("/notifications");
  await expect(page.getByText("New leave request")).toBeVisible();
  await page.goto("/leave-requests");

  const request = page
    .getByRole("article")
    .filter({ hasText: "Family event requiring travel" });
  await request.getByLabel("Status").selectOption("APPROVED");
  await request.getByRole("button", { name: "Save update" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Leave request updated",
  );

  await logout(page);
  await login(page, studentEmail);
  await page.goto("/notifications");
  await expect(page.getByText("Leave request approved")).toBeVisible();
});

test("fee and payment notifications appear for the student", async ({ page }) => {
  await login(page, adminEmail);
  await page.goto("/fees");
  await page.getByLabel("Student").selectOption("e2e-test-student");
  await page.getByLabel("Fee title").fill("E2E December fee");
  await page.getByLabel("Amount").fill("100");
  await page.getByLabel("Due date").fill("2026-12-31");
  await page.getByRole("button", { name: "Create Fee" }).click();
  await expect(page.getByRole("status")).toContainText("Fee created");

  const feeRow = page.getByRole("row").filter({ hasText: "E2E December fee" });
  await feeRow.getByText("Record payment").click();
  await feeRow.getByLabel("Payment amount").fill("40");
  await feeRow.getByLabel("Payment method").selectOption("CASH");
  await feeRow.getByLabel("Payment reference").fill("E2E-REF");
  await feeRow.getByRole("button", { name: "Save Payment" }).click();
  await expect(page.getByRole("status")).toContainText("Payment recorded");

  await logout(page);
  await login(page, studentEmail);
  await page.goto("/notifications");
  await expect(page.getByText("New hostel fee")).toBeVisible();
  await expect(page.getByText("Payment recorded")).toBeVisible();

  await page.getByRole("button", { name: "Mark all as read" }).click();
  await expect(page.getByText("You are all caught up")).toBeVisible();
});
