import { useEffect, useRef, useState } from "react";
import { parseRouteShareUrl, type SharedRouteInput } from "../domain/sharing";

interface Props {
  onImport: (route: SharedRouteInput) => void;
  onClose: () => void;
}

export function QrRouteImport({ onImport, onClose }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [scanning, setScanning] = useState(false),
    [error, setError] = useState("");
  const [candidate, setCandidate] = useState<SharedRouteInput | null>(null),
    [link, setLink] = useState("");
  const alive = useRef(true),
    uploadGeneration = useRef(0);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      uploadGeneration.current++;
    };
  }, []);
  function decode(value: string) {
    setScanning(false);
    try {
      setCandidate(parseRouteShareUrl(value));
      setError("");
    } catch (cause) {
      setCandidate(null);
      setError((cause as Error).message);
    }
  }
  useEffect(() => {
    if (!scanning) return;
    let disposed = false,
      stream: MediaStream | undefined,
      timer: ReturnType<typeof setTimeout> | undefined;
    const canvas = document.createElement("canvas"),
      context = canvas.getContext("2d", { willReadFrequently: true });
    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia || !context)
          throw Error("Camera niet beschikbaar. Kies een QR-afbeelding of plak de deellink.");
        const decodeQr = (await import("jsqr")).default;
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (disposed) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        const preview = video.current!;
        preview.srcObject = stream;
        await preview.play();
        if (disposed) return;
        function scan() {
          if (disposed) return;
          try {
            if (preview.videoWidth && preview.videoHeight) {
              const scale = Math.min(1, 1280 / Math.max(preview.videoWidth, preview.videoHeight));
              canvas.width = Math.round(preview.videoWidth * scale);
              canvas.height = Math.round(preview.videoHeight * scale);
              context!.drawImage(preview, 0, 0, canvas.width, canvas.height);
              const pixels = context!.getImageData(0, 0, canvas.width, canvas.height);
              const result = decodeQr(pixels.data, pixels.width, pixels.height);
              if (result) {
                decode(result.data);
                return;
              }
            }
          } catch {
            stream?.getTracks().forEach((track) => track.stop());
            setScanning(false);
            setError("QR-code lezen is niet gelukt. Kies een afbeelding of probeer opnieuw.");
            return;
          }
          timer = setTimeout(scan, 250);
        }
        scan();
      } catch (cause) {
        stream?.getTracks().forEach((track) => track.stop());
        if (!disposed) {
          setScanning(false);
          setError(
            cause instanceof Error && cause.name === "NotAllowedError"
              ? "Geen cameratoegang. Geef toestemming of kies een QR-afbeelding."
              : "Camera starten is niet gelukt. Kies een QR-afbeelding of plak de deellink.",
          );
        }
      }
    }
    void start();
    return () => {
      disposed = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [scanning]);
  async function image(file?: File) {
    if (!file) return;
    const generation = ++uploadGeneration.current;
    setScanning(false);
    setError("");
    setCandidate(null);
    let bitmap: ImageBitmap | undefined;
    try {
      if (file.size > 10000000) throw Error("Kies een QR-afbeelding kleiner dan 10 MB.");
      bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw Error("Afbeelding lezen is niet beschikbaar.");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      const result = (await import("jsqr")).default(pixels.data, pixels.width, pixels.height);
      if (!result) throw Error("Geen QR-code gevonden. Kies een scherpere afbeelding.");
      if (alive.current && generation === uploadGeneration.current) decode(result.data);
    } catch (cause) {
      if (alive.current && generation === uploadGeneration.current)
        setError(cause instanceof Error ? cause.message : "Afbeelding lezen is niet gelukt.");
    } finally {
      bitmap?.close();
    }
  }
  return (
    <section className="qr-route-import" aria-label="Route via QR-code importeren">
      <h3>QR-code importeren</h3>
      <p>
        Scan de QR-code van een gedeelde route. De route wordt na bevestiging aan Mijn routes
        toegevoegd.
      </p>
      <div className="modal-actions">
        <button
          onClick={() => {
            uploadGeneration.current++;
            setCandidate(null);
            setError("");
            setScanning((value) => !value);
          }}
        >
          {scanning ? "Camera stoppen" : "Camera starten"}
        </button>
        <button onClick={onClose}>Sluiten</button>
      </div>
      {scanning && (
        <video
          ref={video}
          autoPlay
          muted
          playsInline
          className="qr-camera"
          aria-label="QR-camera"
        />
      )}
      <label className="field-label" htmlFor="qr-image">
        QR-afbeelding kiezen
      </label>
      <input
        id="qr-image"
        type="file"
        accept="image/*"
        onChange={(e) => {
          void image(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <label className="field-label" htmlFor="qr-link">
        Of plak de deellink
      </label>
      <input
        id="qr-link"
        className="name-input"
        value={link}
        onChange={(e) => {
          uploadGeneration.current++;
          setLink(e.target.value);
          setCandidate(null);
        }}
      />
      <button
        disabled={!link.trim()}
        onClick={() => {
          uploadGeneration.current++;
          decode(link);
        }}
      >
        Link lezen
      </button>
      {candidate && (
        <div>
          <p>
            <strong>{candidate.name}</strong> · {candidate.stops.length} routepunten
          </p>
          <button
            className="primary"
            onClick={() => {
              try {
                onImport(candidate);
                onClose();
              } catch (cause) {
                setError((cause as Error).message);
              }
            }}
          >
            Route importeren
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
