'use client';

import { useActionState, useState } from 'react';
import { changePassword } from '../../actions';
import { Field, FormMessage, SubmitButton, inputCls } from '../../_components/client';

function strength(pw: string) {
  let score = 0;
  if (pw.length >= 12) score++;
  if (pw.length >= 16) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  return Math.min(4, score);
}
const LABELS = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];

export function PasswordForm({ min }: { min: number }) {
  const [state, action] = useActionState(changePassword, null);
  const [next, setNext] = useState('');
  const s = next.length < min ? 0 : strength(next);

  return (
    <form action={action} className="space-y-4">
      <Field label="Current password">
        <input name="current" type="password" autoComplete="current-password" required className={inputCls} />
      </Field>
      <Field label="New password" hint={`At least ${min} characters. A few unrelated words make a strong, memorable one.`}>
        <input
          name="next"
          type="password"
          autoComplete="new-password"
          required
          minLength={min}
          value={next}
          onChange={(e) => setNext(e.target.value)}
          className={inputCls}
        />
      </Field>
      {next && (
        <div aria-live="polite">
          <div className="flex gap-1">
            {[1, 2, 3, 4].map((i) => (
              <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= s ? (s >= 3 ? 'bg-emerald-500' : s === 2 ? 'bg-amber-500' : 'bg-heart') : 'bg-line'}`} />
            ))}
          </div>
          <p className="mt-1 text-xs text-muted">{LABELS[s]}</p>
        </div>
      )}
      <Field label="Repeat new password">
        <input name="confirm" type="password" autoComplete="new-password" required className={inputCls} />
      </Field>
      <FormMessage state={state} />
      <SubmitButton>Change password</SubmitButton>
    </form>
  );
}
