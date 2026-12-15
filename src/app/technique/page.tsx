import AppShell from "@/components/account/AppShell";
import TechniqueLibrary from "@/components/technique/TechniqueLibrary";

export const metadata = { title: "Technique · RowApp" };

export default function Page() {
  return <AppShell><TechniqueLibrary /></AppShell>;
}
