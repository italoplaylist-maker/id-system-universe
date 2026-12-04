import { redirect } from "next/navigation";
import { isBootstrapAvailable } from "@/server/auth/bootstrap";
import { getSessionUser } from "@/server/auth/session";
import LoginForm from "./login-form";

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) redirect("/");
  if (await isBootstrapAvailable()) redirect("/onboarding");
  return <LoginForm />;
}
