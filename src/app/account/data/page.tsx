import AppShell from "@/components/account/AppShell";
import MyData from "@/components/account/MyData";

export const metadata = { title: "My data · RowApp" };

export default function Page() {
  return <AppShell><MyData /></AppShell>;
}
