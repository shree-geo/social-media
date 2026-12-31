import type { InputHTMLAttributes } from "react";

/**
 * A field that no person sees or reaches, by eye, keyboard or screen reader. Only a program that fills in every
 * field writes here, and the server then refuses the form. The label is for the rare person without our styles.
 */
export function TrapField(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div aria-hidden className="sr-only">
      <label>
        Leave this empty
        <input type="text" tabIndex={-1} autoComplete="off" {...props} />
      </label>
    </div>
  );
}
