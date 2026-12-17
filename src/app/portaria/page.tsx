import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getStaffSession } from "@/lib/auth";
import { PortariaScanner } from "@/components/PortariaScanner";

async function PortariaContent() {
  const session = await getStaffSession();
  if (!session) {
    redirect("/admin/login");
  }

  return <PortariaScanner staffName={session.name} staffRole={session.role} />;
}

export default function PortariaPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-black" />}>
      <PortariaContent />
    </Suspense>
  );
}
