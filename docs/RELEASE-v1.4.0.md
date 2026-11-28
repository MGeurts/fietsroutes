# Fietsroutes Vlaanderen v1.4.0

28 november 2026. Nederlands Limburg, stabielere rondritten en verbeterd omkeren.

## Netwerken en onderhoud

- Nederlands Limburg toegevoegd op basis van OpenStreetMap: 964 knooppunten en 1.574 trajecten. Vlaamse en Nederlandse gegevens worden gekoppeld op overeenkomende knooppunten en brongeometrie.
- Afzonderlijke richtingspunten bij onder meer Maastricht 11 worden aangesloten, zodat de terugroute naar 03 geen onnodige omweg via 401 maakt.
- De Vlaamse snapshot bevat 5.154 netwerkpunten, 5.003 genummerde knooppunten en 7.666 trajecten, waarvan 81 eenrichtingstrajecten.
- `npm run data:vlaanderen` vervangt `data:update`: ophalen, testen, bouwen en ZIP vernieuwen. `npm run data:limburg` doet hetzelfde voor Nederlands Limburg en downloadt de Overpass-export automatisch.
- Alleen Limburg importeren kan met `npm run data:limburg:refresh`, eventueel gevolgd door `-- bestand.json` of `-- --cached`. Een onverwachte daling van meer dan 30% in knooppunten of trajecten laat de bestaande dataset intact.
- Geen afzonderlijke netwerkondersteuning voor Brussel of Wallonië en geen landsgrensmeldingen.

## Rondritten en omkeren

- Opnieuw voorstellen sluit eerder getoonde rondritten uit zolang de keuzedialoog open blijft en afstand en startpunt niet veranderen. Ontbreken alternatieven, dan verschijnt een melding.
- Rondritten vermijden opnieuw bezochte knooppunten, extra lussen en dubbele trajecten. Een geometrische controle herkent ook langere tegengestelde overlap onder verschillende bron-ID’s.
- Alle knooppunten van een gekozen rondrit worden vaste routepunten. Dit behoudt het voorstel bij kiezen, bewaren en heropenen op dezelfde dataset.
- Omkeren behoudt de bezochte knooppunten en kan bij gesplitste knooppunten een passend richtingspunt kiezen. Eenrichtingsverkeer kan nog steeds een afwijkende terugweg vereisen.

## Bediening

- De dialoog voor niet bewaarde wijzigingen toont Annuleren, Bewaren en doorgaan en de rode knop Niet bewaren en doorgaan.
- De appupdatemelding bevat alleen Bijwerken; Later is verwijderd. Tijdens navigatie blijft bijwerken geblokkeerd.
- Afhankelijkheden en gegevenssnapshots bijgewerkt. Toerismesnapshot: 33.880 plaatsen rond het Vlaamse netwerkgebied.

## Validatie en installatie

Alle 156 tests slagen; de productiebuild en het teruglezen van het ZIP-archief zijn gecontroleerd. Mobiele GPS-praktijktests blijven nodig. De build meldt nog een groot JavaScript-bestand en een verouderde bundeloptie; deze waarschuwingen blokkeren de build niet.

Download `fietsroutes-antagonist.zip` en upload de volledige uitgepakte inhoud naar de HTTPS-documentroot. Neem `.htaccess`, alle drie bestanden in `data/`, de serviceworker en alle assets mee. Gebruik vervolgens Bijwerken in de app en genereer nieuwe rondritten om de verbeteringen toe te passen. Bestaande routes worden niet automatisch herschreven. Een GitHub-release uploadt niet automatisch naar Antagonist.
