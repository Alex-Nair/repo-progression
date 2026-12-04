"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useState, type SubmitEvent } from "react";
import { AuthField } from "@/components/auth-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { validateSignup } from "./server";

export default function Signup() {
  const [usernameError, setUsernameError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState("");

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const formData = new FormData(event.currentTarget);
    setUsernameError("");
    setEmailError("");
    setPasswordError("");
    setSubmissionError("");
    setIsSubmitting(true);

    try {
      const error = await validateSignup(formData);
      const setFieldError = {
        username: setUsernameError,
        email: setEmailError,
        password: setPasswordError,
      };
      if (error) setFieldError[error.field](error.message);
    } catch (error) {
      unstable_rethrow(error);
      setSubmissionError("Unable to complete your request. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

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
            method="post"
            noValidate
            onSubmit={handleSubmit}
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
            <Button type="submit" disabled={isSubmitting} className="mt-2 h-10">
              signup
            </Button>
            {submissionError && (
              <p role="alert" className="text-sm text-rose-300">
                {submissionError}
              </p>
            )}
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
