import { LegalPage } from "@/components/site/legal-page";
import { requestLocale } from "@/lib/server/locale";

export const dynamic = "force-dynamic";
export const metadata = { title: "Terms of service" };

export default async function Terms() {
  return <LegalPage kind="terms" locale={await requestLocale()} />;
}
