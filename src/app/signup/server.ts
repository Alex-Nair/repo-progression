"use server";

import { signup } from "@/lib/session";

const emailPattern = /^[a-z\d!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z\d!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z\d](?:[a-z\d-]*[a-z\d])?$/i;

export async function validateSignup(formData: FormData) {
  const username = formData.get("username");
  const email = formData.get("email");
  const password = formData.get("password");

  if (typeof username !== "string" || !username.trim()) {
    return { field: "username", message: "Enter a username." } as const;
  }

  if ([...username.trim()].length < 3) {
    return { field: "username", message: "Your username must be at least three characters long." } as const;
  }

  if (typeof email !== "string" || !email.trim()) {
    return { field: "email", message: "Enter your email address." } as const;
  }

  if (!emailPattern.test(email.trim())) {
    return { field: "email", message: "Enter a valid email address." } as const;
  }

  if (typeof password !== "string" || !password.trim()) {
    return { field: "password", message: "Enter a password." } as const;
  }

  if ([...password].length < 8) {
    return { field: "password", message: "Your password must be at least eight characters long" } as const;
  }

  if (!/\p{Nd}/u.test(password) || !/[\p{P}\p{S}]/u.test(password)) {
    return { field: "password", message: "Your password must contain at least one number and one symbol." } as const;
  }

  const result = await signup(username, email, password);
  if (result === "username") {
    return { field: "username", message: "That username is already in use." } as const;
  }
  if (result === "email") {
    return { field: "email", message: "That email address is already in use." } as const;
  }
  if (result === "password") {
    return { field: "password", message: "Your password must be at most 72 bytes long." } as const;
  }
  if (result === "invalid login") {
    throw new Error("Could not sign in after creating the account.");
  }
}
