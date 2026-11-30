/** Separate targets, caches and locks prevent one regional refresh replacing another. */
export function tourismRegion(key = "be-vlaanderen") {
  const regions = {
    "be-vlaanderen": {
      network: "netwerk-be-vlaanderen.json",
      target: "toerisme-be-vlaanderen.json",
      cache: "tourism-import",
    },
    "nl-limburg": {
      network: "netwerk-nl-limburg.json",
      target: "toerisme-nl-limburg.json",
      cache: "tourism-import-nl-limburg",
    },
  };
  if (!Object.hasOwn(regions, key))
    throw Error("Onbekend toerismegebied. Kies be-vlaanderen of nl-limburg.");
  return regions[key];
}
