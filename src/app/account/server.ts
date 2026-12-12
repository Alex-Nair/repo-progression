"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { deleteAccount, signout, updateAccountIdentifier, updateAccountPassword } from "@/lib/session";

const emailPattern = /^[a-z\d!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z\d!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z\d](?:[a-z\d-]*[a-z\d])?$/i;

async function requireAccountId() {
  const account = await getSession();
  if (!account) redirect("/login");
  return account.id;
}

export async function changeUsername(formData: FormData) {
  const userId = await requireAccountId();
  const username = formData.get("new-username");
  if (typeof username !== "string" || [...username.trim()].length < 3) {
    return {
      field: "new-username",
      message: "Your username must be at least three characters long.",
    };
  }

  const result = await updateAccountIdentifier(userId, "username", username);
  if (result === "taken") {
    return { field: "new-username", message: "That username is already in use." };
  }
  if (result === "missing") redirect("/login");
  revalidatePath("/account");
}

export async function changeEmail(formData: FormData) {
  const userId = await requireAccountId();
  const email = formData.get("new-email");
  if (typeof email !== "string" || !emailPattern.test(email.trim())) {
    return { field: "new-email", message: "Enter a valid email address." };
  }

  const result = await updateAccountIdentifier(userId, "email", email);
  if (result === "taken") {
    return { field: "new-email", message: "That email address is already in use." };
  }
  if (result === "missing") redirect("/login");
  revalidatePath("/account");
}

export async function changePassword(formData: FormData) {
  const userId = await requireAccountId();
  const currentPassword = formData.get("current-password");
  const password = formData.get("new-password");

  if (typeof currentPassword !== "string" || !currentPassword.trim()) {
    return { field: "current-password", message: "Enter your current password." };
  }

  if (typeof password !== "string" || [...password].length < 8) {
    return {
      field: "new-password",
      message: "Your new password must be at least eight characters long.",
    };
  }

  if (!/\p{Nd}/u.test(password) || !/[\p{P}\p{S}]/u.test(password)) {
    return {
      field: "new-password",
      message: "Your new password must contain at least one number and one symbol.",
    };
  }

  const result = await updateAccountPassword(userId, currentPassword, password);
  if (result === "too-long") {
    return { field: "new-password", message: "Your new password must be at most 72 bytes long." };
  }
  if (result === "incorrect") {
    return { field: "current-password", message: "Your current password is incorrect." };
  }
}

export async function confirmSignout() {
  await signout();
}

export async function confirmAccountDeletion() {
  await deleteAccount();
}
