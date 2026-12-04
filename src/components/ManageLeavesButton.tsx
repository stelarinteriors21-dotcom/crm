"use client";

import { useState } from "react";
import { Calendar } from "lucide-react";
import ManageLeavesModal from "./ManageLeavesModal";

export default function ManageLeavesButton() {
  const [showModal, setShowModal] = useState(false);

  return (
    <>
      <button 
        type="button"
        onClick={() => setShowModal(true)}
        className="flex items-center px-3.5 h-10 border-[1.5px] border-[var(--st-line-strong)] bg-[var(--st-stone)] text-[var(--st-walnut)] hover:border-[var(--st-walnut)] rounded-smctl text-[14.5px] font-semibold transition-colors cursor-pointer"
      >
        <Calendar className="w-4 h-4 mr-2 text-[var(--st-walnut)]" strokeWidth={1.6} /> Manage leaves
      </button>

      {showModal && <ManageLeavesModal onClose={() => setShowModal(false)} />}
    </>
  );
}
