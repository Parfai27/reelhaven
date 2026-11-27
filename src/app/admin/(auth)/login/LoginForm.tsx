'use client';

import { useActionState, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { signIn } from '../../actions';
import { FormMessage, SubmitButton, inputCls } from '../../_components/client';

export function LoginForm() {
  const [state, action] = useActionState(signIn, null);
  const [show, setShow] = useState(false);
  return (
    <form action={action} className="mt-5 space-y-4">
      <label className="block text-sm">
        <span className="font-medium">Password</span>
        <span className="relative mt-1.5 block">
          <input
            name="password"
            type={show ? 'text' : 'password'}
            autoComplete="current-password"
            required
            autoFocus
            className={`${inputCls} pr-11`}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? 'Hide password' : 'Show password'}
            className="absolute right-1 top-1 grid h-8 w-8 place-items-center rounded-lg text-muted hover:text-ink"
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </span>
      </label>
      <label className="flex items-center gap-2 text-sm text-ink-soft">
        <input type="checkbox" name="remember" className="h-4 w-4 accent-[var(--accent)]" />
        Keep me signed in for 30 days
      </label>
      <FormMessage state={state} />
      <SubmitButton className="w-full">Sign in</SubmitButton>
    </form>
  );
}
