export type ForecastDay = {
  date: string;
  weatherCode: number;
  min: number;
  max: number;
  precipitationProbabilityMax: number | null;
};
