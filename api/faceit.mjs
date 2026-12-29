// Yalnızca sitenin gerçekten kullandığı FACEIT adreslerine izin verilir.
// Böylece başkaları bu proxy üzerinden API kotasını istediği gibi harcayamaz.
const ID = "[0-9a-zA-Z-]{36,40}";
const TEAM_ID = "194bf6d5-af8e-4a6f-842c-3db96394092d";
const ALLOWED_PATHS = [
  new RegExp(`^/teams/${TEAM_ID}$`),
  new RegExp(`^/teams/${TEAM_ID}/tournaments\\?limit=5$`),
  new RegExp(`^/players/${ID}/history\\?game=cs2&limit=20$`),
  new RegExp(`^/matches/${ID}(/stats)?$`),
  new RegExp(`^/championships/${ID}/matches\\?type=(upcoming|ongoing)&limit=100$`),
];

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  // Fazladan parametre (ör. &x=123) önbelleği atlatıp FACEIT kotasını harcatır, bu yüzden reddedilir
  if (Object.keys(req.query).some((name) => name !== "path")) {
    return res.status(400).json({ error: "Unexpected parameter" });
  }

  const endpoint = req.query.path;
  if (typeof endpoint !== "string" || !ALLOWED_PATHS.some((rule) => rule.test(endpoint))) {
    return res.status(403).json({ error: "Path not allowed" });
  }

  try {
    const response = await fetch(`https://open.faceit.com/data/v4${endpoint}`, {
      headers: {
        Authorization: `Bearer ${process.env.FACEIT_API_KEY}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(8000),
    });
    const data = await response.json();

    // Hatalar 15 dakika önbellekte kalmasın; istatistiği olmayan maçlar (404) kısa süre saklansın
    if (response.ok) res.setHeader("Cache-Control", "s-maxage=900, stale-while-revalidate=3600");
    else if (response.status === 404) res.setHeader("Cache-Control", "s-maxage=300");
    else res.setHeader("Cache-Control", "no-store");
    return res.status(response.status).json(data);
  } catch (err) {
    console.error("FACEIT isteği başarısız:", err);
    res.setHeader("Cache-Control", "no-store");
    return res.status(502).json({ error: "Upstream error" });
  }
}
