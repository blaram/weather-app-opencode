import { describe, expect, test } from "bun:test";

import {
  hasCity,
  addCity,
  removeCity,
  setDefaultCity,
} from "../../src/storage/citiesStorage.ts";
import {
  buenosAires,
  madrid,
  makeCity,
  makeConfig,
  ottawa,
} from "../helpers/fixtures.ts";

describe("hasCity", () => {
  test("detecta una ciudad por id", () => {
    const config = makeConfig({ cities: [madrid] });

    expect(hasCity(config, makeCity({ ...madrid }))).toBe(true);
  });

  test("detecta una ciudad por coordenadas aunque cambie el id", () => {
    const config = makeConfig({ cities: [madrid] });
    const samePlace = makeCity({ ...madrid, id: 999 });

    expect(hasCity(config, samePlace)).toBe(true);
  });

  test("devuelve false si no está guardada", () => {
    const config = makeConfig({ cities: [madrid] });

    expect(hasCity(config, ottawa)).toBe(false);
  });

  test("devuelve false sin ciudades", () => {
    expect(hasCity(makeConfig(), madrid)).toBe(false);
  });
});

describe("addCity", () => {
  test("agrega la ciudad sin mutar la configuración original", () => {
    const original = makeConfig({ cities: [madrid] });
    const updated = addCity(original, ottawa);

    expect(updated).not.toBe(original);
    expect(updated.cities).toEqual([madrid, ottawa]);
    expect(original.cities).toEqual([madrid]);
  });

  test("establece la primera ciudad como default", () => {
    const updated = addCity(makeConfig(), madrid);

    expect(updated.defaultCityId).toBe(madrid.id);
  });

  test("respeta el default existente al agregar otra ciudad", () => {
    const updated = addCity(
      makeConfig({ cities: [madrid], defaultCityId: madrid.id }),
      ottawa,
    );

    expect(updated.defaultCityId).toBe(madrid.id);
    expect(updated.cities).toEqual([madrid, ottawa]);
  });

  test("no duplica una ciudad con el mismo id", () => {
    const original = makeConfig({ cities: [madrid], defaultCityId: madrid.id });

    expect(addCity(original, makeCity({ ...madrid }))).toBe(original);
  });

  test("no duplica una ciudad con las mismas coordenadas", () => {
    const original = makeConfig({ cities: [madrid], defaultCityId: madrid.id });

    expect(addCity(original, makeCity({ ...madrid, id: 77 }))).toBe(original);
  });
});

describe("removeCity", () => {
  test("elimina la ciudad indicada y conserva las demás", () => {
    const original = makeConfig({
      cities: [madrid, ottawa, buenosAires],
      defaultCityId: madrid.id,
    });
    const updated = removeCity(original, ottawa.id);

    expect(updated).not.toBe(original);
    expect(updated.cities).toEqual([madrid, buenosAires]);
    expect(original.cities).toHaveLength(3);
  });

  test("limpia el default si se elimina la ciudad default", () => {
    const updated = removeCity(
      makeConfig({ cities: [madrid, ottawa], defaultCityId: madrid.id }),
      madrid.id,
    );

    expect(updated.cities).toEqual([ottawa]);
    expect(updated.defaultCityId).toBeNull();
  });

  test("conserva el default si se elimina otra ciudad", () => {
    const updated = removeCity(
      makeConfig({ cities: [madrid, ottawa], defaultCityId: madrid.id }),
      ottawa.id,
    );

    expect(updated.defaultCityId).toBe(madrid.id);
  });

  test("devuelve la misma configuración si el id no existe", () => {
    const original = makeConfig({ cities: [madrid], defaultCityId: madrid.id });

    expect(removeCity(original, 12345)).toBe(original);
  });
});

describe("setDefaultCity", () => {
  test("cambia el default a una ciudad guardada", () => {
    const original = makeConfig({
      cities: [madrid, ottawa],
      defaultCityId: madrid.id,
    });
    const updated = setDefaultCity(original, ottawa.id);

    expect(updated).not.toBe(original);
    expect(updated.defaultCityId).toBe(ottawa.id);
    expect(original.defaultCityId).toBe(madrid.id);
  });

  test("devuelve la misma configuración si la ciudad no está guardada", () => {
    const original = makeConfig({ cities: [madrid], defaultCityId: madrid.id });

    expect(setDefaultCity(original, 999)).toBe(original);
  });
});
