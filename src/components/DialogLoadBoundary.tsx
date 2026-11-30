import { Component, type ReactNode } from "react";
import { Modal } from "./Modal";

/** A failed lazy chunk must not take the map or the current route down with it. */
export class DialogLoadBoundary extends Component<
  { children: ReactNode; onClose: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed)
      return (
        <Modal title="Venster niet beschikbaar" close={this.props.onClose}>
          <p>
            Dit venster kon niet worden geladen. Controleer je verbinding en herlaad de pagina om
            opnieuw te proberen.
          </p>
          <button onClick={this.props.onClose}>Sluiten</button>
        </Modal>
      );
    return this.props.children;
  }
}
