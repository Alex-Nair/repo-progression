import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSession } from "@/lib/auth";
import Signup from "./client";

async function GuestSignup() {
  if (await getSession()) redirect("/account");
  return <Signup />;
}

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <GuestSignup />
    </Suspense>
  );
}
