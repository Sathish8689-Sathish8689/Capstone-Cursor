import { useNetwork } from '../context/AppProviders';

export function NetworkBanner(): React.ReactElement | null {
  const { online } = useNetwork();
  if (online) return null;
  return (
    <div className="banner banner--offline" role="status" aria-live="assertive">
      You are offline. Changes may not sync until connectivity returns.
    </div>
  );
}
