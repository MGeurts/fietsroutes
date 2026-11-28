import { Modal } from "./Modal";

interface Props {
  name: string;
  valid: boolean;
  storageBlocked: boolean;
  error: string;
  onCancel: () => void;
  onSave: () => void;
  onDiscard: () => void;
}

export function UnsavedChangesDialog({
  name,
  valid,
  storageBlocked,
  error,
  onCancel,
  onSave,
  onDiscard,
}: Props) {
  return (
    <Modal title="Niet bewaarde wijzigingen" close={onCancel}>
      <p className="unsaved-route-name">{name.trim() || "Mijn fietsroute"}</p>
      <p>
        Deze route is nog niet bewaard.
        <br />
        Wil je ze bewaren voordat je verdergaat?
      </p>
      {!valid && (
        <p className="muted">
          Kies minstens twee verbonden knooppunten om deze route te kunnen bewaren.
        </p>
      )}
      {error && (
        <p role="alert" className="missing-start">
          {error}
        </p>
      )}
      <div className="modal-actions unsaved-actions">
        <button onClick={onCancel}>Annuleren</button>
        <button className="primary" disabled={!valid || storageBlocked} onClick={onSave}>
          Bewaren en doorgaan
        </button>
        <button className="danger" onClick={onDiscard}>
          Niet bewaren en doorgaan
        </button>
      </div>
    </Modal>
  );
}
