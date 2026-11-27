'use client';

import { useEffect, useState, useTransition } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { runSyncNow, type FormState } from '../../actions';
import { FormMessage, btn } from '../../_components/client';

export function SyncNow({ hasKey }: { hasKey: boolean }) {
  const [pending, start] = useTransition();
  const [state, setState] = useState<FormState>(null);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!pending) return;
    const t = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [pending]);

  if (!hasKey) {
    return <p className="text-sm text-heart">Add TMDB_API_KEY to the environment to enable the sync.</p>;
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          setState(null);
          setSeconds(0);
          start(async () => setState(await runSyncNow()));
        }}
        className={`${btn('primary')} w-full`}
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
        {pending ? `Syncing… ${seconds}s` : 'Run sync now'}
      </button>
      {pending && <p className="text-xs text-muted">Keep this page open. You can keep using the site meanwhile.</p>}
      <FormMessage state={state} />
    </div>
  );
}
