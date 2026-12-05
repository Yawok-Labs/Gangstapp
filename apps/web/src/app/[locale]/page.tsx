import { LandingPage } from "@/components/landing/LandingPage";
import { currentDictionary } from "@/i18n/server";

export default async function Home() {
  return <LandingPage t={await currentDictionary()} />;
}
