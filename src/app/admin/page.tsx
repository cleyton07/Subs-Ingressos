import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getStaffSession } from "@/lib/auth";
import { AdminPanel } from "@/components/AdminPanel";

async function AdminDashboardContent() {
  const session = await getStaffSession();
  if (!session) {
    redirect("/admin/login");
  }
  if (session.role !== "admin") {
    redirect("/portaria");
  }

  return <AdminPanel staffName={session.name} />;
}

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-black" />}>
      <AdminDashboardContent />
    </Suspense>
  );
}
