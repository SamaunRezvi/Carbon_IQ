import type { ReactNode } from "react";
import { ChatLauncher } from "@/components/assistant/ChatLauncher";
import { Footer } from "@/components/site/footer";
import { Navbar } from "@/components/site/navbar";

export default function PublicLayout({ children }: { readonly children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
      <ChatLauncher />
    </div>
  );
}
