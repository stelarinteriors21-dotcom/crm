import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/app/actions/authActions";
import {
  getWhatsAppApiConfig,
  getWhatsAppTemplateConfigAction,
} from "@/app/actions/whatsAppActions";
import WhatsAppTemplatesStudioClient from "@/components/WhatsAppTemplatesStudioClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AdminWhatsAppTemplatesPage() {
  const user = await getCurrentUser();
  if (!user || (user.role !== "ADMIN" && user.role !== "ROOT")) {
    redirect("/dashboard");
  }

  const [templateConfig, apiConfig, org, recentLeads] = await Promise.all([
    getWhatsAppTemplateConfigAction(),
    getWhatsAppApiConfig(),
    user.organizationId
      ? prisma.organization.findUnique({
          where: { id: user.organizationId },
          select: { name: true },
        })
      : Promise.resolve(null),
    user.organizationId
      ? prisma.lead.findMany({
          where: { organizationId: user.organizationId },
          select: {
            id: true,
            name: true,
            phone: true,
            status: true,
          },
          orderBy: { createdAt: "desc" },
          take: 40,
        })
      : Promise.resolve([]),
  ]);

  return (
    <WhatsAppTemplatesStudioClient
      initialConfig={templateConfig}
      apiConfig={apiConfig}
      orgName={org?.name || "Stelar Interiors"}
      recentLeads={recentLeads}
    />
  );
}
