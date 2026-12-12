import { AuthForm } from "@/features/auth/auth-form";
<<<<<<< HEAD
import { googleSignInEnabled } from "@/server/auth/google";
=======
>>>>>>> master
export const metadata = { title: "เข้าสู่ระบบ" };
export default async function LoginPage({
  searchParams,
}: {
<<<<<<< HEAD
  searchParams: Promise<{
    next?: string | string[];
    error?: string | string[];
  }>;
}) {
  const { next, error } = await searchParams;
  return (
    <AuthForm
      returnTo={typeof next === "string" ? next : undefined}
      googleEnabled={googleSignInEnabled}
      oauthError={typeof error === "string" ? error : undefined}
    />
  );
=======
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  return <AuthForm returnTo={typeof next === "string" ? next : undefined} />;
>>>>>>> master
}
