import { createPageMetadata } from "../metadata";

export const metadata = createPageMetadata(
  "Canvas",
  "An interactive canvas in your Supasight visual workspace.",
  true,
);

export default function CanvasLayout({ children }: LayoutProps<"/[id]">) {
  return children;
}
