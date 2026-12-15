# Ontwikkelaarsdocumentatie

De apphoogte volgt `useViewportHeight.ts`: de kleinste waarde van `window.innerHeight` en de zichtbare `VisualViewport.height`. Resize-events houden rekening met browserbalken en schermrotatie; pinchzoom verandert de layout niet. De CSS-variabele `--app-height` begrenst de kaart en mobiele tabblalk samen. De afdrukweergave gebruikt een automatische hoogte. `viewportHeight.test.tsx` controleert de hoogteberekening en terugval zonder VisualViewport; controleer de onderste tabs ook op fysieke mobiele toestellen.

## Uitgangspunten

De productieomgeving is **Antagonist.nl Slim shared hosting zonder Node.js**. Runtimecode draait in de browser; de webserver levert gebouwde HTML, JavaScript, CSS, afbeeldingen en de netwerksnapshot. Voeg geen Node-runtime, SSR-server, serverless functie of achtergrondproces toe als productievereiste. Node.js 26 en npm blijven lokale/CI-bouwgereedschappen. Zie [publiceren op Antagonist](ANTAGONIST.md).

De app gebruikt React, TypeScript, Vite, Leaflet en een eigen serviceworker met Workbox-precaching. Er is geen accountbackend of database. PHP is alleen een optionele ingang voor PHP-hosting en de lokale Flock-server.

## Projectstructuur

| Pad | Verantwoordelijkheid |
| --- | --- |
| `web/index.html` | HTML-ingang voor Vite; buiten de documentroot houden. |
| `src/App.tsx` | Routebewerkingen, schermen, kaartkeuze, bibliotheek en fietsmodus. |
| `src/components/MapView.tsx` | Leaflet, kaartlagen, puntmarkeringen, aanrijroute, zoomevents en centreren. |
| `src/domain/network.ts` | Gegevensmodel, graaf, kortste paden en GPS-voortgang. |
| `src/domain/spatialIndex.ts` | Ruimtelijke rasterindex voor zichtbare trajecten, knooppunten en richtingspijlen. |
| `src/components/RoutePointList.tsx` | Gememoiseerde knooppuntenlijst; stabiele callbacks voorkomen hertekenen bij GPS-updates. |
| `src/domain/draft.ts`, `src/useRouteDraft.ts` | Gevalideerde lokale herstelkopie, opslag vóór afsluiten en vertrekbeveiliging. |
| `src/components/UpdateNotice.tsx` | Gecontroleerde PWA-registratie en bijwerken na veilige routeopslag. |
| `src/domain/pointRoles.ts` | Rollen per bezoek en de gecombineerde marker voor Start/Einde. |
| `src/domain/itinerary.ts` | Alle genummerde bezoeken en hun deelafstanden en fietstijden. |
| `src/domain/routeNames.ts` | Rondritnamen, genummerde kopieën en GPX-bestandsnamen. |
| `src/domain/storage.ts` | Validatie, lokale bibliotheek en samenvoegen van backups. |
| `src/domain/gpx.ts` | GPX-uitvoer, eigen GPX-herimport en bestandsdownload. |
| `src/domain/places.ts`, `src/usePlaces.ts` | Photon-adapter, vertraagd zoeken, annulering en tijdelijke cache. |
| `src/domain/approach.ts`, `src/useApproach.ts` | BRouter-adapter, geometriecontrole, herberekening en tijdelijke cache. |
| `src/useSimulation.ts` | Virtuele rit langs de routegeometrie met instelbaar tempo. De simulatie gebruikt dezelfde knooppuntlogica als GPS-begeleiding en schrijft geen ritvoortgang. |
| `src/useDeviceLocation.ts` | GPS-watch, eerste centrering, koers, actuele snelheid en fouten. |
| `src/domain/heading.ts`, `src/domain/rideSpeed.ts` | Koersfiltering en actuele snelheid uit GPS of betrouwbare verplaatsing. |
| `src/components/RidePanels.tsx` | Compacte navigatiehoofding, snelheids-/afstand-/ETA-balk en stopknop. |
| `src/components/ShareRoute.tsx`, `src/domain/sharing.ts` | QR-code en publieke link met routenaam en gekozen knooppunten. |
| `src/leafletRuntime.ts`, `src/leaflet-rotate.d.ts` | Gedeelde Leaflet-instance en typen voor kaartrotatie. |
| `scripts/normalize-edge.mjs` | Expliciete richtingscodes en controle van officiële trajectgeometrie. |
| `public/` | Te kopiëren statische bestanden, Apache-configuratie en optionele PHP-ingang. |
| `scripts/import-network.mjs` | Import en kwaliteitscontroles van de officiële WFS-data. |
| `scripts/export-logo.mjs` | Reproduceerbare SVG-, PNG- en ICO-export van het headerlogo. |
| `scripts/check-host.mjs` | HTTP-controle van een draaiende productiebuild. |
| `scripts/package-antagonist.mjs` | Platformonafhankelijke ZIP-export na elke build, met inhoudscontrole en tijdelijke bestanden vóór vervanging. |
| `dist/` | Gegenereerde productie-uitvoer; niet handmatig aanpassen. |

## Lokaal ontwikkelen en bouwen

De lokale ontwikkelomgeving is **[Flock](https://flockphp.com/)**. Flock verzorgt de lokale webserver, het HTTPS-adres en het beheer van PHP- en Node.js-versies. Voer de onderstaande opdrachten uit in de projectmap met Node.js 26 en npm. Open vervolgens de gebouwde app via de Flock-site; start hiervoor geen extra PHP- of Node-webserver.

```powershell
npm ci
npm test
npm run build
```

`npm run build` start na een geslaagde Vite-build automatisch `postbuild`, dat de Antagonist-ZIP bijwerkt. `npm run data:netwerk-be-vlaanderen` voert de netwerkimport, tests en die build achtereenvolgens uit; bij een fout stopt de keten. De ZIP-verpakking gebruikt fflate als ontwikkelafhankelijkheid en vereist geen Node.js op de hosting.

Flock serveert `https://fietsroutes.test`, met `root=dist` in `.flockrc`. De gekopieerde `public/index.php` ondersteunt Flocks PHP-ingang op `/`; statische hosting kan rechtstreeks `index.html` gebruiken. De afzonderlijke `index.php` in de projectmap is een oudere alternatieve doorgeeflaag naar `dist/`; upload de projectmap niet naar Antagonist.

Alleen als alternatief buiten de gebruikelijke Flock-werkwijze kun je `npm run dev` gebruiken voor Vite met live herladen. Het Vite-project heeft `web/` als root, `public/` als bron van statische bestanden en `dist/` als bouwuitvoer. Zo kan de productie-ingang niet met de HTML voor ontwikkeling worden verwisseld.

De eigen serviceworker in `src/sw.js` wordt via `injectManifest` gebouwd. Navigaties worden vóór de precacheroute geregistreerd: online wordt HTML met `cache: no-store` opgehaald; bij een netwerkfout dient de vooraf opgeslagen HTML als offlinefallback. Een oude serviceworker van vóór deze aanpak kan nog een vorige appversie tonen. Een nieuwe worker wacht op de knop Bijwerken. De werkroute wordt vóór de update bewaard; tijdens navigatie is de updateknop uitgeschakeld. Herlaad vervolgens de pagina, zo nodig met Ctrl+Shift+R. Verwijder geen sitegegevens om een weergaveprobleem op te lossen zonder eerst routes te exporteren.

## Netwerkgegevens

De officiële WFS is `https://geodata.toerismevlaanderen.be/geoserver/wfs`. De importer gebruikt `routes:knoop_fiets` en `routes:traject_fiets`, WFS 2.0.0, gepagineerde GeoJSON en EPSG:4326. Oudere metadata vermelden nog de namespace `tvl`; die wordt niet gebruikt.

```powershell
npm run data:netwerk-be-vlaanderen:refresh
npm test
npm run build
```

Het resultaat staat in `public/data/netwerk-be-vlaanderen.json`, met ophaaldatum, bronvermelding en kwaliteitsrapport. De snapshot van 15 december 2026 bevat 5.158 punten, waarvan 5.003 genummerd, en 7.673 bruikbare trajecten, waarvan 81 éénrichtingstrajecten. De bronrecords bevatten tevens ongenummerde aansluitpunten. In de app verhoogt de lokale afslag bij knooppunt 252 het aantal trajecten tot 7.674, waarvan 82 in een enkele richting.

De topologie volgt `geoid`, `begin_geoid` en `end_geoid`. Gedeelde bronidentiteiten worden alleen samengevoegd bij consistente nummers en posities. Identieke nummers of nabije coördinaten zijn op zichzelf nooit een aansluiting. Trajectgeometrie wordt georiënteerd en tegen de uiteinden gecontroleerd; ontbrekende geometrie wordt niet door rechte lijnen vervangen.

Het rapport van deze snapshot bevat:

- 75 uitgesloten trajecten wegens ontbrekende/ambigue aansluitingen; onbekende of tegenstrijdige richtingscodes vallen eveneens in deze telling (momenteel 0).
- Van 92 bronrecords met Eenrichting zijn 81 bruikbaar; 11 falen de aansluitings- of geometriecontrole.
- 11 uitgesloten trajecten wegens geometrieproblemen.
- 31 uitgesloten knooppuntrecords met conflicterende bronidentiteit.
- 44 samengevoegde knooppuntrecords.

De importer vervangt de snapshot pas na volledigheidscontroles. Ruwe brondata staan lokaal in de genegeerde `.cache/wfs-source.json`. `node scripts/import-network.mjs --cached` verwerkt deze opnieuw zonder download. Data verversen gebeurt op de ontwikkelcomputer of in CI, niet op de shared host; publiceer daarna de nieuwe build.

Bron: [metadata Toerisme Vlaanderen](https://metadata.vlaanderen.be/srv/api/records/c91e9b9d-6465-4dec-beeb-16fdc6d759a0), met verwijzing naar de modellicentie voor gratis hergebruik.

## Routering, bezoeken en tijden

Dijkstra met een binaire min-heap zoekt de kortste afstand over de toegelaten verbindingen. Afstanden komen uit de geometrie. Rondritten worden opgebouwd uit kandidaatpunten in meerdere richtingen. Dijkstra kan reeds bezochte knooppunten vermijden. Extra lussen en herhaalde trajecten worden afgewezen. routeOverlap.ts bemonstert de geometrie elke 10 meter en weigert 120 meter aaneengesloten tegengestelde overlap binnen 12 meter, ook over verschillende bron-ID’s. Korte aansluitingen en dwarse kruisingen zijn geen dergelijke overlap. Een voorstel legt alle junctions vast als stops (maximaal 200). Opnieuw voorstellen sluit eerder getoonde verzamelingen traject-ID’s uit, ook in omgekeerde richting.

Maak onderscheid tussen `stops` (gekozen punten), `junctions` (alle bezoeken) en `steps` (opeenvolgende trajecten). Dezelfde identiteit kan tijdens een route meerdere keren met een andere rol voorkomen. Classificeer lijstitems dus niet met uitsluitend een verzameling gekozen ID's. `pointRoles.ts` bepaalt de rol per bezoek; de kaart combineert rollen waar één marker meerdere bezoeken vertegenwoordigt.

`itinerary.ts` telt de afstanden van eventuele ongenummerde aansluitpunten op tot het volgende zichtbare genummerde bezoek. Alleen items met een `stopIndex` zijn rechtstreeks verwijderbare gekozen punten. De tijd is een schatting op basis van de geometrieafstand en de ingestelde constante fietssnelheid: standaard e-bike 20 km/u, daarnaast 15, 18 en 25 km/u.

Tijdens de simulatie stopt de GPS-watch. `simulationTrack` berekent de cumulatieve afstand per lijnstuk en zoekt de virtuele positie met binair zoeken. Zo blijven heen- en terugweg op dezelfde weg te onderscheiden. De simulatie en de GPS-begeleiding delen `routeProgress` voor de resterende afstand en de volgende knooppunten. Alleen de echte rit werkt `rideMeters` bij. De tests in `tests/appRecovery.test.tsx` controleren onder meer dat de simulatie een gepauzeerde rit intact laat.

GPS-projectie gebruikt een voortgangsvenster om sprongen naar latere kruisingen of het einde van een lus te voorkomen. Bij meer dan 75 meter gemelde GPS-onnauwkeurigheid wordt de voortgang niet bijgewerkt. Het voorwaartse venster is 1,5 km; langere onderbrekingen vereisen nog verdere praktijktests.

## Kaartperformantie

Een rasterindex op vooraf berekende begrenzingen vervangt het doorzoeken van alle coördinaten bij iedere kaartbeweging. Ook een traject dat het kaartvenster kruist zonder zichtbare vertex wordt gevonden. Alleen objecten die binnenkomen of verdwijnen worden toegevoegd/verwijderd; zichtbare markers en lijnen blijven bestaan. Een gewijzigde route past alleen de markerrollen aan. De locatiestip en nauwkeurigheidskring blijven dezelfde Leaflet-objecten.

Richtingspijlen worden eenmaal per route en zoomniveau berekend en ruimtelijk geïndexeerd. Verschuiven filtert die posities zonder de volledige route opnieuw te projecteren. Hertekenen wordt via requestAnimationFrame samengevoegd. De knooppuntenlijst en haar invoergegevens zijn gememoiseerd en krijgen stabiele callbacks.

## Opslag en uitwisseling

`LibraryDialog` houdt de routelijst in een eigen scrollgebied. De verwijderbevestiging opent als tweede `Modal` boven de bibliotheek. `Modal` stopt de propagatie van het cancel-event zodat Escape alleen het bovenste venster sluit. De koppeling met de actieve route vervalt pas als het opslaan van de aangepaste bibliotheek slaagt. De tests staan in `tests/libraryDialog.test.tsx`.

De bibliotheek staat als JSON onder `fietsroutes:library:v1` in `localStorage`. Records bevatten `id`, `name`, `stops`, `favorite`, `updatedAt` en optioneel `speed` en `pauses`. Een route heeft 2–200 gekozen punten en een naam van maximaal 120 tekens. Bij openen worden trajecten opnieuw berekend op de meegeleverde snapshot. Het fietsprofiel wordt als speed (15, 18, 20 of 25 km/u) bewaard; ontbrekende speed bij oudere records valt terug op 20. Historische geometrie wordt niet bewaard.

Backupimport valideert de records, controleert routeerbaarheid, kent nieuwe ID's toe en slaat identieke combinaties van naam, punten, profiel en pauzes over. Een onleesbare bibliotheek blokkeert schrijven om onbedoeld gegevensverlies te voorkomen. Kopieën krijgen unieke namen in de vorm `(kopie N)`; bestaande records worden niet achteraf hernoemd.

GPX bewaart de gekozen punten met de eigen namespace `https://fietsroutes.app/schema/1` en schrijft brontrajecten als afzonderlijke tracksegmenten. De importer ondersteunt die eigen uitvoer; externe GPX-koppeling volgt later. `gpxFilename()` behoudt onder meer decimale komma's en verwijdert tekens die Windows-bestandsnamen niet toestaan.

Een afzonderlijke herstelkopie staat onder `fietsroutes:draft:v1`. Deze bewaart de actuele puntkeuze, naam, fietsprofiel, kaartlaag en bibliotheek-ID. Het optionele veld `rideMeters` bevat de voortgang in meters langs de route, zonder GPS-coördinaten. De app werkt dit veld bij na minstens 25 meter vooruitgang, bij aankomst en bij pauzeren. Bij het hervatten gebruikt de GPS-projectie deze afstand als referentie. Een andere volgorde of keuze van routepunten en expliciet stoppen wissen de voortgang. Herstel wordt gevalideerd vóór gebruik en pas na geladen/valide netwerkgegevens opnieuw geschreven. Een deellink heeft voorrang; de geconsumeerde routehash wordt verwijderd zodat herladen latere wijzigingen behoudt. Bewust leegmaken verwijdert de herstelkopie. Onleesbaar herstel wordt niet stilzwijgend overschreven. De browserbibliotheek blijft een aparte opslag.

Deellinks gebruiken `#route=...` met de gekozen knooppunt-ID's. Ze bevatten geen historische geometrie en hebben geen serverroutering nodig.

## Externe diensten en offline gedrag

| Dienst | Verstuurde gegevens | Gebruik |
| --- | --- | --- |
| OSM / CyclOSM | Aanvragen voor bekeken kaarttegels. | Achtergrondkaart. |
| Photon (`photon.komoot.io`) | Getypte zoektekst en een vaste regionale begrenzing; geen GPS-locatie. | Plaatsnamen vanaf twee letters. |
| BRouter (`brouter.de/brouter`) | Actuele locatie en het startpunt, met profiel `trekking`. | Fietsaanrijroute buiten de lokale knooppuntenberekening. |
| Toerisme Vlaanderen | WFS-aanvragen vanuit de importer. | Alleen tijdens het verversen van de lokale dataset. |

Photon en BRouter worden rechtstreeks vanuit de browser aangesproken. Nieuwe invoer/startpunten annuleren oudere aanvragen en late antwoorden mogen de actuele resultaten niet overschrijven. Hun caches zijn alleen in het geheugen aanwezig. De aanrijroute herberekent bij minimaal 50 meter verplaatsing en verdwijnt binnen 25 meter van de start. Na het bereiken van de start of voldoende routevoortgang tijdens navigatie worden lopende BRouter-aanvragen geannuleerd en nieuwe aanvragen onderdrukt tot die navigatiesessie stopt of het startpunt wijzigt. Een resultaat met een uiteinde meer dan 100 meter van de gevraagde locatie wordt geweigerd.

PWA-registratie gebeurt expliciet via `virtual:pwa-register/react`. Automatische activatie is uitgeschakeld: een nieuwe worker wacht op Bijwerken. De updateknop schrijft eerst de werkroute en staat tijdens navigatie uit. `activateUpdate` stuurt SKIP_WAITING naar de werkelijk wachtende worker, wacht op controleovername en herlaadt dan. Na 15 seconden zonder overname stopt het wachten met een foutmelding. Bij opslag- of updatefouten blijft vertrekbeveiliging actief. Registraties worden opnieuw gecontroleerd bij online komen, terugkeren naar het tabblad en ieder uur terwijl het tabblad zichtbaar is. Dit controleert een nieuwe gepubliceerde appbuild en haalt niet zelf WFS-brondata op.

De serviceworker precachet gebouwde appbestanden en de netwerksnapshot. Kaarttegels worden niet door de serviceworker opgeslagen of vooraf gedownload. Offline kaarten vereisen een andere provider of eigen infrastructuur met passende rechten.

## Controles

Alle testbestanden staan in `tests/`: applicatie- en componenttests in de hoofdmap, domeintests in `tests/domain/` en import- en scripttests in `tests/scripts/`. `npm test` voert zowel de Vitest-tests als de Node.js-scripttests uit. TypeScript en Biome nemen de testmap ook mee in hun controles.

```powershell
npm test
npm run build
npm audit
npm run check:host
php -l index.php
php -l public/index.php
```

De tests controleren routering, datasetgeometrie, rondritten, lussen bij GPS, geolocatie, geweigerde toestemming, annulering van zoek- en aanrijaanvragen, XML-escaping, backups, roltoekenning, deelafstanden, tijden, kopienummering en bestandsnamen. De GitHub-workflow voert `npm ci`, `npm test` en `npm run build` uit op Node.js 26.

`npm run check:host` vereist de lokale Flock-site. Met `npm run check:host -- https://jouwdomein.nl` controleer je dezelfde productie-ingang op een andere host. De controle vergelijkt `/` met de actuele lokale `dist/index.html` én met `/index.html`, controleert JavaScript-MIME-types en controleert dat bronpaden 404 opleveren. Dit is geen controle van GPS of mobiele navigatie.

## Logo en verdere ontwikkeling

`node scripts/export-logo.mjs` genereert vanuit het headerlogo `public/logo.svg`, `public/logo.png` (512 px) en `public/logo.ico` (16, 24, 32, 48, 64, 128 en 256 px). Sharp is hiervoor een ontwikkelafhankelijkheid; de hosting heeft Sharp of Node.js niet nodig. `public/icon.svg` blijft afzonderlijk in gebruik als favicon/PWA-icoon.

Openstaande onderwerpen zijn verdere validatie van bronconflicten, praktijktests op Android en iPhone, externe GPX-koppeling, hoogteprofielen, verplaatsen van routepunten, een ander startpunt voor een bestaande gesloten lus, offline kaarten en eventuele synchronisatie of gesproken aanwijzingen. Behoud bij toekomstige uitbreidingen de productievoorwaarde: Antagonist Slim zonder Node-runtime.



## Rondritvoorstellen per windrichting

`src/domain/roundTrips.ts` zoekt afzonderlijke lussen voor noord, oost, zuid en west. Kandidaten gebruiken uitsluitend officiële netwerkverbindingen; het gewogen geometrische middelpunt bepaalt de richting. De maximale afstandsafwijking is 20%, de maximale dubbel bereden trajectlengte 15%. Ontbrekende lussen worden expliciet getoond. `src/roundTrips.worker.ts` berekent buiten de UI-thread en rapporteert per richting. De worker wordt beëindigd bij sluiten of gewijzigde invoer. `RoundTripChooser` toont OSM-kaartvooruitzichten met zichtbare bronvermelding; pas kiezen past de werkroute aan. De worker wordt mee gebouwd en geprecachet voor offline routeberekening.

## Eénrichtingstrajecten

De WFS-velden zijn gecontroleerd via [DescribeFeatureType](https://geodata.toerismevlaanderen.be/geoserver/wfs?service=WFS&version=2.0.0&request=DescribeFeatureType&typeNames=routes:traject_fiets). De bron gebruikt null/leeg en de tekst Eenrichting. De app interpreteert Eenrichting als begin_geoid naar end_geoid. Bij alle 90 éénrichtingsrecords in de broncache wijst ook de lijngeometrie van begin naar einde; het openbare schema documenteert geen afzonderlijke voorwaartse/achterwaartse code. Dit is de expliciet gekozen broninterpretatie, geen afleiding uit knooppuntnummers.

De normalisator in scripts/normalize-edge.mjs zet hiervoor oneWay: true. Een onbekende code of bij eenrichting tegengestelde geometrie wordt uitgesloten en gerapporteerd, niet geraden. Oudere trajecten zonder oneWay blijven tweerichting. createNetwork maakt voor eenrichting uitsluitend de voorwaartse verbinding aan, maar houdt ook eindpunten zonder uitgaande verbinding in de index. Dijkstra zelf blijft ongewijzigd.

De rondritcache bewaart heen- en terugpaden afzonderlijk. Omkeren, openen van bewaarde routes, GPX en deellinks berekenen opnieuw over het gerichte netwerk; een terugweg kan anders, langer of onmogelijk zijn. Een onmogelijke bewerking vervangt de bestaande werkroute niet.

Bij verwerking met `--cached` bewaart `fetchedAt` de oorspronkelijke ophaaltijd. Het veld `processedAt` vermeldt wanneer de gegevens opnieuw zijn verwerkt.

## Route delen met QR-code

`src/domain/sharing.ts` bouwt een publiek HTTPS-adres op basis van `publicAppUrl` (https://fietsroutes.kreaweb.be/). Het lokale Flock-adres, queryparameters en GPS-gegevens worden niet overgenomen. Het fragment route bevat de gekozen knooppunt-ID’s, met behoud van volgorde en herhalingen; name bevat de URL-gecodeerde routenaam (maximaal 120 tekens). De ontvanger neemt die over en verwijdert beide parameters na import uit de adresbalk. Links zonder naam blijven bruikbaar. `ShareRoute` rendert lokaal een SVG via qrcode.react, met M-foutcorrectie en een witte marge van vier modules. Lange routes krijgen een groter vooruitzicht. Er wordt geen QR-API aangeroepen. De ontvanger gebruikt de bestaande deellinkimport en bewaart de route zelf. Bij een domeinwijziging moet publicAppUrl worden aangepast. Tests lezen daadwerkelijk gegenereerde QR-codes terug met jsQR, inclusief 200 gekozen punten; sharp en jsQR zijn uitsluitend ontwikkelafhankelijkheden.

## Kaartrotatie tijdens navigatie

leaflet-rotate breidt de gedeelde Leaflet-instance uit via src/leafletRuntime.ts. De kaart roteert met de negatieve GPS-koers (oost = -90 graden); controls en knooppuntlabels blijven rechtop. De netwerkpane staat in rotatePane, pijlen in norotatePane met rotateWithView. De ruimtelijke index en zichtbare pijlen verversen ook bij rotate-events. Vooruitzichtkaarten schakelen de extra plugincontrol uit.

useDeviceLocation levert heading via domain/heading.ts. Een koers wordt alleen gebruikt bij nauwkeurigheid tot 50 m en snelheid vanaf 1 m/s, anders wordt bij voldoende betrouwbare verplaatsing een geografische koers berekend. Expliciete stilstand, oude fixes en GPS-ruis worden genegeerd; hoeken worden over 0/360 heen gedempt. Tot een bruikbare koers bestaat geldt noord. Elke nieuwe navigatie start met rijrichting bovenaan; de gebruiker kan naar noord omschakelen. Navigatie behoudt de bestaande automatische centrering op zoom 16. Tests controleren de echte Leaflet-coördinatentransformatie, naast GPS-filtering, de kleur van de stip en de schakelknop. Mobiele praktijktests blijven nodig.

## Navigatiepanelen en actuele snelheid

RidePanels toont bovenaan de volgende genummerde bezoek-ID, afstand en daaropvolgende bezoek-ID. locateOnRoute levert next en nextAfter op basis van de positie in de reeks, zodat herhaalde bezoeken aan dezelfde ID niet door elkaar raken. Normale begeleiding heeft geen extra tekstregels; GPS-, afwijkings- en aankomstmeldingen blijven zichtbaar. De groene balk bevat Gauge, Route en Clock3 als verklarende iconen in de volgorde snelheid, resterende afstand, ETA. De compacte stopknop behoudt een verklarende title en aria-label.

updateRideSpeed gebruikt coords.speed in m/s en rekent om naar km/u. Zonder die waarde gebruikt de terugval fixes met 2–15 seconden tussenruimte en nauwkeurigheid tot 25 meter; kleine verplaatsingen worden als stilstand beschouwd en onmogelijke snelheden geweigerd. GPS-snelheid vereist nauwkeurigheid tot 50 meter. Bij ontbrekende/verouderde of onnauwkeurige GPS worden geen actuele snelheid en ETA gesuggereerd. ETA = huidige tijd + resterende afstand / gekozen fietsprofielsnelheid; pauzes en de gemeten snelheid veranderen deze schatting niet. Bij routeafwijking wordt geen ETA getoond.

De roteerknop gebruikt alleen Navigation of Compass en heeft dezelfde standaardafmetingen als centreren en kaartlagen. Tijdens navigatie gebruikt de positie-indicator een rode stip (radius 12 px) met witte rand en schaduw. De lichtroze cirkel heeft visueel tweemaal de gemelde GPS-radius; dit verandert de gebruikte nauwkeurigheidswaarde en voortgangslogica niet. ShareRoute wordt pas geladen bij openen van de deelmodal; de chunk wordt wel geprecachet voor offline gebruik.


## Bewaarstatus en route vervangen (v1.2.0)

De bewaarstatus vergelijkt naam, gekozen punten en fietsprofiel met de actieve bibliotheekroute. Vervangende acties lopen via confirmReplacement; een nieuwe werkroute met alleen een startpunt vraagt geen bevestiging. De vervolgactie wordt pas uitgevoerd na Niet bewaren en doorgaan of een geslaagde opslag. Bij een opslagfout blijft de dialoog met foutmelding open. De bibliotheek markeert activeId als Geopend en toont per route het fietsprofiel. De knooppuntenbalk gebruikt position: sticky binnen panel-scroll, zonder negatieve zijmarges die horizontale overflow veroorzaken.


## Toerismegegevens

`npm run data:toerisme-be-vlaanderen` haalt een nieuwe OpenStreetMap-snapshot op via Overpass en schrijft `public/data/toerisme-be-vlaanderen.json`. Dit is een expliciete onderhoudsactie, geen zoekdienst voor iedere kaartbeweging. De import gebruikt de omvang van het Vlaamse netwerk met 0,02 graad marge. Overlappende OSM-objecten worden gededupliceerd. Node-, way- en relation-objecten worden genormaliseerd; gebouwen gebruiken hun bounding-boxcentrum. Mislukte/onvolledige antwoorden vervangen geen bestaande snapshot. Bron: OpenStreetMap-bijdragers, ODbL. De eerste snapshot bevat 33.864 plaatsen.

`MapView` laadt de snapshot alleen bij de toerismelaag en hergebruikt die tijdens de sessie. `tourismLayer` gebruikt een ruimtelijke index, toont vanaf zoom 14 alleen zichtbare plaatsen, met spreiding over schermcellen en maximaal 250 iconen. Knooppunten liggen in een hogere Leaflet-pane. Popups gebruiken tekstnodes en uitsluitend HTTP(S)-websites. Wisselen van laag annuleert laden en verwijdert markers en listeners. De PWA-precache en build-ZIP bevatten de snapshot. De browser deelt geen kaartgebied of GPS-positie met Overpass; alleen de onderhoudsopdracht raadpleegt die dienst. De schakelaar wordt als tourismEnabled in werkrouteherstel bewaard. Oud herstel met kaartlaag-ID tourism wordt geopend als network met toerisme ingeschakeld.

Na verversen: `npm test` en `npm run build`. Publiceer toerisme-be-vlaanderen.json samen met de appbestanden. Dit verhoogt de download- en offlineopslagomvang met ongeveer 5,5 MB.

`routeViewpoints` projecteert OSM-bezienswaardigheden (uitkijkpunten, attracties en musea) en openbare toiletten en drinkwaterpunten op de trajectsegmenten en selecteert maximaal 50 meter afstand. Een ruimtelijke index beperkt de kandidaten per segment; afstanden langs de geometrie worden geschaald naar de gebruikte trajectlengte. Iedere OSM-plaats verschijnt eenmaal bij de dichtstbijzijnde passage, bij gelijke afstand de eerste. De routelijst voegt ze tussen de genummerde bezoeken in zonder de knooppuntvolgorde, navigatie, GPX of routeafstand te veranderen. Dezelfde geladen toerismesnapshot wordt via MapView aan App doorgegeven; berekening gebeurt uitsluitend met Toerisme ingeschakeld en wordt gememoiseerd voor GPS-updates.


## Toerismefilters en pauzeplaatsen

De categoriekeuze en 500-meterfilter staan onder fietsroutes:tourism-filter. MapView filtert de bestaande snapshot via routeViewpoints met configureerbare radius. RoutePointList stuurt de geselecteerde TourismPlace mee; MapView opent de veilige popup ook wanneer de dichtheidsfilter de oorspronkelijke marker weglaat. De navigatiebadge gebruikt dezelfde actieve lijst als de pulscirkels en toont de afstand langs de route.

PauseStop bevat een synthetisch numeriek node-ID, de anchor, TourismPlace, pauzeminuten en afzonderlijke heen/teruggeometrie. withPauses maakt een afgeleid netwerk met twee gerichte BRouter-verbindingen. Het oorspronkelijke bronbestand blijft intact. De gekozen stop wordt tussen bestaande gekozen knooppunten ingevoegd. Voorstel en afstand worden vóór toepassing berekend; fouten behouden de route. Actieve pauzes worden opgeslagen in SavedRoute en RouteDraft en gevalideerd bij import. GPX neemt ze mee als fr:pauses in metadata/extensions. QR-deellinks blijven uitsluitend voor routes zonder pauzeplaatsen beschikbaar; pauzeroutes delen via GPX.

Geometrie van pauzeverbindingen komt van BRouter/OpenStreetMap en niet van het officiële knooppuntennetwerk. De routingdienst ontvangt uitsluitend de gekozen openbare POI- en knooppuntcoördinaten voor die verbindingen. Bestaande routes zonder pauses blijven compatibel. Tests controleren routering, geometrievalidatie, persistentie, GPX-herimport, voorstel vóór bevestiging, filters en geopende details.


De importer gebruikt tourism-import-core.mjs voor acht gebieden, atomair schrijven, gevalideerde hervatcache van zes uur en bescherming tegen een daling van meer dan 30%. overpass-request.mjs beheert maximaal drie pogingen, Retry-After (seconden en HTTP-datum), annulering en vrijgeven van mislukte HTTP-responsen. Onvolledige Overpass-responsen worden nooit als geslaagde gebieden gecachet. import-tourism.mjs regelt het netwerkgebied, een procesvergrendeling en Ctrl+C. Testen: npm run test:tourism-import (ook inbegrepen in npm test).

## Nederlands Limburg en omkeren (v1.4.0)

De app laadt netwerk-be-vlaanderen.json en netwerk-nl-limburg.json. regionalNetwork.ts koppelt gelijk genummerde punten binnen 15 meter als drie meetpunten op een gedeelde aanrijgeometrie overeenkomen. Bij een bestaande koppeling worden nabijgelegen richtingspunten uit dezelfde OSM-trajectrelatie binnen 40 meter eveneens aangesloten. De oorspronkelijke rijrichtingen blijven behouden.

Bij grenspunt 52 in Uikhoven sluiten de bronnen van tegenoverliggende kanten aan en ontbreekt gedeelde aanrijgeometrie. Een gerichte koppeling verbindt Vlaams bronpunt `5422395` met OSM-punt `nl:2056791568`, zodat 53–36 via 52–17 loopt. Deze uitzondering vereist nummer 52, bronposities binnen 5 meter van de vastgelegde locaties en unieke tweerichtingsverbindingen van 5432901 en 5427111 naar 5422395 en de Nederlandse verbinding nl:222747. Vlaamse objectnummers kunnen per export veranderen. Bij ontbrekende of dubbelzinnige Vlaamse aansluitingen vervalt de uitzondering; algemene nabijheidsregels worden niet verruimd. De originele snapshots blijven intact. Regressietests controleren beide rijrichtingen en het vervallen van de koppeling bij gewijzigde positie, aansluitingen of rijrichting.

reverseRoute.ts behoudt de bezochte knooppunten als ankers en kiest via dynamisch programmeren de kortste toegestane verbinding over bijbehorende richtingspunten. Nabije gelijk genummerde punten binnen 40 meter en korte bestaande verbindingen tussen hetzelfde knooppuntnummer worden als alternatieven behandeld. Opeenvolgende bronvermeldingen van hetzelfde knooppunt worden samengenomen; een gesloten route blijft gesloten. Ongedaan maken herstelt de oorspronkelijke keuze.

De Limburg-import downloadt een volledige Overpass-export of verwerkt een lokaal bestand of `--cached`. De import controleert `osm3s.timestamp_osm_base` vóór vervanging van de cache en het netwerk. Een ontbrekende, ongeldige of oudere brondatum en een daling van meer dan 30% in trajecten of knooppunten blokkeren de import. Tests omvatten Maastricht 03–11, beide rijrichtingen, gesloten routes, bronkoppelingen en behoud van de bestaande snapshot bij onvolledige of verouderde imports.

## Codekwaliteit en verantwoordelijkheden

- App.tsx verbindt de domeinfuncties en bediening. useNetworkLoader.ts verzorgt ophalen, validatie, herstel en deellinks; useRouteHistory.ts beheert bewerkingen en undo/redo in één atomaire toestand. useRouteLibrary.ts beschermt opslag en verwerkt wijzigingen uit andere tabbladen. usePauseProposal.ts beheert routeringsverzoeken, annuleren en de timeout van pauzeplaatsen.
- Modal, LibraryDialog en UnsavedChangesDialog bevatten de bijbehorende dialoogweergave. Bewaren of vervangen blijft een expliciete actie in App.
- datasetValidation.ts controleert externe JSON vóór samenvoegen én het samengestelde netwerk: versie, metadata, unieke knooppunt- en traject-ID’s, WGS84-coördinaten, bestaande eindpunten, geometrie, booleaanse rijrichtingen en rapporttellingen. Ontbrekende beschrijvende netwerk-/eigenaarlabels worden naar een lege string genormaliseerd zonder invoer te muteren. Structureel ongeldige data worden niet als TypeScript Dataset vertrouwd.
- junctionIdentity.ts is de gedeelde definitie van een logisch knooppunt voor omkeren en luscontrole. Gelijke nummers binnen 40 meter worden gegroepeerd; een bestaande bronverbinding tussen hetzelfde nummer kan tot 350 meter overbruggen. De groepen zijn transitief en hebben een stabiele sleutel. Identiteit maakt nooit een nieuwe berijdbare graafverbinding. Bronkoppelingen behouden hun afzonderlijke geometrische bewijs (drie monsters; 15 meter nabijheid en 10 meter afwijking). Een extra richtingspunt vereist bewijs uit dezelfde OSM-relatie en maximaal 40 meter afstand. Alle toleranties staan in junctionIdentityPolicy.
- routingErrors.ts onderscheidt NoRouteError (verwacht, kandidaat overslaan) van UnknownJunctionError (ongeldige invoer). Rondritzoeken en omkeren vangen alleen NoRouteError af. Programmeerfouten worden doorgegeven; de worker toont ze via de foutmelding in de keuzedialoog. De oude afzonderlijke rondritzoeker en de overbodige 15%-herhalingsscore zijn verwijderd: alle zoekpaden gebruiken dezelfde rondritvalidatie.

### Controles voor wijzigingen

Voer npm run check uit voor lint, formattercontrole, TypeScript, alle tests en een productiebuild inclusief gecontroleerde ZIP. De afzonderlijke opdrachten zijn npm run lint, npm run format:check, npm run typecheck, npm test en npm run build. npm run format past de formattering toe. GitHub Actions voert dezelfde controles na npm ci uit.

Biome is vastgelegd in package-lock.json en verzorgt formattering en gerichte correctheidsregels (ongebruikte imports/variabelen, onbereikbare code, dubbele sleutels/cases, debugger en onveilige finally-blokken). Dit werkt met de gebruikte TypeScript 7-versie. Code, scripts en configuratie worden geformatteerd; snapshots, lockbestand en gegenereerde build-/releasebestanden blijven buiten de formatter.

### Teststrategie

Kleine vaste netwerken testen richtingspunten, bronaliases, gelijke nummers op verschillende locaties, verboden verbindingen, gesloten routes en puntlimieten. Invarianten: identiteit verandert geen routeerbaarheid, omkeren respecteert richting, alleen het eindbezoek mag de start sluiten en een gekozen rondrit behoudt de knooppuntvolgorde. De Maastricht- en snapshottests blijven als integratiecontroles bestaan. Ongeldige JSON, foutieve tellingen, ontbrekende aansluitingen en corrupte opslag worden afzonderlijk getest. React-tests controleren gebatchte undo/redo, annuleren en late netwerkantwoorden, foutieve deellinks, routeherstel, offline pauzevoorstellen en timeoutgedrag.

Nieuwe brongevallen krijgen eerst een kleine reproduceerbare fixture, aangevuld met een snapshotregressie waar nodig. Tests doen geen aanvragen naar publieke kaart- of routeringsdiensten. De volledige suite vervangt geen GPS-praktijktest op een telefoon.

De rondritcontrole bewaart ook de afgelegde afstand binnen opeenvolgende bronpunten van hetzelfde logische knooppunt. Een uitstulping van minstens 80 meter die binnen 40 meter terugkomt en meer dan driemaal de rechtstreekse afstand aflegt, wordt afgewezen. Dit voorkomt onder meer het ommetje bij knooppunt 252 aan de Heiwijkerweg. Gewoon doorrijden over verspreide bronpunten blijft toegestaan; er wordt geen fictieve verbinding tussen wegzijden aangelegd. Een strengere controle kan betekenen dat voor een richting geen nieuw alternatief beschikbaar is.

### Gerichte lokale aansluiting bij 252

`networkCorrections.ts` voegt uitsluitend in het afgeleide appnetwerk de aansluiting `local:252:right-turn` van bronpunt 5429160 naar 5433031 toe. De gebruiker heeft de rechtstreekse afslag bevestigd: komende van 251 kan de fietser rechtsaf naar de Graafgracht richting 62. In de omgekeerde richting blijven de verbindingen van 5433031 via het noordelijke punt 5434665 naar 5429160 verplicht. Deze noodzakelijke oversteek wordt niet als ongewenste uitstulping afgewezen door de rondritcontrole.

Dit is een expliciete lokale correctie, geen algemene regel voor gelijk genummerde punten. De originele download blijft intact. De correctie is idempotent en controleert nummers, posities (maximaal 5 meter afwijking), brontrajecten en rijrichtingen; bij gewijzigde brondata wordt ze niet toegepast. De toegepaste aansluiting telt als één extra eenrichtingstraject in het afgeleide netwerk. Tests controleren 251–62 in beide richtingen, bronbehoud en uitschakeling bij gewijzigde aansluitingen.

## QR-import en rondritstart (v1.4.2)

`QrRouteImport.tsx` wordt vanuit LibraryDialog geopend en gebruikt dynamisch geladen jsQR voor lokale camera- en afbeeldingsdecodering. Er wordt geen QR-adres opgehaald of geopend. `parseRouteShareUrl` accepteert uitsluitend de publieke HTTPS-app-URL op het rootpad, zonder credentials of querystring, met één routeparameter en 2–200 geldige knooppunt-ID’s. De naam is begrensd tot 120 tekens. App controleert aansluitingen met planRoute en leest de actuele bibliotheek. De scandialoog start de camera direct en bewaart een geldige route automatisch; een importvergrendeling voorkomt dubbel opslaan van hetzelfde scanresultaat. Na succes sluit de dialoog. Fouten behouden de dialoog en de werkroute. Camerastreams en timers worden bij stoppen, sluiten of een gevonden code opgeruimd; ook laat beschikbare streams worden beëindigd. Generatietellers blokkeren achterhaalde afbeeldingsresultaten. jsQR staat als runtime-afhankelijkheid in package.json en wordt als afzonderlijke asset meegebouwd.

`roundTripStart.ts` roteert de volledige bezoekvolgorde van een gesloten route. ItineraryPoint.routeIndex verwijst naar de oorspronkelijke bezoekpositie, zodat verborgen ongenummerde punten en herhaalde bezoeken geen verkeerde start opleveren. RoutePointList biedt een vlagactie voor tussenpunten; App past de wijziging toe via de bestaande routegeschiedenis. Rijrichting en pauzepunten blijven behouden. Open routes, ongeldige indices en routes boven de puntlimiet worden geweigerd.

Een herstelprobleem wordt éénmaal als tijdelijke notice aangeboden. recovery.error blijft de bescherming tegen overschrijven van een beschadigde herstelkopie aansturen, maar is geen blijvende toastbron. Een regressietest controleert verdwijnen na negen seconden en behoud van de beschadigde opslag.

## Regionale toerismesnapshots

scripts/tourism-regions.mjs koppelt een expliciete regiocode aan het netwerkbestand, toerismedoel en cachemap. De Vlaamse standaard blijft be-vlaanderen; nl-limburg krijgt een eigen cachemap tourism-import-nl-limburg met een afzonderlijke lock en hervatstatus. import-tourism.mjs gebruikt dezelfde normalisatie en kwaliteitscontroles voor beide regio’s.

combineTourismSnapshots valideert iedere snapshot en voegt samen op de volledige OSM-identiteit (node/way/relation plus ID). De nieuwste snapshot wint; bij gelijke tijd behoudt de eerste bron voorrang. Invoer wordt niet gemuteerd. De samengestelde fetchedAt is de oudste bronstatus om gemengde gegevens niet als volledig vers voor te stellen. Bouwmetadata bevat bovendien aantallen en datums per bron. MapView laadt beide bestanden onafhankelijk, combineert de beschikbare bronnen vóór indexering en cachet iedere geslaagde bron afzonderlijk. Bij een ontbrekend of ongeldig bestand blijft de andere regio bruikbaar, met een waarschuwing. Opnieuw probeert alleen de nog ontbrekende bron. De ZIP-verpakking vereist beide snapshots.

## Gedeeltelijke toerisme-uitval en gesplitste dialoogcode

regionalTourism.ts gebruikt allSettled met afzonderlijke abortcontrollers en een timeout van 15 seconden per ontbrekende bron. HTTP-fouten, ongeldige snapshots en ongeldige brondatums tellen als regionale uitval. Alleen geldige bronnen worden afzonderlijk gecachet; opnieuw laden vraagt uitsluitend de ontbrekende bronnen op. Volledige uitval levert geen lege succesdataset op. Annuleren blokkeert late cache- en UI-updates. MapView houdt de regionale waarschuwing apart van de status van toerismemarkers, zodat zoomen of kaartverschuiven de waarschuwing niet wist.

Bibliotheek, rondritkiezer, informatie, kaartlagen, toerisme-instellingen en pauzedialoog worden met React.lazy geladen. Een Suspense-laadvenster behoudt de kaart; DialogLoadBoundary vangt mislukte chunkdownloads op zodat de werkroute zichtbaar blijft. De korte bevestiging voor niet bewaarde wijzigingen blijft direct beschikbaar. De productiebuild zet Leaflet apart in map-vendor voor onafhankelijke caching; leaflet-rotate blijft na leafletRuntime in de appcode zodat de globale Leaflet-initialisatie vóór de plug-in wordt uitgevoerd. De serviceworker blijft alle chunks precachen voor offline gebruik: splitsen vermindert de direct uit te voeren appcode, niet de volledige offline-download.

De afzonderlijke injectManifest-build gebruikt een Vite-buildplugin die de door vite-plugin-pwa 2 ingestelde inlineDynamicImports-optie omzet naar codeSplitting: false. Dit houdt de serviceworker in één bestand met de ondersteunde Rolldown-optie. De aanpassing geldt uitsluitend voor de serviceworker; de appdialogen en kaartbibliotheek blijven gesplitst. Controleer deze compatibiliteitsaanpassing opnieuw na een upgrade van de PWA-plugin.

### Plaatscontext bij knooppunten zoeken

De offline plaatsnamen in `src/domain/searchTowns.json` komen uit GeoNames cities1000 (CC BY 4.0), geografisch gefilterd op België en Nederland rond het netwerkgebied. De initiële download dateert van 4 december 2026. Het label “bij” geeft de dichtstbijzijnde opgenomen plaats aan, geen administratieve gemeentegrens. Vernieuwen: `node --use-system-ca scripts/import-search-towns.mjs`, daarna formatteren en bouwen. De bronvermelding staat in de infodialoog. Zoekafstanden zijn hemelsbreed vanaf het laatste routepunt, anders GPS, anders kaartmidden. Alleen expliciete bronkoppelingen en nabije richtingspunten uit dezelfde OSM-relatie worden in zoekresultaten gebundeld; de routegraaf blijft ongewijzigd.


De zoeklijst markeert alleen het aangewezen of met het toetsenbord geselecteerde resultaat geel, met een gele pulserende cirkel. Selectieverlies, een gewijzigde of gewiste zoekopdracht en aanklikken ruimen deze markering op. CSS respecteert prefers-reduced-motion. De expliciete regiokoppeling bij Uikhoven 52 verbindt Vlaamse bron-ID 5422395 en OSM-ID nl:2056791568, met controles op positie en incidenttrajecten. Dit verhelpt de ontbrekende grensverbinding; de onderzochte lussen via 17, Bunde 47 en Maastricht 04 zijn hiermee niet opgelost.


### Aanlooproute schakelen

De kaartknop Aanlooproute naar startpunt gebruikt aria-pressed en staat standaard aan. De voorkeur geldt voor de appsessie en maakt geen deel uit van bewaarde routes. useApproach ontvangt een enabled-vlag: uitschakelen verbergt onmiddellijk route en status, annuleert timers en een lopende aanvraag en voorkomt nieuwe aanvragen. Opnieuw inschakelen kan een passende gecachete verbinding hergebruiken. De bestaande voorwaarden voor GPS, startpunt, internet en bereikte routevoortgang blijven gelden. tests/approachToggle.test.tsx controleert uitschakelen, inschakelen en annuleren.
