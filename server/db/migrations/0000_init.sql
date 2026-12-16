CREATE TYPE "public"."food_fulfillment" AS ENUM('pickup', 'delivery');--> statement-breakpoint
CREATE TYPE "public"."food_order_status" AS ENUM('pending_payment', 'placed', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'completed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."food_payment_method" AS ENUM('momo', 'card', 'cod');--> statement-breakpoint
CREATE TYPE "public"."food_payment_status" AS ENUM('pending', 'paid', 'cod');--> statement-breakpoint
CREATE TABLE "businesses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(255) NOT NULL,
	"slug" varchar(255) NOT NULL,
	"business_type" varchar(100) DEFAULT 'restaurant' NOT NULL,
	"tagline" varchar(255),
	"city" varchar(100),
	"currency" varchar(10) DEFAULT 'GHS' NOT NULL,
	"brand_color" varchar(20),
	"logo_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "businesses_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "food_dishes" (
	"business_id" uuid NOT NULL,
	"id" varchar(64) NOT NULL,
	"name" varchar(160) NOT NULL,
	"price_ghs" numeric(12, 2) NOT NULL,
	"image_url" text DEFAULT '' NOT NULL,
	"round" boolean DEFAULT false NOT NULL,
	"category_id" varchar(64) NOT NULL,
	"brand" varchar(20) DEFAULT 'house' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "food_dishes_business_id_id_pk" PRIMARY KEY("business_id","id")
);
--> statement-breakpoint
CREATE TABLE "food_menu_categories" (
	"business_id" uuid NOT NULL,
	"id" varchar(64) NOT NULL,
	"label" varchar(120) NOT NULL,
	"parent_id" varchar(64),
	"sort_order" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "food_menu_categories_business_id_id_pk" PRIMARY KEY("business_id","id")
);
--> statement-breakpoint
CREATE TABLE "food_order_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"dish_id" varchar(64) NOT NULL,
	"name" varchar(160) NOT NULL,
	"qty" integer NOT NULL,
	"unit_price_ghs" numeric(12, 2) NOT NULL,
	"line_total_ghs" numeric(12, 2) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "food_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"business_id" uuid NOT NULL,
	"ref" varchar(40) NOT NULL,
	"status" "food_order_status" NOT NULL,
	"fulfillment" "food_fulfillment" NOT NULL,
	"payment_method" "food_payment_method" NOT NULL,
	"payment_status" "food_payment_status" NOT NULL,
	"customer_name" varchar(160) NOT NULL,
	"customer_phone" varchar(40) NOT NULL,
	"customer_email" varchar(320),
	"address" jsonb,
	"scheduled_note" text,
	"coupon_code" varchar(60),
	"subtotal_ghs" numeric(12, 2) NOT NULL,
	"discount_ghs" numeric(12, 2) DEFAULT '0' NOT NULL,
	"delivery_fee_ghs" numeric(12, 2) DEFAULT '0' NOT NULL,
	"tax_ghs" numeric(12, 2) DEFAULT '0' NOT NULL,
	"total_ghs" numeric(12, 2) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "food_orders_ref_unique" UNIQUE("ref")
);
--> statement-breakpoint
ALTER TABLE "food_dishes" ADD CONSTRAINT "food_dishes_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "food_menu_categories" ADD CONSTRAINT "food_menu_categories_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "food_order_lines" ADD CONSTRAINT "food_order_lines_order_id_food_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."food_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "food_orders" ADD CONSTRAINT "food_orders_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "businesses_slug_idx" ON "businesses" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "food_dishes_category_idx" ON "food_dishes" USING btree ("business_id","category_id");--> statement-breakpoint
CREATE INDEX "food_order_lines_order_idx" ON "food_order_lines" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "food_orders_business_created_idx" ON "food_orders" USING btree ("business_id","created_at");--> statement-breakpoint
CREATE INDEX "food_orders_business_status_idx" ON "food_orders" USING btree ("business_id","status");