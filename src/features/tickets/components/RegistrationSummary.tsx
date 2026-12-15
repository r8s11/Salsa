export interface RegistrationSummaryProps { ticketName: string; quantity: number; total: number; currency?: string; }
export function RegistrationSummary({ ticketName, quantity, total, currency = "USD" }: RegistrationSummaryProps) {
  return <div role="group" aria-label="Registration summary"><p>{ticketName} x {quantity}</p><p>Total: {currency} {total.toFixed(2)}</p></div>;
}
export default RegistrationSummary;
