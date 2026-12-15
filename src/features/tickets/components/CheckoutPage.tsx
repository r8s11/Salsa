import type { ReactNode } from "react";

export interface CheckoutPageProps { children: ReactNode; }
export function CheckoutPage({ children }: CheckoutPageProps) { return <main>{children}</main>; }
export default CheckoutPage;
