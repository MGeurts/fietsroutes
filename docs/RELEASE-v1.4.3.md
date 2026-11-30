# Fietsroutes Vlaanderen v1.4.3

30 november 2026. Vereenvoudigde QR-import in Mijn routes.

## QR code scannen

- De knop QR-code importeren heet voortaan QR code scannen.
- De knop opent een afzonderlijke dialoog en start direct de camera. De browser kan eerst cameratoestemming vragen.
- Een geldige gedeelde route wordt na controle van knooppunten en verbindingen automatisch aan Mijn routes toegevoegd. De bevestigingsstap is verwijderd; na succesvolle opslag sluit de scandialoog.
- De huidige werkroute blijft behouden. Bij een ongeldige code, onbekend knooppunt of opslagfout blijft een foutmelding zichtbaar en wordt geen route toegevoegd.
- De importvergrendeling voorkomt dubbele opslag van hetzelfde scanresultaat. De camera stopt bij een gevonden code of sluiten van de dialoog; ook laat beschikbaar gekomen camerastreams worden opgeruimd.
- QR-afbeeldingen en geplakte deellinks blijven beschikbaar als alternatief en worden eveneens direct na validatie geïmporteerd.

De QR-code bevat één gedeelde route, geen volledige bibliotheekbackup. Het bestaande formaat draagt naam en knooppunten over; het fietsprofiel valt terug op E-bike (20 km/u). Pauzeroutes blijven via GPX overdraagbaar. Camerabeelden en afbeeldingen worden lokaal verwerkt. De camera vereist HTTPS of localhost en toestemming.

## Validatie en installatie

Alle 227 tests slagen, inclusief automatische camera-, afbeelding- en linkimport, opslagfouten, behoud van de werkroute en cameraopruiming. Lint, formattercontrole, TypeScript, productiebuild en ZIP-controle worden uitgevoerd met `npm run check`. Praktijktests op mobiele toestellen blijven aanvullend nodig.

Download `fietsroutes-antagonist.zip` en upload de volledige uitgepakte inhoud naar de HTTPS-documentroot, inclusief `.htaccess`, gegevensbestanden, assets en serviceworker. Kies daarna Bijwerken in de app. De GitHub-release uploadt niet automatisch naar Antagonist.
