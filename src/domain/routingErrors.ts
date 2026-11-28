/** Expected routing failure; callers may try another candidate. */
export class NoRouteError extends Error {
  constructor() {
    super(
      "Geen aaneengesloten verbinding gevonden in de toegestane rijrichting van het officiële netwerk. Kies een ander knooppunt.",
    );
    this.name = "NoRouteError";
  }
}

/** Invalid input is not a disconnected candidate and must remain visible. */
export class UnknownJunctionError extends Error {
  constructor() {
    super("Een knooppunt is niet meer beschikbaar.");
    this.name = "UnknownJunctionError";
  }
}
