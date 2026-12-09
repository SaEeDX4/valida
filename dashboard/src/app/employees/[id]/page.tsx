"use client";
import { use, useEffect } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { Card, Restricted } from "@/components/ui";
import EmployeeRecord from "@/components/EmployeeRecord";

export default function EmployeeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { employees, logAudit, user } = useStore();
  const emp = employees.find((e) => e.id === id);

  useEffect(() => {
    if (emp && !(user?.role === "Employee" && user.employeeId !== id))
      logAudit("EMPLOYEE_VIEWED", `Employee record ${emp.id} (${emp.firstName} ${emp.lastName}) viewed.`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Self-service: an employee may open only their own record.
  if (user?.role === "Employee" && user.employeeId !== id) return <Restricted what="This employee record" />;

  if (!emp) {
    return (
      <Card className="p-10 text-center">
        <p className="font-semibold text-[#F4F7FA]">Employee not found</p>
        <Link href="/employees" className="mt-2 inline-block text-sm font-semibold text-[#66B3FF] hover:underline">← Back to employees</Link>
      </Card>
    );
  }

  return (
    <div>
      <Link href="/employees" className="mb-4 inline-block text-[13px] font-semibold text-[#66B3FF] hover:underline">← All employees</Link>
      <Card className="p-5 sm:p-6">
        <EmployeeRecord emp={emp} />
      </Card>
    </div>
  );
}
