import type { Metadata } from "next";
import { StaffScreen } from "@/components/staff/staff-screen";

export const metadata: Metadata = {
  title: "Staff · Ventra Food",
  description: "Your team, their roles and contact details.",
};

export default function StaffPage() {
  return <StaffScreen />;
}
