import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";
import { soundCloudURL } from "./lib/soundcloud.mjs";

// Content lives in Markdown files in the repository. Empty collections render
// their designed empty states.

const writing = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/writing" }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    summary: z.string().optional(),
    deck: z.string().optional(),
    thumbnail: z.string().optional(),
    cover: z.string().optional(),
    source: z.string().url().optional(),
    topics: z.array(z.string()).max(2, "Choose at most two meaningful topics; one is enough when it tells the story.").default([]),
    soundcloud: z.string().trim().refine((value) => !value || Boolean(soundCloudURL(value)), "Use an https://soundcloud.com or https://on.soundcloud.com link.").optional(),
    draft: z.boolean().default(false),
  }),
});

const photos = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/photos" }),
  schema: z.object({
    title: z.string().optional(),
    date: z.coerce.date(),
    image: z.string(),
    alt: z.string().optional(),
    caption: z.string().optional(),
    place: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

// A curated log of things Will has listened to, watched, or read.
export const KINDS = [
  "music",
  "film",
  // "game", // Re-enable if games become a bigger part of the Enjoying section.
  "paper",
  "book",
] as const;
const enjoying = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/enjoying" }),
  schema: z.object({
    title: z.string(),
    kind: z.enum(KINDS),
    creator: z.string().optional(),
    publication: z.string().optional(),
    publicationShort: z.string().optional(),
    year: z.number().optional(),
    date: z.coerce.date().optional(),
    releaseDate: z.coerce.date().optional(),
    releaseDateSource: z.string().url().optional(),
    rating: z.number().min(0.5).max(5).multipleOf(0.5).optional(),
    liked: z.boolean().optional(),
    rewatched: z.boolean().default(false),
    spoiler: z.boolean().default(false),
    home: z.boolean().default(false),
    cover: z.string().optional(),
    link: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { writing, photos, enjoying };
