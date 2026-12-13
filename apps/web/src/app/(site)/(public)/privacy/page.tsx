import { LegalPage } from "@/components/site/legal-page";
import { requestLocale } from "@/lib/server/locale";

export const dynamic = "force-dynamic";
export const metadata = { title: "Privacy policy" };

export default async function Privacy() {
  return <LegalPage kind="privacy" locale={await requestLocale()} />;
}
