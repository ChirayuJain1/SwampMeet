import { Alert, AlertDescription } from './ui/alert';
import { AlertCircle } from 'lucide-react';

/** Destructive inline alert for listing form field validation (matches price errors). */
export function FormErrorAlert({ message }) {
  if (!message) return null;
  return (
    <Alert variant="destructive">
      <AlertCircle className="h-4 w-4" />
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}
