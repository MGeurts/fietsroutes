import { normalizeSearch } from "../domain/places";
import { useMemo, useState } from "react";
import { Bike, Zap, Star, FolderOpen, Check, Trash2, Upload, Download, QrCode } from "lucide-react";
import { QrRouteImport } from "./QrRouteImport";
import type { SharedRouteInput } from "../domain/sharing";
import { Modal } from "./Modal";
import { downloadFile } from "../domain/gpx";
import type { SavedRoute } from "../domain/storage";
import type { Network } from "../domain/network";
import { LibraryRoutePreview } from "./LibraryRoutePreview";
const batchSize = 8;
interface Props {
  network: Network | null;
  library: SavedRoute[];
  activeId: string | null;
  onPersist: (routes: SavedRoute[]) => boolean;
  onOpen: (route: SavedRoute) => void;
  onDeactivate: () => void;
  onImport: () => void;
  onImportQr: (route: SharedRouteInput) => void;
  onClose: () => void;
}
export function LibraryDialog({
  network,
  library,
  activeId,
  onPersist,
  onOpen,
  onDeactivate,
  onImport,
  onImportQr,
  onClose,
}: Props) {
  const [libraryQuery, setLibraryQuery] = useState("");
  const [qrImport, setQrImport] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [limit, setLimit] = useState(batchSize);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const pending = library.find((route) => route.id === deleteId);
  const query = normalizeSearch(libraryQuery);
  const matches = useMemo(
    () =>
      library
        .filter(
          (r) =>
            (!favoritesOnly || r.favorite) && (!query || normalizeSearch(r.name).includes(query)),
        )
        .sort(
          (a, b) =>
            Number(b.favorite) - Number(a.favorite) || b.updatedAt.localeCompare(a.updatedAt),
        ),
    [library, query, favoritesOnly],
  );
  if (qrImport) return <QrRouteImport onImport={onImportQr} onClose={() => setQrImport(false)} />;
  return (
    <Modal title="Mijn routes" close={onClose}>
      <p className="muted">
        Je routes worden op dit apparaat bewaard.
        <br />
        Gebruik een backup om ze over te zetten.
      </p>
      {library.length > 0 && (
        <>
          <input
            type="search"
            className="name-input"
            placeholder="Zoek in je routes"
            aria-label="Zoek in je routes"
            value={libraryQuery}
            onChange={(e) => {
              setLibraryQuery(e.target.value);
              setLimit(batchSize);
            }}
          />
          <div className="library-filters">
            <button
              aria-pressed={favoritesOnly}
              onClick={() => {
                setFavoritesOnly(!favoritesOnly);
                setLimit(batchSize);
              }}
            >
              <Star size={16} fill={favoritesOnly ? "currentColor" : "none"} /> Favorieten
            </button>
            <span role="status">
              {matches.length} van {library.length} routes
            </span>
          </div>
        </>
      )}
      <div className="library-list">
        {library.length > 0 && !matches.length && (
          <div className="empty-route">
            <p>
              {favoritesOnly && !query ? "Je hebt nog geen favorieten." : "Geen routes gevonden."}
            </p>
            <button
              onClick={() => {
                setLibraryQuery("");
                setFavoritesOnly(false);
                setLimit(batchSize);
              }}
            >
              Alle routes tonen
            </button>
          </div>
        )}
        {library.length === 0 && (
          <div className="empty-route">
            <FolderOpen size={32} />
            <h3>Je eerste route wacht op je</h3>
            <p>Plan een tocht en kies Bewaren.</p>
          </div>
        )}
        {matches.slice(0, limit).map((r) => (
          <div className={`library-item ${r.id === activeId ? "is-active" : ""}`} key={r.id}>
            <button
              aria-label={"Favoriet voor " + r.name}
              aria-pressed={r.favorite}
              onClick={() =>
                onPersist(
                  library.map((item) =>
                    item.id === r.id ? { ...item, favorite: !item.favorite } : item,
                  ),
                )
              }
            >
              <Star size={20} fill={r.favorite ? "#f4bd42" : "none"} />
            </button>
            <button className="library-open" onClick={() => onOpen(r)}>
              <strong>{r.name}</strong>
              <LibraryRoutePreview route={r} network={network} />
              <span
                className="library-bike-profile"
                title={`Bewaard met ${r.speed === undefined ? "standaardprofiel: " : ""}${({ 15: "Stadsfiets", 18: "Toerfiets", 20: "E-bike", 25: "Racefiets" } as Record<number, string>)[r.speed ?? 20]} · ${r.speed ?? 20} km/u`}
              >
                <span className="library-bike-icon" aria-hidden="true">
                  <Bike size={18} />
                  {(r.speed ?? 20) === 20 && <Zap size={10} />}
                </span>
                {
                  (
                    {
                      15: "Stadsfiets",
                      18: "Toerfiets",
                      20: "E-bike",
                      25: "Racefiets",
                    } as Record<number, string>
                  )[r.speed ?? 20]
                }
              </span>
              {r.id === activeId && (
                <span className="library-active-label">
                  <Check size={12} aria-hidden="true" />
                  Geopend
                </span>
              )}
              <small>{r.stops.length} gekozen knooppunten</small>
              <small>
                {new Date(r.updatedAt).toLocaleString("nl-BE", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                })}
              </small>
            </button>
            <button
              aria-label={`Route ${r.name} verwijderen`}
              onClick={() => {
                setDeleteFailed(false);
                setDeleteId(r.id);
              }}
            >
              <Trash2 size={18} />
            </button>
          </div>
        ))}
        {matches.length > limit && (
          <button className="library-more" onClick={() => setLimit(limit + batchSize)}>
            Meer routes tonen ({matches.length - limit} resterend)
          </button>
        )}
      </div>
      <div className="modal-actions library-actions">
        <button title="Backup importeren" aria-label="Backup importeren" onClick={onImport}>
          <Upload size={18} />
          <span>Backup importeren</span>
        </button>
        <button
          title="Backup downloaden"
          aria-label="Backup downloaden"
          disabled={!library.length}
          onClick={() =>
            downloadFile(
              JSON.stringify({ version: 1, routes: library }, null, 2),
              "fietsroutes-backup.json",
              "application/json",
            )
          }
        >
          <Download size={18} />
          <span>Backup downloaden</span>
        </button>
        <button
          className="library-qr-action"
          title="QR-code scannen"
          aria-label="QR-code scannen"
          onClick={() => setQrImport((value) => !value)}
        >
          <QrCode size={18} />
          <span>QR-code scannen</span>
        </button>
      </div>
      {pending && (
        <Modal title="Route verwijderen" close={() => setDeleteId(null)}>
          <p className="unsaved-route-name">{pending.name}</p>
          <p>Wil je deze route uit je bibliotheek verwijderen?</p>
          <p className="muted">
            {pending.id === activeId && "De route blijft open op de kaart. "}
            Je kunt het verwijderen niet ongedaan maken.
          </p>
          {deleteFailed && (
            <p role="alert" className="missing-start">
              De route is niet verwijderd. Controleer de browseropslag en probeer opnieuw.
            </p>
          )}
          <div className="modal-actions unsaved-actions">
            <button onClick={() => setDeleteId(null)}>Annuleren</button>
            <button
              className="danger"
              onClick={() => {
                if (!onPersist(library.filter((item) => item.id !== pending.id))) {
                  setDeleteFailed(true);
                  return;
                }
                if (activeId === pending.id) onDeactivate();
                setDeleteId(null);
              }}
            >
              <Trash2 size={18} />
              Verwijderen
            </button>
          </div>
        </Modal>
      )}
    </Modal>
  );
}
