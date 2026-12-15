import AppShell from "@/components/account/AppShell";
import AuthForm from "@/components/account/AuthForm";

export const metadata = { title: "Sign in · RowApp" };

export default function Page() {
  return <AppShell><AuthForm mode="signIn" /></AppShell>;
}
