import { and, asc, eq, notInArray } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/server/db";
import { foodDishes, foodMenuCategories } from "@/server/db/schema";
import type { MenuCategory } from "@/lib/menu-categories";
import type { PosProduct } from "@/lib/pos-catalog";

const idSchema = z.string().trim().min(1).max(64);

export const menuCategorySchema = z.object({
  id: idSchema,
  label: z.string().trim().min(1).max(120),
  parentId: idSchema.nullable(),
  sortOrder: z.number().int().min(0).max(100_000),
});

export const menuDishSchema = z.object({
  id: idSchema,
  name: z.string().trim().min(1).max(160),
  price: z.number().finite().min(0).max(1_000_000),
  imageSrc: z.string().max(2000),
  round: z.boolean(),
  categoryId: idSchema,
  brand: z.enum(["house", "import"]),
  active: z.boolean().optional(),
});

export const menuPayloadSchema = z.object({
  categories: z.array(menuCategorySchema).min(1).max(500),
  dishes: z.array(menuDishSchema).max(2000),
});

export type MenuPayload = z.infer<typeof menuPayloadSchema>;

export async function readMenu(
  db: Database,
  businessId: string,
): Promise<{ categories: MenuCategory[]; dishes: PosProduct[] }> {
  const [cats, dishes] = await Promise.all([
    db
      .select()
      .from(foodMenuCategories)
      .where(eq(foodMenuCategories.businessId, businessId))
      .orderBy(asc(foodMenuCategories.sortOrder), asc(foodMenuCategories.label)),
    db
      .select()
      .from(foodDishes)
      .where(eq(foodDishes.businessId, businessId))
      .orderBy(asc(foodDishes.sortOrder)),
  ]);
  return {
    categories: cats.map((c) => ({
      id: c.id,
      label: c.label,
      parentId: c.parentId,
      sortOrder: c.sortOrder,
    })),
    dishes: dishes.map((d) => ({
      id: d.id,
      name: d.name,
      price: Number(d.priceGhs),
      imageSrc: d.imageUrl,
      round: d.round,
      categoryId: d.categoryId,
      brand: d.brand === "import" ? "import" : "house",
      active: d.active,
    })),
  };
}

/** Replace the whole menu of one restaurant in a single transaction. */
export async function replaceMenu(
  db: Database,
  businessId: string,
  menu: MenuPayload,
): Promise<void> {
  const catIds = menu.categories.map((c) => c.id);
  const dishIds = menu.dishes.map((d) => d.id);
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .delete(foodDishes)
      .where(
        dishIds.length
          ? and(
              eq(foodDishes.businessId, businessId),
              notInArray(foodDishes.id, dishIds),
            )
          : eq(foodDishes.businessId, businessId),
      );
    await tx
      .delete(foodMenuCategories)
      .where(
        and(
          eq(foodMenuCategories.businessId, businessId),
          notInArray(foodMenuCategories.id, catIds),
        ),
      );

    for (const c of menu.categories) {
      const row = {
        label: c.label,
        parentId: c.parentId,
        sortOrder: c.sortOrder,
        updatedAt: now,
      };
      await tx
        .insert(foodMenuCategories)
        .values({ businessId, id: c.id, ...row })
        .onConflictDoUpdate({
          target: [foodMenuCategories.businessId, foodMenuCategories.id],
          set: row,
        });
    }

    for (const [i, d] of menu.dishes.entries()) {
      const row = {
        name: d.name,
        priceGhs: d.price.toFixed(2),
        imageUrl: d.imageSrc,
        round: d.round,
        categoryId: d.categoryId,
        brand: d.brand,
        active: d.active !== false,
        sortOrder: i,
        updatedAt: now,
      };
      await tx
        .insert(foodDishes)
        .values({ businessId, id: d.id, ...row })
        .onConflictDoUpdate({
          target: [foodDishes.businessId, foodDishes.id],
          set: row,
        });
    }
  });
}
