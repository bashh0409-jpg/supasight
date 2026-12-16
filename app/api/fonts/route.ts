import { createClient } from "@/lib/supabase/server";
import {
  GoogleFontsCatalogError,
  getGoogleFontsCatalog,
} from "@/lib/google-fonts-api";
import {
  parseFontCatalogQuery,
  searchGoogleFonts,
} from "@/lib/google-fonts";

function errorResponse(message: string, status: number) {
  return Response.json(
    { error: message },
    {
      status,
      headers: { "Cache-Control": "private, no-store" },
    },
  );
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();

  if (authError || !auth?.claims.sub) {
    return errorResponse("Sign in to browse fonts.", 401);
  }

  const query = parseFontCatalogQuery(new URL(request.url).searchParams);
  if (!query.ok) return errorResponse(query.error, 400);

  const apiKey = process.env.GOOGLE_FONTS_API_KEY;
  if (!apiKey) {
    return errorResponse("The Google Fonts catalog is not configured.", 503);
  }

  try {
    const catalog = await getGoogleFontsCatalog(apiKey);
    return Response.json(
      { fonts: searchGoogleFonts(catalog, query.query) },
      {
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  } catch (error) {
    if (error instanceof GoogleFontsCatalogError) {
      console.error("Could not load Google Fonts catalog:", {
        kind: error.kind,
        upstreamStatus: error.upstreamStatus,
      });
    } else {
      console.error(
        "Could not load Google Fonts catalog:",
        error instanceof Error ? error.name : "Unknown error",
      );
    }

    return errorResponse(
      "The Google Fonts catalog is temporarily unavailable.",
      502,
    );
  }
}
