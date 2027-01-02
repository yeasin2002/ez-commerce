import { Footer } from "@/feature/home/Footer";
import { Header } from "@/feature/home/Header";
import { InviteSender } from "@/feature/rewards/invite-sender";
import { getStoreContent } from "@lib/data/store-content";

export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { store_details } = await getStoreContent();

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <InviteSender />
      <Header />
      <main className="flex-1">{children}</main>
      <Footer details={store_details} />
    </div>
  );
}
