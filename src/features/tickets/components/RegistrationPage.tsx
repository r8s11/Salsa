import type { ReactNode } from "react";

export interface RegistrationPageProps { children: ReactNode; }
export function RegistrationPage({ children }: RegistrationPageProps) { return <main>{children}</main>; }
export default RegistrationPage;
