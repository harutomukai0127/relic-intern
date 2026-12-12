import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "IdeaPool — 知識を貯める。混ぜる。ひらめく。",
    short_name: "IdeaPool",
    description: "日常の知識を貯めて組み合わせ、新しい事業アイデアを生み出す思考空間",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f6f9",
    theme_color: "#6b5ce7",
    lang: "ja",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
