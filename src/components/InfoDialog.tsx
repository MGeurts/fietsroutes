import { Modal } from "./Modal";
import type { RegionSummary } from "../domain/network";
export function InfoDialog({
  regions,
  onClose,
}: {
  regions?: RegionSummary[];
  onClose: () => void;
}) {
  return (
    <Modal title="Over Fietsroutes" close={onClose}>
      <p className="app-version">v{__APP_VERSION__}</p>
      <div className="info-content">
        <p>
          Plan via het fietsnetwerk van Vlaanderen en Nederlands Limburg. De blauwe lijn volgt de
          meegeleverde trajectgeometrie.
        </p>
        <h3>Netwerkgegevens</h3>
        {regions?.map((region) => (
          <section key={region.name}>
            <h4>{region.name}</h4>
            <ul className="network-details">
              <li>Snapshot van {new Date(region.fetchedAt).toLocaleDateString("nl-BE")}</li>
              <li>{region.numbered.toLocaleString("nl-BE")} genummerde knooppunten</li>
              <li>{region.edges.toLocaleString("nl-BE")} beschikbare trajecten</li>
              {region.oneWay !== null && (
                <li>{region.oneWay.toLocaleString("nl-BE")} éénrichtingstrajecten</li>
              )}
              <li>{region.excluded.toLocaleString("nl-BE")} uitgesloten brontrajecten</li>
            </ul>
            {region.oneWay === null && (
              <p className="muted">
                De bron geeft geen rijrichting op. De planner behandelt deze trajecten als
                tweerichtingsverbindingen.
              </p>
            )}
          </section>
        ))}
        <h3>Toeristische plaatsen</h3>
        <p>
          {__TOURISM_METADATA__.count.toLocaleString("nl-BE")} unieke plaatsen uit OpenStreetMap
          rond de fietsnetwerken van Vlaanderen en Nederlands Limburg. Overlappende OSM-objecten
          worden één keer getoond.
        </p>
        <ul>
          <li>
            Plaatsnamen bij zoekresultaten:{" "}
            <a href="https://www.geonames.org/" target="_blank" rel="noopener noreferrer">
              GeoNames
            </a>{" "}
            ·{" "}
            <a
              href="https://creativecommons.org/licenses/by/4.0/"
              target="_blank"
              rel="noopener noreferrer"
            >
              CC BY 4.0
            </a>{" "}
            (geografisch gefilterd).
          </li>
          {__TOURISM_METADATA__.sources.map((source) => (
            <li key={source.name}>
              {source.name}: {source.count.toLocaleString("nl-BE")} plaatsen ·{" "}
              {new Date(source.fetchedAt).toLocaleDateString("nl-BE")}
            </li>
          ))}
        </ul>
        <h3>Op je mobiele telefoon</h3>
        <p>
          Installeer via je browsermenu (Toevoegen aan beginscherm). Na de eerste volledige online
          laadbeurt zijn de app en het netwerk offline beschikbaar in de productieversie. Bewaarde
          routes blijven op dit apparaat.
        </p>
        <p>
          Kaarttegels vereisen internet. De gestippelde aanrijroute volgt fietsbare wegen via
          BRouter; daarvoor worden je locatie en het startpunt naar BRouter gestuurd. GPS werkt
          zolang de app op de voorgrond staat; achtergrondnavigatie en gesproken afslagaanwijzingen
          zijn nog niet beschikbaar.
        </p>
        <h3>Uitwisseling</h3>
        <p>
          GPX exporteert het traject en de gekozen knooppunten. GPX uit deze app kan opnieuw worden
          bewerkt; externe GPX-koppeling volgt later. Deellinks bevatten de gekozen punten en worden
          opnieuw berekend.
        </p>
        <ul className="source-links">
          <li>
            <a
              href="https://metadata.vlaanderen.be/srv/api/records/c91e9b9d-6465-4dec-beeb-16fdc6d759a0"
              target="_blank"
              rel="noopener noreferrer"
            >
              Toerisme Vlaanderen (netwerkbron en licentie)
            </a>
          </li>
          <li>
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
            >
              © OpenStreetMap-bijdragers
            </a>
          </li>
          <li>
            <a
              href="https://toerismevlaanderen.be/nl/cijfers/open-data"
              target="_blank"
              rel="noopener noreferrer"
            >
              Toerisme Vlaanderen &amp; provincies
            </a>
          </li>
          <li>
            <a href="https://www.cyclosm.org/" target="_blank" rel="noopener noreferrer">
              CyclOSM
            </a>
          </li>
          <li>
            <a href="https://leafletjs.com/" target="_blank" rel="noopener noreferrer">
              Leaflet
            </a>
          </li>
        </ul>
      </div>
    </Modal>
  );
}
