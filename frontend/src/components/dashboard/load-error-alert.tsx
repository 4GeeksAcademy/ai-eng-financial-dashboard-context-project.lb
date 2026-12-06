import { RotateCw } from "lucide-react";

interface LoadErrorAlertProps {
  message: string;
  onRetry: () => void;
}

export function LoadErrorAlert({ message, onRetry }: LoadErrorAlertProps) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive-foreground sm:flex-row sm:items-center sm:justify-between"
    >
      <p>{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center justify-center gap-2 self-start rounded-md border border-destructive/40 px-3 py-1.5 font-medium transition-colors hover:bg-destructive/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:self-auto"
      >
        <RotateCw className="h-4 w-4" aria-hidden="true" />
        Retry
      </button>
    </div>
  );
}
