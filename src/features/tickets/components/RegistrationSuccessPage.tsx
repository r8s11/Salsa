import type { ReactNode } from "react";

export interface RegistrationSuccessPageProps { children: ReactNode; }
export function RegistrationSuccessPage({ children }: RegistrationSuccessPageProps) { return <main>{children}</main>; }
export default RegistrationSuccessPage;
