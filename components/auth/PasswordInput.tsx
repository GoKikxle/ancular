"use client";

import { useState } from "react";

/** Password field with a Show / Hide button, so people can check what they typed. */
export function PasswordInput(props: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={shown ? "text" : "password"} className={`field pr-16 ${props.className ?? ""}`} />
      <button
        type="button"
        className="t-meta absolute inset-y-0 right-0 px-3 font-semibold hover:text-ink"
        onClick={() => setShown((s) => !s)}
        aria-label={shown ? "Hide password" : "Show password"}
        aria-pressed={shown}
      >
        {shown ? "Hide" : "Show"}
      </button>
    </div>
  );
}
