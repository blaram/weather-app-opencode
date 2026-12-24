function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const ottawaResult = {
  id: 6094817,
  name: "Ottawa",
  latitude: 45.41117,
  longitude: -75.69812,
  country: "Canadá",
  admin1: "Ontario",
};

const dates = [
  "2026-01-01",
  "2026-01-02",
  "2026-01-03",
  "2026-01-04",
  "2026-01-05",
  "2026-01-06",
  "2026-01-07",
];
const weatherCodes = [0, 1, 2, 3, 61, 71, 95];
const maxCelsius = [10, 11, 12, 13, 14, 15, 16];
const minCelsius = [1, 2, 3, 4, 5, 6, 7];
const maxFahrenheit = [50, 52, 54, 55, 57, 59, 61];
const minFahrenheit = [34, 36, 37, 39, 41, 43, 45];
const precipitation = [0, 10, null, 40, 80, 20, 5];

globalThis.fetch = (async (input: string | URL | Request) => {
  const url =
    typeof input === "string"
      ? new URL(input)
      : input instanceof URL
        ? input
        : new URL(input.url);

  if (
    url.hostname === "geocoding-api.open-meteo.com" &&
    url.pathname === "/v1/search"
  ) {
    const name = (url.searchParams.get("name") ?? "").trim().toLowerCase();
    return json({ results: name === "ottawa" ? [ottawaResult] : [] });
  }

  if (
    url.hostname === "api.open-meteo.com" &&
    url.pathname === "/v1/forecast"
  ) {
    const fahrenheit =
      url.searchParams.get("temperature_unit") === "fahrenheit";

    if (url.searchParams.has("current")) {
      return json({
        current: { temperature_2m: fahrenheit ? 68 : 20 },
      });
    }

    if (url.searchParams.has("daily")) {
      return json({
        daily: {
          time: dates,
          weather_code: weatherCodes,
          temperature_2m_max: fahrenheit ? maxFahrenheit : maxCelsius,
          temperature_2m_min: fahrenheit ? minFahrenheit : minCelsius,
          precipitation_probability_max: precipitation,
        },
      });
    }
  }

  return json({ error: "not found" }, 404);
}) as typeof fetch;
