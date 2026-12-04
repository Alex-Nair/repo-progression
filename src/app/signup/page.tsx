"use client";

import Link from "next/link";
import { useState } from "react";
import { AuthField } from "@/components/auth-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function Signup() {
  const [usernameError] = useState("");
  const [emailError] = useState("");
  const [passwordError] = useState("");

  return (
    <main className="landing-background grid flex-1 place-items-center px-5 py-12">
      <Card className="w-full max-w-md shadow-xl shadow-black/20 ring-primary/20 [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(8)]">
        <CardHeader>
          <CardTitle className="text-center text-2xl font-semibold">
            <h1>Sign Up</h1>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4"
            onSubmit={(event) => event.preventDefault()}
          >
            <AuthField
              id="username"
              label="Username"
              autoComplete="username"
              error={usernameError}
            />
            <AuthField
              id="email"
              label="Email"
              type="email"
              autoComplete="email"
              error={emailError}
            />
            <AuthField
              id="password"
              label="Password"
              type="password"
              autoComplete="new-password"
              error={passwordError}
            />
            <Button type="button" className="mt-2 h-10">
              signup
            </Button>
          </form>

          <p className="mt-6 text-center text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-primary underline underline-offset-4">
              Log in
            </Link>{" "}
            here.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
