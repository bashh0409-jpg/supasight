import "server-only";

export async function askCobalt(url: string, signal: AbortSignal) {
  const res = await fetch(process.env.COBALT_URL!, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Api-Key ${process.env.COBALT_API_KEY}`,
    },
    body: JSON.stringify({ url }),
    signal,
  });
  return res.json();
}
