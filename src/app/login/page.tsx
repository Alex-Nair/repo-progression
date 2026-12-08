import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSession } from "@/lib/auth";
import Login from "./client";

async function GuestLogin() {
  if (await getSession()) redirect("/account");
  return <Login />;
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <GuestLogin />
    </Suspense>
  );
}
