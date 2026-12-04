"use client";

import { PhoneCall } from "lucide-react";
import { triggerSmartCall } from "./SmartCallManager";

interface SmartCallButtonProps {
  leadId: string;
  leadName: string;
  phone: string;
  className?: string;
  label?: string;
  showIcon?: boolean;
}

export default function SmartCallButton({
  leadId,
  leadName,
  phone,
  className = "flex items-center px-3.5 py-1.5 text-[13.5px] font-bold text-[#F8F7F4] bg-[#3D2616] rounded-smctl hover:bg-[#52341F] transition-colors",
  label = "Call Now",
  showIcon = true,
}: SmartCallButtonProps) {
  if (!phone) return null;

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        triggerSmartCall(leadId, leadName, phone);
      }}
      className={className}
      title={`Call ${leadName} (${phone})`}
    >
      {showIcon && <PhoneCall className="w-3.5 h-3.5 mr-1.5" />}
      {label}
    </button>
  );
}
