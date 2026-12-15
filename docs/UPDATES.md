# Updates automatiseren

## Wat nu automatisch gebeurt

De lokale ontwikkelomgeving is **[Flock](https://flockphp.com/)**. Voer de onderstaande opdrachten uit in de projectmap op je ontwikkelcomputer. De nieuwe build wordt daarna door Flock aangeboden op `https://fietsroutes.test`; de Antagonist-ZIP wordt lokaal bijgewerkt. Op de productiehosting zijn Flock en Node.js niet nodig.

```powershell
# Bouw met de bestaande lokale dataset en vernieuw de Antagonist-ZIP
npm run build

# Haal de brondata op, test, bouw en vernieuw de Antagonist-ZIP
npm run data:netwerk-be-vlaanderen

# Nederlands Limburg ophalen via Overpass; daarna testen en bouwen
npm run data:netwerk-nl-limburg

# Werk pakketafhankelijkheden bij; test en bouw daarna opnieuw
npm update
npm test
npm run build
```

Elke geslaagde build start via npm automatisch `postbuild`. Die maakt één archief:

- `releases/fietsroutes-antagonist.zip`, als vaste bestandsnaam voor de laatste geslaagde verpakking.

De ZIP bevat de inhoud van `dist/`, inclusief `.htaccess`. Het script controleert vereiste bestanden en leest het volledige archief terug vóór het een bestaand ZIP-bestand vervangt. De verpakking wijzigt de appversie niet. Een mislukte import of test stopt `data:netwerk-be-vlaanderen` vóór de build; een mislukte build start geen nieuwe verpakking. Het archief wordt niet automatisch geüpload.

`npm run data:netwerk-be-vlaanderen:refresh` blijft beschikbaar voor het afzonderlijk ophalen van de dataset. Alleen die opdracht vernieuwt dus geen build of ZIP.

### Tijdelijke Overpass-fouten bij Nederlands Limburg

De import begint bij `overpass-api.de`. Bij HTTP 502, 503 of 504, een verbindingsfout of een onbruikbaar antwoord wisselt de volgende poging tussen die server en `overpass.private.coffee`. Ook bij HTTP 200 kan de server een HTML-foutpagina teruggeven. De import toont dan waar mogelijk de oorzaak. Er zijn maximaal drie pogingen. Bij HTTP 429 wacht de import minstens een minuut op dezelfde server en respecteert hij een langere wachttijd van de server. Bij een ongeldige of te zware aanvraag stopt de import meteen.

De import weigert exports zonder geldige OSM-brondatum of met een oudere datum dan het huidige netwerk. Als ophalen of valideren mislukt, blijven het netwerk en de cache ongewijzigd. Probeer de opdracht later opnieuw. Met `npm run data:netwerk-nl-limburg:refresh -- --cached` verwerk je de lokale download opnieuw zonder nieuwe gegevens op te halen. Ook hiervoor geldt de datumcontrole. Deze laatste opdracht voert geen tests of build uit.

## Periodiek verversen

Er is momenteel **geen periodiek schema en geen automatische upload** ingesteld. De browserapp gebruikt de gepubliceerde snapshot en haalt niet zelf de officiële WFS-data op. Een browser-timer werkt bovendien alleen wanneer de app actief is en zou de import en kwaliteitscontroles naar iedere bezoeker verplaatsen.

### GitHub Actions met geplande publicatie

De aanbevolen vervolgstap is een wekelijkse workflow die de brondata ophaalt, valideert, test, bouwt en de ZIP beschikbaar stelt. Voor volledig automatische online actualisering moet daarna ook een beveiligde upload van de build naar Antagonist worden ingericht. Node.js draait dan alleen op de GitHub-runner; Antagonist blijft een statische website zonder Node-runtime.

Een geplande workflow vereist dat de configuratie op de standaardbranch staat en de workflow actief is. GitHub beschrijft dit bij [geplande workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). Uploadtoegang moet afzonderlijk als secret worden ingesteld, zonder wachtwoorden in de repository.

Een GitHub-taak kan de online versie actualiseren terwijl de ontwikkelcomputer uitstaat. De lokale checkout verandert daardoor niet vanzelf: haal de bijgewerkte snapshot uit Git op als die wordt gecommit, of gebruik lokaal `npm run data:netwerk-be-vlaanderen`.

### Antagonist-cronjob met PHP

Antagonist beschrijft [cronjobs voor PHP-scripts](https://help.antagonist.nl/hc/nl/articles/8523896468497-Hoe-stel-ik-cronjobs-in). Daarmee is een servergestuurde dataverversing zonder Node.js technisch mogelijk, voor zover de beschikbare pakketfuncties en limieten dit toelaten.

Dat vereist nog een PHP-importer met dezelfde normalisatie en kwaliteitscontroles, bescherming tegen overlappende runs, veilige vervanging van de dataset en aangepaste browsercachelogica. Alleen ruwe WFS-data downloaden of `netwerk-be-vlaanderen.json` overschrijven is niet voldoende: de app verwacht de genormaliseerde graaf, en de huidige serviceworker bewaart de snapshot als onderdeel van de build. Deze PHP-opzet is niet geïmplementeerd.

### Lokale taakplanner

Een lokale geplande taak kan `npm run data:netwerk-be-vlaanderen` uitvoeren vanuit de projectmap. Die werkt alleen wanneer de computer aanstaat en de taak toegang tot Node.js en internet heeft. Ook dan blijft uploaden een afzonderlijke stap. Er is in deze repository geen Windows-taak of andere lokale planning aangemaakt.



## Nieuwe appversies in de browser

Bij openen of verversen haalt de app de startpagina rechtstreeks van de server op, zonder HTTP-cache. Zonder verbinding gebruikt hij de vooraf bewaarde app. Het versienummer staat links van de infoknop en in de informatiemodal. Een reeds geopende app controleert ook bij terugkeer naar het venster, na herstel van de verbinding en ieder uur op updates. Via **Bijwerken** wordt eerst de werkroute bewaard; tijdens navigatie blijft die knop uitgeschakeld.

Bij de overstap vanaf een oudere versie kan de oude serviceworker nog actief zijn. Voer dan eenmaal Ctrl+Shift+R uit en kies **Bijwerken** als die melding verschijnt. Bewaarde routes hoeven niet verwijderd te worden. Upload bij Antagonist steeds de volledige inhoud van de nieuwste ZIP.

De knop Bijwerken activeert expliciet de wachtende serviceworker en herstart zodra deze de pagina overneemt. De melding toont deze stap; bij een fout of na 15 seconden zonder overname worden de knoppen opnieuw beschikbaar. De bewaarde werkroute blijft behouden.

De appupdateknop vernieuwt geen officiële brondata: een nieuwe snapshot komt uitsluitend mee met een gepubliceerde build. De knop Bijwerken bij een geopende bibliotheekroute heeft een andere functie: daarmee bewaar je wijzigingen in die route.

Als een andere tab de update al activeerde, herlaadt Bijwerken de actieve appversie. De herstart wacht op activatie of controleovername, zodat een ontbrekend controllerchange-event de knop niet laat vastlopen. Bij fouten toont de melding de concrete oorzaak.

## Samenhang tussen app en netwerk

Publiceer de appbestanden en netwerksnapshot samen. Eénrichtingsroutering vereist zowel de nieuwe oneWay-eigenschap in de dataset als de bijbehorende appcode; alleen netwerk-be-vlaanderen.json vervangen is niet voldoende. QR-codes zijn lokaal gegenereerde publieke deellinks. Om de meegestuurde routenaam over te nemen, moet de ontvangende online app die naamparameter ondersteunen. Een wijziging aan een lokale build of ZIP vervangt geen reeds gepubliceerde GitHub-release en uploadt niet automatisch naar Antagonist.


## Toeristische plaatsen verversen

Voer `npm run data:toerisme-be-vlaanderen` uit om de OpenStreetMap-momentopname te vernieuwen. Controleer daarna met `npm test` en `npm run build`; het ZIP-archief bevat ook `data/toerisme-be-vlaanderen.json`. Deze handeling staat los van `data:netwerk-be-vlaanderen:refresh` en `data:netwerk-be-vlaanderen` voor het officiële fietsnetwerk. Er zijn geen Overpass-aanvragen vanuit de productieapp.

De toerisme-import haalt acht kleinere gebieden na elkaar op, met vijf seconden rust tussen geslaagde aanvragen. Tijdelijke fouten krijgen maximaal drie pogingen. Bij HTTP 429 wacht de import minstens een minuut; Retry-After van de server wordt volledig gerespecteerd, ook als het een HTTP-datum is. Er wordt niet automatisch van server gewisseld om limieten te omzeilen.

Geslaagde gebieden blijven in de genegeerde map .cache/tourism-import bewaard. Bij een mislukking of Ctrl+C hervat `npm run data:toerisme-be-vlaanderen` **zonder `--fresh`** de onvoltooide run, maximaal zes uur lang. Als gebieden 1–3 geslaagd zijn en gebied 4 faalt, worden alleen gebied 4 en de overige ontbrekende gebieden opgehaald. Na een geslaagde run haalt de volgende opdracht opnieuw verse gegevens op. Een gewijzigd querygebied start eveneens een nieuwe run. Gelijktijdige imports worden voorkomen; een vergrendeling van een beëindigd proces wordt bij de volgende start hersteld.

**Let op:** herhaal `--fresh` niet na een fout als je de geslaagde deelgebieden wilt behouden. Deze optie begint bewust helemaal opnieuw.

Volledig opnieuw beginnen:

```powershell
npm run data:toerisme-be-vlaanderen -- --fresh
```

De snapshot wordt pas na ontvangst en validatie van alle gebieden atomair vervangen. Dubbele OSM-objecten worden samengevoegd. Een lege import of onverwachte daling van meer dan 30% vervangt de bestaande snapshot niet. Die daling vereist controle van de brongegevens; --fresh omzeilt de controle niet. De downloaddatum is de start van de run, zodat hervatte gegevens niet ten onrechte als volledig nieuw worden voorgesteld. Verouderde cachebestanden worden na een succesvolle import opgeruimd.

`npm run test:tourism-import` controleert onder meer hervatten, fouten, Retry-After, annulering en bescherming van de oude snapshot zonder publieke diensten te belasten. Deze tests worden ook door `npm test` uitgevoerd.

Bij geheugen- of tijdslimieten toont de import voortaan de exacte Overpass-melding. De serveraanvragen mogen maximaal 128 MB werkgeheugen gebruiken. Een gebied dat toch te zwaar is, wordt automatisch in tweeën gedeeld (maximaal drie niveaus); geslaagde deelgebieden worden ook bewaard voor hervatten. Een structureel te zware query wordt niet driemaal identiek herhaald.

## Windows: EPERM bij vervangen van gegevens

Bij EPERM, EACCES of EBUSY probeert de importer atomair vervangen enkele keren opnieuw. Het doelbestand wordt niet vooraf verwijderd. Blijft de fout optreden, controleer of een editor, antivirusprogramma of ander proces het bestand vasthoudt en of je schrijfrechten hebt. De foutmelding vermeldt het behouden tijdelijke bestand. Na een geslaagde WFS-download hoef je niet opnieuw te downloaden: gebruik `npm run data:netwerk-be-vlaanderen:refresh -- --cached`, gevolgd door `npm test` en `npm run build`. Dit verwerkt de bestaande .cache/wfs-source.json opnieuw. Ook de toerisme-import gebruikt deze vervangingslogica.

De Limburg-import weigert een daling van meer dan 30% in trajecten of knooppunten ten opzichte van de bestaande snapshot. Dit geldt ook voor een lokaal exportbestand en `--cached`. Bij afwijzing blijft de bestaande dataset behouden; controleer de bronexport voordat je opnieuw importeert.

## Codewijzigingen controleren

Gebruik `npm run check` vóór publiceren. Dit voert lint, formattercontrole, TypeScript, alle tests en de build met ZIP uit. `npm run format` herstelt de opmaak. De CI-workflow voert dezelfde stappen uit; brondata worden daarbij niet vernieuwd.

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

## Releasehistoriek

De wijzigingsbeschrijvingen per versie staan uitsluitend bij de [GitHub-releases](https://github.com/MGeurts/fietsroutes/releases). Er worden geen afzonderlijke `docs/RELEASE-v*.md`-bestanden meer bijgehouden. Beschrijf bij elke nieuwe GitHub-release de wijzigingen, validatie en relevante installatie-instructies in de release zelf. De gebruikershandleiding en ontwikkelaarsdocumentatie blijven de actuele werking beschrijven.
