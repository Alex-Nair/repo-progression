"use server";

import { login } from "@/lib/session";

export async function validateLogin(formData: FormData) {
  const identifier = formData.get("identifier");
  const password = formData.get("password");

  if (typeof identifier !== "string" || !identifier.trim()) {
    return { field: "identifier", message: "Enter your username or email." } as const;
  }

  if (typeof password !== "string" || !password.trim()) {
    return { field: "password", message: "Enter your password." } as const;
  }

  if (await login(identifier, password)) {
    return {
      field: "password",
      message: "Your username and/or password is incorrect, please try again",
    } as const;
  }
}
