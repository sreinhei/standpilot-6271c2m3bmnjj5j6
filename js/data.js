/* Stammdaten des Demonstrators: Prozess, Katalog, Fahrzeuge, Messe-Services.
   Alle Werte sind Beispielwerte (Messe "MOTION.TEC 2027" ist fiktiv). */
window.D = (() => {

const FAIR = {
  name: 'MOTION.TEC 2027',
  venue: 'Messezentrum Nürnberg',
  start: '2027-09-07', end: '2027-09-09',
  aufbau: '2027-09-03', abbauEnd: '2027-09-11',
  hall: '7A', distanceKm: 230, depot: 'Werkstatt Darmstadt'
};

const PHASES = [
  { id: 'p1', name: 'Auftrag & Anmeldung', color: '#5b6b7f' },
  { id: 'p3', name: 'Konzept & Design', color: '#8a4fd1' },
  { id: 'p4', name: 'Platz & Technik', color: '#0f8a8a' },
  { id: 'p5', name: 'Ausführung & Logistik', color: '#ff4f00' },
  { id: 'p6', name: 'Messe & Abschluss', color: '#2f6fb0' }
];

const LANES = ['Aussteller', 'Projektleitung', 'Design & 3D', 'Messebau', 'Logistik', 'NürnbergMesse'];

/* lv: A = automatisch, K = KI-assistiert, M = manuell mit Werkzeugunterstützung */
const STEPS = [
 { id:'anfrage', ph:'p1', lane:1, also:[0], wk:-40, title:'Anfrage & Auftragsannahme',
   what:'Die Anfrage kommt per E-Mail. Das System liest die Eckdaten aus, gleicht sie mit dem CRM und der Werkstattkapazität ab und erzeugt den Projektrahmen.',
   inp:'E-Mail, frühere Projekte, Kapazitätsplan', out:'Projektakte, Machbarkeit, Auftragsbestätigung',
   help:[['K','Eckdaten aus Freitext extrahieren (Messe, Termin, Größe, Budget, Exponate)'],['A','Dublettenprüfung und Kundenhistorie im CRM'],['A','Kapazitätscheck Werkstatt und Montageteams in den Aufbau-KW'],['K','Wiederverwendbares Material aus dem Lager vorschlagen']] },
 { id:'briefing', ph:'p1', lane:1, also:[0], wk:-38, title:'Briefing & Bedarfsanalyse',
   what:'Ziele, Zielgruppe, Exponate und Besprechungsbedarf werden strukturiert erfasst. Daraus berechnet das System die benötigte Fläche und eine erste Budgetspanne.',
   inp:'Kundengespräch, Briefingbogen', out:'Flächenbedarf, Budgetrahmen, Anforderungsprofil',
   help:[['A','Flächenbedarf aus Funktionen herleiten (Exponat, Besprechung, Lager, Verkehrsfläche)'],['K','Rückfragen zu Lücken im Briefing formulieren'],['A','Budget-Benchmark aus ähnlichen Projekten']] },
 { id:'anmeldung', ph:'p1', lane:0, also:[5,1], wk:-36, title:'Standanmeldung beim Veranstalter',
   what:'Die Anmeldung zur Beteiligung geht mit Standwunsch (Größe, Standart, Halle) an die NürnbergMesse. Das System füllt das Formular vor und kalkuliert die Flächenkosten.',
   inp:'Flächenbedarf, Ausstellerdaten', out:'Eingereichte Anmeldung, Kostenrahmen Fläche',
   help:[['A','Anmeldeformular aus Projektdaten vorbefüllen'],['A','Standmiete, AUMA-Beitrag und Medienpaket kalkulieren'],['A','Fristen in den Projektkalender übernehmen']] },
 { id:'konzept', ph:'p3', lane:2, also:[0,1], wk:-33, title:'Messekonzept & Zonierung',
   what:'Kernbotschaft, Besucherfluss und Zonen werden festgelegt: Empfang, Exponat, Besprechung, Lounge, Bar, Lager. Die Zonen liegen bereits maßstäblich auf der Wunschfläche.',
   inp:'Briefing, Corporate Design', out:'Zonenplan, Moodboard, Kernbotschaft',
   help:[['K','Zonenvorschlag aus Briefing (Flächenanteile je Funktion)'],['K','Moodboard und Farbwelt aus dem CD ableiten'],['A','Besucherfluss gegen offene Standseiten prüfen']] },
 { id:'grob', ph:'p3', lane:2, also:[3,4], wk:-30, title:'3D-Grobplan (schematisch)',
   what:'Aus den Zonen entsteht ein schematisches 3D-Modell aus Katalogbauteilen. Jedes Bauteil kennt Maße, Gewicht, Strombedarf und Verpackung – die Logistik rechnet ab jetzt mit.',
   inp:'Zonenplan, Bauteilkatalog', out:'3D-Modell V0.2, erste Stückliste, erstes Fahrzeug',
   help:[['A','Bauteile per Klick platzieren, verschieben, drehen'],['A','Kollisionen und Standgrenzen live prüfen'],['A','Logistik-Zwilling: Fahrzeug bei jeder Änderung neu berechnen']] },
 { id:'foto', ph:'p3', lane:2, also:[0], wk:-28, title:'Fotorealistische Visualisierung',
   what:'Dasselbe Modell wird mit Materialien, Hallenlicht und Spiegelungen gerendert. Renderings aus Besucherperspektive gehen zur Abstimmung an den Kunden.',
   inp:'3D-Modell, Materialbibliothek, Grafiken', out:'Renderings für die Präsentation',
   help:[['A','Umschalten Schema / Foto ohne Neumodellierung'],['A','Kamerapositionen aus Besuchersicht'],['M','Lichtstimmungen und Renderings für die Freigabe']] },
 { id:'branding', ph:'p3', lane:2, also:[0,3], wk:-24, title:'Grafik, Logo & Druckdaten',
   what:'Logo-Varianten und Farbwelt werden direkt auf die Standflächen gemappt. Das System leitet daraus die Druckdatenliste mit Formaten und Material ab.',
   inp:'CD-Manual, Logo, Bildmaterial', out:'Grafiken auf dem Stand, Druckdatenliste',
   help:[['K','Logo-Varianten und Signets generieren'],['A','Grafikflächen aus dem 3D-Modell ableiten (Maße, Beschnitt, Keder)'],['A','Druckdaten-Checkliste mit Status']] },
 { id:'freigabe', ph:'p3', lane:0, also:[1,2], wk:-22, title:'Kundenabstimmung & Freigabe',
   what:'Der Kunde kommentiert direkt am Modell. Änderungen werden versioniert, die Freigabe friert den Planungsstand ein.',
   inp:'Renderings, Kostenschätzung', out:'Freigegebener Stand V1.0',
   help:[['A','Kommentare am Bauteil verorten'],['A','Versionsvergleich mit Kosten- und Logistikdelta'],['M','Digitale Freigabe mit Zeitstempel']] },
 { id:'zuteilung', ph:'p4', lane:5, also:[1], wk:-21, title:'Platzzuteilung & Standbestätigung',
   what:'Die Messe teilt den Stand zu – oft kleiner oder anders als gewünscht. Das System vergleicht Wunsch und Zuteilung und markiert, was am Konzept angepasst werden muss.',
   inp:'Zulassung, Hallenplan', out:'Bestätigter Stand 7A-412, Abweichungsbericht',
   help:[['A','Zulassung einlesen, Standnummer und Maße übernehmen'],['A','Abweichung Wunsch zu Zuteilung berechnen'],['K','Folgen für Konzept, Budget und Logistik zusammenfassen']] },
 { id:'ifc', ph:'p4', lane:5, also:[2], wk:-20, title:'IFC-Import der Hallendaten',
   what:'Die Messe stellt den Hallenausschnitt als IFC bereit: Stützen, Versorgungsschächte, Bodenkanäle, Abhängepunkte, Nachbarstände und Vorgaben als Property Sets.',
   inp:'IFC-Datei Halle 7A', out:'Digitaler Hallenausschnitt mit Vorgaben',
   help:[['A','IFC-STEP lesen, Bauteile und Property Sets auswerten'],['A','Stand in Hallenkoordinaten einhängen'],['A','Vorgaben (Bauhöhe, Bodenlast, Raster) übernehmen']] },
 { id:'anpassung', ph:'p4', lane:2, also:[3], wk:-19, title:'Anpassung an Platzvorgaben',
   what:'Das Konzept wird gegen Fläche und Hallenrealität geprüft: Stütze im Stand, Bauhöhe, Abhängepunkte, Medienanschlüsse. Ein Klick passt das Modell an.',
   inp:'3D-Modell, IFC-Hallendaten, Technische Richtlinien', out:'Regelkonformes Modell V1.1',
   help:[['A','Regelprüfung gegen Technische Richtlinien'],['A','Automatisches Umplatzieren bei Kollision'],['K','Lösungsvorschläge (Stütze verkleiden, Traverse auf Raster)']] },
 { id:'technik', ph:'p4', lane:1, also:[3,5], wk:-17, title:'Technische Anforderungen',
   what:'Aus dem Modell ergeben sich Strom, Internet, Wasser, Abhängungen und Beleuchtung – mit Anschlusswerten und Lage im Stand.',
   inp:'Modell, Verbraucherdaten je Bauteil', out:'Anforderungsliste an den Messe-Service',
   help:[['A','Leistungsbilanz mit Gleichzeitigkeitsfaktor'],['A','Anschlusspunkte aus Versorgungsschächten ableiten'],['A','Beleuchtungskonzept aus Wandlängen und Traversen']] },
 { id:'bestellung', ph:'p4', lane:1, also:[5], wk:-12, title:'Service-Bestellungen & Genehmigung',
   what:'Alle Leistungen der Messe werden aus der Anforderungsliste bestellt: Strom, Wasser, Internet, Rigging, Stapler, Ausweise, Zeitfenster. Dazu die Standbaugenehmigung.',
   inp:'Anforderungsliste, Fristen', out:'Bestellungen, Genehmigungsunterlagen',
   help:[['A','Bestellformulare vorbefüllen'],['A','Fristenüberwachung mit Frühbucher-Hinweis'],['A','Planunterlagen für die Standbaugenehmigung erzeugen']] },
 { id:'stueckliste', ph:'p5', lane:3, also:[4], wk:-10, title:'Stückliste & Fertigung',
   what:'Die Stückliste entsteht aus dem Modell: Lagerbestand, Mietteile, Neufertigung. Gewichte und Packstücke fließen direkt in die Ladeplanung.',
   inp:'Freigegebenes Modell', out:'Stückliste, Fertigungsaufträge, Packliste',
   help:[['A','Stückliste aus 3D-Modell generieren'],['A','Lagerabgleich und Reservierung'],['A','Packstücke mit Maßen und Gewichten']] },
 { id:'logistik', ph:'p5', lane:4, also:[3,5], wk:-6, title:'Ladeplanung & Transport',
   what:'Die Packstücke werden in das passende Fahrzeug geplant – in umgekehrter Aufbaureihenfolge, damit zuerst entladen wird, was zuerst gebraucht wird.',
   inp:'Packliste, Aufbauablauf, Fahrzeugpark', out:'Ladeplan, Ladeliste, Ladungssicherung',
   help:[['A','Fahrzeugwahl und Packverfahren im Vergleich'],['A','Schwerpunkt und Nutzlast prüfen'],['A','Ladungssicherung je Packstück']] },
 { id:'ablauf', ph:'p5', lane:1, also:[3,4,5], wk:-4, title:'Ablauf- & Aufbauplanung',
   what:'Gesamtterminplan und Aufbauplan je Tag: Lkw-Zeitfenster, Teams, Reihenfolge der Gewerke, Abnahme.',
   inp:'Fristen, Ladeplan, Teamkapazität', out:'Terminplan, Aufbauplan, Einsatzplan',
   help:[['A','Terminplan rückwärts ab Messebeginn'],['A','Aufbaufolge aus Bauteilphasen'],['A','Lkw-Zeitfenster und Einfahrt planen']] },
 { id:'aufbau', ph:'p6', lane:3, also:[4,5], wk:-1, title:'Aufbau, Messe & Abbau',
   what:'Der Aufbau folgt dem Plan Tag für Tag. Abnahme, Messetage und Abbau werden im Modell nachvollzogen.',
   inp:'Aufbauplan, Lieferung', out:'Abnahmeprotokoll, Abbau, Rücktransport',
   help:[['A','Aufbaufortschritt im 3D-Modell'],['M','Abnahmeprotokoll mit Mängelliste'],['A','Rückladung und Einlagerung']] },
 { id:'abrechnung', ph:'p6', lane:1, also:[0], wk:2, title:'Abrechnung & Nachkalkulation',
   what:'Plan und Ist werden je Kostenblock verglichen. Die Rechnung entsteht aus Angebot und Mehrleistungen, die Nachkalkulation zeigt den Deckungsbeitrag.',
   inp:'Angebot, Bestellungen, Stunden, Rechnungen der Messe', out:'Schlussrechnung als E-Rechnung (XRechnung), Nachkalkulation',
   help:[['A','Kosten automatisch aus allen Schritten sammeln'],['A','Mehrleistungen gegen Angebot markieren'],['K','Lessons Learned für das nächste Projekt']] }
];

/* Bauteilkatalog. Maße in m, Gewicht in kg, Leistung in W.
   pk: Packstücke [Bezeichnung, L, B, H, kg, Flags]  Flags: s=stapelbar, n=nicht belastbar, h=nur hochkant, f=zerbrechlich
   ph: Aufbauphase (1 Boden … 8 Deko) */
const CAT = {
  theke:   { name:'Infotheke mit Logo', w:2.0, d:0.6, h:1.1, ph:6, W:60, src:'Lager', price:380,
             parts:[['Thekenkorpus MDF weiß lackiert',1,'Stk'],['Arbeitsplatte HPL Eiche',1,'Stk'],['LED-Lichtleiste 2 m',1,'Stk'],['Frontgrafik Direktdruck',1,'Stk']],
             pk:[['Theke in Kiste',2.1,0.8,1.2,140,'']] },
  bar:     { name:'Kaffeebar mit Kühlschrank', w:2.0, d:0.8, h:1.1, ph:6, W:2400, water:1, src:'Lager', price:520,
             parts:[['Barkorpus mit Rückbuffet',1,'Stk'],['Siebträgermaschine 2-gruppig',1,'Stk'],['Kühlschrank 140 l',1,'Stk'],['Frischwasserpumpe mit Tank',1,'Stk']],
             pk:[['Bar in Kiste',2.1,0.9,1.2,160,''],['Kaffeemaschine',0.7,0.6,0.6,45,'f'],['Kühlschrank',0.6,0.6,0.9,40,'h']] },
  tisch:   { name:'Besprechungstisch mit 4 Stühlen', w:1.9, d:1.9, h:0.75, ph:7, W:0, src:'Miete', price:140,
             parts:[['Rundtisch Ø 80 cm',1,'Stk'],['Konferenzstuhl Stoff',4,'Stk']],
             pk:[['Tischplatte + Fuß',0.9,0.9,0.35,32,'s'],['Stuhlstapel (4)',0.6,0.6,1.3,30,'h']] },
  stehtisch:{ name:'Stehtisch mit 2 Hockern', w:1.3, d:1.3, h:1.1, ph:7, W:0, src:'Miete', price:75,
             parts:[['Stehtisch Ø 70 cm',1,'Stk'],['Barhocker',2,'Stk']],
             pk:[['Stehtisch zerlegt',0.8,0.8,0.4,22,'s'],['Hocker (2)',0.5,0.5,1.2,16,'h']] },
  display: { name:'Display-Stele 55"', w:0.8, d:0.45, h:1.95, ph:6, W:250, lan:1, src:'Miete', price:290,
             parts:[['Stele Alu mit Kabelkanal',1,'Stk'],['Display 55" Hochformat',1,'Stk'],['Mediaplayer',1,'Stk']],
             pk:[['Flightcase Display',1.4,0.45,1.0,62,'hf'],['Stele',2.05,0.55,0.25,38,'']] },
  exponat: { name:'Kundenexponat auf Sockel', w:1.6, d:1.4, h:1.55, ph:5, W:3000, lan:1, src:'Kunde', price:0, fork:1,
             parts:[['Kundenexponat (Planwert)',1,'Stk'],['Präsentationssockel 1600×1400',1,'Stk'],['Acrylhaube',1,'Stk']],
             pk:[['Exponat auf Palette',1.4,1.2,1.3,850,'n'],['Sockel (hochkant)',1.65,0.45,1.45,90,'h']] },
  pflanze: { name:'Großpflanze im Kübel', w:0.7, d:0.7, h:1.9, ph:8, W:0, src:'Miete', price:60,
             parts:[['Olivenbaum 1,8 m im Kübel',1,'Stk']],
             pk:[['Pflanze im Kübel',0.7,0.7,1.9,65,'nf']] },
  lounge:  { name:'Lounge-Ecke', w:2.4, d:1.9, h:0.85, ph:7, W:0, src:'Miete', price:310,
             parts:[['Sofa 2-Sitzer',1,'Stk'],['Sessel',2,'Stk'],['Couchtisch',1,'Stk'],['Teppichinsel 2×2 m',1,'Stk']],
             pk:[['Sofa',2.0,0.9,0.85,55,'n'],['Sessel',0.85,0.85,0.8,22,'n'],['Sessel',0.85,0.85,0.8,22,'n'],['Couchtisch',1.0,0.6,0.45,14,'s']] },
  prospekt:{ name:'Prospektständer', w:0.5, d:0.4, h:1.6, ph:8, W:0, src:'Lager', price:30,
             parts:[['Prospektständer Alu 4 Fächer',1,'Stk']],
             pk:[['Prospektständer',0.5,0.4,1.6,14,'']] },
  pylon:   { name:'Logo-Pylon hinterleuchtet', w:0.6, d:0.6, h:4.5, ph:4, W:120, src:'Neu', price:1650,
             parts:[['Pylon-Rahmen Alu 600×600',1,'Stk'],['Textilgrafik 4 Seiten',4,'Stk'],['LED-Leuchtpaneele',4,'Stk']],
             pk:[['Pylon Rahmen (2-teilig)',2.3,0.7,0.7,48,'s'],['Pylon Textil + LED',1.2,0.8,0.5,26,'f']] },
  traverse:{ name:'Traverse 4 m mit Banner', w:4.0, d:0.3, h:0.3, ph:3, W:160, hang:1, src:'Lager', price:240,
             parts:[['Traverse 4-Punkt 2 m',2,'Stk'],['LED-Spot 35 W',4,'Stk'],['Banner Textil 4,0 × 1,0 m',1,'Stk'],['Rundschlinge + Schäkel',2,'Satz']],
             pk:[['Traverse 2 m',2.05,0.3,0.3,14,'s'],['Traverse 2 m',2.05,0.3,0.3,14,'s'],['Spots + Banner',0.8,0.6,0.5,22,'f']] },
  ledwand: { name:'LED-Rückwand 3 × 2,5 m', w:3.0, d:0.15, h:2.5, ph:4, W:900, lan:1, src:'Miete', price:1900,
             parts:[['LED-Kabinett 500×500 mm',30,'Stk'],['Rahmen + Unterbau',1,'Satz'],['Videoprozessor',1,'Stk']],
             pk:[['LED-Kabinette Case',1.2,0.8,1.0,180,'f'],['LED-Kabinette Case',1.2,0.8,1.0,180,'f'],['Rahmen LED-Wand 1/2',1.6,0.4,0.3,30,''],['Rahmen LED-Wand 2/2',1.6,0.4,0.3,30,'']] }
};

/* Aufbauphasen – bestimmen die Entladereihenfolge */
const AUF = [
  [1,'Medien, Podest und Boden'],[2,'Wände und Kabine'],[3,'Traversen und Abhängungen'],[4,'Großgrafik und LED'],
  [5,'Exponat (Stapler)'],[6,'Theke, Bar, Technik'],[7,'Möbel'],[8,'Pflanzen und Deko'],[9,'Werkzeug']
];

/* Sample-Fahrzeugpark: Innenmaße L × B × H in m, Nutzlast in kg */
const VEH = [
  { id:'t35', name:'Transporter 3,5 t', L:4.3, B:1.78, H:1.9, kg:1050, eur:0.95, cab:'van' },
  { id:'t75', name:'7,5-t-Koffer mit Ladebordwand', L:6.2, B:2.45, H:2.4, kg:2400, eur:1.45, cab:'box' },
  { id:'t12', name:'12-t-Koffer mit Ladebordwand', L:7.3, B:2.48, H:2.5, kg:5000, eur:1.85, cab:'box' },
  { id:'t18', name:'18-t-Motorwagen 9,6 m mit Ladebordwand', L:9.6, B:2.48, H:2.7, kg:8000, eur:2.05, cab:'box' },
  { id:'sz',  name:'Sattelzug Plane 13,6 m', L:13.6, B:2.48, H:2.7, kg:24000, eur:2.35, cab:'semi' }
];

/* Messe-Services (Beispielpreise, Fristen in Wochen vor Messebeginn) */
const SERV = [
  { id:'genehm', name:'Standbaugenehmigung (Planeinreichung)', grp:'Technik', due:8, price:0, unit:'pauschal', why:'Bauhöhe über 2,5 m und Abhängungen' },
  { id:'strom', name:'Elektroanschluss Standversorgung', grp:'Medien', due:6, price:0, unit:'je Anschluss' },
  { id:'dauer', name:'24-h-Dauerstrom (Kühlschrank)', grp:'Medien', due:6, price:145, unit:'je Anschluss' },
  { id:'cee', name:'Starkstrom 400 V CEE 16 A (Exponat)', grp:'Medien', due:6, price:310, unit:'je Anschluss' },
  { id:'wasser', name:'Wasser- und Abwasseranschluss', grp:'Medien', due:6, price:520, unit:'je Anschluss' },
  { id:'lan', name:'Internet LAN 50 Mbit/s, 5 IP-Adressen', grp:'Medien', due:6, price:690, unit:'pauschal' },
  { id:'rigg', name:'Abhängepunkte mit Kettenzug', grp:'Technik', due:6, price:395, unit:'je Punkt' },
  { id:'teppich', name:'Teppichboden Standfläche (verlegt)', grp:'Ausstattung', due:6, price:14.5, unit:'je m²' },
  { id:'stapler', name:'Staplerdienst Vertragsspediteur', grp:'Logistik', due:4, price:185, unit:'je Einsatz' },
  { id:'leergut', name:'Leergutlagerung während der Messe', grp:'Logistik', due:4, price:48, unit:'je m³' },
  { id:'zeitfenster', name:'Lkw-Zeitfenster & Einfahrtsgenehmigung', grp:'Logistik', due:2, price:60, unit:'je Fahrzeug' },
  { id:'ausweis', name:'Auf- und Abbauausweise', grp:'Organisation', due:4, price:0, unit:'je Person' },
  { id:'reinigung', name:'Standreinigung täglich', grp:'Organisation', due:2, price:3.9, unit:'je m² und Tag' },
  { id:'entsorgung', name:'Abfallentsorgung Auf-/Abbau', grp:'Organisation', due:2, price:95, unit:'je m³' }
];

const POWER_TIERS = [3,6,10,15,20,30]; // kW
const POWER_PRICE = { 3:310, 6:440, 10:620, 15:830, 20:1040, 30:1390 };

const MAIL = `Von: Dr. Petra Halbach <petra.halbach@kessler-antriebe.example>
Betreff: Anfrage Messestand MOTION.TEC 2027 Nürnberg

Guten Tag,

wir planen unseren Auftritt auf der MOTION.TEC vom 7. bis 9. September 2027 in Nürnberg. Wir möchten unseren neuen Getriebemotor KX-400 live zeigen (ca. 850 kg, braucht 400 V) und haben an allen drei Tagen viele Kundentermine – wir rechnen mit 2 bis 3 parallelen Gesprächen.

Gewünscht ist ein offener Eckstand mit rund 80 m², gut sichtbarem Logo von weitem, einer kleinen Lounge und Kaffeebar. Unser Budget liegt bei etwa 95.000 € netto für Stand und Logistik.

Ein erstes Konzept bräuchten wir bis Ende Januar. Unser CD-Manual hängt an.

Viele Grüße
Dr. Petra Halbach
Leitung Marketing, Kessler Antriebstechnik GmbH, Nürnberg`;

const EXTRACT = [
  ['Kunde','Kessler Antriebstechnik GmbH, Heilbronn',0.99,'Kessler Antriebstechnik GmbH, Heilbronn'],
  ['Ansprechpartnerin','Dr. Petra Halbach, Leitung Marketing',0.98,'Dr. Petra Halbach'],
  ['Messe','MOTION.TEC 2027, Nürnberg',0.97,'MOTION.TEC'],
  ['Laufzeit','07.–09.09.2027',0.95,'7. bis 9. September 2027'],
  ['Standwunsch','Eckstand, ca. 80 m²',0.92,'Eckstand mit rund 80 m²'],
  ['Exponat','Getriebemotor KX-400, ca. 850 kg, 400 V',0.9,'Getriebemotor KX-400'],
  ['Besprechung','2–3 parallele Gespräche',0.86,'2 bis 3 parallelen Gesprächen'],
  ['Ausstattung','Lounge, Kaffeebar, Fernwirkung Logo',0.84,'kleinen Lounge und Kaffeebar'],
  ['Budget','ca. 95.000 € netto (Stand + Logistik)',0.93,'95.000 €'],
  ['Erstes Konzept','bis 30.04.2027',0.81,'Ende April']
];

/* Startlayout auf der Wunschfläche 10 × 8 m (Eckstand, offen nach vorne und rechts) */
const LAYOUT = [
  ['ledwand',5.6,0.18,0],['exponat',5.0,4.1,0],['theke',7.7,6.9,0],['bar',3.4,1.3,0],
  ['tisch',8.8,1.6,0],['tisch',8.8,3.9,0],['lounge',1.6,4.3,1],['stehtisch',3.0,6.9,0],
  ['display',0.35,6.4,1],['pflanze',9.5,7.5,0],['pflanze',0.5,7.5,0],['pylon',9.6,6.0,0],
  ['traverse',5.0,4.1,0],['prospekt',6.2,7.55,0]
];

return { FAIR, PHASES, LANES, STEPS, CAT, AUF, VEH, SERV, POWER_TIERS, POWER_PRICE, MAIL, EXTRACT, LAYOUT };
})();
