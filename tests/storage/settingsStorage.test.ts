import { describe, expect, test } from "bun:test";

import { setUnit } from "../../src/storage/settingsStorage.ts";
import { makeConfig } from "../helpers/fixtures.ts";

describe("setUnit", () => {
  test("cambia la unidad sin mutar la configuración original", () => {
    const original = makeConfig({ unit: "celsius" });
    const updated = setUnit(original, "fahrenheit");

    expect(updated).not.toBe(original);
    expect(updated.unit).toBe("fahrenheit");
    expect(original.unit).toBe("celsius");
  });

  test("conserva el resto de campos", () => {
    const original = makeConfig({
      unit: "fahrenheit",
      defaultCityId: 5,
      cities: [
        {
          id: 5,
          name: "Ottawa",
          latitude: 45.4,
          longitude: -75.7,
        },
      ],
    });
    const updated = setUnit(original, "celsius");

    expect(updated.cities).toBe(original.cities);
    expect(updated.defaultCityId).toBe(5);
    expect(updated.version).toBe(1);
  });

  test("permite establecer la misma unidad", () => {
    const original = makeConfig({ unit: "fahrenheit" });

    expect(setUnit(original, "fahrenheit")).toEqual(original);
  });
});
