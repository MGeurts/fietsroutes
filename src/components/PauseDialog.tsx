import { Modal } from "./Modal";
import type { TourismPlace } from "../domain/tourism";
import type { usePauseProposal } from "../usePauseProposal";
const km = (meters: number) =>
  (meters / 1000).toLocaleString("nl-BE", { maximumFractionDigits: 1 });
export function PauseDialog({
  pausePlace,
  pauseMinutes,
  setPauseMinutes,
  pauseProposal,
  setPauseProposal,
  pauseBusy,
  pauseError,
  closePause,
  valid,
  riding,
  proposePause,
  onConfirm,
}: Pick<
  ReturnType<typeof usePauseProposal>,
  | "pauseMinutes"
  | "setPauseMinutes"
  | "pauseProposal"
  | "setPauseProposal"
  | "pauseBusy"
  | "pauseError"
  | "closePause"
  | "proposePause"
> & { pausePlace: TourismPlace; valid: boolean; riding: boolean; onConfirm: () => void }) {
  return (
    <Modal title="Pauzeplaats toevoegen" close={closePause}>
      <p className="unsaved-route-name">{pausePlace.name}</p>
      <label className="field-label" htmlFor="pause-minutes">
        Pauzetijd
      </label>
      <select
        className="pause-time-select"
        id="pause-minutes"
        value={pauseMinutes}
        disabled={pauseBusy}
        onChange={(e) => {
          setPauseMinutes(Number(e.target.value));
          setPauseProposal(null);
        }}
      >
        {[0, 10, 15, 20, 30, 45, 60, 90, 120].map((n) => (
          <option key={n} value={n}>
            {n === 0 ? "Geen pauzetijd" : n + " minuten"}
          </option>
        ))}
      </select>
      {!valid && <p className="muted">Plan eerst een route met minstens twee knooppunten.</p>}
      <p className="muted">
        We berekenen een fietsbare verbinding vanaf een routeknooppunt naar deze plaats en terug. De
        extra afstand en pauzetijd tellen mee. Nieuwe verbindingen worden via BRouter berekend.
      </p>
      {pauseError && (
        <p role="alert" className="missing-start">
          {pauseError}
        </p>
      )}
      {pauseProposal && (
        <p>
          Extra fietsafstand: <strong>{km(pauseProposal.extra)} km</strong> · Pauze:{" "}
          <strong>{pauseMinutes} min</strong>
        </p>
      )}
      <div className="modal-actions">
        <button onClick={closePause}>Annuleren</button>
        {pauseProposal ? (
          <button className="primary" onClick={onConfirm}>
            Pauzeplaats toevoegen
          </button>
        ) : (
          <button
            className="primary"
            disabled={pauseBusy || !valid || riding}
            onClick={() => void proposePause()}
          >
            {pauseBusy ? "Verbinding berekenen…" : "Verbinding bekijken"}
          </button>
        )}
      </div>
    </Modal>
  );
}
