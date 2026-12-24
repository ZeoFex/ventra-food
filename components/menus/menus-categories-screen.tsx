"use client";

import { MenuCategoriesPanel } from "@/components/menus/menu-categories-panel";
import { MenusShell } from "@/components/menus/menus-shell";

export function MenusCategoriesScreen() {
  return (
    <MenusShell
      title="Categories"
      description="Make menu sections and submenus. Put a dish in a section when you edit it under Dishes."
    >
      <div className="p-4 sm:p-6">
        <div className="mx-auto max-w-3xl">
          <MenuCategoriesPanel />
        </div>
      </div>
    </MenusShell>
  );
}
