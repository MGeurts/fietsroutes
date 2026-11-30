# Fietsroutes Vlaanderen v1.4.2

30 november 2026. QR-import in Mijn routes, een verplaatsbaar startpunt voor rondritten en duidelijkere meldingen.

## Routes importeren via QR

- Mijn routes bevat QR-code importeren: scan met de camera, kies een QR-afbeelding of plak een bestaande Fietsroutes-deellink.
- Na het lezen worden routenaam en aantal routepunten getoond. Pas na Route importeren wordt de route aan de bibliotheek toegevoegd; de werkroute blijft behouden.
- Knooppunten en verbindingen worden op het geladen netwerk gecontroleerd. Ongeldige codes, onbekende punten en opslagfouten blokkeren de import met een melding.
- Camerabeelden en afbeeldingen worden lokaal verwerkt. Sluiten, stoppen of een gevonden code beëindigt de camerastream. De camera vereist HTTPS of localhost en toestemming; afbeelding en link zijn alternatieven.
- De QR-import ondersteunt één gedeelde route, geen volledige backup. Het bestaande QR-formaat bevat naam en knooppunten; het fietsprofiel valt terug op E-bike (20 km/u). Pauzeroutes blijven via GPX overdraagbaar.

## Startpunt van een rondrit

- Bij tussenliggende knooppunten van een gesloten rondrit staat een vlagknop Hier starten en eindigen.
- De gekozen bezoekpositie wordt de nieuwe start en het nieuwe einde. Alle routepunten worden in dezelfde rijrichting geroteerd, inclusief pauzepunten en herhaalde bezoeken.
- Ongedaan maken herstelt de oorspronkelijke keuze. De actie is tijdens navigatie uitgeschakeld en wordt bij open routes niet aangeboden.

## Bediening en meldingen

- De melding dat de vorige werkroute niet kon worden gelezen verdwijnt na negen seconden. De beschadigde herstelkopie wordt niet automatisch overschreven.
- De uitleg bij Waar start je? bestaat uit drie afzonderlijke zinnen op eigen regels. Ook de twee inleidende zinnen in Mijn routes staan op afzonderlijke regels.

## Validatie en installatie

De release wordt gecontroleerd met `npm run check`: lint, formattercontrole, TypeScript, alle tests en een productiebuild inclusief ZIP-controle. Tests dekken onder meer QR-inhoud, expliciete bevestiging, camerastream opruimen, afbeeldingimport, opslagfouten, behoud van de werkroute en het verplaatsen van het rondritstartpunt. Praktijktests van de camera op ieder mobiel toestel blijven aanvullend nodig.

Download `fietsroutes-antagonist.zip` en upload de volledige uitgepakte inhoud naar de HTTPS-documentroot, inclusief `.htaccess`, gegevensbestanden, assets en serviceworker. Kies daarna Bijwerken in de app. De GitHub-release uploadt niet automatisch naar Antagonist.
