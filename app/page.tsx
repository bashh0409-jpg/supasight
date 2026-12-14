import HomePageClient from "./HomePageClient";
import { createPageMetadata } from "./metadata";

export const metadata = createPageMetadata(
  "Visual workspace for inspiration and ideas",
  "Collect inspiration, organize ideas, and shape creative projects in Supasight, your visual workspace.",
);

export default function Home() {
  return <HomePageClient />;
}
