/** Fehlermeldungen der Seite (Sprachausgabe) ins Server-Log schreiben. */
export async function POST(req: Request) {
  const text = (await req.text()).slice(0, 4000);
  console.log("Seite meldet:", text);
  return new Response(null, { status: 204 });
}
