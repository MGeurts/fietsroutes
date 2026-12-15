<p align="center">
  <img src="public/logo.svg" alt="Fietsroutes Vlaanderen logo" width="128" height="128">
</p>

# Fietsroutes Vlaanderen

![TypeScript 7](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![Leaflet 1.9](https://img.shields.io/badge/Leaflet-1.9-199900?logo=leaflet&logoColor=white)
![Vite 8](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Vitest 5](https://img.shields.io/badge/Vitest-5-6E9F18?logo=vitest&logoColor=white)
![Node.js 26](https://img.shields.io/badge/Node.js-26-339933?logo=nodedotjs&logoColor=white)
![PHP Flock](https://img.shields.io/badge/PHP-Flock-777BB4?logo=php&logoColor=white)
![PWA Workbox](https://img.shields.io/badge/PWA-Workbox-5A0FC8?logo=pwa&logoColor=white)

[![Release](https://img.shields.io/github/v/release/MGeurts/fietsroutes)](https://github.com/MGeurts/fietsroutes/releases/latest)

[![Donate via PayPal](https://img.shields.io/badge/Donate-PayPal-blue.svg?logo=paypal)](https://www.paypal.me/MGeurtsKREAWEB)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-orange.svg?logo=buy-me-a-coffee&logoColor=white)](https://buymeacoffee.com/MGeurts)

Repository: [MGeurts/fietsroutes](https://github.com/MGeurts/fietsroutes).

Webapp om fietsroutes op de knooppuntennetwerken van Vlaanderen en Nederlands Limburg te plannen, te bewaren en op een smartphone te volgen. Gebouwd met React, TypeScript, Vite en Leaflet.

![Fietsroutes Vlaanderen: routeplanner](docs/fietsroutes.png)

## Documentatie

- [Gebruikershandleiding](docs/GEBRUIK.md): plannen, kaartbediening, rondritten, bibliotheek, GPX, routesimulatie en fietsmodus.
- [Ontwikkelaarsdocumentatie](docs/ONTWIKKELING.md): architectuur, netwerkimport, controles, hosting, privacy en beperkingen.
- [Publiceren op Antagonist Slim](docs/ANTAGONIST.md): productie zonder Node.js, upload, HTTPS en updates.
- [Updates automatiseren](docs/UPDATES.md): automatische ZIP, volledige dataverversing en opties voor periodieke updates.

## Productie: Antagonist Slim zonder Node.js

De productieomgeving is **Antagonist.nl shared hosting, pakket Slim**. De app draait daar als statische website. Node.js en npm zijn uitsluitend nodig op de ontwikkelcomputer of in CI om te bouwen; op de hosting draaien geen Node-server, npm-proces, database of achtergrondtaken voor deze app.

Upload de **inhoud** van `dist/`, inclusief `.htaccess`, naar de documentroot van een eigen domein of subdomein. De browser voert de app uit en gebruikt de externe kaart-, zoek- en routeringsdiensten rechtstreeks. De [publicatiehandleiding](docs/ANTAGONIST.md) bevat de volledige stappen en controles.

De release gebruikt HTTPS en stuurt HTTP via `.htaccess` door naar HTTPS. Activeer vooraf een geldig SSL-certificaat op het productiedomein. Het versienummer staat in de informatiemodal en komt uit `package.json`.

## Lokaal starten

Voor lokale ontwikkeling gebruiken we **[Flock](https://flockphp.com/)** als PHP-/webserveromgeving en beheerder van de lokale PHP- en Node.js-versies. Gebruik Node.js 26 en npm voor de bouwopdrachten. Flock serveert dit project op **https://fietsroutes.test**; `.flockrc` stelt de documentroot in op `dist/`.

```powershell
npm ci
npm run build
```

Na wijzigingen opnieuw bouwen en de pagina herladen. Wanneer de browser een vorige appversie blijft tonen, herlaad met **Ctrl+Shift+R**. Bewaarde routes blijven daarbij behouden; verwijder hiervoor geen browseropslag.

Elke geslaagde `npm run build` maakt via `postbuild` automatisch `releases/fietsroutes-antagonist.zip`. Het bestaande archief wordt vervangen nadat de nieuwe ZIP-inhoud is gecontroleerd. Een mislukte build werkt de ZIP niet bij.

Controleer de Flock-configuratie indien nodig:

```powershell
flock pin root dist
npm run check:host
```

Met Flock is geen afzonderlijk serverproces nodig om de gebouwde app te openen. `npm run dev` (Vite met live herladen) en `npm run preview` zijn alternatieven voor ontwikkeling zonder Flock. Een echte smartphone heeft een bereikbaar HTTPS-adres nodig voor GPS en installatie. Het lokale `.test`-adres is niet automatisch bereikbaar vanaf je mobiele telefoon.

## Huidige functies

- Toeristische OpenStreetMap-plaatsen met categorieën en een filter binnen 500 meter langs de route; standaard aan met horeca, bezienswaardigheden en voorzieningen. Overnachtingen zijn optioneel.
- Bezienswaardigheden, toiletten en drinkwater binnen 50 meter in de routelijst; aanklikken opent details en markeert de plaats kort. Tijdens fietsen pulseren naderende punten en verschijnen naam, icoon en afstand in de navigatiebadge.
- Pauzeplaatsen met een vooraf berekende fietsbare omweg via BRouter en gekozen pauzetijd. Bewaren, backups en GPX behouden de pauzeplaatsen en verbindingen; pauzeroutes delen via GPX.

- Compact routeblad met een vastblijvende knooppuntenbalk en actieknoppen tijdens scrollen. Het aantal bewaarde routes blijft ook op smalle schermen zichtbaar.
- Bewaarstatus bij de routenaam, bescherming tegen het vervangen van niet bewaarde wijzigingen en fietsprofiel per bibliotheekroute. De geopende route en het bewaarde fietstype zijn herkenbaar in Mijn routes.

- Drie kaartkeuzes via een modal: **Standard (OSM)**, **OSM + Fietsnetwerk** (standaard) en **CyclOSM**.
- Geolocatie bij opstart, een locatiepunt met nauwkeurigheidskring en een centreerknop boven de zoomselector. Het actuele zoomniveau staat in de selector; de kaartlagenknop staat eronder.
- Plaatsen zoeken via Photon/OpenStreetMap en lokaal zoeken op toerisme, knooppuntnummers en netwerknamen. Knooppunten tonen offline plaatscontext, land en hemelsbrede afstand vanaf het laatste routepunt, GPS of kaartmidden. Exacte nummermatches staan bovenaan; selectie in de zoeklijst markeert het punt tijdelijk geel met een pulserende cirkel.
- Routes plannen via officiële aansluitingen, inclusief automatisch gekozen tussenpunten. De lijst toont alle genummerde bezoeken, met de fietsafstand en geschatte tijd tot het volgende punt.
- Vaste markeringen voor Start, manuele en automatische tussenpunten en Einde, consistent op kaart, in de lijst en in de volledige knooppuntvolgorde.
- **E-bike · 20 km/u** als standaard fietsprofiel. Ook stadsfiets, toerfiets en racefiets zijn beschikbaar voor de tijdsinschatting.
- Punten verwijderen, werkroute leegmaken, ongedaan maken/opnieuw, route omkeren en de volledige route centreren. De werkroute wordt lokaal automatisch hersteld na herladen; het logo wist de route niet.
- Vier rondritvoorstellen met een gewenste afstand, één per windrichting, met kaartvooruitzicht en keuze vóór toepassing. De standaardnaam begint met het startnummer, bijvoorbeeld `535 - Rondrit Noord 32,2 km`.
- Knop **Suggestie** voor een gestructureerde routenaam, bijvoorbeeld `534 - Naar 64 - 25,3 km` of `534 - Rondrit - 32,2 km`.
- Lokale routebibliotheek met favorieten, zoeken, datum en tijd van de laatste bewaring, bijwerken, genummerde kopieën en JSON-backups.
- GPX-export met behoud van de decimale komma in bestandsnamen, herimport van eigen GPX, deellinks met QR-code en routenaam voor overdracht naar je mobiele telefoon en een afdrukbaar knooppuntenstrookje.
- Gestippelde fietsaanrijroute naar de start via BRouter, afzonderlijk van de geplande route en haar afstand/export. De knop Aanlooproute naar startpunt onder de kaartlagenknop schakelt weergave en berekening in of uit (standaard aan, per appsessie).
- **Simuleren** speelt de geselecteerde route af op 1x tot 120x de snelheid van je fietsprofiel. Pauzeer of versleep de schuifregelaar om een kruising opnieuw te bekijken.
- **Pauzeren** bewaart je echte rit op dit apparaat. Kies **Hervatten** op de kaart of **Rit hervatten** in Mijn route, ook na herladen. Met **Rit stoppen** wis je de voortgang.
- Fietsmodus met grotere rode positiestip, kaartrotatie met rijrichting bovenaan en schakelknop naar noorden bovenaan, GPS-volging, volgend en daaropvolgend knooppunt met afstand, compacte groene balk met actuele snelheid, resterende afstand en ETA, en melding bij afwijken of onnauwkeurige GPS. De ETA gebruikt het gekozen fietsprofiel en de geplande tijd van nog niet gepasseerde pauzeplaatsen. Na het bereiken van de start of bevestigde routevoortgang stopt de aanrijrouteberekening tijdens die rit.
- Installeerbare PWA met offline appbestanden en netwerkgegevens na een volledige eerste online installatie.

## Gegevens en beperkingen

De Vlaamse snapshot van 15 december 2026 bevat **5.158 netwerkpunten**, waarvan **5.003 genummerd**, en **7.673 bruikbare trajecten**, waarvan **81 éénrichtingstrajecten**. Nederlands Limburg bevat **964 knooppunten** en **1.574 trajecten** op basis van OpenStreetMap. In **Over Fietsroutes** zie je 7.674 Vlaamse trajecten. De app telt de lokale afslag bij knooppunt 252 mee. De twee toerismebestanden van 15 december bevatten samen **38.811 unieke plaatsen**. De bron is [Toerisme Vlaanderen en de provinciale toeristische organisaties](https://metadata.vlaanderen.be/srv/api/records/c91e9b9d-6465-4dec-beeb-16fdc6d759a0).

Eénrichtingstrajecten zijn opgenomen in de toegestane richting. De importer sluit onduidelijke of ongeldige aansluitingen, geometriefouten en onbekende of tegenstrijdige richtingscodes uit. Daardoor is nog niet elke officiële verbinding routeerbaar. De [ontwikkelaarsdocumentatie](docs/ONTWIKKELING.md#netwerkgegevens) beschrijft de controles en tellingen.



Kaarttegels, nieuwe plaatszoekopdrachten en het berekenen van aanrijroutes vereisen internet. GPX uit andere apps koppelen aan het knooppuntennetwerk, achtergrondnavigatie en gesproken afslagaanwijzingen zijn nog niet beschikbaar. De fietsmodus moet nog op echte Android- en iPhone-toestellen op de fiets worden getest.

De kaart gebruikt een ruimtelijke index en hergebruikt zichtbare lijnen, knooppuntmarkers en de locatiestip. Richtingspijlen worden per route en zoomniveau berekend en bij verschuiven hergebruikt. De knooppuntenlijst wordt niet opnieuw opgebouwd door GPS-updates. Het actuele versienummer staat links van de infoknop en onder de appnaam in de informatiemodal.

## Controles en onderhoud

```powershell
npm run check
npm audit
npm run check:host
```

`check:host` vereist een draaiende Flock-site. De geautomatiseerde tests controleren onder meer routering, de officiële snapshot, GPS, zoekopdrachten, knooppuntrollen, deelafstanden en tijden, bestandsnamen en kopienummering. `npm run check` voert lint, formattercontrole, TypeScript, alle tests en de build inclusief ZIP uit. Gebruik `npm run format` om de opmaak te herstellen. GitHub Actions voert dezelfde controles uit na installatie bij push en pull request.

```powershell
# Officiële netwerkgegevens opnieuw ophalen; daarna controleren en bouwen
npm run data:netwerk-be-vlaanderen

# Nederlands Limburg ophalen via Overpass; daarna testen en bouwen
npm run data:netwerk-nl-limburg

# Logo-export voor Windows, Linux en vectorgebruik
node scripts/export-logo.mjs
```

De logo-export schrijft `public/logo.ico` (16–256 px), `public/logo.png` (512 × 512) en `public/logo.svg`. Het bestaande `public/icon.svg` blijft het favicon/PWA-icoon.

`npm run data:netwerk-be-vlaanderen:refresh` vervangt alleen de lokale dataset. `npm run data:netwerk-be-vlaanderen` voert achtereenvolgens de refresh, tests en build inclusief ZIP uit. `package.json` gebruikt `^`-versiebereiken voor compatibele updates. `npm update` werkt afhankelijkheden binnen die bereiken bij en vernieuwt het lockbestand; `npm ci` installeert juist de vastgelegde versies uit het lockbestand. Updates worden dus niet tijdens het draaien van de app gedownload. `npm update` werkt alleen afhankelijkheden bij; voer daarna tests en een build uit. Geen van deze opdrachten uploadt automatisch naar Antagonist.

## Licentie

De eigen broncode en documentatie van dit project zijn beschikbaar onder de [MIT-licentie](LICENSE). Copyright (c) 2024–2026 Kreaweb.be.

De MIT-licentie van dit project is niet van toepassing op externe datasets of afhankelijkheden. Hiervoor blijven de oorspronkelijke licenties en bronvermeldingsvoorwaarden gelden:

- `public/data/netwerk-be-vlaanderen.json`: Toerisme Vlaanderen en de provinciale toeristische organisaties, [modellicentie voor gratis hergebruik](https://data.vlaanderen.be/doc/licentie/modellicentie-gratis-hergebruik/v1.0).
- `public/data/netwerk-nl-limburg.json`, `public/data/toerisme-be-vlaanderen.json` en `public/data/toerisme-nl-limburg.json`: © OpenStreetMap-bijdragers, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Deze uit OpenStreetMap afgeleide datasets worden onder die licentie verspreid; zie ook de [bronvermeldingsvoorwaarden](https://www.openstreetmap.org/copyright).
- `src/domain/searchTowns.json`: plaatsnamen en coördinaten uit [GeoNames cities1000](https://www.geonames.org/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). De brongegevens zijn geografisch gefilterd en omgezet naar een compacte JSON-lijst.
- Afhankelijkheden en daarin opgenomen onderdelen behouden hun eigen licenties. Raadpleeg de licentiebestanden van de betreffende pakketten; de gebruikte versies staan in `package-lock.json`.

## Bronvermelding

- Netwerkgegevens: Toerisme Vlaanderen en de provinciale toeristische organisaties, <a href="https://data.vlaanderen.be/doc/licentie/modellicentie-gratis-hergebruik/v1.0" target="_blank" rel="noopener noreferrer">modellicentie voor gratis hergebruik</a>.
- Nederlands Limburg: [OpenStreetMap-bijdragers (ODbL 1.0)](https://www.openstreetmap.org/copyright). `npm run data:netwerk-nl-limburg` haalt onderstaande Overpass-query automatisch op, importeert de gegevens, voert tests uit en bouwt de app inclusief ZIP. Alleen importeren kan met `npm run data:netwerk-nl-limburg:refresh`. Een bestaande JSON-export verwerken kan met `npm run data:netwerk-nl-limburg:refresh -- bestand.json`; de laatst opgehaalde export hergebruiken kan met `npm run data:netwerk-nl-limburg:refresh -- --cached`. Voer na een afzonderlijke import zelf tests en build uit. De import gebruikt uitsluitend doorlopende knooppuntrelaties en controleert de rijrichting per traject. De app vergelijkt de aanrijtrajecten bij grenspunten. Voor knooppunt 52 in Uikhoven geldt een afzonderlijk gecontroleerde koppeling. Zie [Overpass-fouten en controle van de brondatum](docs/UPDATES.md#tijdelijke-overpass-fouten-bij-nederlands-limburg).

```overpass
[out:json][timeout:120];
area["ISO3166-2"="NL-LI"]->.limburg;
rel(area.limburg)["route"="bicycle"]["network:type"="node_network"];
out body;
>;
out body;
```
- Kaartgegevens: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap-bijdragers</a>, ODbL.
- Fietskaart: <a href="https://www.cyclosm.org/" target="_blank" rel="noopener noreferrer">CyclOSM</a>.
- Voor de openbare OSM-tegels geldt het <a href="https://operations.osmfoundation.org/policies/tiles/" target="_blank" rel="noopener noreferrer">tegelgebruiksbeleid</a>, dat offline bulkdownloads uitsluit.


## Toeristische kaartlaag

Klik op **Toerisme**, het informatie-icoon onderaan het Toerisme-bedieningsblok onder de centreerknop. De groene knop betekent dat toeristische informatie aan staat. Nogmaals klikken schakelt ze uit. Dit werkt met iedere achtergrondkaart. Het fietsnetwerk blijft zichtbaar. Vanaf zoomniveau 14 verschijnen aanklikbare iconen voor overnachtingen (B&B/gastenverblijven, hotels, hostels en campings), horeca, musea, attracties, uitkijkpunten, drinkwater, toiletten en fietsherstelpunten. Een popup toont naam, type en beschikbare adres-, telefoon- en websitegegevens zonder afzonderlijke OpenStreetMap-link; de kaart behoudt de bronvermelding. Plaatsen zijn informatiepunten; aanklikken voegt geen routepunt toe.

De laag gebruikt een meegeleverde OpenStreetMap-momentopname van het rechthoekige netwerkgebied met een kleine marge, inclusief plaatsen over de gewest- en landsgrenzen binnen dat gebied. Gegevens kunnen ontbreken of verouderd zijn; openingsuren worden niet weergegeven. De aantallen en downloaddatums staan onder Netwerkgegevens in Over deze app. In drukke gebieden worden iconen uitgedund; zoom verder in voor meer plaatsen. Na volledige installatie zijn de gegevens offline beschikbaar; achtergrondkaarten en externe websites vereisen internet.

## Toerisme per regio

Er zijn twee afzonderlijke snapshots: `public/data/toerisme-be-vlaanderen.json` en `public/data/toerisme-nl-limburg.json`. De app laadt ze samen en toont elk OSM-object (type en ID) één keer. Bij overlap wint de versie met de nieuwste snapshotdatum; bij gelijke datum heeft Vlaanderen voorrang. De infodialoog toont het unieke totaal en de afzonderlijke brondatums en aantallen. Verschillende OSM-objecten voor dezelfde echte plaats blijven afzonderlijk: dit wordt niet op naam samengevoegd.

`npm run data:toerisme-be-vlaanderen` vernieuwt alleen Vlaanderen. `npm run data:toerisme-nl-limburg` vernieuwt alleen Nederlands Limburg. Voeg `-- --fresh` toe om de betreffende download opnieuw te beginnen. Iedere import heeft een eigen cache en procesvergrendeling; hervatten en bescherming tegen een daling van meer dan 30% gelden per regio. Daarna voer je `npm run check` uit om te testen en beide snapshots in de build en ZIP op te nemen.

De importgebieden zijn de rechthoeken rond de overeenkomstige netwerksnapshots met 0,02 graad marge. Ze kunnen overlappen en over grenzen lopen. Toerismegegevens worden lokaal meegeleverd en offline gecachet; de browser doet geen Overpass-aanvragen.

## Beide regio’s bijwerken

```powershell
# Beide netwerken ophalen, daarna één keer controleren en bouwen
npm run data:netwerk

# Beide toerismesnapshots ophalen, daarna één keer controleren en bouwen
npm run data:toerisme
```

De imports worden na elkaar uitgevoerd: eerst Vlaanderen, daarna Nederlands Limburg. Na twee geslaagde imports voert `npm run check` alle codecontroles, tests en de build inclusief ZIP uit. Bij een fout stopt de keten. Iedere regio wordt afzonderlijk atomair vervangen; een geslaagde eerste import wordt niet teruggedraaid wanneer de tweede mislukt. De afzonderlijke regiocommando’s blijven beschikbaar.
