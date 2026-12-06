import { LandingPage } from "@/components/landing/LandingPage";
import { currentDictionary } from "@/i18n/server";
import { fetchCollection } from "@/lib/gateway.server";

export default async function Home() {
  const [t, collection] = await Promise.all([currentDictionary(), fetchCollection()]);
  return <LandingPage t={t} {...(collection ? { collection } : {})} />;
}
