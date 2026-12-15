import AppShell from "@/components/account/AppShell";
import ProfileForm from "@/components/account/ProfileForm";

export const metadata = { title: "Profile · RowApp" };

export default function Page() {
  return <AppShell><ProfileForm /></AppShell>;
}
