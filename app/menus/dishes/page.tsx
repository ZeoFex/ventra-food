import type { Metadata } from "next";
import { MenusDishesScreen } from "@/components/menus/menus-dishes-screen";

export const metadata: Metadata = {
  title: "Dishes · Ventra Food",
  description: "Dishes you sell on the POS and the table QR menu.",
};

export default function MenusDishesPage() {
  return <MenusDishesScreen />;
}
