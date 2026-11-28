# Fietsroutes Vlaanderen v1.4.1

28 november 2026. Onderhoudsrelease met strengere rondritcontrole, een gerichte aansluiting bij knooppunt 252 en verbeterde codekwaliteit.

## Routering bij 252

- Komende van 251 kan de route bij 252 rechtstreeks rechtsaf naar de Graafgracht richting 62. De gebruiker heeft deze aansluiting bevestigd.
- In de omgekeerde richting blijft de officiële noordelijke oversteek verplicht. De nieuwe korte aansluiting is uitsluitend in één richting beschikbaar.
- De correctie wordt in het afgeleide appnetwerk toegepast; de officiële download blijft intact. Controles op bronpunten, posities, trajecten en rijrichtingen schakelen de correctie uit wanneer de bron niet meer overeenkomt.
- De rondritcontrole herkent onnodige uitstulpingen binnen meerdere bronpunten van hetzelfde knooppunt, maar staat de noodzakelijke oversteek in de terugrichting bij 252 toe.

## Betrouwbaarheid en onderhoudbaarheid

- Omkeren en luscontrole gebruiken één gedeelde definitie van logische knooppunten. Identiteit verleent geen toestemming om tussen punten te fietsen: de route volgt de beschikbare gerichte verbindingen.
- Netwerk-JSON wordt gecontroleerd vóór en na samenvoegen: unieke ID’s, aansluitingen, coördinaten, geometrie, rijrichtingen, metadata en rapporttellingen. Ontbrekende beschrijvende bronlabels worden genormaliseerd.
- Verwachte ontbrekende verbindingen zijn onderscheiden van ongeldige invoer en programmeerfouten. De zoekers onderdrukken onverwachte fouten niet meer.
- Netwerk laden, routegeschiedenis, bibliotheekopslag en pauzevoorstellen staan in afzonderlijke hooks. Bibliotheek- en bevestigingsdialogen zijn aparte componenten.
- Undo/redo verwerkt opeenvolgende wijzigingen atomair. Corrupte opslag wordt ook vlak vóór schrijven gecontroleerd. Pauzeverzoeken worden geannuleerd bij een gewijzigde route of plaats; late antwoorden worden genegeerd.
- De oude afzonderlijke rondritzoeker en overbodige herhalingsscore zijn verwijderd. Kleine vaste testnetwerken vullen de bestaande snapshotregressies aan.

## Codecontroles

- Biome verzorgt consistente formattering en gerichte lintcontroles. Broncode, scripts en configuratie zijn geformatteerd.
- `npm run check` voert lint, formattercontrole, TypeScript, alle tests en de productiebuild inclusief ZIP uit. `npm run format` herstelt de opmaak. GitHub Actions voert dezelfde controles uit.
- Alle 208 tests slagen. De productiebuild, ZIP-inhoud en lokale HTTPS-host zijn gecontroleerd. Er blijven niet-blokkerende bundelwaarschuwingen voor bestandsgrootte en een verouderde bundeloptie. Mobiele GPS-praktijktests blijven nodig.

## Installeren

Download `fietsroutes-antagonist.zip` en upload de volledige uitgepakte inhoud naar de HTTPS-documentroot, inclusief `.htaccess`, alle bestanden in `data/`, assets en serviceworker. Kies daarna Bijwerken in de app. Genereer nieuwe rondritvoorstellen om de nieuwe controles te gebruiken; bestaande gekozen tussenpunten worden niet automatisch verwijderd. De GitHub-release uploadt niet automatisch naar Antagonist.
