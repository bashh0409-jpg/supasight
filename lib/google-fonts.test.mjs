import assert from "node:assert/strict";
import test from "node:test";
import {
  parseFontCatalogQuery,
  parseGoogleFontsResponse,
  searchGoogleFonts,
} from "./google-fonts.ts";

test("catalog projection returns metadata without upstream font file URLs", () => {
  const fonts = parseGoogleFontsResponse({
    items: [
      {
        family: "Inter",
        category: "sans-serif",
        variants: ["regular", "700"],
        subsets: ["latin"],
        files: { regular: "https://fonts.example/font.woff2" },
        menu: "https://fonts.example/menu.woff2",
      },
    ],
  });

  assert.deepEqual(fonts, [
    {
      family: "Inter",
      category: "sans-serif",
      variants: ["regular", "700"],
      subsets: ["latin"],
    },
  ]);
  assert.equal("files" in fonts[0], false);
  assert.equal("menu" in fonts[0], false);
});

test("catalog returns every family and search returns all case-insensitive matches", () => {
  const fonts = parseGoogleFontsResponse({
    items: [
      {
        family: "Inter",
        category: "sans-serif",
        variants: ["regular"],
        subsets: ["latin"],
      },
      {
        family: "Inter Tight",
        category: "sans-serif",
        variants: ["regular"],
        subsets: ["latin"],
      },
      {
        family: "Roboto",
        category: "sans-serif",
        variants: ["regular"],
        subsets: ["latin"],
      },
      {
        family: "Inter Display",
        category: "sans-serif",
        variants: ["regular"],
        subsets: ["latin"],
      },
    ],
  });
  const allFontsQuery = parseFontCatalogQuery(new URLSearchParams());

  assert.equal(allFontsQuery.ok, true);
  if (!allFontsQuery.ok) return;
  assert.equal(searchGoogleFonts(fonts, allFontsQuery.query).length, 4);

  const searchQuery = parseFontCatalogQuery(new URLSearchParams("q=INTER"));
  assert.equal(searchQuery.ok, true);
  if (!searchQuery.ok) return;

  assert.deepEqual(
    searchGoogleFonts(fonts, searchQuery.query).map(({ family }) => family),
    ["Inter", "Inter Tight", "Inter Display"],
  );
});

test("catalog query rejects oversized search text", () => {
  assert.equal(
    parseFontCatalogQuery(new URLSearchParams(`q=${"a".repeat(101)}`)).ok,
    false,
  );
});
