import type { Pack } from '.';

export default {
  tagline: 'Démineur en 3D. Sans deviner.',

  continue: 'Continuer', learn: 'Apprendre à jouer', twoMinutes: 'Deux minutes', newGame: 'Nouvelle partie', daily: 'Du jour', missions: 'Missions',
  race: 'Course', raceSub: 'Entre amis', stats: 'Stats', settings: 'Réglages', help: 'Comment jouer', soundOn: 'Son activé', soundOff: 'Son coupé',
  mute: 'Couper le son', unmute: 'Remettre le son', inProgress: 'En cours, {time}', dayStreak: '{time}, jour {n}', ofDone: 'sur {n}', toClear: 'à réussir', play: 'Jouer',

  easy: 'Facile', medium: 'Moyen', hard: 'Difficile', custom: 'Sur mesure', customSize: '4 à 12', classic: 'Classique', defuseMode: 'Déminage',
  block: 'Bloc', shell: 'Creux', sphere: 'Sphère', diamond: 'Losange', pyramid: 'Pyramide', ring: 'Anneau', cross: 'Croix', wave: 'Vague',
  hourglass: 'Sablier', stairs: 'Escalier', mushroom: 'Champignon', arch: 'Arche',
  boardName: '{shape}, {lev}', boardDefuse: '{shape}, {lev}, déminage', firstLesson: 'Première leçon', challengeRun: 'Défi',

  menu: 'Menu', newBoard: 'Nouvelle grille', minesLeft: '{n|# mine restante|# mines restantes}', time: 'Temps {time}', tapAction: 'Action au toucher',
  open: 'Ouvrir', flag: 'Drapeau', defuse: 'Déminer', spread: 'Écarter', spreadTip: 'Écarter les cubes (X)', hint: 'Indice', hintTip: 'Montrer le prochain coup (H)',
  toSwitch: '{tool} (T pour changer)', dismissHint: 'Fermer l’indice', wholeBlock: 'Montrer tout le bloc', stepOf: '{n} sur {of}',
  ahead: '{n} s d’avance sur ton record', behind: '{n} s de retard sur ton record', level: 'à égalité avec ton record',

  lessonDone: 'Leçon terminée', allClear: 'Terrain dégagé', hitMine: 'Tu as touché une mine', notMine: 'Ce n’était pas une mine',
  newBest: 'Nouveau record', withHelp: 'Avec de l’aide, donc pas de record', best: 'Record {time}', cleared: '{n} % dégagés',
  secondFlag: 'Réussis sans aide pour un deuxième drapeau', thirdFlag: 'Moins de {time} pour un troisième drapeau', flagsOf: '{n} drapeaux sur 3',
  takeBack: 'Annuler le coup', showMines: 'Voir les mines', couldI: 'Pouvais-je le savoir ?', changeBlock: 'Changer de bloc', share: 'Partager', tryAgain: 'Réessayer', repeatLesson: 'Refaire la leçon',
  next: 'Suivante : {name}', challenge: 'Défier un ami', sendBack: 'Renvoyer le défi',
  fewest: 'Minimum sans drapeaux', fewestTip: 'Le plus petit nombre de clics pour dégager ce bloc sans drapeaux. Ouvrir autour des chiffres marqués permet de faire mieux. Les joueurs l’appellent 3BV.', moves: 'Coups', thrift: 'Efficacité', speed: 'Vitesse', perSecond: '{n}/s',
  unlocked: 'Nouveau dans les réglages : {name}', wear: 'Utiliser',

  shareDaily: 'Determine, grille du {day}', shareBoard: '{shape} {dims}, {n|# mine|# mines}', shareWon: 'Dégagé en {time}', shareHelp: 'Dégagé en {time} avec de l’aide',
  shareLost: 'Explosé à {n} %', shareDays: '{n} jours de suite', copied: 'Copié.', noCopy: 'Impossible de copier.',
  shareChallenge: 'J’ai dégagé ce bloc en {time}. Mêmes mines, à toi :',

  whyMine: 'Oui. Ce cube était forcément une mine.', whySafe: 'Oui. Ce cube était forcément sûr.',
  whyOtherSafe: 'Pas celui-là, mais {n|un autre cube était sûr|# autres cubes étaient sûrs}, à coup sûr.', whyOtherMine: 'Pas celui-là, mais {n|un autre cube était forcément une mine|# autres cubes étaient forcément des mines}.',
  whyNone: 'Non. Aucun cube ne pouvait être prouvé sûr, il fallait deviner.',
  whyLater: 'Il fallait plus d’une étape. Voici la première. {why}', whyFlagged: 'Oui. Tu as ouvert autour d’un chiffre qui avait un drapeau sur un cube sûr.',

  hEmpty: 'Une case vide ne touche aucune mine.', hOnly: '{n|Un seul cube fermé touche ce 1|Seulement # cubes fermés touchent ce #}.',
  hHas: '{n|Le 1 a déjà sa mine|Le # a déjà ses # mines}.',
  hMoreSame: 'Un des {a} a besoin de {k|1 mine|# mines} de plus que l’autre, et {k|un seul cube touche|seulement # cubes touchent} le premier et pas le second.',
  hMore: 'Le {a} a besoin de {k|1 mine|# mines} de plus que le {b}, et {k|un seul cube touche|seulement # cubes touchent} le {a} mais pas le {b}.',
  hSameSame: 'Tous les cubes fermés autour d’un des {a} touchent aussi l’autre, donc {m|la même mine compte|les mêmes mines comptent} pour les deux.',
  hSame: 'Tous les cubes fermés autour du {a} touchent aussi le {b}, donc {m|la même mine compte|les mêmes mines comptent} pour les deux.',
  hCases: '{n|Toutes les façons de satisfaire ce chiffre sont d’accord|Toutes les façons de satisfaire ces # chiffres sont d’accord}.', hCount: 'Compte les mines restantes.',
  hWrong: '{n|Ce drapeau est|Ces drapeaux sont} sur un cube sûr.', hSafe: '{n|Tu peux ouvrir ce cube|Tu peux ouvrir ces # cubes} sans risque.',
  hFlag: '{n|Ce cube est une mine. Marque-le|Ces # cubes sont des mines. Marque-les}.', hDefuse: '{n|Ce cube est une mine. Désamorce-la|Ces # cubes sont des mines. Désamorce-les}.',
  hNone: 'Rien ne peut être prouvé ici. Il faut deviner.',

  sayFlagged: 'Marqué. Retire le drapeau pour l’ouvrir.', sayOpenFirst: 'Ouvre d’abord un cube.', sayTapNumber: 'Touche le chiffre en surbrillance.', sayClickNumber: 'Clique sur le chiffre en surbrillance.',
  sayGlowing: 'Commence par le cube qui brille.', sayTurn: 'Tourne d’abord le bloc.', sayFinding: 'Recherche d’une grille que tu peux résoudre...',
  sayTookOut: '{n|1 mine retirée|# mines retirées}, pour que tu n’aies jamais à deviner.', sayAnySafe: 'Tu peux commencer par n’importe quel cube.', sayBroken: 'Impossible de reprendre cette partie.',
  replaced: 'Remplacé : {name}, à {time}.', undo: 'Annuler', noGraphics: 'L’affichage a été interrompu. Un instant.',
  spokenAt: 'Colonne {x}, rangée {y}, couche {z}', spFlagged: 'marqué', spClosed: 'fermé', spEmpty: 'vide', spTouches: '{v}, touche {n|1 cube fermé|# cubes fermés}', spDone: '{v}, terminé', spReady: ', prêt à ouvrir',

  l1: 'Regarde autour', l1touch: 'Fais glisser pour tourner le bloc. Pince pour zoomer.', l1pad: 'Glisse à deux doigts pour tourner le bloc, ou clique et fais glisser. Pince pour zoomer.', l1mouse: 'Fais glisser pour tourner le bloc. Utilise la molette pour zoomer.',
  l2: 'Ouvre un cube', l2touch: 'Touche le cube qui brille. Le premier est toujours sûr.', l2click: 'Clique sur le cube qui brille. Le premier est toujours sûr.',
  l3: 'Lis un chiffre', l3touch: 'Un chiffre compte les mines qui le touchent, coins compris. Touche celui en surbrillance pour éclairer les cubes qu’il touche.', l3click: 'Un chiffre compte les mines qui le touchent, coins compris. Clique sur celui en surbrillance pour éclairer les cubes qu’il touche.',
  l4: 'Marque la mine', l4touch: 'Il reste autant de cubes fermés que le dit le chiffre, donc celui-ci est forcément une mine. Appuie longuement dessus pour le marquer.', l4pad: 'Il reste autant de cubes fermés que le dit le chiffre, donc celui-ci est forcément une mine. Clique dessus à deux doigts, ou pointe-le et appuie sur F, pour le marquer.', l4mouse: 'Il reste autant de cubes fermés que le dit le chiffre, donc celui-ci est forcément une mine. Fais un clic droit dessus, ou pointe-le et appuie sur F, pour le marquer.',
  l5: 'Ouvre le reste', l5touch: 'Le chiffre en surbrillance a son drapeau, donc tout le reste autour est sûr. Touche les cubes éclairés pour les ouvrir.', l5click: 'Le chiffre en surbrillance a son drapeau, donc tout le reste autour est sûr. Clique sur les cubes éclairés pour les ouvrir.',
  l6: 'Termine le bloc', l6touch: 'Ouvre tous les cubes qui ne sont pas des mines. Écarter montre l’intérieur du bloc, et Indice explique le prochain coup. Dans les autres parties, les chiffres n’éclairent rien, sauf si tu l’actives dans les réglages.', l6click: 'Ouvre tous les cubes qui ne sont pas des mines. Écarter montre l’intérieur du bloc, et Indice (H) explique le prochain coup. Dans les autres parties, les chiffres n’éclairent rien, sauf si tu l’actives dans les réglages.',

  rules: 'Règles', rulesClassic: 'Ouvre tous les cubes qui ne sont pas des mines. Marque les autres d’un drapeau.', rulesDefuse: 'Retire les mines au lieu de les marquer. Chaque mine désamorcée fait baisser les chiffres autour. Désamorce un cube sûr et tout saute.',
  style: 'Aide', normal: 'Normal', competitive: 'Compétition', normalAbout: 'Des indices, une mine qu’on peut annuler, et des chiffres qui s’effacent une fois finis.', competitiveAbout: 'Pas d’indices, rien ne s’annule, aucune aide sur les chiffres, et ils restent tous. Les meilleurs temps sont à part.', strictName: '{name}, compétition',
  size: 'Taille', width: 'Largeur', height: 'Hauteur', depth: 'Prof.', mines: 'Mines', shape: 'Forme', tiny: 'Trop petit pour être résolu. Agrandis-le.', cubesMines: '*{c}* cubes, {m|*1* mine|*#* mines}', bestIs: ', record *{time}*',

  flagsWhy: 'Un drapeau pour un bloc réussi, deux si c’est sans aide, trois si tu es aussi rapide. Tu en as *{n}* sur {of}.', nMines: '{n|# mine|# mines}', nMinesDefuse: '{n|# mine|# mines}, déminage', locked: '{id}. Verrouillée',
  zSmall: 'Les petites', zOdd: 'Formes étranges', zBig: 'Plus grandes', zDense: 'Plus denses', zLast: 'Les quatre dernières',
  m1: 'Quatre au cube', m2: 'Dalle', m3: 'Escalier', m4: 'Démineurs', m5: 'Cadre', m6: 'Boîte creuse', m7: 'Gizeh', m8: 'Carrefour', m9: 'Boule de démolition', m10: 'Embrasure',
  m11: 'Bille', m12: 'Tôle ondulée', m13: 'Fil rouge', m14: 'Sablier', m15: 'Amanite', m16: 'Diamant brut', m17: 'Coffre-fort', m18: 'Cheminée', m19: 'Beignet', m20: 'Ziggourat',
  m21: 'Premiers secours', m22: 'Petite planète', m23: 'Fil bleu', m24: 'Mille',

  noStats: 'Rien pour l’instant. Termine une partie et elle apparaîtra ici.', games: 'Parties', won: 'Gagnées', timePlayed: 'Temps de jeu', cubesOpened: 'Cubes ouverts',
  bestTime: 'Record', bestStreak: 'Série', none: 'aucun', nOf: '{n} sur {of}', fourWeeks: 'Grilles du jour, quatre dernières semaines', erase: 'Effacer les stats', eraseSure: 'Touche encore pour tout effacer',
  statsNote: 'La vitesse et l’efficacité comparent tes clics au minimum nécessaire sans drapeaux. Elles valent donc autant sur une grille facile que difficile. Ce sont celles de ta meilleure victoire.',

  theme: 'Thème', matchDevice: 'Automatique', night: 'Nuit', hazard: 'Danger', felt: 'Feutre', paper: 'Papier', desert: 'Désert', radar: 'Radar',
  cubes: 'Cubes', keys: 'Touches', crate: 'Caisse', steel: 'Acier', ice: 'Glace',
  uCrate: 'Gagne {n|une partie|# parties}', uPaper: 'Réussis {n|1 mission|# missions}', uSteel: 'Gagne une grille moyenne sans aide', uDesert: 'Réussis {n|1 grille|# grilles} du jour', uIce: 'Gagne {n|1 drapeau|# drapeaux} en mission', uRadar: 'Gagne une grille difficile sans aide', uSoFar: 'déjà {n}',
  controls: 'Commandes', swipe: 'Glisser à deux doigts ou molette', swipeAbout: 'Auto distingue un trackpad d’une souris', auto: 'Auto', turn: 'Tourner', zoom: 'Zoomer', reverse: 'Inverser le sens du glissement', turnSpeed: 'Vitesse de rotation',
  noGuess: 'Sans deviner', noGuessAbout: 'Seulement des grilles que la logique peut résoudre', zoomNumbers: 'Zoomer sur un chiffre cliqué', zoomTouch: 'Désactivé : toucher éclaire les voisins, un appui long zoome', zoomClick: 'Désactivé : un clic éclaire les voisins, Z zoome',
  plain: 'Chiffres d’une seule couleur', plainAbout: 'Les distinguer par la forme, pas la couleur', pace: 'Rythme', paceAbout: 'Montre ton avance sur ta meilleure victoire',
  numberHelp: 'Chiffres', numberHelpAbout: 'Pour les parties normales et les missions. Tout ceci est coupé en compétition, au défi du jour, en course et en duel.', tidy: 'Effacer les chiffres finis', tidyAbout: 'Quand tous les cubes autour sont ouverts ou marqués', highlight: 'Éclairer les voisins d’un chiffre', highlightAbout: 'Quand tu le pointes ou le touches. Pas de record tant que c’est activé', around: 'Ouvrir autour des chiffres finis', aroundAbout: 'Quand toutes ses mines sont marquées, le reste autour d’un chiffre s’ouvre : quand tu cliques dessus, ou tout seul au dernier drapeau. Un mauvais drapeau peut faire sauter une mine. Pas de record tant que c’est activé', off: 'Non', onClick: 'Au clic', onFlag: 'Au drapeau',
  soundMotion: 'Son et mouvement', volume: 'Volume', vibration: 'Vibration', effects: 'Effets', effectsAbout: 'Réduits : pas de secousses, pas de débris, pas d’attente', full: 'Complets', less: 'Réduits',
  language: 'Langue', data: 'Tes données', counts: 'Aider à améliorer le jeu', countsAbout: 'Ajoute des totaux anonymes, comme les parties commencées et terminées. Rien qui dise qui tu es.', privacy: 'Ce qui est conservé, et où',

  account: 'Garder ta progression', accountAbout: 'Connecte-toi avec une clé d’accès pour retrouver ta progression sur tous tes appareils. Ni e-mail ni mot de passe : ton téléphone ou ton ordinateur vérifie que c’est bien toi.',
  makeKey: 'Créer une clé d’accès', haveKey: 'J’en ai une', signedIn: 'Connecté. Ta progression est gardée avec ta clé d’accès.', syncedAt: 'Dernière synchro à {time}', signOut: 'Se déconnecter', deleteAccount: 'Supprimer mon compte', deleteSure: 'Touche encore pour supprimer',
  deleted: 'Ton compte est supprimé. Cet appareil garde sa propre progression.', keyFailed: 'Ça n’a pas marché. Rien n’a changé.', noKeys: 'Ce navigateur ne gère pas les clés d’accès.', signedInToast: 'Connecté.',

  dailyIntro: 'Un bloc par jour, le même pour tout le monde.', dailyRules: 'Règles de compétition. Ton premier essai compte pour le classement, si tu n’utilises aucun indice et n’annules rien. La pause n’arrête pas son chrono.',
  boardToday: 'Classement', yesterday: 'Hier', todayTab: 'Aujourd’hui', playAgain: 'Rejouer', nobody: 'Personne ne l’a encore réussi.', tally: '{n|1 joueur a|# joueurs ont} essayé, {m} ont réussi.',
  yourName: 'Nom dans le classement', nameHint: '16 caractères au plus', save: 'Enregistrer', namePlease: 'Place {n} sur {of} aujourd’hui. Ajoute un nom pour que les autres sachent qui battre.', ranked: 'Place {n} sur {of} aujourd’hui.', you: 'Toi', nameless: 'Sans nom',
  notFirst: 'Tu as déjà utilisé ton premier essai, celui-ci est juste pour toi.', notClean: 'Avec de l’aide, donc hors classement.', notCounted: 'Le classement n’a pas pu accepter cette partie.', notOnline: 'Tu étais hors ligne, donc cette partie n’est pas classée.', triedOut: 'C’était ton essai pour le classement. Tu peux quand même finir le bloc.', nameRefused: 'Choisis un autre nom.', seeBoard: 'Classement',
  offline: 'Il faut une connexion pour ça. Tout le reste marche sans.', busy: 'Un instant...', retry: 'Réessayer',

  challenged: 'On te lance un défi', challengedBy: '{name} a dégagé ce bloc en {time}.', challengedAnon: 'Quelqu’un a dégagé ce bloc en {time}.', challengeRules: 'Même bloc, mêmes mines, règles de compétition. Quand tu appuies sur Jouer, le premier cube s’ouvre et le chrono démarre.',
  notNow: 'Plus tard', toBeat: '{time} à battre', oldLink: 'Ce lien vient d’une ancienne version du jeu, sa grille n’existe plus.', badLink: 'Ce lien est abîmé.',
  youWinBy: 'Gagné de {time} s', theyWinBy: 'Battu de {time} s', tie: 'Exactement le même temps',

  raceIntro: 'Jusqu’à quatre joueurs dégagent le même bloc en même temps, avec les règles de compétition. Une mine coûte dix secondes.', raceMake: 'Créer une course', raceJoin: 'Rejoindre', raceCode: 'Code', raceName: 'Ton nom', raceInvite: 'Envoie ce lien à qui tu veux affronter.', raceCopy: 'Copier le lien',
  raceReady: 'Prêt', raceNotReady: 'Pas prêt', raceGo: 'Démarrer', raceNeed: 'Tout le monde doit être prêt.', raceAlone: 'Il faut au moins un autre joueur.', raceHost: 'L’hôte choisit le bloc et lance la course.', raceLeave: 'Quitter la course', raceGone: 'Cette course n’existe plus.', raceFull: 'Cette course est complète.', raceStarted: 'Cette course a déjà commencé.',
  raceLost: 'Connexion perdue. Nouvel essai...', raceStarts: 'Départ dans', racePenalty: 'Une mine. Dix secondes.', raceWon: 'Tu as gagné la course', racePlace: 'Place {n} sur {of}', raceAgain: 'Nouvelle course', raceOut: 'parti', raceWins: '{n|1 victoire|# victoires}', raceGuest: 'Joueur {n}',
  raceHosts: 'Hôte', raceWait: 'Attends, pas encore', raceUnderway: 'Les autres jouent encore.', raceJoinMe: 'Fais la course contre moi dans un bloc de mines :',
  raceBusy: 'Pas de nouvelle grille pendant une course.',

  howRules1: 'Certains cubes cachent des mines. Ouvre tous les autres.', howRules2: 'Un chiffre compte les mines qui le touchent, par les faces, les arêtes et les coins. Un cube a jusqu’à 26 voisins.', howRules3: 'Quand un chiffre a tous ses drapeaux, tout le reste autour est sûr.',
  howRules4: 'Quand il reste autour d’un chiffre autant de cubes fermés que de mines, ce sont toutes des mines.', howRules5: 'Les chiffres disparaissent quand ils n’ont plus rien à t’apprendre, sauf en compétition.', howRules6: 'En Déminage, tu retires les mines au lieu de les marquer, et les chiffres autour baissent.',
  playLesson: 'Faire la leçon', controlsFor: 'Commandes pour', trackpad: 'Trackpad', mouse: 'Souris', touch: 'Tactile',
  kDrag: 'Faire glisser', kZoomSlide: 'Zoomer et déplacer', kTwoFingers: 'Deux doigts', kTap: 'Toucher', kHoldFlag: 'Appui long, ou passer l’outil sur Drapeau', kSee: 'Voir ce que touche un chiffre', kTapIt: 'Le toucher', kZoomNumber: 'Zoomer sur un chiffre', kHoldIt: 'Appui long dessus',
  kSwipe: 'Glisser à deux doigts, ou faire glisser', kPinch: 'Pincer', kWheel: 'Molette', kSlide: 'Déplacer', kShiftDrag: 'Maj et faire glisser', kClickOr: 'Clic, ou', kTwoClickOr: 'Clic à deux doigts, ou', kRightOr: 'Clic droit, ou', kPoint: 'Le pointer', kBehind: 'Atteindre un cube caché', kCrack: 'Viser dans la fente', kRecentre: 'Recentrer', kTurnKeys: 'Tourner au clavier', kMove: 'Aller de cube en cube', kArrows: 'Flèches, avec Maj pour avancer et reculer', kSpace: 'Espace',

  paused: 'Pause', resume: 'Reprendre', startOver: 'Recommencer', quit: 'Retour au titre', close: 'Fermer',
  broke: 'Quelque chose a cassé. Tes stats sont intactes.', reload: 'Recharger', unsupported: 'Ce jeu dessine en 3D avec WebGL 2, que ce navigateur n’a pas ou qui est désactivé. Essaie une version récente de Chrome, Safari, Firefox ou Edge, avec l’accélération matérielle activée.',
  boardLabel: 'La grille. Flèches pour aller de cube en cube, Espace pour ouvrir, F pour marquer.',

  p1: '*Sur cet appareil.* Tes réglages, tes parties en cours et tes stats restent dans ce navigateur. Effacer les données du site les efface.',
  p2: '*Classement.* Jouer la grille du jour en ligne enregistre un nombre aléatoire pour ce navigateur, ton temps, tes coups et le nom que tu as tapé, s’il y en a un. Tout est supprimé après 60 jours.',
  p3: '*Courses.* Une course garde les noms et les coups de ses joueurs tant qu’elle est ouverte, et plus rien ensuite.',
  p4: '*Clé d’accès.* Si tu en crées une, le serveur garde sa moitié publique, une copie de tes stats et ton pseudo, s’il y en a un. Un cookie te garde connecté. Pas d’e-mail. Supprimer ton compte efface tout d’un coup, sauf les temps du classement, qui partent après leurs 60 jours.',
  p5: '*Totaux anonymes.* Des totaux par jour, comme le nombre de grilles moyennes commencées et gagnées, avec la langue et si l’écran est tactile. Ni identifiant, ni adresse, ni cookie, donc impossible de remonter à quelqu’un. L’interrupteur des réglages les désactive, tout comme l’option Ne pas me pister ou Global Privacy Control de ton navigateur.',
  p6: '*Liens de défi.* Tout est dans le lien lui-même. Le serveur ne le voit jamais.',
} satisfies Pack;
