import AppShell from "@/components/account/AppShell";
import HistoryPage from "@/components/history/HistoryPage";

export const metadata = { title: "History · RowApp" };

export default function Page() {
  return <AppShell><HistoryPage /></AppShell>;
}
