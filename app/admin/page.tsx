import { redirect } from "next/navigation";
import Admin from "../admin-panel";
import { currentSession } from "../api/access";
import { readCatalog } from "../api/catalog";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function Page() {
  const session = await currentSession();
  if (!session) redirect("/crm?volver=admin");
  if (session.role !== "Propietario") redirect("/crm");
  return (
    <main>
      <Admin initial={await readCatalog()} />
    </main>
  );
}
