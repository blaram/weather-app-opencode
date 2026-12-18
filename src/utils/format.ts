import type { City } from "../types/City.ts";
import type { Unit } from "../types/Config.ts";
import type { ForecastDay } from "../types/Weather.ts";

export function unitSymbol(unit: Unit): string {
  return unit === "celsius" ? "°C" : "°F";
}

export function formatTemperature(value: number, unit: Unit): string {
  const rounded = Math.round(value * 10) / 10;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);

  return `${text} ${unitSymbol(unit)}`;
}

export function cityLabel(city: City): string {
  const parts = [city.name];

  if (city.admin1 && city.admin1 !== city.name) {
    parts.push(city.admin1);
  }

  if (city.country) {
    parts.push(city.country);
  }

  return parts.join(", ");
}

function weatherDescription(code: number): string {
  if (code === 0) return "Despejado";
  if (code === 1) return "Mayormente despejado";
  if (code === 2) return "Parcialmente nublado";
  if (code === 3) return "Nublado";
  if (code === 45 || code === 48) return "Niebla";
  if (code === 51 || code === 53 || code === 55) return "Llovizna";
  if (code === 56 || code === 57) return "Llovizna helada";
  if (code === 61) return "Lluvia ligera";
  if (code === 63) return "Lluvia moderada";
  if (code === 65) return "Lluvia intensa";
  if (code === 66 || code === 67) return "Lluvia helada";
  if (code === 71) return "Nieve ligera";
  if (code === 73) return "Nieve moderada";
  if (code === 75) return "Nieve intensa";
  if (code === 77) return "Granizo fino";
  if (code === 80) return "Chubascos ligeros";
  if (code === 81) return "Chubascos moderados";
  if (code === 82) return "Chubascos intensos";
  if (code === 85) return "Chubascos de nieve";
  if (code === 86) return "Nieve intensa";
  if (code === 95) return "Tormenta";
  if (code === 96 || code === 99) return "Tormenta con granizo";
  return "Condición desconocida";
}

function formatDayLabel(date: string, index: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const utcDate = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
  const weekday = new Intl.DateTimeFormat("es-ES", {
    weekday: "short",
    timeZone: "UTC",
  }).format(utcDate);
  const monthLabel = new Intl.DateTimeFormat("es-ES", {
    month: "short",
    timeZone: "UTC",
  }).format(utcDate);
  const dayNumber = String(day ?? "").padStart(2, "0");
  const label = `${weekday} ${dayNumber} ${monthLabel}`;

  if (index === 0) return `Hoy    ${label}`;
  if (index === 1) return `Mañana ${label}`;
  return `       ${label}`;
}

function pad(text: string, width: number): string {
  return text.length >= width ? text : `${text}${" ".repeat(width - text.length)}`;
}

export function renderForecast(
  city: City,
  days: ForecastDay[],
  unit: Unit,
): string {
  const header = `  ${cityLabel(city)} — Pronóstico de 7 días`;
  const columns = `  ${pad("Día", 20)}  ${pad("Clima", 22)}  ${pad("Mín / Máx", 15)}  Lluvia`;
  const rows = days.map((day, index) => {
    const minMax = `${formatTemperature(day.min, unit)} / ${formatTemperature(day.max, unit)}`;
    const rain =
      day.precipitationProbabilityMax === null
        ? "—"
        : `${Math.round(day.precipitationProbabilityMax)} %`;

    return `  ${pad(formatDayLabel(day.date, index), 20)}  ${pad(weatherDescription(day.weatherCode), 22)}  ${pad(minMax, 15)}  ${rain}`;
  });

  return [header, "", columns, ...rows].join("\n");
}
