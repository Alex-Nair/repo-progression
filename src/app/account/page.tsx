import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSession } from "@/lib/auth";
import AccountForm from "./account-form";

async function AccountDetails() {
  const account = await getSession();
  if (!account) redirect("/login");

  return <AccountForm username={account.username} email={account.email} />;
}

export default function AccountPage() {
  return (
    <Suspense fallback={
      <main className="landing-background grid flex-1 place-items-center p-5">
        <p role="status" className="text-muted-foreground">Loading your account…</p>
      </main>
    }>
      <AccountDetails />
    </Suspense>
  );
}
