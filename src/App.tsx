import { useSimulation } from "./useSimulation";
import { DialogLoadBoundary } from "./components/DialogLoadBoundary";
import { UnsavedChangesDialog } from "./components/UnsavedChangesDialog";
import { usePauseProposal } from "./usePauseProposal";
import { Modal } from "./components/Modal";
import { useRouteHistory } from "./useRouteHistory";
import { useNetworkLoader } from "./useNetworkLoader";
import { useRouteLibrary } from "./useRouteLibrary";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Play,
  Pause,
  Bike,
  Settings2,
  Compass,
  MapPin,
  Search,
  Undo2,
  Redo2,
  RotateCcw,
  ArrowDownUp,
  Save,
  FolderOpen,
  Download,
  Upload,
  Navigation,
  LocateFixed,
  X,
  Trash2,
  Plus,
  Route as RouteIcon,
  Layers,
  ZoomIn,
  ZoomOut,
  Share2,
  Printer,
  Info,
  Check,
  Menu,
  WifiOff,
} from "lucide-react";
import {
  locateOnRoute,
  planRoute,
  type Network,
  type Position,
  type Progress,
} from "./domain/network";
import { mergeLibrary, parseBackup, readLibrary, type SavedRoute } from "./domain/storage";
import { downloadFile, exportGpx, importGpx } from "./domain/gpx";
import { copyRouteName, gpxFilename, roundTripName, suggestedRouteName } from "./domain/routeNames";
import { MapView } from "./components/MapView";
import { useDeviceLocation } from "./useDeviceLocation";
import { useApproach } from "./useApproach";
import { usePlaces } from "./usePlaces";
import { normalizeSearch, searchJunctions, searchTourism } from "./domain/places";
import { pointRoleLabels } from "./domain/pointRoles";
import { reversedRouteStops } from "./domain/reverseRoute";
import { roundTripStopsFrom } from "./domain/roundTripStart";
import { routeItinerary } from "./domain/itinerary";
import { nearbyRouteTourism } from "./domain/tourismProximity";
import { routeViewpoints } from "./domain/routeViewpoints";
import { withPauses, type PauseStop } from "./domain/pauseStops";
import { tourismCategories } from "./domain/tourism";
import type { TourismPlace, TourismSnapshot } from "./domain/tourism";
import { RoutePointList } from "./components/RoutePointList";
import { RidePanels } from "./components/RidePanels";
import { UpdateNotice } from "./components/UpdateNotice";
import { readRecovery, type RouteDraft } from "./domain/draft";
import { useRouteDraft } from "./useRouteDraft";
import { useViewportHeight } from "./useViewportHeight";
import type { CSSProperties } from "react";

const LibraryDialog = lazy(() =>
  import("./components/LibraryDialog").then((module) => ({ default: module.LibraryDialog })),
);

const RoundTripChooser = lazy(() =>
  import("./components/RoundTripChooser").then((module) => ({ default: module.RoundTripChooser })),
);

const InfoDialog = lazy(() =>
  import("./components/InfoDialog").then((module) => ({ default: module.InfoDialog })),
);

const LayersDialog = lazy(() =>
  import("./components/LayersDialog").then((module) => ({ default: module.LayersDialog })),
);

const TourismDialog = lazy(() =>
  import("./components/TourismDialog").then((module) => ({ default: module.TourismDialog })),
);

const PauseDialog = lazy(() =>
  import("./components/PauseDialog").then((module) => ({ default: module.PauseDialog })),
);

const ShareRoute = lazy(() =>
  import("./components/ShareRoute").then((module) => ({ default: module.ShareRoute })),
);

const km = (m: number) => (m / 1000).toLocaleString("nl-BE", { maximumFractionDigits: 1 });

export default function App() {
  const viewportHeight = useViewportHeight();
  const [recovery] = useState(readRecovery);
  const initial = useRef(
    new URLSearchParams(window.location.hash.slice(1)).has("route") ? null : recovery.draft,
  ).current;
  const [tourism, setTourism] = useState<TourismSnapshot | null>(null);
  const [baseNetwork, setNetwork] = useState<Network | null>(null),
    [loadingError, setLoadingError] = useState("");
  const [pauses, setPauses] = useState<PauseStop[]>(initial?.pauses ?? []);
  const network = useMemo(
    () => (baseNetwork ? withPauses(baseNetwork, pauses) : null),
    [baseNetwork, pauses],
  );
  const [tourismFilter, setTourismFilter] = useState<string[]>(() => {
    try {
      const value = JSON.parse(localStorage.getItem("fietsroutes:tourism-filter") || "null");
      return Array.isArray(value?.categories)
        ? value.categories.filter((c: string) => Object.hasOwn(tourismCategories, c))
        : ["food", "sight", "service"];
    } catch {
      return ["food", "sight", "service"];
    }
  });
  const [alongRoute, setAlongRoute] = useState(() => {
    try {
      return (
        JSON.parse(localStorage.getItem("fietsroutes:tourism-filter") || "null")?.alongRoute !==
        false
      );
    } catch {
      return true;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(
        "fietsroutes:tourism-filter",
        JSON.stringify({ categories: tourismFilter, alongRoute }),
      );
    } catch {
      /* Preferences are optional. */
    }
  }, [tourismFilter, alongRoute]);
  const [routeReady, setRouteReady] = useState(false);
  const {
    stops,
    canUndo,
    canRedo,
    push: pushRoute,
    reset: resetRoute,
    undo,
    redo,
  } = useRouteHistory(initial?.stops ?? []);
  const [name, setName] = useState(initial?.name ?? "Mijn fietsroute"),
    [activeId, setActiveId] = useState<string | null>(initial?.activeId ?? null);
  const { library, error: libraryError, persist: persistLibrary } = useRouteLibrary();
  const [modal, setModal] = useState<
    "library" | "round" | "info" | "layers" | "share" | "tourism" | null
  >(null);
  const [replacementError, setReplacementError] = useState("");
  const [pendingReplacement, setPendingReplacement] = useState<{ run: () => void } | null>(null);
  const [notice, setNotice] = useState(
      recovery.error || (initial?.stops.length ? "Je vorige werkroute is hersteld." : ""),
    ),
    [query, setQuery] = useState("");
  const [speed, setSpeed] = useState(initial?.speed ?? 20),
    [targetKm, setTargetKm] = useState(30);
  const [tourismEnabled, setTourismEnabled] = useState(initial?.tourismEnabled ?? true);
  const [tileLayer, setTileLayer] = useState(
      initial?.tileLayer === "tourism" ? "network" : (initial?.tileLayer ?? "network"),
    ),
    [mobilePanel, setMobilePanel] = useState(false);
  const [headingUp, setHeadingUp] = useState(true);
  const [zoomLevel, setZoomLevel] = useState(12);
  const [mapCenter, setMapCenter] = useState<Position | null>(null);
  const [zoomCommand, setZoomCommand] = useState({ delta: 0, token: 0 });
  const [focus, setFocus] = useState<{
    position?: Position;
    route?: boolean;
    highlight?: boolean;
    preview?: boolean;
    place?: TourismPlace;
    token: number;
  }>({ token: 0 });
  const [realRide, setRiding] = useState(false),
    [realProgress, setProgress] = useState<Progress | null>(null);
  const [clock, setClock] = useState(Date.now());
  const [online, setOnline] = useState(navigator.onLine);
  const places = usePlaces(query, online);
  const progressRef = useRef(initial?.rideMeters ?? 0),
    upload = useRef<HTMLInputElement>(null);
  const routeResult = useMemo(() => {
    if (!network) return { route: null, error: "" };
    try {
      return { route: planRoute(network, stops), error: "" };
    } catch (error) {
      return { route: null, error: (error as Error).message };
    }
  }, [network, stops]);
  const route = routeResult.route;
  const valid = Boolean(route?.steps.length);
  const simulation = useSimulation(route, network, speed);
  const sim = simulation.frame;
  const riding = realRide || !!sim;
  const device = useDeviceLocation((position) => setFocus({ position, token: Date.now() }), !sim);
  const { lastFix, locate } = device;
  const location = sim?.location ?? device.location;
  const accuracy = sim ? 0 : device.accuracy;
  const progress = sim?.progress ?? realProgress;
  const locationStatus = sim ? "" : device.status;
  function endSimulation() {
    simulation.stop();
    setFocus({ route: true, token: Date.now() });
  }
  const [stopDialog, setStopDialog] = useState(false);
  const rideKey = JSON.stringify(stops);
  const [checkpoint, setCheckpoint] = useState(() => ({
    key: rideKey,
    meters: initial?.rideMeters,
  }));
  const rideMeters =
    checkpoint.key === rideKey && (!route || (checkpoint.meters ?? 0) <= route.meters)
      ? checkpoint.meters
      : undefined;
  const canResume = valid && rideMeters !== undefined;
  useEffect(() => {
    if (rideMeters === undefined && checkpoint.meters !== undefined) {
      setCheckpoint({ key: rideKey, meters: undefined });
    }
  }, [rideKey, rideMeters, checkpoint.meters]);

  function beginRide() {
    if (!navigator.geolocation) {
      setNotice("GPS wordt niet ondersteund.");
      return;
    }
    progressRef.current = rideMeters ?? 0;
    setCheckpoint({ key: rideKey, meters: progressRef.current });
    setClock(Date.now());
    setNotice("");
    setHeadingUp(true);
    setRiding(true);
    setMobilePanel(false);
  }
  function leaveRide(pause: boolean) {
    setCheckpoint({ key: rideKey, meters: pause ? progressRef.current : undefined });
    setStopDialog(false);
    setRiding(false);
    setProgress(null);
  }
  const start = network?.nodes.get(stops[0])?.position ?? null;
  const [approachEnabled, setApproachEnabled] = useState(true);
  const approach = useApproach(
    device.location,
    start,
    online,
    realRide,
    realProgress?.meters ?? rideMeters ?? 0,
    device.accuracy,
    !sim && approachEnabled && (realRide || (rideMeters ?? 0) <= 35),
  );
  const {
    pausePlace,
    setPausePlace,
    pauseMinutes,
    setPauseMinutes,
    pauseProposal,
    setPauseProposal,
    pauseBusy,
    pauseError,
    openPause,
    closePause,
    proposePause,
  } = usePauseProposal({ network, baseNetwork, route, pauses, stops, riding, online });
  const savedRoute = library.find((r) => r.id === activeId);
  const dirty =
    stops.length > 0 &&
    (!savedRoute ||
      savedRoute.name !== name ||
      (savedRoute.speed ?? 20) !== speed ||
      JSON.stringify(savedRoute.stops) !== JSON.stringify(stops) ||
      JSON.stringify(savedRoute.pauses ?? []) !==
        JSON.stringify(pauses.filter((p) => stops.includes(p.id))));
  const isSaved = Boolean(savedRoute) && !dirty && stops.length > 0;
  const draft = useMemo<RouteDraft>(
    () => ({
      version: 1,
      name,
      stops,
      activeId,
      speed,
      tileLayer,
      tourismEnabled,
      pauses,
      rideMeters,
    }),
    [name, stops, activeId, speed, tileLayer, tourismEnabled, pauses, rideMeters],
  );
  const draftBackup = useRouteDraft(
    draft,
    routeReady && !routeResult.error && !recovery.error,
    dirty,
  );

  useNetworkLoader(
    initial,
    (next, shared) => {
      if (shared) {
        setName(shared.name);
        setActiveId(null);
        resetRoute(shared.ids);
      }
      setNetwork(next);
      setRouteReady(true);
    },
    setLoadingError,
  );
  useEffect(() => {
    const change = () => setOnline(navigator.onLine);
    window.addEventListener("online", change);
    window.addEventListener("offline", change);
    return () => {
      window.removeEventListener("online", change);
      window.removeEventListener("offline", change);
    };
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 9000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!riding || !route) return;
    const interval = setInterval(() => setClock(Date.now()), 5000);
    let wakeLock: WakeLockSentinel | null = null,
      disposed = false;
    const wake = async () => {
      if ("wakeLock" in navigator && document.visibilityState === "visible") {
        try {
          const lock = await navigator.wakeLock.request("screen");
          if (disposed) await lock.release();
          else wakeLock = lock;
        } catch {
          /* Screen wake lock is optional. */
        }
      }
    };
    void wake();
    document.addEventListener("visibilitychange", wake);
    return () => {
      disposed = true;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", wake);
      void wakeLock?.release();
    };
  }, [riding, route]);
  useEffect(() => {
    if (!realRide || !route || !location || accuracy > 75) return;
    const next = locateOnRoute(route, location, progressRef.current, network!);
    progressRef.current = next.meters;
    setProgress(next);
    // Limit synchronous localStorage writes while riding. Pausing saves the exact distance.
    setCheckpoint((previous) =>
      next.meters - (previous.meters ?? 0) >= 25 ||
      (next.arrived && previous.meters !== next.meters)
        ? { key: rideKey, meters: next.meters }
        : previous,
    );
  }, [realRide, route, location, accuracy, lastFix, network, rideKey]);

  const edit = useCallback(
    (ids: string[]) => {
      if (riding || !network) return;
      try {
        if (ids.length > 200)
          throw Error("Een route kan maximaal 200 gekozen knooppunten bevatten.");
        planRoute(network, ids);
        pushRoute(ids);
        setRouteReady(true);
        setNotice("");
      } catch (error) {
        setNotice((error as Error).message);
      }
    },
    [riding, network, pushRoute],
  );
  const changeRoundTripStart = useCallback(
    (index: number) => {
      if (!route || riding) return;
      try {
        edit(roundTripStopsFrom(route, index));
      } catch (error) {
        setNotice((error as Error).message);
      }
    },
    [route, riding, edit],
  );
  const focusTourism = useCallback((place: TourismPlace) => {
    setMobilePanel(false);
    setFocus({ position: place.position, place, highlight: true, token: Date.now() });
  }, []);
  const focusPoint = useCallback(
    (position: Position) => setFocus({ position, highlight: true, token: Date.now() }),
    [],
  );
  const removeStop = useCallback(
    (index: number) => edit(stops.filter((_, i) => i !== index)),
    [stops, edit],
  );
  function select(id: string) {
    if (riding) return;
    if (stops.at(-1) === id) {
      setNotice("Dit is al het laatste knooppunt. Kies een ander punt om verder te plannen.");
      return;
    }
    edit([...stops, id]);
  }
  function confirmReplacement(run: () => void) {
    setReplacementError("");
    if (dirty && (savedRoute || stops.length > 1)) setPendingReplacement({ run });
    else run();
  }
  function clearRoute() {
    confirmReplacement(() => {
      edit([]);
      setActiveId(null);
      setName("Mijn fietsroute");
      setNotice("Werkroute verwijderd. Je kunt dit ongedaan maken.");
    });
  }
  function replace(
    ids: string[],
    title: string,
    id: string | null = null,
    profileSpeed?: number,
    message = "",
    nextPauses: PauseStop[] = [],
  ) {
    if (!network) return;
    try {
      planRoute(withPauses(baseNetwork!, nextPauses), ids);
      confirmReplacement(() => {
        setPauses((current) => [
          ...current.filter((p) => !nextPauses.some((next) => next.id === p.id)),
          ...nextPauses,
        ]);
        pushRoute(ids);
        setRouteReady(true);
        setName(title);
        setActiveId(id);
        if (profileSpeed !== undefined) setSpeed(profileSpeed);
        setModal(null);
        setNotice(message);
        setFocus({ route: true, token: Date.now() });
      });
    } catch (error) {
      setNotice((error as Error).message);
    }
  }
  function persist(next: SavedRoute[]) {
    if (persistLibrary(next)) return true;
    setNotice("Opslaan lukt niet. Controleer de browseropslag of exporteer een backup.");
    return false;
  }
  function save(copy = false) {
    if (!valid) return false;
    try {
      const current = readLibrary(),
        id = !copy && activeId ? activeId : crypto.randomUUID();
      const saved: SavedRoute = {
        id,
        name: copy
          ? copyRouteName(
              name,
              current.map((r) => r.name),
            )
          : name.trim() || "Mijn fietsroute",
        stops,
        speed,
        pauses: pauses.filter((p) => stops.includes(p.id)),
        favorite: current.find((r) => r.id === id)?.favorite ?? false,
        updatedAt: new Date().toISOString(),
      };
      if (persist([...current.filter((r) => r.id !== id), saved])) {
        setActiveId(id);
        setName(saved.name);
        setNotice(
          copy ? "Een kopie is bewaard op dit apparaat." : "Route bewaard op dit apparaat.",
        );
        return true;
      }
    } catch {
      setNotice("De bibliotheek is niet leesbaar. Je bestaande gegevens zijn behouden.");
    }
    return false;
  }
  async function importFile(file?: File) {
    if (!file || !network) return;
    try {
      if (file.size > 10000000) throw Error("Kies een bestand kleiner dan 10 MB.");
      const text = await file.text();
      if (file.name.toLowerCase().endsWith(".json")) {
        const imported = parseBackup(text);
        for (const r of imported) planRoute(withPauses(baseNetwork!, r.pauses ?? []), r.stops);
        if (persist(mergeLibrary(readLibrary(), imported)))
          setNotice("Backup toegevoegd aan je bibliotheek.");
      } else {
        const imported = importGpx(text);
        replace(
          imported.stops,
          imported.name,
          null,
          undefined,
          "GPX ingelezen en opnieuw berekend op het huidige netwerk.",
          imported.pauses,
        );
      }
    } catch (error) {
      setNotice((error as Error).message);
    }
    if (upload.current) upload.current.value = "";
  }
  const searchResults = useMemo(() => {
    const q = normalizeSearch(query);
    if (!q) return [];
    const last = network?.nodes.get(stops.at(-1) ?? "")?.position;
    const origin = last ?? location ?? mapCenter ?? [3.73, 51.05];
    const junctions = network
      ? searchJunctions(
          network,
          q,
          origin as Position,
          last ? "laatste routepunt" : location ? "je positie" : "kaartmidden",
        )
      : [];
    const others = [
      ...searchTourism(tourism?.places ?? [], q, origin as Position),
      ...places.results,
    ];
    return [...(/^\d+$/.test(q) ? [...junctions, ...others] : [...others, ...junctions])];
  }, [query, network, tourism, places.results, mapCenter, location, stops]);
  const displayedPoints = useMemo(
    () => (route && network ? routeItinerary(network, route) : []),
    [route, network],
  );
  const pauseVisits = useMemo(
    () =>
      route
        ? routeViewpoints(
            route,
            pauses.filter((p) => stops.includes(p.id)).map((p) => p.place),
            50,
            true,
          )
        : [],
    [route, pauses, stops],
  );
  const viewpoints = useMemo(
    () =>
      tourismEnabled && route && tourism
        ? [
            ...routeViewpoints(
              route,
              tourism.places.filter((p) => tourismFilter.includes(p.category)),
            ).filter((v) => !pauseVisits.some((p) => p.place.id === v.place.id)),
            ...pauseVisits,
          ].sort((a, b) => a.metersFromStart - b.metersFromStart)
        : [],
    [tourismEnabled, route, tourism, tourismFilter, pauseVisits],
  );
  const displayedNodes = useMemo(() => displayedPoints.map((point) => point.id), [displayedPoints]);
  const gpsStale = !sim && (!lastFix || clock - lastFix > 20000);
  const nearbyTourism = useMemo(
    () =>
      riding && tourismEnabled && location && !gpsStale && accuracy <= 75
        ? nearbyRouteTourism(viewpoints, progress)
        : [],
    [riding, tourismEnabled, location, gpsStale, accuracy, viewpoints, progress],
  );

  return (
    <div
      className={`app ${riding ? "is-riding" : ""}`}
      style={{ "--app-height": `${viewportHeight}px` } as CSSProperties}
    >
      <UpdateNotice
        riding={riding}
        preserve={draftBackup.flush}
        allowReload={draftBackup.allowReload}
      />
      {sim ? (
        <header className="header simulation-bar">
          <strong>Simulatie</strong>
          <button
            aria-label={
              sim.finished
                ? "Opnieuw afspelen"
                : sim.playing
                  ? "Simulatie pauzeren"
                  : "Simulatie hervatten"
            }
            onClick={sim.toggle}
          >
            {sim.finished ? (
              <RotateCcw size={18} />
            ) : sim.playing ? (
              <Pause size={18} />
            ) : (
              <Play size={18} />
            )}
          </button>
          <input
            aria-label="Positie op de route"
            type="range"
            min={0}
            max={sim.total}
            step="any"
            value={sim.progress.meters}
            aria-valuetext={km(sim.progress.meters) + " km"}
            onChange={(event) => sim.seek(event.target.valueAsNumber)}
          />
          <span>{km(sim.progress.meters)} km</span>
          <select
            aria-label="Afspeelsnelheid"
            value={sim.rate}
            onChange={(event) => sim.setRate(Number(event.target.value))}
          >
            {[1, 5, 10, 30, 60, 120].map((rate) => (
              <option key={rate} value={rate}>
                {rate}x
              </option>
            ))}
          </select>
          <button aria-label="Simulatie stoppen" title="Simulatie stoppen" onClick={endSimulation}>
            <X size={20} />
          </button>
        </header>
      ) : (
        <header className="header">
          <a
            className="brand"
            href="/"
            aria-label="Fietsroutes startpagina"
            onClick={(e) => {
              e.preventDefault();
              setMobilePanel(false);
              if (valid) setFocus({ route: true, token: Date.now() });
              else locate();
            }}
          >
            <span className="brand-icon">
              <Bike size={27} />
            </span>
            <span>
              Fietsroutes<span className="brand-sub">VLAANDEREN</span>
            </span>
          </a>
          <span className="header-tag">Buiten begint hier.</span>
          <div className="header-actions">
            {!online && (
              <span className="offline">
                <WifiOff size={16} /> Offline
              </span>
            )}
            <span className="header-version">v{__APP_VERSION__}</span>
            <button onClick={() => setModal("info")} title="Over deze app" aria-label="Over de app">
              <Info size={20} />
            </button>
            <button
              title="Bewaarde routes"
              aria-label="Mijn routes"
              disabled={riding}
              onClick={() => setModal("library")}
            >
              <FolderOpen size={19} />
              <span>Mijn routes</span>
              <span className="count">{library.length}</span>
            </button>
          </div>
        </header>
      )}
      <main className="workspace">
        <aside className={`sidebar ${mobilePanel ? "mobile-open" : ""}`}>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">JOUW VOLGENDE FIETSTOCHT</span>
              <h1>Plan je route</h1>
            </div>
            <span className="heading-icon">
              <RouteIcon size={25} />
            </span>
          </div>
          <div className="panel-scroll">
            <div className="route-name-heading">
              <label className="field-label" htmlFor="route-name">
                Naam van je route
              </label>
              <button
                type="button"
                disabled={!valid || riding}
                onClick={() => {
                  if (route && network)
                    setName(
                      suggestedRouteName(
                        network.nodes.get(stops[0])?.number ?? "Start",
                        network.nodes.get(stops.at(-1)!)?.number ?? "Einde",
                        route.meters,
                        stops[0] === stops.at(-1),
                      ),
                    );
                }}
              >
                Suggestie
              </button>
            </div>
            <input
              id="route-name"
              className="name-input"
              maxLength={120}
              value={name}
              disabled={riding}
              onChange={(e) => setName(e.target.value)}
            />
            {stops.length > 0 && (
              <div
                className={`route-save-status ${isSaved ? "is-saved" : "is-unsaved"}`}
                role="status"
              >
                {isSaved ? (
                  <Check size={13} aria-hidden="true" />
                ) : (
                  <span aria-hidden="true">●</span>
                )}
                {isSaved ? "Bewaard op dit apparaat" : "Niet bewaard"}
              </div>
            )}
            <div className="stats">
              <div>
                <strong>
                  {km(route?.meters ?? 0)}
                  <small> km</small>
                </strong>
                <span>Afstand</span>
              </div>
              <div>
                <strong>
                  {Math.floor((route?.meters ?? 0) / 1000 / speed)}
                  <small> u </small>
                  {Math.round(((route?.meters ?? 0) / 1000 / speed) * 60) % 60}
                  <small> min</small>
                </strong>
                <span>Geschatte fietstijd</span>
              </div>
            </div>
            <label className="field-label" htmlFor="bike">
              Ik fiets met een
            </label>
            <div className="bike-select">
              <Bike size={20} />
              <select id="bike" value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
                <option value={15}>Stadsfiets · 15 km/u</option>
                <option value={18}>Toerfiets · 18 km/u</option>
                <option value={20}>E-bike · 20 km/u</option>
                <option value={25}>Racefiets · 25 km/u</option>
              </select>
            </div>
            <div className="section-title">
              <h2>
                Knooppunten <span>{displayedNodes.length}</span>
              </h2>
              <div className="small-actions">
                <button
                  title="Ongedaan maken"
                  aria-label="Ongedaan maken"
                  disabled={!canUndo || riding}
                  onClick={undo}
                >
                  <Undo2 size={18} />
                </button>
                <button
                  title="Opnieuw"
                  aria-label="Opnieuw"
                  disabled={!canRedo || riding}
                  onClick={redo}
                >
                  <Redo2 size={18} />
                </button>
                <button
                  className="route-fit-action"
                  title="Volledige route centreren"
                  aria-label="Volledige route centreren"
                  disabled={!stops.length}
                  onClick={() => {
                    setMobilePanel(false);
                    setFocus(
                      valid
                        ? { route: true, token: Date.now() }
                        : { position: network!.nodes.get(stops[0])!.position, token: Date.now() },
                    );
                  }}
                >
                  <LocateFixed size={18} />
                </button>
                <button
                  title="Route omkeren"
                  aria-label="Route omkeren"
                  disabled={!valid || riding}
                  onClick={() => {
                    if (route && network) {
                      try {
                        edit(reversedRouteStops(route, network));
                      } catch (error) {
                        setNotice((error as Error).message);
                      }
                    }
                  }}
                >
                  <ArrowDownUp size={18} />
                </button>
                <button
                  className="route-delete-action"
                  title="Route verwijderen"
                  aria-label="Route verwijderen"
                  disabled={!stops.length || riding}
                  onClick={clearRoute}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
            {stops.length > 0 && (
              <div className="point-legend" aria-label="Betekenis knooppuntmarkeringen">
                {(["start", "manual", "automatic", "end"] as const).map((role) => (
                  <span key={role}>
                    <b className={`point-badge role-${role}`}>
                      {{ start: "S", manual: "M", automatic: "A", end: "E" }[role]}
                    </b>
                    {
                      { start: "Start", manual: "Manueel", automatic: "Automatisch", end: "Einde" }[
                        role
                      ]
                    }
                  </span>
                ))}
              </div>
            )}
            {stops.length === 0 ? (
              <div className="empty-route">
                <div className="empty-symbol">
                  <MapPin size={27} />
                </div>
                <h3>Waar start je?</h3>
                <p>
                  Klik op een groen knooppunt op de kaart.
                  <br />
                  Kies daarna je volgende punt.
                  <br />
                  Wij verbinden ze via het netwerk.
                </p>
                <span className="example-nodes">
                  <b>12</b>
                  <i />
                  <b>28</b>
                  <i />
                  <b>36</b>
                </span>
              </div>
            ) : (
              network && (
                <RoutePointList
                  onPlaceFocus={focusTourism}
                  viewpoints={viewpoints}
                  network={network}
                  points={displayedPoints}
                  speed={speed}
                  riding={riding}
                  onFocus={focusPoint}
                  onRemove={removeStop}
                  onSetStart={
                    route && route.steps.length > 0 && route.junctions[0] === route.junctions.at(-1)
                      ? changeRoundTripStart
                      : undefined
                  }
                />
              )
            )}
            {displayedNodes.length > 0 && (
              <div className="via-strip">
                <span>Volledige knooppuntvolgorde</span>
                <div>
                  {displayedPoints.map(({ id, role }, i) => (
                    <b
                      className={`point-badge role-${role}`}
                      title={`${pointRoleLabels[role]} · ${network!.nodes.get(id)!.number}`}
                      key={`${id}-${i}`}
                    >
                      {network!.nodes.get(id)!.number}
                    </b>
                  ))}
                </div>
              </div>
            )}
            {pauses.filter((p) => stops.includes(p.id)).length > 0 && (
              <div className="pause-summary">
                <strong>Pauzeplaatsen</strong>
                {pauses
                  .filter((p) => stops.includes(p.id))
                  .map((p) => (
                    <div key={p.id}>
                      <button className="text-button" onClick={() => focusTourism(p.place)}>
                        {p.place.name} · {p.minutes} min
                      </button>
                      <button
                        aria-label={p.place.name + " als pauzeplaats verwijderen"}
                        disabled={riding}
                        onClick={() => edit(stops.filter((id) => id !== p.id))}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                <small>
                  Geschatte totale tijd inclusief pauzes:{" "}
                  {Math.round(((route?.meters ?? 0) / 1000 / speed) * 60) +
                    pauses
                      .filter((p) => stops.includes(p.id))
                      .reduce((sum, p) => sum + p.minutes, 0)}{" "}
                  min
                </small>
              </div>
            )}
            <button
              className="round-button"
              disabled={!network || riding}
              onClick={() => setModal("round")}
            >
              <RotateCcw size={19} />
              <span>
                <strong>Maak er een rondrit van</strong>
                <small>Een lus op maat van jouw afstand</small>
              </span>
              <Plus size={19} />
            </button>
            <div className="tool-grid">
              <button
                className={isSaved ? "save-button is-saved" : "save-button"}
                disabled={!valid || riding || Boolean(libraryError) || isSaved}
                onClick={() => save()}
              >
                {isSaved ? <Check size={18} /> : <Save size={18} />}
                <span>{isSaved ? "Bewaard" : savedRoute ? "Wijzigingen bewaren" : "Bewaren"}</span>
              </button>
              <button disabled={!valid} onClick={() => setModal("share")}>
                <Share2 size={18} />
                Delen
              </button>
              <button
                disabled={!valid}
                onClick={() =>
                  downloadFile(
                    exportGpx(
                      route!,
                      name,
                      network!,
                      pauses.filter((p) => stops.includes(p.id)),
                    ),
                    gpxFilename(name),
                    "application/gpx+xml",
                  )
                }
              >
                <Download size={18} />
                GPX Export
              </button>
              <button disabled={riding} onClick={() => upload.current?.click()}>
                <Upload size={18} />
                GPX Import
              </button>
              <button disabled={!valid} onClick={() => window.print()}>
                <Printer size={18} />
                Strookje
              </button>
              <button disabled={!stops.length || riding} onClick={clearRoute}>
                <Plus size={18} />
                Nieuwe route
              </button>
            </div>
            {activeId && (
              <button
                className="text-button"
                disabled={riding || !valid}
                onClick={() => save(true)}
              >
                Als nieuwe kopie bewaren
              </button>
            )}
          </div>
          <div className="panel-bottom">
            <button className="primary ride-button" disabled={!valid || riding} onClick={beginRide}>
              <Navigation size={20} />
              {canResume ? "Rit hervatten" : "Start met fietsen"}
            </button>
            <button
              className="simulate-button"
              disabled={!valid || riding || !route?.meters}
              title="Route versneld afspelen"
              onClick={() => {
                setNotice("");
                setMobilePanel(false);
                setHeadingUp(true);
                simulation.start();
              }}
            >
              <Play size={17} />
              Simuleren
            </button>
          </div>
        </aside>
        <section className="map-section" aria-label="Routekaart">
          <MapView
            tourismCategories={tourismFilter}
            tourismAlongRoute={alongRoute}
            onPause={openPause}
            nearbyTourism={nearbyTourism}
            tourismEnabled={tourismEnabled}
            onTourismData={setTourism}
            heading={sim?.heading ?? device.heading ?? null}
            headingUp={headingUp}
            network={network}
            route={route}
            approach={sim ? null : approach.route}
            accuracy={accuracy}
            onSelect={select}
            focus={focus}
            location={location}
            riding={riding}
            tileLayer={tileLayer}
            zoomCommand={zoomCommand}
            onCenterChange={setMapCenter}
            onZoomChange={setZoomLevel}
          />
          <div className={`map-feedback ${riding ? "during-ride" : ""}`} aria-live="polite">
            {locationStatus && (
              <div>
                <LocateFixed size={17} />
                <span>{locationStatus}</span>
                {!locationStatus.endsWith("…") && <button onClick={locate}>Opnieuw</button>}
              </div>
            )}
          </div>
          {!riding && (
            <>
              <div className="map-top">
                <div
                  className="search-box"
                  onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing || !query) return;
                    const input = event.currentTarget.querySelector("input");
                    if (event.key === "Escape") {
                      event.preventDefault();
                      setQuery("");
                      setFocus({ token: Date.now() });
                      input?.focus();
                      return;
                    }
                    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
                    const buttons = Array.from(
                      event.currentTarget.querySelectorAll<HTMLButtonElement>(
                        ".search-results > button",
                      ),
                    );
                    if (!buttons.length) return;
                    const index = buttons.indexOf(event.target as HTMLButtonElement);
                    if (index < 0 && event.target !== input) return;
                    event.preventDefault();
                    if (event.key === "ArrowDown")
                      buttons[Math.min(index + 1, buttons.length - 1)].focus();
                    else if (index > 0) buttons[index - 1].focus();
                    else if (index === 0) input?.focus();
                    else buttons.at(-1)?.focus();
                  }}
                >
                  <Search size={20} />
                  <input
                    aria-label="Zoek een plaats of knooppunt"
                    placeholder="Zoek plaats, knooppunt of toerisme…"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setFocus({ token: Date.now() });
                    }}
                  />
                  {query && (
                    <button
                      aria-label="Zoekopdracht wissen"
                      onClick={() => {
                        setQuery("");
                        setFocus({ token: Date.now() });
                      }}
                    >
                      <X size={18} />
                    </button>
                  )}
                  {query && (
                    <div className="search-results">
                      {searchResults.length
                        ? searchResults.map((r) => (
                            <button
                              key={r.key}
                              onMouseLeave={(event) => {
                                if (event.currentTarget !== document.activeElement)
                                  setFocus((current) =>
                                    current.preview ? { token: Date.now() } : current,
                                  );
                              }}
                              onBlur={() =>
                                setFocus((current) =>
                                  current.preview ? { token: Date.now() } : current,
                                )
                              }
                              onMouseEnter={() =>
                                setFocus({
                                  position: r.position,
                                  highlight: true,
                                  preview: true,
                                  token: Date.now(),
                                })
                              }
                              onFocus={() =>
                                setFocus({
                                  position: r.position,
                                  highlight: true,
                                  preview: true,
                                  token: Date.now(),
                                })
                              }
                              onClick={() => {
                                if (r.place) focusTourism(r.place);
                                else
                                  setFocus({
                                    position: r.position,
                                    token: Date.now(),
                                  });
                                setQuery("");
                              }}
                            >
                              <MapPin size={18} />
                              <span>
                                <strong>{r.label}</strong>
                                <small>{r.sub}</small>
                              </span>
                            </button>
                          ))
                        : !places.loading &&
                          !places.error && (
                            <p>
                              {query.trim().length < 2
                                ? "Typ minstens twee letters voor een plaats, of zoek een knooppuntnummer."
                                : "Geen plaats, knooppunt, netwerk of toeristische plaats gevonden."}
                            </p>
                          )}
                      {places.loading && <p role="status">Plaatsen zoeken…</p>}
                      {places.error && (
                        <p role="status">
                          {places.error} <button onClick={places.retry}>Opnieuw</button>
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
          {riding && (
            <RidePanels
              pauseMinutes={pauses
                .filter(
                  (p) =>
                    stops.includes(p.id) &&
                    (pauseVisits.find((v) => v.place.id === p.place.id)?.metersFromStart ??
                      Infinity) >= (progress?.meters ?? 0),
                )
                .reduce((sum, p) => sum + p.minutes, 0)}
              nearbyTourism={nearbyTourism}
              network={network}
              progress={progress}
              totalMeters={route?.meters ?? 0}
              currentSpeed={sim ? (sim.playing ? speed : 0) : (device.currentSpeed ?? null)}
              profileSpeed={speed}
              accuracy={accuracy}
              gpsStale={gpsStale}
              now={sim?.now ?? clock}
              simulation={!!sim}
              onStop={sim ? endSimulation : () => setStopDialog(true)}
            />
          )}
          <div
            className={`map-control-stack ${riding ? "during-ride" : ""}`}
            role="group"
            aria-label="Kaartbediening"
          >
            {riding && (
              <button
                className="map-button orientation-button"
                onClick={() => setHeadingUp((value) => !value)}
                title={
                  headingUp
                    ? "Rijrichting bovenaan — schakel naar noorden bovenaan"
                    : "Noorden bovenaan — schakel naar rijrichting bovenaan"
                }
                aria-label={headingUp ? "Rijrichting bovenaan" : "Noorden bovenaan"}
                aria-pressed={headingUp}
              >
                {headingUp ? <Navigation size={18} /> : <Compass size={18} />}
              </button>
            )}
            <button
              className="map-button"
              onClick={sim ? () => setFocus({ position: sim.location, token: Date.now() }) : locate}
              title={sim ? "Centreren op simulatie" : "Centreren op mijn locatie"}
              aria-label="Kaart centreren"
            >
              <LocateFixed size={20} />
            </button>
            <div className="tourism-controls" role="group" aria-label="Toerismebediening">
              <button
                className="map-button tourism-toggle"
                onContextMenu={(e) => {
                  e.preventDefault();
                  setModal("tourism");
                }}
                aria-label="Toerisme"
                title={tourismEnabled ? "Toerisme uitschakelen" : "Toerisme inschakelen"}
                aria-pressed={tourismEnabled}
                onClick={() => setTourismEnabled((value) => !value)}
              >
                <Info size={20} />
              </button>
              <button
                className="map-button tourism-settings"
                aria-label="Toerisme instellen"
                title="Toerisme instellen"
                onClick={() => setModal("tourism")}
              >
                <Settings2 size={18} />
              </button>
            </div>
            <div className="map-zoom-group">
              <div className="map-zoom-level" aria-label={`Zoomniveau ${zoomLevel}`}>
                <strong>z {zoomLevel}</strong>
                <small>detail</small>
              </div>
              <button
                aria-label="Inzoomen"
                title="Inzoomen"
                onClick={() => setZoomCommand((c) => ({ delta: 1, token: c.token + 1 }))}
                disabled={zoomLevel >= 19}
              >
                <ZoomIn size={19} />
              </button>
              <button
                aria-label="Uitzoomen"
                title="Uitzoomen"
                onClick={() => setZoomCommand((c) => ({ delta: -1, token: c.token + 1 }))}
                disabled={zoomLevel <= 0}
              >
                <ZoomOut size={19} />
              </button>
              <button
                onClick={() => setModal("layers")}
                aria-label="Kaartlagen kiezen"
                title="Kaartlagen kiezen"
                aria-haspopup="dialog"
              >
                <Layers size={20} />
              </button>
              <button
                aria-label="Aanlooproute naar startpunt"
                title={approachEnabled ? "Aanlooproute uitschakelen" : "Aanlooproute inschakelen"}
                aria-pressed={approachEnabled}
                onClick={() => setApproachEnabled((value) => !value)}
              >
                <RouteIcon size={20} />
              </button>
            </div>
          </div>
        </section>
      </main>
      {riding && stopDialog && (
        <Modal title="Routebegeleiding" close={() => setStopDialog(false)}>
          <p>
            Wil je naar de kaart? Kies Pauzeren om later verder te fietsen. Bij stoppen wordt je
            voortgang gewist.
          </p>
          <div className="modal-actions">
            <button onClick={() => setStopDialog(false)}>Verder fietsen</button>
            <button className="primary" onClick={() => leaveRide(true)}>
              Pauzeren
            </button>
            <button className="danger" onClick={() => leaveRide(false)}>
              Rit stoppen
            </button>
          </div>
        </Modal>
      )}
      {!riding && (
        <nav className="mobile-nav">
          <button className={!mobilePanel ? "active" : ""} onClick={() => setMobilePanel(false)}>
            <MapPin size={20} />
            Kaart
          </button>
          <button className={mobilePanel ? "active" : ""} onClick={() => setMobilePanel(true)}>
            <Menu size={20} />
            Mijn route <b>{stops.length}</b>
          </button>
          {canResume && (
            <button className="resume-ride" onClick={beginRide}>
              <Navigation size={18} />
              Hervatten
            </button>
          )}
        </nav>
      )}
      {(notice || loadingError || routeResult.error || libraryError || draftBackup.error) && (
        <div role="status" className="toast">
          <Info size={20} />
          <span>
            {notice || loadingError || routeResult.error || libraryError || draftBackup.error}
          </span>
          {notice && (
            <button aria-label="Melding sluiten" onClick={() => setNotice("")}>
              <X size={18} />
            </button>
          )}
        </div>
      )}
      <input
        ref={upload}
        type="file"
        accept=".gpx,.json"
        hidden
        onChange={(e) => void importFile(e.target.files?.[0])}
      />
      <DialogLoadBoundary
        key={modal ?? (pausePlace ? "pause" : "closed")}
        onClose={() => {
          setModal(null);
          closePause();
          setPendingReplacement(null);
        }}
      >
        <Suspense
          fallback={
            <Modal
              title="Laden…"
              close={() => {
                setModal(null);
                setPendingReplacement(null);
              }}
            >
              <p role="status">Venster laden…</p>
            </Modal>
          }
        >
          {modal === "layers" && (
            <LayersDialog
              tileLayer={tileLayer}
              onChoose={setTileLayer}
              onClose={() => setModal(null)}
            />
          )}
          {modal === "library" && (
            <LibraryDialog
              network={baseNetwork}
              library={library}
              activeId={activeId}
              onPersist={persist}
              onOpen={(r) => replace(r.stops, r.name, r.id, r.speed ?? 20, "", r.pauses ?? [])}
              onDeactivate={() => setActiveId(null)}
              onImport={() => upload.current?.click()}
              onImportQr={({ stops: importedStops, name: importedName }) => {
                if (!baseNetwork) throw Error("Wacht tot het netwerk geladen is.");
                planRoute(baseNetwork, importedStops);
                const current = readLibrary();
                const imported: SavedRoute = {
                  id: crypto.randomUUID(),
                  name: importedName,
                  stops: importedStops,
                  speed: 20,
                  favorite: false,
                  updatedAt: new Date().toISOString(),
                };
                if (!persist([...current, imported]))
                  throw Error("De route kon niet worden bewaard. Controleer de browseropslag.");
                setNotice("QR-route toegevoegd aan Mijn routes.");
              }}
              onClose={() => setModal(null)}
            />
          )}
          {modal === "share" && valid && (
            <Modal title="Deel je route" close={() => setModal(null)}>
              <Suspense fallback={<p role="status">QR-code laden…</p>}>
                {pauses.some((p) => stops.includes(p.id)) ? (
                  <>
                    <p>
                      Deel deze route als GPX om de pauzeplaatsen en hun verbindingen mee te nemen.
                    </p>
                    <button
                      onClick={() =>
                        downloadFile(
                          exportGpx(
                            route!,
                            name,
                            network!,
                            pauses.filter((p) => stops.includes(p.id)),
                          ),
                          gpxFilename(name),
                          "application/gpx+xml",
                        )
                      }
                    >
                      <Download size={18} />
                      GPX met pauzeplaatsen
                    </button>
                  </>
                ) : (
                  <ShareRoute stops={stops} name={name} />
                )}
              </Suspense>
            </Modal>
          )}
          {modal === "round" && network && (
            <Modal title="Kies jouw rondrit" close={() => setModal(null)}>
              <RoundTripChooser
                network={network}
                start={stops[0]}
                targetKm={targetKm}
                onDistance={setTargetKm}
                speed={speed}
                onChoose={(result, direction) =>
                  replace(
                    result.stops,
                    roundTripName(
                      network.nodes.get(result.stops[0])!.number,
                      result.meters,
                      direction,
                    ),
                  )
                }
              />
            </Modal>
          )}
          {modal === "tourism" && (
            <TourismDialog
              tourismEnabled={tourismEnabled}
              setTourismEnabled={setTourismEnabled}
              tourismFilter={tourismFilter}
              setTourismFilter={setTourismFilter}
              alongRoute={alongRoute}
              setAlongRoute={setAlongRoute}
              valid={valid}
              onClose={() => setModal(null)}
            />
          )}
          {pausePlace && (
            <PauseDialog
              pausePlace={pausePlace}
              pauseMinutes={pauseMinutes}
              setPauseMinutes={setPauseMinutes}
              pauseProposal={pauseProposal}
              setPauseProposal={setPauseProposal}
              pauseBusy={pauseBusy}
              pauseError={pauseError}
              closePause={closePause}
              valid={valid}
              riding={riding}
              proposePause={proposePause}
              onConfirm={() => {
                if (!pauseProposal) return;
                setPauses((current) => [...current, pauseProposal.pause]);
                pushRoute(pauseProposal.stops);
                setRouteReady(true);
                setPausePlace(null);
                setNotice("Pauzeplaats toegevoegd.");
              }}
            />
          )}
          {modal === "info" && (
            <InfoDialog regions={baseNetwork?.data.regions} onClose={() => setModal(null)} />
          )}
          {pendingReplacement && (
            <UnsavedChangesDialog
              name={name}
              valid={valid}
              storageBlocked={Boolean(libraryError)}
              error={replacementError}
              onCancel={() => setPendingReplacement(null)}
              onSave={() => {
                if (save()) {
                  const next = pendingReplacement;
                  setPendingReplacement(null);
                  next.run();
                } else
                  setReplacementError(
                    "Bewaren is niet gelukt. Je huidige route blijft behouden. Probeer opnieuw of exporteer een GPX.",
                  );
              }}
              onDiscard={() => {
                const next = pendingReplacement;
                setPendingReplacement(null);
                next.run();
              }}
            />
          )}
        </Suspense>
      </DialogLoadBoundary>
      <section className="print-strip">
        <h1>{name}</h1>
        <p>
          {km(route?.meters ?? 0)} km · {new Date().toLocaleDateString("nl-BE")}
        </p>
        <div>
          {displayedNodes.map((id, i) => (
            <b key={`${id}-${i}`}>{network?.nodes.get(id)?.number}</b>
          ))}
        </div>
      </section>
    </div>
  );
}
