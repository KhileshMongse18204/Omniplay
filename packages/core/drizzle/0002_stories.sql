CREATE TYPE "public"."story_availability" AS ENUM('out_now', 'coming_soon');--> statement-breakpoint
CREATE TYPE "public"."story_status" AS ENUM('draft', 'published');--> statement-breakpoint
CREATE TYPE "public"."story_type" AS ENUM('movie', 'series', 'game', 'anime', 'music', 'book', 'other');--> statement-breakpoint
CREATE TABLE "stories" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "stories_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"link_id" integer NOT NULL,
	"category_id" integer,
	"type" "story_type" DEFAULT 'movie' NOT NULL,
	"title" varchar(120) NOT NULL,
	"description" varchar(280) DEFAULT '' NOT NULL,
	"availability" "story_availability" DEFAULT 'out_now' NOT NULL,
	"release_date" date,
	"cta_label" varchar(40) DEFAULT '' NOT NULL,
	"cta_url" text DEFAULT '' NOT NULL,
	"poster_key" varchar(120),
	"duration" smallint DEFAULT 7 NOT NULL,
	"status" "story_status" DEFAULT 'draft' NOT NULL,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_by" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "stories" ADD CONSTRAINT "stories_link_id_links_id_fk" FOREIGN KEY ("link_id") REFERENCES "public"."links"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stories" ADD CONSTRAINT "stories_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stories" ADD CONSTRAINT "stories_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "stories_public_idx" ON "stories" USING btree ("status","sort_order","id");--> statement-breakpoint
CREATE INDEX "stories_link_idx" ON "stories" USING btree ("link_id");--> statement-breakpoint
CREATE INDEX "stories_category_idx" ON "stories" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "stories_created_by_idx" ON "stories" USING btree ("created_by");