const loadedFontStylesheets = new Map<string, HTMLLinkElement>();

export function loadGoogleFontStylesheet(
  family: string,
  weight?: number,
  italic = false,
) {
  const key = italic
    ? `${family}:ital,wght@1,${weight ?? 400}`
    : weight
      ? `${family}:wght@${weight}`
      : family;
  if (loadedFontStylesheets.has(key)) return;

  const url = new URL("https://fonts.googleapis.com/css2");
  url.searchParams.set("family", key);
  url.searchParams.set("display", "swap");

  const stylesheet = document.createElement("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = url.toString();
  stylesheet.onerror = () => {
    if (italic) {
      // Fonts without an italic face fall back to a synthesized slant.
      loadGoogleFontStylesheet(family, weight);
      return;
    }
    console.error(`Could not load Google Font "${key}".`);
    loadedFontStylesheets.delete(key);
    stylesheet.remove();
  };

  loadedFontStylesheets.set(key, stylesheet);
  document.head.append(stylesheet);
}
