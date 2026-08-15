import { Suspense } from "react";
import AuthForm from "@/components/AuthForm";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  // AuthForm reads ?error= from the Google callback via useSearchParams, which
  // bails out of prerendering unless it sits behind a Suspense boundary.
  return (
    <Suspense>
      <AuthForm mode="login" />
    </Suspense>
  );
}
