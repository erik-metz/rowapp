/** Write error reports from the page (speech output) to the server log. */
export async function POST(req: Request) {
  const text = (await req.text()).slice(0, 4000);
  console.log("Page reports:", text);
  return new Response(null, { status: 204 });
}
