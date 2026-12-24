import type { Metadata } from "next";
import Workspace from "./workspace";
import "./crm.css";
export const metadata: Metadata = {
  title: "CRM | Marco Seguro",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <Workspace />;
}
