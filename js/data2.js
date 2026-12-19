/* Erweiterte Stammdaten: Komponenten-Details, Projektportfolio, Messen, Fuhrpark, Fahrer, Crew,
   zusätzliche Prozessschritte. Alle Firmen, Personen, Kennzeichen und Messen sind erfunden. */
(() => {
const D = window.D;
D.TODAY = '2027-03-15'; // Demo-Datum: alle Status und Auslastungen beziehen sich darauf

/* ---------- Komponenten-Details je Katalogteil ----------
   frag 1–5 (5 = sehr empfindlich), value = Wiederbeschaffungswert €, aufMin/abbMin = Mannminuten,
   crew = Personen gleichzeitig, co2 = kg CO2e Herstellung (anteilig), uses = bisherige Einsätze */
D.COMP = {
  theke:   { frag:3, value:4200, fire:'B1 nach DIN 4102 (MDF schwer entflammbar)', aufMin:60, abbMin:30, crew:2, tools:'Akkuschrauber, Wasserwaage', loc:'Halle 2 · R-04-02', uses:11, cond:'gut, Kante links ausgebessert 09/2026', co2:180,
             store:'Trocken, 15–25 °C, max. 60 % rF, liegend auf Palette, Front mit Schaumfolie', trans:'In Holzkiste, stehend, nicht stapeln über 1 Lage, Front zur Kistenwand', ins:'Messebau-Inventar' },
  bar:     { frag:4, value:9800, fire:'B1, Elektrogeräte mit DGUV-V3-Prüfung', aufMin:120, abbMin:60, crew:2, tools:'Wasseranschluss-Set, Entkalker, Prüfprotokoll', loc:'Halle 2 · R-04-05', uses:7, cond:'gut, Maschine gewartet 01/2027', co2:420,
             store:'Frostfrei (> 5 °C) wegen Wasserkreislauf, Maschine entleert, Kühlschrank Tür offen', trans:'Kaffeemaschine im Originalkarton, aufrecht; Kühlschrank stehend, 4 h vor Betrieb ruhen lassen', ins:'Elektronik' },
  tisch:   { frag:2, value:1450, fire:'B1 Stoffbezug', aufMin:20, abbMin:15, crew:1, tools:'Inbus 6 mm', loc:'Mietpool Partner', uses:30, cond:'Mietware', co2:60,
             store:'Mietpartner', trans:'Stühle gestapelt mit Hussen, Tischplatte in Decke', ins:'Mietware über Vermieter' },
  stehtisch:{ frag:2, value:690, fire:'B1', aufMin:10, abbMin:8, crew:1, tools:'—', loc:'Mietpool Partner', uses:40, cond:'Mietware', co2:35,
             store:'Mietpartner', trans:'Platte in Decke, Hocker gestapelt', ins:'Mietware über Vermieter' },
  display: { frag:5, value:3900, fire:'Elektronik, CE, DGUV V3', aufMin:45, abbMin:25, crew:2, tools:'Medienplayer-Konfiguration, HDMI-Tester', loc:'Mietpool AV-Partner', uses:22, cond:'Mietware', co2:260,
             store:'Trocken, 10–30 °C, im Flightcase', trans:'Flightcase nur aufrecht, Displayfläche nicht belasten, nicht kippen', ins:'Elektronik (Mietware)' },
  exponat: { frag:4, value:68000, fire:'nicht brennbar (Stahl), Acrylhaube B1', aufMin:90, abbMin:60, crew:3, tools:'Stapler (Messe-Spediteur), Hubwagen, Ölwanne, Schutzhaube', loc:'beim Kunden (Heilbronn)', uses:1, cond:'Neuteil Kunde', co2:0,
             store:'Beim Kunden', trans:'Auf Palette verschraubt, Schwerpunkt markiert, 4 Gurte, Antirutschmatten, nicht überbauen', ins:'Kundeneigentum, Transportversicherung Wert 68.000 €' },
  pflanze: { frag:4, value:380, fire:'Naturpflanze, Kübel B1', aufMin:10, abbMin:10, crew:1, tools:'Gießkanne, Folie', loc:'Mietpool Florist', uses:12, cond:'Mietware, lebend', co2:15,
             store:'Hell, frostfrei, gießen alle 3 Tage', trans:'Stehend, Krone mit Netz gebunden, nichts darauf, nicht unter 5 °C', ins:'Mietware' },
  lounge:  { frag:3, value:5200, fire:'B1 Polster (Nachweis vorhanden)', aufMin:25, abbMin:20, crew:2, tools:'Fusselrolle, Schutzdecken', loc:'Mietpool Partner', uses:18, cond:'Mietware', co2:210,
             store:'Trocken, abgedeckt', trans:'In Decken, nicht belastbar, Sofa auf Lehne nicht stellen', ins:'Mietware' },
  prospekt:{ frag:1, value:240, fire:'nicht brennbar (Alu)', aufMin:5, abbMin:5, crew:1, tools:'—', loc:'Halle 2 · R-11-01', uses:35, cond:'gut', co2:12,
             store:'Beliebig', trans:'Stehend, mit Gurt', ins:'Messebau-Inventar' },
  pylon:   { frag:3, value:6400, fire:'Textil B1, Rahmen Alu', aufMin:150, abbMin:60, crew:3, tools:'Hubarbeitsbühne bis 5 m, Akkuschrauber, Nivellierfüße', loc:'Neuanfertigung Werkstatt', uses:0, cond:'neu', co2:310,
             store:'Textil gerollt, nicht knicken, Rahmen liegend', trans:'Rahmen stapelbar, Textil + LED zerbrechlich obenauf', ins:'Messebau-Inventar' },
  traverse:{ frag:2, value:2100, fire:'Alu, Banner B1', aufMin:120, abbMin:60, crew:3, tools:'Kettenzug (Messe), Rigging-Set, PSA gegen Absturz', loc:'Halle 2 · R-07-01', uses:26, cond:'gut, Prüfung 02/2027', co2:150,
             store:'Liegend, Verbinder geölt', trans:'Traversen stapelbar, Spots im Case', ins:'Messebau-Inventar' },
  ledwand: { frag:5, value:38000, fire:'Elektronik, CE, DGUV V3', aufMin:240, abbMin:120, crew:3, tools:'Videoprozessor, Laptop, Pixelkarte, Kabinett-Lifter', loc:'Mietpool AV-Partner', uses:40, cond:'Mietware, Pixelpitch 2,6 mm', co2:900,
             store:'Trocken, 10–30 °C, im Case', trans:'Cases aufrecht, nichts darauf, stoßfrei, Kantenschutz', ins:'Elektronik (Mietware, Wert 38.000 €)' }
};
/* Systembauteile (aus Stückliste berechnet) */
D.SYS = {
  podest:  { name:'Podestplatten 1 × 1 m', unit:'m²', aufMin:15, abbMin:6, crew:2, frag:1, value:85, store:'Palettiert, trocken', trans:'Palette, stapelbar', fire:'B1', loc:'Halle 1 · Block P' },
  wand:    { name:'Systemwand Alu 1 × 3 m', unit:'Stk', aufMin:30, abbMin:10, crew:2, frag:2, value:310, store:'Im Wandgestell, stehend', trans:'Gestell, nicht stapeln', fire:'nicht brennbar', loc:'Halle 1 · Gestelle W' },
  grafik:  { name:'Textilgrafik mit Keder', unit:'m²', aufMin:10, abbMin:3, crew:2, frag:3, value:38, store:'Gerollt, nicht knicken, trocken', trans:'Rollen in Box, nichts darauf', fire:'B1-Zertifikat liegt vor', loc:'Druckerei / Halle 2' },
  spot:    { name:'LED-Strahler 30 W', unit:'Stk', aufMin:15, abbMin:4, crew:1, frag:3, value:120, store:'Im Case', trans:'Case', fire:'CE, DGUV V3', loc:'Halle 2 · R-09' },
  elektro: { name:'Elektroinstallation, Unterverteilung', unit:'Satz', aufMin:420, abbMin:90, crew:1, frag:2, value:1800, store:'Gitterbox', trans:'Gitterbox', fire:'Prüfprotokoll Elektrofachkraft', loc:'Halle 2 · E-Lager' },
  kabine:  { name:'Kabine mit Tür', unit:'Satz', aufMin:180, abbMin:40, crew:2, frag:2, value:900, store:'Gestell', trans:'Gestell', fire:'B1', loc:'Halle 1' },
  stuetze: { name:'Stützenverkleidung mit Displays', unit:'Satz', aufMin:240, abbMin:80, crew:2, frag:4, value:7200, store:'Case', trans:'Case, aufrecht', fire:'B1', loc:'Neuanfertigung' },
  reinigung:{ name:'Endreinigung und Folien abziehen', unit:'pauschal', aufMin:240, abbMin:0, crew:2, frag:0, value:0, store:'', trans:'', fire:'', loc:'' }
};

/* ---------- Orte (Lat/Lon) ---------- */
D.CITIES = {
  darmstadt:['Darmstadt (Werkstatt)',49.872,8.651], nuernberg:['Nürnberg',49.414,11.124], frankfurt:['Frankfurt am Main',50.112,8.652],
  hannover:['Hannover',52.321,9.808], koeln:['Köln',50.947,6.983], duesseldorf:['Düsseldorf',51.262,6.739], muenchen:['München',48.137,11.697],
  stuttgart:['Stuttgart',48.693,9.192], leipzig:['Leipzig',51.397,12.401], essen:['Essen',51.430,6.997], heilbronn:['Heilbronn',49.142,9.219],
  wuerzburg:['Würzburg',49.791,9.953], kassel:['Kassel',51.312,9.479], mannheim:['Mannheim',49.488,8.466], erfurt:['Erfurt',50.978,11.029], augsburg:['Augsburg',48.371,10.898]
};
/* Routen über Stützpunkte (vereinfacht, Autobahnen) */
D.ROUTES = {
  nuernberg:{ via:['darmstadt','wuerzburg','nuernberg'], road:'A67 → A3' },
  frankfurt:{ via:['darmstadt','frankfurt'], road:'A5' },
  hannover:{ via:['darmstadt','frankfurt','kassel','hannover'], road:'A5 → A7' },
  koeln:{ via:['darmstadt','frankfurt','koeln'], road:'A5 → A3' },
  duesseldorf:{ via:['darmstadt','frankfurt','koeln','duesseldorf'], road:'A5 → A3' },
  muenchen:{ via:['darmstadt','mannheim','stuttgart','augsburg','muenchen'], road:'A67 → A6 → A8' },
  stuttgart:{ via:['darmstadt','mannheim','stuttgart'], road:'A67 → A6 → A81' },
  leipzig:{ via:['darmstadt','frankfurt','kassel','erfurt','leipzig'], road:'A5 → A7 → A4 → A9' },
  essen:{ via:['darmstadt','frankfurt','koeln','essen'], road:'A5 → A3 → A52' }
};

/* ---------- Messen (fiktive Namen, reale Messeplätze) ---------- */
D.FAIRS = {
  motiontec:{ name:'MOTION.TEC 2027', venue:'Messezentrum Nürnberg', city:'nuernberg', start:'2027-11-23', end:'2027-11-25', aufbau:'2027-11-19', abbauEnd:'2027-11-27', hall:'7A' },
  medtec26:{ name:'MEDTEC FORUM 2026', venue:'Messe Stuttgart', city:'stuttgart', start:'2026-10-13', end:'2026-10-15', aufbau:'2026-10-09', abbauEnd:'2026-10-17', hall:'5' },
  fluid26:{ name:'FLUIDTECH 2026', venue:'Messe Frankfurt', city:'frankfurt', start:'2026-11-17', end:'2026-11-20', aufbau:'2026-11-12', abbauEnd:'2026-11-22', hall:'11.1' },
  food27:{ name:'FOODEXPO 2027', venue:'Koelnmesse', city:'koeln', start:'2027-02-16', end:'2027-02-19', aufbau:'2027-02-11', abbauEnd:'2027-02-21', hall:'4.2' },
  smart27:{ name:'SMART FACTORY 2027', venue:'Messegelände Hannover', city:'hannover', start:'2027-04-12', end:'2027-04-16', aufbau:'2027-04-06', abbauEnd:'2027-04-18', hall:'17' },
  lab27:{ name:'LABTECH 2027', venue:'Leipziger Messe', city:'leipzig', start:'2027-04-20', end:'2027-04-22', aufbau:'2027-04-16', abbauEnd:'2027-04-24', hall:'2' },
  agrar27:{ name:'AGRARTEC 2027', venue:'Messegelände Hannover', city:'hannover', start:'2027-11-09', end:'2027-11-13', aufbau:'2027-11-02', abbauEnd:'2027-11-15', hall:'25' },
  bau28:{ name:'BAUWELT 2028', venue:'Messe München', city:'muenchen', start:'2028-01-17', end:'2028-01-22', aufbau:'2028-01-10', abbauEnd:'2028-01-25', hall:'B4' },
  energy27:{ name:'ENERGY DAYS 2027', venue:'Messe Essen', city:'essen', start:'2027-09-21', end:'2027-09-23', aufbau:'2027-09-17', abbauEnd:'2027-09-25', hall:'3' },
  pack27:{ name:'PACKWORLD 2027', venue:'Messe Düsseldorf', city:'duesseldorf', start:'2027-10-05', end:'2027-10-08', aufbau:'2027-09-30', abbauEnd:'2027-10-10', hall:'12' }
};

/* ---------- Projektportfolio ----------
   status: neu | planung | abwicklung | fertig. drop/add verändern das Grundlayout, scale passt es an die Fläche an. */
D.PROJECTS = [
  { id:'P-2027-118', customer:'Kessler Antriebstechnik GmbH', short:'Eckstand mit laufendem Getriebemotor, Lounge und Kaffeebar. Fernwirkung über Logo-Pylon.', status:'planung', fair:'motiontec', W:10, D:8, type:'Eckstand',
    brand:{ name:'KESSLER', sub:'Antriebstechnik', c1:'#123c8c', c2:'#f2b705', logo:1 }, budget:95000, offer:98400, costPlan:79800, costAct:6200, prob:1, pl:'Mara Lindqvist', main:true, step:'konzept' },
  { id:'P-2026-091', customer:'Brandt Medizintechnik AG', short:'Reihenstand mit Produktinseln für OP-Leuchten, ruhige Beratungsplätze, Hygiene-Weißtöne.', status:'fertig', fair:'medtec26', W:8, D:5, type:'Reihenstand',
    brand:{ name:'BRANDT', sub:'Medizintechnik', c1:'#0f7c8a', c2:'#e8eef0', logo:2 }, budget:54000, offer:52800, costPlan:43100, costAct:44950, pl:'Jonas Weber', drop:['ledwand','bar','pylon','traverse','lounge','pflanze'], add:['display','stehtisch'],
    rating:4.6, nps:62, feedback:['Beratungsplätze zu nah am Gang, wurden aber gut genutzt','Aufbau 3 h früher fertig als geplant','Licht auf den Exponaten hervorragend'], lessons:['Reihenstand: Besprechung mind. 2 m vom Gang','Weiße Grafik früher drucken (Farbabgleich)'] },
  { id:'P-2026-104', customer:'Nordwerk Pumpen GmbH', short:'Inselstand mit Schnittmodell-Pumpe, LED-Wand und Bar. Produktvorführung und Beratung.', status:'fertig', fair:'fluid26', W:12, D:10, type:'Inselstand',
    brand:{ name:'NORDWERK', sub:'Pumpen', c1:'#16324f', c2:'#2bb3a3', logo:0 }, budget:140000, offer:146500, costPlan:118000, costAct:124300, pl:'Mara Lindqvist', add:['tisch','stehtisch','display'],
    rating:4.2, nps:41, feedback:['LED-Wand Highlight, aber zu laut neben Besprechung','Zweiter Lkw kam 40 min zu spät (Stau A5)','Kaffeebar ständig voll – größer planen'], lessons:['Akustik: LED-Wand mit Abstand zu Besprechung','Puffer 60 min im Zeitfenster bei A5-Anfahrt'] },
  { id:'P-2027-012', customer:'Vela Food Ingredients', short:'Kopfstand mit Verkostungstheke, Bar und Stehtischen.', status:'fertig', fair:'food27', W:9, D:6, type:'Kopfstand',
    brand:{ name:'VELA', sub:'Food Ingredients', c1:'#7a1f3d', c2:'#f4b942', logo:2 }, budget:72000, offer:74900, costPlan:60100, costAct:58700, pl:'Deniz Aksoy', drop:['exponat','traverse','lounge','ledwand'], add:['bar','stehtisch','stehtisch'],
    rating:4.8, nps:71, feedback:['Showküche war Publikumsmagnet','Wasseranschluss perfekt platziert','Abbau 1 h schneller dank Packliste'], lessons:['Kühlgeräte 24-h-Strom immer separat bestellen'] },
  { id:'P-2027-097', customer:'Hollmann Robotics SE', short:'Inselstand mit zwei Roboterzellen, Live-Demo und Besprechungsgruppen.', status:'abwicklung', fair:'smart27', W:14, D:10, type:'Inselstand',
    brand:{ name:'HOLLMANN', sub:'Robotics', c1:'#1b1b1f', c2:'#ff3d2e', logo:0 }, budget:185000, offer:192000, costPlan:151000, costAct:96400, pl:'Jonas Weber', add:['exponat','tisch','display','stehtisch'], step:'logistik' },
  { id:'P-2027-103', customer:'Sanova Laborsysteme', short:'Eckstand mit Laborproben, Wasseranschluss und digitalen Infotafeln.', status:'abwicklung', fair:'lab27', W:8, D:6, type:'Eckstand',
    brand:{ name:'SANOVA', sub:'Laborsysteme', c1:'#2a6f3e', c2:'#cde7d3', logo:1 }, budget:61000, offer:63800, costPlan:51200, costAct:21900, pl:'Deniz Aksoy', drop:['pylon','lounge','traverse','ledwand'], add:['display'], step:'bestellung' },
  { id:'P-2027-121', customer:'Agrimax Landtechnik', short:'Freigelände-naher Hallenstand mit Traktormodell und Kundenlounge.', status:'planung', fair:'agrar27', W:16, D:12, type:'Kopfstand',
    brand:{ name:'AGRIMAX', sub:'Landtechnik', c1:'#2f6b1f', c2:'#f2c300', logo:0 }, budget:210000, offer:224000, costPlan:179000, costAct:8100, pl:'Mara Lindqvist', add:['lounge','tisch','tisch','pflanze','pflanze'], step:'grob' },
  { id:'P-2027-125', customer:'Terrabau Systeme', short:'Reihenstand mit Wandaufbau-Mustern, Materialmuster zum Anfassen und Beratungsplätzen.', status:'planung', fair:'bau28', W:10, D:6, type:'Reihenstand',
    brand:{ name:'TERRABAU', sub:'Systeme', c1:'#8c4a1c', c2:'#d9c6a5', logo:2 }, budget:78000, offer:81500, costPlan:66000, costAct:2400, pl:'Deniz Aksoy', drop:['bar','traverse','ledwand','lounge'], add:['tisch'], step:'briefing' },
  { id:'P-2027-131', customer:'Lumen Energy GmbH', short:'Anfrage: 60 m² Eckstand mit Speicher-Exponat und Batteriesimulation. Budget als Richtwert.', status:'neu', fair:'energy27', W:10, D:6, type:'Eckstand',
    brand:{ name:'LUMEN', sub:'Energy', c1:'#0b5cad', c2:'#ffd23f', logo:1 }, budget:70000, offer:0, costPlan:0, costAct:0, prob:0.6, pl:'offen', drop:['bar','lounge'], add:['display','stehtisch'], step:'anfrage' },
  { id:'P-2027-133', customer:'Pack & Go Verpackungen', short:'Anfrage: Kopfstand mit Verpackungsmustern und zwei digitalen Produktdisplays.', status:'neu', fair:'pack27', W:12, D:8, type:'Kopfstand',
    brand:{ name:'PACK&GO', sub:'Verpackungen', c1:'#5a2d82', c2:'#28c2a0', logo:2 }, budget:120000, offer:0, costPlan:0, costAct:0, prob:0.4, pl:'offen', add:['display'], step:'anfrage' }
];
D.STATUS = [['neu','Neu','#7a8594'],['planung','In Planung','#8a4fd1'],['abwicklung','In Abwicklung','#ff4f00'],['fertig','Abgeschlossen','#127a4a']];

/* ---------- Fuhrpark und Fahrer ---------- */
D.FLEET = [
  { id:'F1', veh:'t35', plate:'DA-MB 135', note:'Sprinter Hochdach' },
  { id:'F2', veh:'t75', plate:'DA-MB 275', note:'Ladebordwand 1,5 t' },
  { id:'F3', veh:'t12', plate:'DA-MB 312', note:'Ladebordwand 2 t' },
  { id:'F4', veh:'t18', plate:'DA-MB 418', note:'Ladebordwand 2,5 t, Mitnahmestapler-Aufnahme' },
  { id:'F5', veh:'sz',  plate:'Partner Spedition', note:'Sattelzug über Rahmenvertrag' }
];
D.DRIVERS = [
  { id:'d1', name:'Holger Brandl', lic:'CE', fork:true, adr:false, hrsWeek:22, home:'darmstadt' },
  { id:'d2', name:'Sven Kowalczyk', lic:'CE', fork:true, adr:true, hrsWeek:41, home:'mannheim' },
  { id:'d3', name:'Aylin Demir', lic:'C', fork:true, adr:false, hrsWeek:12, home:'darmstadt' },
  { id:'d4', name:'Marek Novak', lic:'C1', fork:false, adr:false, hrsWeek:30, home:'frankfurt' },
  { id:'d5', name:'Lena Hofmann', lic:'B', fork:true, adr:false, hrsWeek:8, home:'darmstadt' }
];
D.LIC_OK = { t35:['B','C1','C','CE'], t75:['C1','C','CE'], t12:['C','CE'], t18:['C','CE'], sz:['CE'] };
D.SPEED = { t35:92, t75:74, t12:72, t18:70, sz:68 }; // Schnitt km/h inkl. Verkehr
D.MAUT = { t35:0, t75:0.16, t12:0.27, t18:0.31, sz:0.35 }; // € je km (Beispiel)
D.FUEL = { t35:10.5, t75:17, t12:22, t18:26, sz:31 };      // l Diesel / 100 km

/* ---------- Montage-Crew ---------- */
D.CREW = [
  { id:'c1', name:'Tobias Reuter', role:'Bauleiter', skills:['Bauleitung','Elektrofachkraft'], rate:68 },
  { id:'c2', name:'Kemal Yıldız', role:'Monteur', skills:['Systembau','Stapler'], rate:52 },
  { id:'c3', name:'Paula Schenk', role:'Monteurin', skills:['Grafik','Systembau'], rate:52 },
  { id:'c4', name:'Dariusz Wolny', role:'Tischler', skills:['Tischlerei','Systembau'], rate:56 },
  { id:'c5', name:'Nina Albers', role:'Elektrikerin', skills:['Elektrofachkraft','Rigging'], rate:60 },
  { id:'c6', name:'Jan Peters', role:'Monteur', skills:['Systembau','Rigging'], rate:50 },
  { id:'c7', name:'Freelancer-Pool', role:'Aushilfen', skills:['Systembau'], rate:42, pool:true }
];

/* ---------- Zusätzliche Prozessschritte ---------- */
const NEW = [
 ['branding', { id:'szenarien', ph:'p3', lane:2, also:[0,1], wk:-23.5, title:'Nutzungsszenarien durchspielen',
   what:'Typische Situationen am Stand werden mit Personen im 3D-Modell simuliert: Kundengespräch in der Lounge, Gruppe vor der LED-Wand, Produktdemo, Besucherandrang, Rollstuhl-Route. Das System prüft Wege, Sichtlinien und Platzbedarf.',
   inp:'3D-Entwurf, Briefing', out:'Geprüfte Szenarien, Schwachstellen mit Vorschlag',
   help:[['A','Laufwege und Engstellen aus dem Grundriss berechnen'],['A','Sichtlinien zur LED-Wand und zum Exponat prüfen'],['K','Optimierungsvorschläge formulieren und auf Klick umsetzen'],['A','Barrierefreiheit (Wegbreite 1,2 m, Wendekreis 1,5 m) prüfen']] }],
 ['szenarien', { id:'varianten', ph:'p3', lane:2, also:[1], wk:-23, title:'Varianten & Vergleich',
   what:'Aus dem Entwurf entstehen Varianten – kompakter, Premium, aus Kundenfeedback. Kosten, Fahrzeug, Aufbauzeit, CO₂ und Sitzplätze werden nebeneinander gestellt.',
   inp:'3D-Entwurf, Budget', out:'Variantenvergleich, Empfehlung',
   help:[['K','Varianten automatisch erzeugen (Kosten, Premium, Nachhaltig)'],['A','Logistik, Kosten und Aufbauzeit je Variante neu rechnen'],['M','Variante aktivieren oder verwerfen']] }],
 ['varianten', { id:'praesentation', ph:'p3', lane:1, also:[0,2], wk:-22.8, title:'Konzeptpräsentation',
   what:'Das System baut aus Modell, Zahlen und Szenarien eine Präsentation mit Erläuterungen: Ausgangslage, Zonierung, Renderings, Besucherführung, Technik, Logistik, Zeitplan und Kosten.',
   inp:'Entwurf, Varianten, Kosten', out:'Präsentation, Sprechernotizen, PDF',
   help:[['A','Folien aus den Projektdaten erzeugen'],['A','Renderings in fester Kameraposition rendern'],['K','Erläuterungstexte formulieren']] }],
 ['praesentation', { id:'feedback', ph:'p3', lane:0, also:[1,2], wk:-22.5, title:'Kundenfeedback & Umsetzung',
   what:'Rückmeldungen des Kunden – per Mail, Sprache oder Kommentar – werden in konkrete Änderungen übersetzt, auf Klick umgesetzt und als neue Variante mit Kosten- und Logistikfolgen gezeigt.',
   inp:'Feedback aus Präsentation', out:'Änderungsliste, neue Variante',
   help:[['K','Freitext in Änderungsbefehle übersetzen'],['A','Änderungen umsetzen und Folgen rechnen (Kosten, Lkw, Aufbauzeit)'],['M','Freigabe der Änderungen']] }],
 ['stueckliste', { id:'komponenten', ph:'p5', lane:3, also:[4], wk:-9, title:'Komponenten & Inventar',
   what:'Jede Komponente im Detail: Maße, Gewicht, Wert, Zerbrechlichkeit, Lager- und Transportvorgaben, Brandschutz, Aufbauzeit, Zustand und Verfügbarkeit gegenüber anderen Projekten.',
   inp:'Stückliste, Inventar', out:'Kommissionierliste, Etiketten, Reservierung',
   help:[['A','Verfügbarkeit gegen parallele Projekte prüfen'],['A','Etiketten mit Packstück-Code erzeugen'],['A','Versicherungswert und CO₂ summieren']] }],
 ['logistik', { id:'tour', ph:'p5', lane:4, also:[5], wk:-5, title:'Fahrer, Route & Zeitfenster',
   what:'Fahrzeuge und Fahrer werden zugeteilt (Führerscheinklasse, Staplerschein, Lenkzeiten). Route, Entfernung, Fahrzeit mit Pausen, Maut, Kraftstoff und CO₂ werden berechnet, die Abfahrt rückwärts vom Einfahrts-Zeitfenster geplant.',
   inp:'Ladeplan, Fuhrpark, Zeitfenster', out:'Tourenplan, Fahrauftrag',
   help:[['A','Fahrer nach Klasse, Stapler und Restlenkzeit vorschlagen'],['A','Lenk- und Ruhezeiten nach VO (EG) 561/2006 einplanen'],['A','Maut, Diesel und CO₂ berechnen']] }],
 ['tour', { id:'montage', ph:'p5', lane:3, also:[1], wk:-4.5, title:'Montageplanung & Aufbauzeit',
   what:'Aus jeder Komponente ergibt sich eine Aufbauzeit. Das System verteilt die Arbeit auf die Crew, prüft das Aufbaufenster der Messe und zeigt, ab wann es eng wird.',
   inp:'Stückliste, Crew-Kalender', out:'Montageplan, Crew-Einteilung, Hotelbedarf',
   help:[['A','Aufbau- und Abbauzeit je Komponente summieren'],['A','Crew nach Qualifikation und Verfügbarkeit zuteilen'],['A','Puffer gegen Aufbaufenster prüfen']] }],
 ['aufbau', { id:'vorort', ph:'p6', lane:3, also:[0,1], wk:0, title:'Fotos & Feedback vor Ort',
   what:'Fotos vom echten Stand werden hochgeladen und mit dem Rendering verglichen. Kunde, Standpersonal und Crew geben Feedback; Mängel und Erkenntnisse fließen in Vorlagen für das nächste Projekt.',
   inp:'Fotos, Bewertungen', out:'Soll-Ist-Vergleich, Mängelliste, Lessons Learned',
   help:[['A','Foto und Rendering nebeneinander vergleichen'],['K','Feedback zusammenfassen und Stimmung auswerten'],['A','Erkenntnisse in die Projektvorlage übernehmen']] }]
];
NEW.forEach(([after, s]) => { const i = D.STEPS.findIndex(x => x.id === after); D.STEPS.splice(i + 1, 0, s); });
})();
