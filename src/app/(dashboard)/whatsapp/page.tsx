import { getCurrentUser } from "@/app/actions/authActions";
import { getWhatsAppConversationsAction, getWhatsAppApiConfig, getWhatsAppTemplateConfigAction } from "@/app/actions/whatsAppActions";
import WhatsAppHubClient from "@/components/WhatsAppHubClient";

interface WhatsAppPageProps {
  searchParams?: {
    leadId?: string;
  };
}

export default async function WhatsAppPage({ searchParams }: WhatsAppPageProps) {
  const [conversations, config, templateConfig, user] = await Promise.all([
    getWhatsAppConversationsAction(),
    getWhatsAppApiConfig(),
    getWhatsAppTemplateConfigAction(),
    getCurrentUser()
  ]);

  const isAdmin = user?.role === "ADMIN" || user?.role === "ROOT";

  return (
    <WhatsAppHubClient 
      initialConversations={conversations} 
      initialConfig={config} 
      initialTemplateConfig={templateConfig}
      initialLeadId={searchParams?.leadId}
      isAdmin={isAdmin}
    />
  );
}
