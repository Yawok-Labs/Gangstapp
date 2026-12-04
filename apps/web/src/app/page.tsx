import { LandingPage } from "@/components/landing/LandingPage";
import { getDictionary } from "@/i18n";

export default function Home() {
  return <LandingPage t={getDictionary()} />;
}
