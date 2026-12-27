export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  if (req.method === "OPTIONS") return res.status(200).end();

  const endpoint = req.query.path || "";
  const response = await fetch(`https://open.faceit.com/data/v4${endpoint}`, {
    headers: {
      Authorization: `Bearer ${process.env.FACEIT_API_KEY}`,
      Accept: "application/json",
    },
  });

  const data = await response.json();
  res.setHeader("Cache-Control", "s-maxage=900, stale-while-revalidate");
  return res.status(response.status).json(data);
}