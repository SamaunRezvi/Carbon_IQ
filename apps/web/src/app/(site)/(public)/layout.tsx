import type { ReactNode } from "react";
import { ChatLauncher } from "@/components/assistant/ChatLauncher";
import { AuthArea } from "@/components/site/auth-area";
import { Footer } from "@/components/site/footer";
import { Navbar } from "@/components/site/navbar";
import { sessionAccount } from "@/lib/server/session";

export default async function PublicLayout({ children }: { readonly children: ReactNode }) {
  const signedIn = (await sessionAccount()) !== null;
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar signedIn={signedIn} userArea={<AuthArea />} />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <Footer />
      <ChatLauncher />
    </div>
  );
}
