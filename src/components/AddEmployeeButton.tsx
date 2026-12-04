"use client";

import React, { useState, useRef } from "react";
import { Plus, X, Eye, EyeOff, User, Mail, Lock, Shield, ChevronDown } from "lucide-react";
import { addEmployee } from "@/app/actions/teamActions";

const ROLES = [
  { value: "ADMIN", label: "Admin / Root", desc: "Full access to everything" },
  { value: "MANAGER", label: "Manager", desc: "Manage team and leads" },
  { value: "TELECALLER", label: "Caller", desc: "Make calls and manage assigned leads" },
  { value: "AGENT", label: "Agent", desc: "View and update leads only" },{ value: "SITE_VISITOR", label: "Site Visitor", desc: "Access to field visit dashboard only" },
];

export default function AddEmployeeButton() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRole, setSelectedRole] = useState("TELECALLER");
  const [roleOpen, setRoleOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const selectedRoleObj = ROLES.find(r => r.value === selectedRole)!;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    const formData = new FormData(e.currentTarget);
    formData.set("role", selectedRole);

    const result = await addEmployee(formData);

    if (result?.error) {
      setError(result.error);
      setLoading(false);
    } else {
      setSuccess(true);
      setLoading(false);
      formRef.current?.reset();
      setSelectedRole("TELECALLER");
      setTimeout(() => {
        setOpen(false);
        setSuccess(false);
      }, 1500);
    }
  };

  return (
    <>
      {/* Trigger Button */}
      <button
        onClick={() => { setOpen(true); setError(""); setSuccess(false); }}
        className="ub text-[15.5px]"
      >
        + Add employee
      </button>

      {/* Modal Backdrop */}
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#241A13]/45 backdrop-blur-xs">
          <div className="st-dialog w-full max-w-md mx-4 overflow-hidden overflow-y-auto max-h-[90vh] animate-in fade-in slide-in-from-bottom-4 duration-200">
            
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-[var(--st-line)] flex items-center justify-between bg-[var(--st-field)]">
              <div>
                <h2 className="text-[17px] font-bold text-[var(--st-ink)]">Add new employee</h2>
                <p className="text-[13.5px] text-[var(--st-ink-2)] mt-0.5">Create a login for a new team member</p>
              </div>
              <button onClick={() => setOpen(false)} className="p-1.5 hover:bg-[var(--st-stone)] rounded-smctl transition-colors" aria-label="Close">
                <X className="w-5 h-5 text-[var(--st-ink-2)]" />
              </button>
            </div>

            {/* Form */}
            <form ref={formRef} onSubmit={handleSubmit} className="px-5 py-5 space-y-4">
              
              {/* Name */}
              <div>
                <label className="block text-[14.5px] font-semibold text-[var(--st-ink)] mb-1.5">Full name <span className="text-[var(--st-danger)]">*</span></label>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--st-ink-2)]" />
                  <input
                    name="name"
                    type="text"
                    required
                    placeholder="e.g. Shilpa Rajan"
                    className="w-full h-12 pl-10 pr-4 bg-[var(--st-field)] border-[1.5px] border-[var(--st-line-strong)] rounded-mdctl text-[15.5px] text-[var(--st-ink)] focus:outline-none focus:border-[var(--st-walnut)] focus:ring-4 focus:ring-[#3D2616]/10 transition-colors"
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="block text-[14.5px] font-semibold text-[var(--st-ink)] mb-1.5">Email address <span className="text-[var(--st-danger)]">*</span></label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--st-ink-2)]" />
                  <input
                    name="email"
                    type="email"
                    required
                    placeholder="e.g. shilpa@stelar.in"
                    className="w-full h-12 pl-10 pr-4 bg-[var(--st-field)] border-[1.5px] border-[var(--st-line-strong)] rounded-mdctl text-[15.5px] text-[var(--st-ink)] focus:outline-none focus:border-[var(--st-walnut)] focus:ring-4 focus:ring-[#3D2616]/10 transition-colors"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-[14.5px] font-semibold text-[var(--st-ink)] mb-1.5">Password <span className="text-[var(--st-danger)]">*</span></label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--st-ink-2)]" />
                  <input
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    placeholder="Min. 6 characters"
                    className="w-full h-12 pl-10 pr-10 bg-[var(--st-field)] border-[1.5px] border-[var(--st-line-strong)] rounded-mdctl text-[15.5px] text-[var(--st-ink)] focus:outline-none focus:border-[var(--st-walnut)] focus:ring-4 focus:ring-[#3D2616]/10 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--st-ink-2)] hover:text-[var(--st-walnut)]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Role Dropdown */}
              <div>
                <label className="block text-[14.5px] font-semibold text-[var(--st-ink)] mb-1.5">Role <span className="text-[var(--st-danger)]">*</span></label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setRoleOpen(!roleOpen)}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 bg-[var(--st-field)] border-[1.5px] border-[var(--st-line-strong)] rounded-mdctl text-[14.5px] hover:border-[var(--st-walnut)] transition-colors focus:outline-none focus:border-[var(--st-walnut)]"
                  >
                    <div className="flex items-center">
                      <Shield className="w-4 h-4 text-[var(--st-walnut)] mr-2.5" />
                      <div className="text-left">
                        <div className="font-semibold text-[var(--st-ink)]">{selectedRoleObj.label}</div>
                        <div className="text-[12.5px] text-[var(--st-ink-2)]">{selectedRoleObj.desc}</div>
                      </div>
                    </div>
                    <ChevronDown className={`w-4 h-4 text-[var(--st-ink-2)] transition-transform ${roleOpen ? "rotate-180" : ""}`} />
                  </button>
                  {roleOpen && (
                    <div className="mt-1 bg-[var(--st-field)] border-[1.5px] border-[var(--st-line)] rounded-card overflow-hidden">
                      {ROLES.map(r => (
                        <button
                          key={r.value}
                          type="button"
                          onClick={() => { setSelectedRole(r.value); setRoleOpen(false); }}
                          className={`w-full flex items-start px-4 py-3 hover:bg-[var(--st-stone)] text-left transition-colors ${selectedRole === r.value ? "bg-[var(--st-stone)]" : ""}`}
                        >
                          <div className={`w-4 h-4 rounded-full border-2 mt-0.5 mr-3 flex-shrink-0 flex items-center justify-center ${selectedRole === r.value ? "border-[var(--st-walnut)] bg-[var(--st-walnut)]" : "border-[var(--st-line-strong)]"}`}>
                            {selectedRole === r.value && <div className="w-1.5 h-1.5 bg-[var(--st-paper)] rounded-full" />}
                          </div>
                          <div>
                            <div className="text-[14.5px] font-bold text-[var(--st-ink)]">{r.label}</div>
                            <div className="text-[12.5px] text-[var(--st-ink-2)]">{r.desc}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Error */}
              {error && (
                <div className="bg-[var(--st-danger-bg)] border border-[#B3261E]/25 text-[var(--st-ink)] text-[13.5px] font-medium px-4 py-2.5 rounded-smctl flex items-center">
                  <X className="w-4 h-4 mr-2 flex-shrink-0 text-[var(--st-danger)]" /> {error}
                </div>
              )}

              {/* Success */}
              {success && (
                <div className="bg-[var(--st-success-bg)] border border-[#1F7A45]/25 text-[var(--st-ink)] text-[13.5px] font-semibold px-4 py-2.5 rounded-smctl">
                  Employee added successfully.
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-between pt-3 border-t border-[var(--st-line)]">
                <button
                  type="submit"
                  disabled={loading || success}
                  className="ub"
                >
                  {loading ? "Creating..." : success ? "Created" : "Create employee"}
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="ub sec"
                >
                  Cancel
                </button>
              </div>

            </form>
          </div>
        </div>
      )}
    </>
  );
}
