const token = process.env.TMDB_API_READ_TOKEN;
if (!token) throw new Error("Missing TMDB_API_READ_TOKEN");

const base = "https://api.themoviedb.org/3";
const headers = { Authorization: `Bearer ${token}`, accept: "application/json" };

async function tmdb(path) {
  const response = await fetch(`${base}${path}`, { headers });
  if (!response.ok) throw new Error(`TMDB ${response.status}: ${path}`);
  return response.json();
}

const catalog = {
  generatedAt: new Date().toISOString(),
  lists: {},
  genres: {},
  details: {},
  seasons: {},
};

const jobs = [
  ["trending_movie", "trending/movie/week"],
  ["trending_tv", "trending/tv/week"],
  ["trending_all", "trending/all/week"],
  ["movie_popular", "movie/popular"],
  ["movie_top_rated", "movie/top_rated"],
  ["movie_upcoming", "movie/upcoming"],
  ["tv_popular", "tv/popular"],
  ["tv_top_rated", "tv/top_rated"],
  ["tv_on_the_air", "tv/on_the_air"],
];

for (const [key, path] of jobs) {
  catalog.lists[key] = await tmdb(`/${path}?page=1`);
  console.log(`Fetched ${key}`);
}

for (const kind of ["movie", "tv"]) {
  const result = await tmdb(`/genre/${kind}/list`);
  catalog.genres[kind] = result.genres ?? [];
}

for (const kind of ["movie", "tv"]) {
  const key = `${kind}_`;
  const candidates = [
    ...(catalog.lists[`trending_${kind}`]?.results ?? []),
    ...(catalog.lists[`${key}popular`]?.results ?? []),
  ];
  const unique = [...new Map(candidates.map(item => [item.id, item])).values()].slice(0, 12);

  for (const item of unique) {
    try {
      const detail = await tmdb(`/${kind}/${item.id}?append_to_response=credits,videos,similar,recommendations`);
      catalog.details[`${kind}-${item.id}`] = detail;

      if (kind === "tv") {
        const firstSeason = (detail.seasons ?? []).find(s => s.season_number > 0);
        if (firstSeason) {
          try {
            catalog.seasons[`${item.id}-${firstSeason.season_number}`] =
              await tmdb(`/tv/${item.id}/season/${firstSeason.season_number}`);
          } catch (error) {
            console.warn(`Season unavailable: ${item.id}`, error.message);
          }
        }
      }
      console.log(`Fetched ${kind} detail ${item.id}`);
    } catch (error) {
      console.warn(`Detail unavailable: ${kind} ${item.id}`, error.message);
    }
  }
}

const fs = await import("node:fs/promises");
await fs.mkdir("public/data", { recursive: true });
await fs.writeFile("public/data/tmdb-catalog.json", JSON.stringify(catalog), "utf8");
console.log("TMDB static catalogue generated.");

