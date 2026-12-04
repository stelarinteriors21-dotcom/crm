"use client";

import { useState, useRef, useEffect } from "react";
import { Bell, Calendar, CheckCircle, Check, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { completeSiteVisit, markTaskCompleted } from "@/app/actions/leadActions";
import { AlertNotificationManager } from "@/lib/alertNotifier";

export default function NotificationBell({ tasks = [] }: { tasks: any[] }) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [taskList, setTaskList] = useState<any[]>(tasks || []);
  const [loadingTasks, setLoadingTasks] = useState<string[]>([]);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTaskList(tasks || []);
  }, [tasks]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleCompleteTask = async (e: React.MouseEvent, task: any) => {
    e.preventDefault();
    e.stopPropagation();

    const titleLower = (task.title || "").toLowerCase();
    const isSiteVisit = titleLower.includes("visit") || titleLower.includes("site");

    if (isSiteVisit) {
      const progress = window.prompt("Please enter the site visit progress/notes:", "Site visit verified & completed.");
      if (progress === null) return;

      setLoadingTasks(prev => [...prev, task.id]);
      setTaskList(prev => prev.filter(t => t.id !== task.id));
      try {
        await completeSiteVisit(task.id, task.leadId, progress || "Completed");
        if (taskList.length <= 1) {
          AlertNotificationManager.dismissEqualAlert();
        }
        router.refresh();
      } catch (err) {
        alert("Failed to complete site visit.");
        setTaskList(tasks || []);
      } finally {
        setLoadingTasks(prev => prev.filter(id => id !== task.id));
      }
    } else {
      // General follow-up task
      setLoadingTasks(prev => [...prev, task.id]);
      setTaskList(prev => prev.filter(t => t.id !== task.id));
      try {
        await markTaskCompleted(task.id);
        if (taskList.length <= 1) {
          AlertNotificationManager.dismissEqualAlert();
        }
        router.refresh();
      } catch (err) {
        alert("Failed to complete task.");
        setTaskList(tasks || []);
      } finally {
        setLoadingTasks(prev => prev.filter(id => id !== task.id));
      }
    }
  };

  const hasTodaySiteVisit = taskList.some(t => {
    const title = (t.title || "").toLowerCase();
    if (!(title.includes('visit') || title.includes('vist') || title.includes('site'))) return false;
    const today = new Date();
    const taskDate = new Date(t.dueDate);
    return taskDate.getDate() === today.getDate() && 
           taskDate.getMonth() === today.getMonth() && 
           taskDate.getFullYear() === today.getFullYear();
  });

  return (
    <div className="relative" ref={menuRef}>
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className={`w-10 h-10 flex items-center justify-center text-[var(--st-paper)]/85 hover:text-[var(--st-paper)] hover:bg-[#52341F] rounded-smctl transition-colors relative ${hasTodaySiteVisit ? 'animate-pulse text-[var(--st-saffron)]' : ''}`} 
        title="Follow-up & Site Visit Notifications"
        aria-label="Follow-up and site visit notifications"
      >
        <Bell className="w-5 h-5" strokeWidth={1.6} />
        {taskList.length > 0 && (
          <span className="absolute top-2 right-2 w-2 h-2 bg-[var(--st-saffron)] rounded-full ring-2 ring-[var(--st-walnut)]"></span>
        )}
      </button>

      {isOpen && (
        <div className="origin-top-right absolute -right-16 sm:right-0 mt-2 w-[320px] sm:w-96 rounded-card shadow-dialog bg-[var(--st-field)] text-[var(--st-ink)] border-[1.5px] border-[var(--st-line)] z-[70] flex flex-col overflow-hidden">
          <div className="p-3.5 border-b border-[var(--st-line)] bg-[var(--st-paper)] flex justify-between items-center">
            <h3 className="text-[15.5px] font-bold text-[var(--st-ink)] flex items-center">
              <Calendar className="w-4 h-4 mr-2 text-[var(--st-walnut)]" />
              Follow-ups &amp; site visits
            </h3>
            <span className="bg-[var(--st-walnut)] text-[var(--st-paper)] text-[12.5px] font-bold px-2 py-0.5 rounded-chip tabular-nums">
              {taskList.length}
            </span>
          </div>
          
          <div className="max-h-[350px] overflow-y-auto p-2 space-y-1">
            {taskList.length === 0 ? (
              <div className="p-6 text-center text-[var(--st-ink-2)] text-[14.5px] font-medium">
                No active follow-ups or site visit notifications.
              </div>
            ) : (
              taskList.map(task => {
                const titleLower = (task.title || "").toLowerCase();
                const isSiteVisit = titleLower.includes("visit") || titleLower.includes("site");

                return (
                  <Link 
                    key={task.id} 
                    href={`/leads/${task.leadId}`}
                    onClick={() => setIsOpen(false)}
                    className="block p-3 rounded-lgctl hover:bg-[var(--st-stone)] transition-colors border border-transparent hover:border-[var(--st-line)] relative group text-left"
                  >
                    <div className="flex justify-between items-start mb-1">
                      <span className="font-bold text-[var(--st-ink)] text-[15.5px] truncate pr-2">{task.lead?.name || "Lead"}</span>
                      <span className="text-[12.5px] font-semibold text-[var(--st-walnut)] whitespace-nowrap bg-[var(--st-stone)] border border-[var(--st-line)] px-2 py-0.5 rounded-chip tabular-nums">
                        {new Date(task.dueDate).toLocaleString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-[13.5px] text-[var(--st-ink-2)] line-clamp-2">{task.title}</p>
                    
                    <div className="mt-2 flex items-center justify-between pt-2 border-t border-[var(--st-line)]">
                      <span className="text-[12.5px] font-medium text-[var(--st-ink-2)]">
                        {isSiteVisit ? "Field visit" : "Call task"}
                      </span>
                      <button
                        onClick={(e) => handleCompleteTask(e, task)}
                        disabled={loadingTasks.includes(task.id)}
                        className="inline-flex items-center text-[13.5px] font-bold bg-[var(--st-success-bg)] text-[var(--st-success)] hover:bg-[#d7eadf] px-2.5 py-1 rounded-chip transition-colors cursor-pointer"
                        title="Mark Task Complete & Clear Notification"
                      >
                        <Check className="w-3.5 h-3.5 mr-1 text-[var(--st-success)]" />
                        {loadingTasks.includes(task.id) ? "Clearing..." : (isSiteVisit ? "Complete visit" : "Mark done")}
                      </button>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
