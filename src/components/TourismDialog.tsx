import { Modal } from "./Modal";
import { tourismCategories } from "../domain/tourism";
import type { Dispatch, SetStateAction } from "react";
export function TourismDialog({
  tourismEnabled,
  setTourismEnabled,
  tourismFilter,
  setTourismFilter,
  alongRoute,
  setAlongRoute,
  valid,
  onClose,
}: {
  tourismEnabled: boolean;
  setTourismEnabled: (value: boolean) => void;
  tourismFilter: string[];
  setTourismFilter: Dispatch<SetStateAction<string[]>>;
  alongRoute: boolean;
  setAlongRoute: (value: boolean) => void;
  valid: boolean;
  onClose: () => void;
}) {
  return (
    <Modal title="Toerisme" close={onClose}>
      <label className="tourism-choice">
        <input
          type="checkbox"
          checked={tourismEnabled}
          onChange={(e) => setTourismEnabled(e.target.checked)}
        />
        Toeristische plaatsen tonen
      </label>
      <fieldset className="tourism-options">
        <legend>Wat wil je zien?</legend>
        {Object.entries(tourismCategories).map(([key, category]) => (
          <label className="tourism-choice" key={key}>
            <input
              type="checkbox"
              checked={tourismFilter.includes(key)}
              onChange={(e) =>
                setTourismFilter((current) =>
                  e.target.checked ? [...current, key] : current.filter((c) => c !== key),
                )
              }
            />
            <span aria-hidden="true">{category.symbol}</span>
            {category.label}
          </label>
        ))}
      </fieldset>
      <label className="tourism-choice">
        <input
          type="checkbox"
          checked={alongRoute}
          onChange={(e) => setAlongRoute(e.target.checked)}
        />
        Alleen langs mijn route (binnen 500 m)
      </label>
      {alongRoute && !valid && (
        <p className="muted">Plan eerst een route om plaatsen erlangs te zien.</p>
      )}
      <p className="muted">
        De routelijst toont bezienswaardigheden, toiletten en drinkwater binnen 50 meter. Een
        gekozen pauzeplaats blijft altijd in je route.
      </p>
      <button className="primary" onClick={onClose}>
        Klaar
      </button>
    </Modal>
  );
}
