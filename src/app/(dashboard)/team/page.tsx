import prisma from "@/lib/prisma";
import { Download, Search, User, Shield } from "lucide-react";
import AddEmployeeButton from "@/components/AddEmployeeButton";
import ManageLeavesButton from "@/components/ManageLeavesButton";
import Link from "next/link";
import DeleteEmployeeButton from "@/components/DeleteEmployeeButton";
import EditPasswordModal from "@/components/EditPasswordModal";
import { getCurrentUser } from "@/app/actions/authActions";
import { redirect } from "next/navigation";

export default async function UserManagementPage() {
  const user = await getCurrentUser();
  if (!user || (user.role !== "ADMIN" && user.role !== "ROOT")) {
    redirect("/dashboard");
  }

  const users = await prisma.user.findMany({
    include: { permissionTemplate: true },
    orderBy: { name: "asc" }
  });

  const ROLE_LABELS: Record<string, string> = {
    ADMIN: "Root",
    MANAGER: "Manager",
    TELECALLER: "Caller",
    AGENT: "Agent",
  };

  return (
    <div className="h-full flex flex-col bg-[var(--st-paper)] overflow-y-auto p-4 sm:p-6">
      <div className="w-full max-w-[1240px] mx-auto">

        {/* Header */}
        <div className="flex flex-wrap justify-between items-start gap-4 mb-6 border-b border-[var(--st-line)] pb-4">
          <div>
            <h1 className="text-[26px] sm:text-[30px] leading-[1.15] font-bold text-[var(--st-ink)] tracking-[-0.01em]">
              User management
            </h1>
            <p className="text-[15.5px] text-[var(--st-ink-2)] mt-1 tabular-nums">
              {users.length} team member{users.length !== 1 ? "s" : ""} in your organization
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button className="inline-flex items-center px-3.5 h-10 border-[1.5px] border-[var(--st-line-strong)] bg-[var(--st-field)] text-[var(--st-ink)] rounded-smctl text-[14.5px] font-semibold hover:border-[var(--st-walnut)] hover:text-[var(--st-walnut)] transition-colors cursor-pointer">
              <Download className="w-4 h-4 mr-2" strokeWidth={1.6} /> Export
            </button>
            <ManageLeavesButton />
            <AddEmployeeButton />
          </div>
        </div>

        {/* Search Bar */}
        <div className="flex items-center justify-between border-b border-[var(--st-line)] pb-3 mb-5 gap-4">
          <div className="relative flex-1 max-w-md bg-[var(--st-field)] border-[1.5px] border-[var(--st-line-strong)] rounded-mdctl h-11 flex items-center focus-within:border-[var(--st-walnut)] focus-within:ring-4 focus-within:ring-[#3D2616]/10 transition-colors">
            <Search className="w-4 h-4 text-[var(--st-ink-2)] ml-3.5 shrink-0" />
            <input
              type="text"
              placeholder="Search by name or email"
              className="w-full px-3 py-1.5 bg-transparent border-none text-[15.5px] text-[var(--st-ink)] placeholder-[var(--st-ink-2)]/65 focus:outline-none"
            />
          </div>
          <div className="flex items-center space-x-4 text-[14.5px] text-[var(--st-ink-2)] font-medium tabular-nums">
            <span>1–{users.length} of {users.length}</span>
          </div>
        </div>

        {/* Table */}
        <div className="st-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-[var(--st-stone)] border-b border-[var(--st-line)]">
                <tr>
                  <th className="px-4 md:px-6 py-3.5 w-12 text-left">
                    <input type="checkbox" className="rounded-checkbox border-[var(--st-line-strong)] w-4 h-4 text-[var(--st-walnut)]" />
                  </th>
                  <th className="px-4 md:px-6 py-3.5 text-left text-[13.5px] font-semibold text-[var(--st-ink-2)]">Name</th>
                  <th className="px-4 md:px-6 py-3.5 text-left text-[13.5px] font-semibold text-[var(--st-ink-2)]">Role</th>
                  <th className="px-4 md:px-6 py-3.5 text-left text-[13.5px] font-semibold text-[var(--st-ink-2)]">Permission template</th>
                  <th className="px-4 md:px-6 py-3.5 text-center text-[13.5px] font-semibold text-[var(--st-ink-2)]">2FA</th>
                  <th className="px-4 md:px-6 py-3.5 text-left text-[13.5px] font-semibold text-[var(--st-ink-2)]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--st-line)] bg-[var(--st-field)]">
                {users.map(u => {
                  const initials = u.name.split(" ").map(p => p[0]).join("").slice(0, 2).toUpperCase();
                  const roleLabel = ROLE_LABELS[u.role] ?? u.role;
                  const roleColor =
                    u.role === "ADMIN" ? "bg-[var(--st-walnut)] text-[var(--st-paper)]" :
                    u.role === "MANAGER" ? "bg-[var(--st-info-bg)] text-[var(--st-info)]" :
                    u.role === "TELECALLER" ? "bg-[var(--st-success-bg)] text-[var(--st-success)]" :
                    "bg-[var(--st-stone)] text-[var(--st-ink-2)]";
                  return (
                    <tr key={u.id} className="hover:bg-[var(--st-paper)] transition-colors group">
                      <td className="px-4 md:px-6 py-4">
                        <input type="checkbox" className="rounded-checkbox border-[var(--st-line-strong)] w-4 h-4 text-[var(--st-walnut)]" />
                      </td>
                      <td className="px-4 md:px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="w-9 h-9 rounded-full bg-[var(--st-walnut)] flex items-center justify-center text-[var(--st-paper)] font-bold text-[13.5px] mr-3 flex-shrink-0">
                            {initials}
                          </div>
                          <div>
                            <div className="text-[15.5px] font-bold text-[var(--st-ink)]">{u.name}</div>
                            <div className="text-[13.5px] text-[var(--st-ink-2)]">{u.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 md:px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-chip text-[12.5px] font-semibold ${roleColor}`}>
                          {roleLabel}
                        </span>
                      </td>
                      <td className="px-4 md:px-6 py-4 whitespace-nowrap text-[14.5px] text-[var(--st-ink-2)]">
                        {u.permissionTemplate?.name ?? `Default ${roleLabel} permissions`}
                      </td>
                      <td className="px-4 md:px-6 py-4 whitespace-nowrap text-center">
                        <Shield className="w-4 h-4 mx-auto text-[var(--st-stone-2)]" />
                      </td>
                      <td className="px-4 md:px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center space-x-3 opacity-80 group-hover:opacity-100 transition-opacity">
                          <Link
                            href={`/team/permissions/${u.id}`}
                            className="ub sec text-[13.5px] min-h-[34px]"
                          >
                            Permissions
                          </Link>
                          <EditPasswordModal userId={u.id} userName={u.name} />
                          <DeleteEmployeeButton userId={u.id} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {users.length === 0 && (
            <div className="text-center py-12">
              <div className="w-12 h-12 bg-[var(--st-stone)] rounded-full flex items-center justify-center mx-auto mb-3 border border-[var(--st-line)]">
                <User className="w-6 h-6 text-[var(--st-walnut)]" strokeWidth={1.6} />
              </div>
              <div className="text-[16px] font-bold text-[var(--st-ink)]">No team members yet</div>
              <div className="text-[14.5px] text-[var(--st-ink-2)] mt-1">Select Add employee to get started</div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
