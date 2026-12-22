import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/api/config";

/** The public pages. The dashboard is behind sign-in and is not listed. */
const PATHS = [
  "",
  "/demo",
  "/how-it-works",
  "/pricing",
  "/security",
  "/docs",
  "/changelog",
  "/privacy",
  "/terms",
  "/dpa",
  "/login",
  "/register",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PATHS.map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: path === "/changelog" ? "weekly" : "monthly",
    priority: path === "" ? 1 : 0.6,
  }));
}
