import { Modal } from "./Modal";
import { Check } from "lucide-react";
export function LayersDialog({
  tileLayer,
  onChoose,
  onClose,
}: {
  tileLayer: string;
  onChoose: (layer: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal title="Kaartlagen" close={onClose}>
      <p className="muted">Kies je favoriete achtergrondkaart.</p>
      <div className="layer-options">
        {[
          {
            id: "osm",
            title: "Standard (OSM)",
            badge: "Basiskaart",
            description: "Klassieke kaartweergave van OpenStreetMap.",
          },
          {
            id: "network",
            title: "OSM + Fietsnetwerk",
            badge: "Standaard",
            description: "OpenStreetMap met de officiële fietsknooppuntverbindingen.",
          },
          {
            id: "cycle",
            title: "CyclOSM",
            badge: "Fietskaart",
            description: "Fietsgerichte kaart met fietsinfrastructuur en reliëf.",
          },
          {
            id: "satellite",
            title: "Satelliet",
            badge: "Luchtbeelden",
            description: "Satelliet- en luchtbeelden van Esri met fietsknooppunten en je route.",
          },
        ].map((layer) => (
          <button
            key={layer.id}
            className={`layer-option ${layer.id}`}
            aria-pressed={tileLayer === layer.id}
            onClick={() => {
              onChoose(layer.id);
              onClose();
            }}
          >
            <span className="layer-option-title">
              <strong>{layer.title}</strong>
              <small>{layer.badge}</small>
              {tileLayer === layer.id && <Check size={20} />}
            </span>
            <span className="layer-option-description">{layer.description}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}
