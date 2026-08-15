import { Suspense } from "react";
import AuthForm from "@/components/AuthForm";

export const metadata = { title: "Create account" };

export default function RegisterPage() {
  // See login/page.tsx — useSearchParams needs a Suspense boundary.
  return (
    <Suspense>
      <AuthForm mode="register" />
    </Suspense>
  );
}
