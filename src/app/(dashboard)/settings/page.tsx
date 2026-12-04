import { getOrganizationSettings, getMetaFormsSettingsData } from "@/app/actions/settingsActions";
import { getCurrentUser } from "@/app/actions/authActions";
import { redirect } from "next/navigation";
import SettingsClient from "@/components/SettingsClient";
import { stripInternalOrgConfigKeys } from "@/lib/metaFormConfig";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user || (user.role !== "ADMIN" && user.role !== "ROOT")) {
    redirect("/dashboard");
  }

  const [settings, metaForms] = await Promise.all([
    getOrganizationSettings(),
    getMetaFormsSettingsData(),
  ]);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-0 py-6 sm:py-8">
      <div className="mb-6 border-b border-[var(--st-line)] pb-4">
        <h1 className="text-[26px] sm:text-[30px] leading-[1.15] font-bold text-[var(--st-ink)] tracking-[-0.01em]">
          Organization settings
        </h1>
        <p className="text-[15.5px] text-[var(--st-ink-2)] mt-1">
          Configure Meta lead forms, sound overrides, field verification, escalations, and tags.
        </p>
      </div>

      <SettingsClient 
        initialEmails={settings?.escalationEmails || ""} 
        initialLabels={stripInternalOrgConfigKeys(settings?.customFieldLabels)}
        initialRequireGps={settings?.requireGps || false}
        initialTags={(settings?.customTags as any[]) || [{name: "Potential lead", color: "#3D2616"}, {name: "Future potential lead", color: "#1E5AA0"}]}
        initialSoundMuted={Boolean((settings?.customFieldLabels as any)?.globalSoundMuted)}
        initialMetaForms={metaForms}
      />
    </div>
  );
}
