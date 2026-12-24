"use client";

import { MenusShell } from "@/components/menus/menus-shell";
import { SellableDishesManager } from "@/components/menus/sellable-dishes-manager";
import { useState } from "react";

export function MenusDishesScreen() {
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <MenusShell
      title="Dishes"
      description="Add and edit dishes, set prices, and choose what shows on the POS and the guest menu."
      showCreate
      onCreateClick={() => setCreateOpen(true)}
    >
      <SellableDishesManager
        createOpen={createOpen}
        onCreateOpenChange={setCreateOpen}
      />
    </MenusShell>
  );
}
