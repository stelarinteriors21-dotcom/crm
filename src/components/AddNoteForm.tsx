"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { addNote } from "@/app/actions/noteActions";

export default function AddNoteForm({ leadId }: { leadId: string }) {
  const [loading, setLoading] = useState(false);
  const [content, setContent] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setLoading(true);
    await addNote(leadId, content);
    setContent("");
    setLoading(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 p-4 bg-[var(--st-stone)] border-b border-[var(--st-line)]">
      <textarea
        placeholder="Add a general note about this lead..."
        value={content}
        onChange={(e) => setContent(e.target.value)}
        className="w-full text-[15.5px] text-[var(--st-ink)] placeholder-[var(--st-ink-2)]/65 border-[1.5px] border-[var(--st-line-strong)] rounded-mdctl px-3.5 py-2.5 focus:outline-none focus:border-[var(--st-walnut)] focus:ring-4 focus:ring-[#3D2616]/10 resize-none bg-[var(--st-field)] transition-colors"
        rows={3}
      />
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={loading || !content.trim()}
          className="ub text-[15.5px] min-h-[38px]"
        >
          {loading ? (
            <span className="inline-flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Saving note...
            </span>
          ) : (
            "Add note"
          )}
        </button>
      </div>
    </form>
  );
}
