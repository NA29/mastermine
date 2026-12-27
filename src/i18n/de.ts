import type { Pack } from '.';

export default {
  tagline: 'Minesweeper in 3D. Ohne Raten.',

  continue: 'Weiter', learn: 'Spielen lernen', twoMinutes: 'Zwei Minuten', newGame: 'Neues Spiel', daily: 'Täglich', missions: 'Missionen',
  race: 'Rennen', raceSub: 'Mit Freunden', stats: 'Statistik', settings: 'Optionen', help: 'So geht’s', soundOn: 'Ton an', soundOff: 'Ton aus',
  mute: 'Ton aus', unmute: 'Ton an', inProgress: 'Läuft, {time}', dayStreak: '{time}, Tag {n}', ofDone: 'von {n}', toClear: 'zu schaffen', play: 'Spielen',

  easy: 'Leicht', medium: 'Mittel', hard: 'Schwer', custom: 'Eigene', customSize: '4 bis 12', classic: 'Klassisch', defuseMode: 'Entschärfen',
  block: 'Block', shell: 'Hohl', sphere: 'Kugel', diamond: 'Raute', pyramid: 'Pyramide', ring: 'Ring', cross: 'Kreuz', wave: 'Welle',
  hourglass: 'Sanduhr', stairs: 'Treppe', mushroom: 'Pilz', arch: 'Bogen',
  boardName: '{shape}, {lev}', boardDefuse: '{shape}, {lev}, entschärfen', firstLesson: 'Erste Lektion', challengeRun: 'Duell',

  menu: 'Menü', newBoard: 'Neues Feld', minesLeft: '{n|Noch # Mine|Noch # Minen}', time: 'Zeit {time}', tapAction: 'Aktion beim Tippen',
  open: 'Öffnen', flag: 'Flagge', defuse: 'Entschärfen', spread: 'Spreizen', spreadTip: 'Würfel auseinanderziehen (X)', hint: 'Tipp', hintTip: 'Nächsten Zug zeigen (H)',
  toSwitch: '{tool} (T zum Wechseln)', dismissHint: 'Tipp schließen', wholeBlock: 'Ganzen Block zeigen', stepOf: '{n} von {of}',
  ahead: '{n} s vor deiner Bestzeit', behind: '{n} s hinter deiner Bestzeit', level: 'gleichauf mit deiner Bestzeit',

  lessonDone: 'Lektion geschafft', allClear: 'Alles geräumt', hitMine: 'Das war eine Mine', notMine: 'Das war keine Mine',
  newBest: 'Neue Bestzeit', withHelp: 'Mit Hilfe, also keine Bestzeit', best: 'Bestzeit {time}', cleared: '{n} % geräumt',
  secondFlag: 'Schaff es ohne Hilfe für die zweite Flagge', thirdFlag: 'Unter {time} für die dritte Flagge', flagsOf: '{n} von 3 Flaggen',
  takeBack: 'Zurücknehmen', showMines: 'Minen zeigen', couldI: 'War das zu wissen?', changeBlock: 'Block ändern', share: 'Teilen', tryAgain: 'Nochmal', repeatLesson: 'Lektion wiederholen',
  next: 'Weiter: {name}', challenge: 'Freund herausfordern', sendBack: 'Zurückschicken',
  fewest: 'Minimum ohne Flaggen', fewestTip: 'So wenige Klicks räumen diesen Block ohne Flaggen. Mit Flaggen und Öffnen um Zahlen geht es noch knapper. Spieler nennen das 3BV.', moves: 'Züge', thrift: 'Effizienz', speed: 'Tempo', perSecond: '{n}/s',
  unlocked: 'Neu in den Optionen: {name}', wear: 'Benutzen',

  shareDaily: 'Determine, täglich {day}', shareBoard: '{shape} {dims}, {n|# Mine|# Minen}', shareWon: 'Geräumt in {time}', shareHelp: 'Geräumt in {time} mit Hilfe',
  shareLost: 'Hochgegangen bei {n} %', shareDays: '{n} Tage in Folge', copied: 'Kopiert.', noCopy: 'Kopieren hat nicht geklappt.',
  shareChallenge: 'Ich habe diesen Block in {time} geräumt. Gleiche Minen, du bist dran:',

  whyMine: 'Ja. Dieser Würfel musste eine Mine sein.', whySafe: 'Ja. Dieser Würfel musste sicher sein.',
  whyOtherSafe: 'Bei diesem nicht, aber {n|ein anderer Würfel war|# andere waren} nachweislich sicher.', whyOtherMine: 'Bei diesem nicht, aber {n|ein anderer Würfel war nachweislich eine Mine|# andere waren nachweislich Minen}.',
  whyNone: 'Nein. Kein Würfel war nachweislich sicher, also blieb nur Raten.',
  whyLater: 'Es brauchte mehr als einen Schritt. Der erste: {why}', whyFlagged: 'Ja. Du hast um eine Zahl herum geöffnet, bei der eine Flagge auf einem sicheren Würfel stand.',

  hEmpty: 'Ein leeres Feld berührt keine Mine.', hOnly: '{n|Nur ein geschlossener Würfel berührt diese 1|Nur # geschlossene Würfel berühren diese #}.',
  hHas: '{n|Die 1 hat ihre Mine schon|Die # hat schon alle # Minen}.',
  hMoreSame: 'Eine {a} braucht {k|1 Mine|# Minen} mehr als die andere {a}, und nur {k|1 Würfel berührt|# Würfel berühren} die erste und nicht die zweite.',
  hMore: 'Die {a} braucht {k|1 Mine|# Minen} mehr als die {b}, und nur {k|1 Würfel berührt|# Würfel berühren} die {a}, aber nicht die {b}.',
  hSameSame: 'Jeder geschlossene Würfel um eine {a} berührt auch die andere {a}, also {m|zählt dieselbe Mine|zählen dieselben Minen} für beide.',
  hSame: 'Jeder geschlossene Würfel um die {a} berührt auch die {b}, also {m|zählt dieselbe Mine|zählen dieselben Minen} für beide.',
  hCases: '{n|Alle Möglichkeiten für diese Zahl stimmen überein|Alle Möglichkeiten für diese # Zahlen stimmen überein}.', hCount: 'Achte auf die Zahl der übrigen Minen.',
  hWrong: '{n|Diese Flagge steht|Diese Flaggen stehen} auf einem sicheren Würfel.', hSafe: '{n|Diesen Würfel|Diese # Würfel} kannst du sicher öffnen.',
  hFlag: '{n|Dieser Würfel ist eine Mine. Setz eine Flagge|Diese # Würfel sind Minen. Setz Flaggen}.', hDefuse: '{n|Dieser Würfel ist eine Mine. Entschärfe sie|Diese # Würfel sind Minen. Entschärfe sie}.',
  hNone: 'Von hier aus lässt sich nichts beweisen. Hier musst du raten.',

  sayFlagged: 'Mit Flagge. Nimm sie weg, um den Würfel zu öffnen.', sayOpenFirst: 'Öffne zuerst einen Würfel.', sayTapNumber: 'Tippe auf die markierte Zahl.', sayClickNumber: 'Klick auf die markierte Zahl.',
  sayGlowing: 'Fang mit dem leuchtenden Würfel an.', sayTurn: 'Dreh zuerst den Block.', sayFinding: 'Suche ein Feld, das du lösen kannst...',
  sayTookOut: '{n|1 Mine|# Minen} weniger, damit du nie raten musst.', sayAnySafe: 'Du kannst mit jedem Würfel anfangen.', sayBroken: 'Dieses Spiel ließ sich nicht wiederherstellen.',
  replaced: 'Ersetzt: {name} bei {time}.', undo: 'Rückgängig', noGraphics: 'Die Grafik wurde unterbrochen. Einen Moment.',
  spokenAt: 'Spalte {x}, Reihe {y}, Ebene {z}', spFlagged: 'mit Flagge', spClosed: 'geschlossen', spEmpty: 'leer', spTouches: '{v}, berührt {n|1 geschlossenen Würfel|# geschlossene Würfel}', spDone: '{v}, erledigt', spReady: ', bereit zum Öffnen',

  l1: 'Sieh dich um', l1touch: 'Zieh, um den Block zu drehen. Zwei Finger auseinander zum Zoomen.', l1pad: 'Wisch mit zwei Fingern, um den Block zu drehen, oder klick und zieh. Zwei Finger auseinander zum Zoomen.', l1mouse: 'Zieh, um den Block zu drehen. Zoome mit dem Mausrad.',
  l2: 'Öffne einen Würfel', l2touch: 'Tippe auf den leuchtenden Würfel. Der erste ist immer sicher.', l2click: 'Klick auf den leuchtenden Würfel. Der erste ist immer sicher.',
  l3: 'Lies eine Zahl', l3touch: 'Eine Zahl zählt die Minen, die sie berühren, auch über Ecken. Tippe auf die markierte, um die Würfel zu sehen, die sie berührt.', l3click: 'Eine Zahl zählt die Minen, die sie berühren, auch über Ecken. Klick auf die markierte, um die Würfel zu sehen, die sie berührt.',
  l4: 'Markiere die Mine', l4touch: 'Es sind so viele geschlossene Würfel übrig, wie die Zahl sagt. Dieser muss also eine Mine sein. Halt ihn gedrückt, um eine Flagge zu setzen.', l4pad: 'Es sind so viele geschlossene Würfel übrig, wie die Zahl sagt. Dieser muss also eine Mine sein. Klick mit zwei Fingern, oder zeig darauf und drück F, um eine Flagge zu setzen.', l4mouse: 'Es sind so viele geschlossene Würfel übrig, wie die Zahl sagt. Dieser muss also eine Mine sein. Rechtsklick, oder zeig darauf und drück F, um eine Flagge zu setzen.',
  l5: 'Öffne den Rest', l5touch: 'Die markierte Zahl hat ihre Flagge, also ist alles andere um sie herum sicher. Tippe auf die leuchtenden Würfel, um sie zu öffnen.', l5click: 'Die markierte Zahl hat ihre Flagge, also ist alles andere um sie herum sicher. Klick auf die leuchtenden Würfel, um sie zu öffnen.',
  l6: 'Räum den Block', l6touch: 'Öffne jeden Würfel, der keine Mine ist. Spreizen zeigt die Mitte, und Tipp erklärt den nächsten Zug. In anderen Spielen leuchtet um Zahlen nichts auf, außer du schaltest es in den Optionen ein.', l6click: 'Öffne jeden Würfel, der keine Mine ist. Spreizen zeigt die Mitte, und Tipp (H) erklärt den nächsten Zug. In anderen Spielen leuchtet um Zahlen nichts auf, außer du schaltest es in den Optionen ein.',

  rules: 'Regeln', rulesClassic: 'Öffne jeden Würfel, der keine Mine ist. Setz Flaggen auf die anderen.', rulesDefuse: 'Nimm die Minen heraus, statt sie zu markieren. Jede entschärfte Mine senkt die Zahlen um sie herum. Entschärfst du einen sicheren Würfel, knallt es.',
  style: 'Hilfe', normal: 'Normal', competitive: 'Wettkampf', normalAbout: 'Mit Tipps, Zurücknehmen und Zahlen, die verschwinden, wenn sie fertig sind.', competitiveAbout: 'Keine Tipps, kein Zurücknehmen, keine Hilfe bei Zahlen, und alle bleiben stehen. Bestzeiten zählen getrennt.', strictName: '{name}, Wettkampf',
  size: 'Größe', width: 'Breite', height: 'Höhe', depth: 'Tiefe', mines: 'Minen', shape: 'Form', tiny: 'Zu klein zum Lösen. Mach ihn größer.', cubesMines: '*{c}* Würfel, {m|*1* Mine|*#* Minen}', bestIs: ', Bestzeit *{time}*',

  flagsWhy: 'Eine Flagge für einen geräumten Block, zwei ohne Hilfe, drei, wenn du auch noch schnell warst. Du hast *{n}* von {of}.', nMines: '{n|# Mine|# Minen}', nMinesDefuse: '{n|# Mine|# Minen}, entschärfen', locked: '{id}. Gesperrt',
  zSmall: 'Die kleinen', zOdd: 'Schräge Formen', zBig: 'Größer', zDense: 'Dichter', zLast: 'Die letzten vier',
  m1: 'Vier hoch drei', m2: 'Platte', m3: 'Treppenhaus', m4: 'Räumtrupp', m5: 'Rahmen', m6: 'Hohle Kiste', m7: 'Gizeh', m8: 'Kreuzung', m9: 'Abrissbirne', m10: 'Türbogen',
  m11: 'Murmel', m12: 'Wellblech', m13: 'Roter Draht', m14: 'Eieruhr', m15: 'Fliegenpilz', m16: 'Rohdiamant', m17: 'Tresor', m18: 'Schornstein', m19: 'Donut', m20: 'Zikkurat',
  m21: 'Erste Hilfe', m22: 'Kleiner Planet', m23: 'Blauer Draht', m24: 'Eintausend',

  noStats: 'Noch nichts. Beende ein Spiel, dann steht es hier.', games: 'Spiele', won: 'Gewonnen', timePlayed: 'Spielzeit', cubesOpened: 'Offene Würfel',
  bestTime: 'Bestzeit', bestStreak: 'Serie', none: 'keine', nOf: '{n} von {of}', fourWeeks: 'Täglich, letzte vier Wochen', erase: 'Statistik löschen', eraseSure: 'Nochmal tippen, um alles zu löschen',
  statsNote: 'Tempo und Effizienz vergleichen deine Klicks mit der kleinsten Zahl, die ohne Flaggen reicht. So sind leichte und schwere Felder vergleichbar. Beide stammen aus deinem besten Sieg.',

  theme: 'Design', matchDevice: 'Wie Gerät', night: 'Nacht', hazard: 'Gefahr', felt: 'Filz', paper: 'Papier', desert: 'Wüste', radar: 'Radar',
  cubes: 'Würfel', keys: 'Tasten', crate: 'Kiste', steel: 'Stahl', ice: 'Eis',
  uCrate: 'Gewinne {n|ein Spiel|# Spiele}', uPaper: 'Schaffe {n|1 Mission|# Missionen}', uSteel: 'Gewinne ein mittleres Feld ohne Hilfe', uDesert: 'Schaffe {n|1 tägliches Feld|# tägliche Felder}', uIce: 'Hol {n|1 Flagge|# Flaggen} in Missionen', uRadar: 'Gewinne ein schweres Feld ohne Hilfe', uSoFar: 'bisher {n}',
  controls: 'Steuerung', swipe: 'Wischen mit zwei Fingern oder Mausrad', swipeAbout: 'Auto unterscheidet Trackpad und Maus', auto: 'Auto', turn: 'Drehen', zoom: 'Zoomen', reverse: 'Wischrichtung umkehren', turnSpeed: 'Drehtempo',
  noGuess: 'Ohne Raten', noGuessAbout: 'Nur Felder, die sich mit Logik lösen lassen', zoomNumbers: 'Auf angeklickte Zahl zoomen', zoomTouch: 'Aus: Tippen zeigt, was sie berührt, Halten zoomt', zoomClick: 'Aus: Ein Klick zeigt, was sie berührt, Z zoomt',
  plain: 'Einfarbige Zahlen', plainAbout: 'Unterscheide sie an der Form, nicht an der Farbe', pace: 'Zwischenzeit', paceAbout: 'Zeigt deinen Vorsprung auf deinen besten Sieg',
  numberHelp: 'Zahlen', numberHelpAbout: 'Für normale Spiele und Missionen. Im Wettkampf, im Tagesblock, in Rennen und Duellen ist das alles aus.', tidy: 'Fertige Zahlen verschwinden', tidyAbout: 'Wenn jeder Würfel um sie herum offen oder markiert ist', highlight: 'Zeigen, was eine Zahl berührt', highlightAbout: 'Wenn du auf sie zeigst oder tippst. Keine Rekorde, solange das an ist', around: 'Um fertige Zahlen herum öffnen', aroundAbout: 'Sind alle Minen einer Zahl markiert, öffnet sich der Rest um sie herum: wenn du sie anklickst, oder von selbst mit der letzten Flagge. Eine falsche Flagge kann eine Mine zünden. Keine Rekorde, solange das an ist', off: 'Aus', onClick: 'Bei Klick', onFlag: 'Bei Flagge',
  soundMotion: 'Ton und Bewegung', volume: 'Lautstärke', vibration: 'Vibration', effects: 'Effekte', effectsAbout: 'Weniger: kein Wackeln, keine Splitter, kein Warten', full: 'Alle', less: 'Weniger',
  language: 'Sprache', data: 'Deine Daten', counts: 'Hilf, das Spiel zu verbessern', countsAbout: 'Zählt anonym mit, zum Beispiel begonnene und beendete Spiele. Nichts verrät, wer du bist.', privacy: 'Was gespeichert wird, und wo',

  account: 'Fortschritt behalten', accountAbout: 'Melde dich mit einem Passkey an und sieh denselben Fortschritt auf jedem Gerät. Keine E-Mail, kein Passwort: Dein Handy oder Computer prüft, dass du es bist.',
  makeKey: 'Passkey erstellen', haveKey: 'Ich habe einen', signedIn: 'Angemeldet. Dein Fortschritt hängt an deinem Passkey.', syncedAt: 'Zuletzt abgeglichen um {time}', signOut: 'Abmelden', deleteAccount: 'Konto löschen', deleteSure: 'Nochmal tippen zum Löschen',
  deleted: 'Dein Konto ist weg. Dieses Gerät behält seinen eigenen Fortschritt.', keyFailed: 'Das hat nicht geklappt. Es wurde nichts geändert.', noKeys: 'Dieser Browser kann keine Passkeys.', signedInToast: 'Angemeldet.',

  dailyIntro: 'Ein Block am Tag, für alle derselbe.', dailyRules: 'Wettkampfregeln. Dein erster Versuch zählt für die Rangliste, wenn du keine Tipps nutzt und nichts zurücknimmst. Eine Pause hält die Uhr nicht an.',
  boardToday: 'Rangliste', yesterday: 'Gestern', todayTab: 'Heute', playAgain: 'Nochmal spielen', nobody: 'Noch hat ihn niemand geschafft.', tally: '{n|1 Person hat|# Leute haben} es versucht, {m} geschafft.',
  yourName: 'Name in der Rangliste', nameHint: 'Bis zu 16 Zeichen', save: 'Speichern', namePlease: 'Heute Platz {n} von {of}. Trag einen Namen ein, damit die anderen wissen, wen sie schlagen müssen.', ranked: 'Heute Platz {n} von {of}.', you: 'Du', nameless: 'Ohne Namen',
  notFirst: 'Dein erster Versuch ist weg, dieser ist nur für dich.', notClean: 'Mit Hilfe, also nicht in der Rangliste.', notCounted: 'Die Rangliste konnte dieses Spiel nicht annehmen.', notOnline: 'Du warst offline, also zählt dieses Spiel nicht für die Rangliste.', triedOut: 'Das war dein Versuch für die Rangliste. Den Block kannst du trotzdem beenden.', nameRefused: 'Bitte wähl einen anderen Namen.', seeBoard: 'Rangliste',
  offline: 'Dafür brauchst du eine Verbindung. Alles andere geht ohne.', busy: 'Einen Moment...', retry: 'Nochmal versuchen',

  challenged: 'Du wurdest herausgefordert', challengedBy: '{name} hat diesen Block in {time} geräumt.', challengedAnon: 'Jemand hat diesen Block in {time} geräumt.', challengeRules: 'Derselbe Block, dieselben Minen, Wettkampfregeln. Wenn du auf Spielen drückst, öffnet sich der erste Würfel und die Uhr läuft.',
  notNow: 'Nicht jetzt', toBeat: '{time} zu schlagen', oldLink: 'Dieser Link stammt aus einer älteren Version, sein Feld gibt es nicht mehr.', badLink: 'Dieser Link ist beschädigt.',
  youWinBy: 'Gewonnen mit {time} s Vorsprung', theyWinBy: 'Um {time} s geschlagen', tie: 'Genau dieselbe Zeit',

  raceIntro: 'Bis zu vier Leute räumen gleichzeitig denselben Block, nach Wettkampfregeln. Eine Mine kostet zehn Sekunden.', raceMake: 'Rennen eröffnen', raceJoin: 'Beitreten', raceCode: 'Code', raceName: 'Dein Name', raceInvite: 'Schick diesen Link an alle, die mitfahren sollen.', raceCopy: 'Link kopieren',
  raceReady: 'Bereit', raceNotReady: 'Nicht bereit', raceGo: 'Los', raceNeed: 'Alle müssen bereit sein.', raceAlone: 'Es fehlt noch mindestens eine Person.', raceHost: 'Wer eröffnet hat, wählt den Block und startet das Rennen.', raceLeave: 'Rennen verlassen', raceGone: 'Dieses Rennen gibt es nicht mehr.', raceFull: 'Dieses Rennen ist voll.', raceStarted: 'Dieses Rennen läuft schon.',
  raceLost: 'Verbindung weg. Neuer Versuch...', raceStarts: 'Start in', racePenalty: 'Eine Mine. Zehn Sekunden.', raceWon: 'Du hast das Rennen gewonnen', racePlace: 'Platz {n} von {of}', raceAgain: 'Neues Rennen', raceOut: 'weg', raceWins: '{n|1 Sieg|# Siege}', raceGuest: 'Spieler {n}',
  raceHosts: 'Leitung', raceWait: 'Moment, noch nicht', raceUnderway: 'Die anderen spielen noch.', raceJoinMe: 'Fahr ein Rennen gegen mich, durch einen Block voller Minen:',
  raceBusy: 'Während eines Rennens gibt es kein neues Feld.',

  howRules1: 'In manchen Würfeln stecken Minen. Öffne alle anderen.', howRules2: 'Eine Zahl zählt die Minen, die sie berühren, über Flächen, Kanten und Ecken. Ein Würfel hat bis zu 26 Nachbarn.', howRules3: 'Hat eine Zahl alle ihre Flaggen, ist alles andere um sie herum sicher.',
  howRules4: 'Hat eine Zahl nur noch so viele geschlossene Würfel wie Minen, sind alle davon Minen.', howRules5: 'Zahlen verschwinden, wenn sie dir nichts mehr zu sagen haben, außer im Wettkampf.', howRules6: 'Beim Entschärfen nimmst du Minen heraus, statt sie zu markieren, und die Zahlen um sie herum sinken.',
  playLesson: 'Lektion spielen', controlsFor: 'Steuerung für', trackpad: 'Trackpad', mouse: 'Maus', touch: 'Touch',
  kDrag: 'Ziehen', kZoomSlide: 'Zoomen und schieben', kTwoFingers: 'Zwei Finger', kTap: 'Tippen', kHoldFlag: 'Gedrückt halten, oder das Werkzeug auf Flagge stellen', kSee: 'Sehen, was eine Zahl berührt', kTapIt: 'Darauf tippen', kZoomNumber: 'Auf eine Zahl zoomen', kHoldIt: 'Gedrückt halten',
  kSwipe: 'Mit zwei Fingern wischen, oder ziehen', kPinch: 'Zwei Finger spreizen', kWheel: 'Mausrad', kSlide: 'Schieben', kShiftDrag: 'Umschalt und ziehen', kClickOr: 'Klick oder', kTwoClickOr: 'Klick mit zwei Fingern oder', kRightOr: 'Rechtsklick oder', kPoint: 'Darauf zeigen', kBehind: 'Verdeckte Würfel erreichen', kCrack: 'Durch den Spalt zielen', kRecentre: 'Zentrieren', kTurnKeys: 'Mit Tasten drehen', kMove: 'Von Würfel zu Würfel', kArrows: 'Pfeiltasten, mit Umschalt nach vorn und hinten', kSpace: 'Leertaste',

  paused: 'Pause', resume: 'Weiterspielen', startOver: 'Von vorn', quit: 'Zum Titel', close: 'Schließen',
  broke: 'Etwas ist kaputtgegangen. Deine Statistik ist sicher.', reload: 'Neu laden', unsupported: 'Dieses Spiel zeichnet in 3D mit WebGL 2. Dieser Browser hat es nicht oder es ist ausgeschaltet. Probier eine aktuelle Version von Chrome, Safari, Firefox oder Edge mit eingeschalteter Hardwarebeschleunigung.',
  boardLabel: 'Das Feld. Pfeiltasten bewegen dich von Würfel zu Würfel, Leertaste öffnet, F setzt eine Flagge.',

  p1: '*Auf diesem Gerät.* Deine Optionen, offenen Spiele und Statistik bleiben in diesem Browser. Löschst du die Daten dieser Seite, sind sie weg.',
  p2: '*Rangliste.* Spielst du das tägliche Feld online, werden eine Zufallszahl für diesen Browser, deine Zeit, deine Züge und der eingetippte Name gespeichert, falls es einen gibt. Nach 60 Tagen wird alles gelöscht.',
  p3: '*Rennen.* Ein Rennen kennt Namen und Züge seiner Spieler, solange es offen ist, und danach nichts mehr.',
  p4: '*Passkey.* Erstellst du einen, speichert der Server seine öffentliche Hälfte, eine Kopie deiner Statistik und deinen Spitznamen, falls es einen gibt. Ein Cookie hält dich angemeldet. Keine E-Mail. Löschst du dein Konto, ist alles sofort weg, außer Zeiten in der Rangliste, die nach ihren 60 Tagen verschwinden.',
  p5: '*Anonyme Zählung.* Summen pro Tag, etwa wie viele mittlere Felder begonnen und gewonnen wurden, dazu Sprache und ob es ein Touchscreen war. Keine Kennung, keine Adresse, kein Cookie, also kein Rückschluss auf jemanden. Der Schalter in den Optionen stellt sie ab, ebenso Do Not Track oder Global Privacy Control in deinem Browser.',
  p6: '*Duell-Links.* Alles steckt im Link selbst. Der Server sieht ihn nie.',
} satisfies Pack;
