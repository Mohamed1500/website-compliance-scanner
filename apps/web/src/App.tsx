import { useEffect, useState } from 'react';

type ApiStatus = 'laden' | 'bereikbaar' | 'niet bereikbaar';

export function App() {
  const [status, setStatus] = useState<ApiStatus>('laden');

  useEffect(() => {
    fetch('/api/health')
      .then((response) => setStatus(response.ok ? 'bereikbaar' : 'niet bereikbaar'))
      .catch(() => setStatus('niet bereikbaar'));
  }, []);

  return (
    <main>
      <h1>Website Compliance Scanner</h1>
      <p role="status">API: {status}</p>
    </main>
  );
}
