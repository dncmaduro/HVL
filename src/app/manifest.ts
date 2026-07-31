import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest { return { name: "HVL Player", short_name: "HVL", start_url: "/player", display: "standalone", background_color: "#130609", theme_color: "#130609", icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }] }; }
