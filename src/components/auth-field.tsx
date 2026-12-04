import type { ComponentProps } from "react";

type AuthFieldProps = Pick<
  ComponentProps<"input">,
  "autoComplete" | "id" | "type"
> & {
  id: string;
  label: string;
  error: string;
};

export function AuthField({
  id,
  label,
  error,
  ...inputProps
}: AuthFieldProps) {
  const errorId = `${id}-error`;

  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <input
        {...inputProps}
        id={id}
        name={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="h-10 w-full rounded-lg border border-input bg-background/50 px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-rose-400 sm:text-sm"
      />
      <p id={errorId} aria-live="polite" className="empty:hidden text-sm text-rose-300">
        {error}
      </p>
    </div>
  );
}
