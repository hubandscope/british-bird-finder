# Bird Finder

Live at https://birdfinder.org.uk

A map and field guide to 282 UK birds: which to look for near you, where to look and how to find them. It is a plain website with no build step: open `index.html` from any web server.

Your location is used only in your browser and is never sent anywhere. Opening a place asks Wikimedia Commons, and sometimes Geograph, for photos taken near that place.

## Data and credits

- Place photos: loaded from Wikimedia Commons and Geograph Britain and Ireland by the visitor's browser when a place is opened, with the photographer and licence shown.
- National and Local Nature Reserves, and England's country parks: © Natural England, © NatureScot, and contains Natural Resources Wales information © Natural Resources Wales and Database Right. Open Government Licence v3.0.
- Campsites, other reserves, forests, reservoirs, lakes, parks and town positions: © OpenStreetMap contributors (ODbL) and Overture Maps.
- Warwickshire Wildlife Trust reserves: checked against the Trust's own reserve pages, December 2026.
- Postcode sector positions: ONS Postcode Directory, Open Government Licence v3.0. Contains OS data © Crown copyright and database right 2026. Contains Royal Mail data © Royal Mail copyright and database right 2026.
- Sighting records: GBIF. Map outlines: Natural Earth.
- Photos: iNaturalist contributors, CC0 or CC BY 4.0, cropped, two brightened. Each photographer is credited in `data.js` and on the bird's page.
- Camera view (`camera/`): DeepLabv3 MobileNetV2 trained on ADE20K, and TensorFlow.js, both by Google, Apache License 2.0. The model was converted to TensorFlow.js format at 321 x 321 with 16-bit weights. Recognition runs in the browser and no picture leaves the phone.
- Fonts: Figtree and Young Serif, SIL Open Font License.

Not made or endorsed by the RSPB, the Wildlife Trusts or WWT.
