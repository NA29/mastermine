import type { Pack } from '.';

export default {
  tagline: 'Buscaminas en 3D. Sin adivinar.',

  continue: 'Continuar', learn: 'Aprende a jugar', twoMinutes: 'Dos minutos', newGame: 'Nueva partida', daily: 'Diario', missions: 'Misiones',
  race: 'Carrera', raceSub: 'Con amigos', stats: 'Datos', settings: 'Ajustes', help: 'Cómo se juega', soundOn: 'Con sonido', soundOff: 'Sin sonido',
  mute: 'Silenciar', unmute: 'Activar sonido', inProgress: 'En curso, {time}', dayStreak: '{time}, día {n}', ofDone: 'de {n}', toClear: 'por hacer', play: 'Jugar',

  easy: 'Fácil', medium: 'Medio', hard: 'Difícil', custom: 'A medida', customSize: '4 a 12', classic: 'Clásico', defuseMode: 'Desactivar',
  block: 'Bloque', shell: 'Hueco', sphere: 'Esfera', diamond: 'Rombo', pyramid: 'Pirámide', ring: 'Anillo', cross: 'Cruz', wave: 'Ola',
  hourglass: 'Reloj', stairs: 'Escalera', mushroom: 'Seta', arch: 'Arco',
  boardName: '{shape}, {lev}', boardDefuse: '{shape}, {lev}, desactivar', firstLesson: 'Primera lección', challengeRun: 'Reto',

  menu: 'Menú', newBoard: 'Otro tablero', minesLeft: '{n|Queda # mina|Quedan # minas}', time: 'Tiempo {time}', tapAction: 'Acción al tocar',
  open: 'Abrir', flag: 'Bandera', defuse: 'Desactivar', spread: 'Separar', spreadTip: 'Separar los cubos (X)', hint: 'Pista', hintTip: 'Mostrar la próxima jugada (H)',
  toSwitch: '{tool} (T para cambiar)', dismissHint: 'Cerrar la pista', wholeBlock: 'Mostrar todo el bloque', stepOf: '{n} de {of}',
  ahead: '{n} s por delante de tu récord', behind: '{n} s por detrás de tu récord', level: 'igual que tu récord',

  lessonDone: 'Lección terminada', allClear: 'Todo despejado', hitMine: 'Has dado con una mina', notMine: 'Esa no era una mina',
  newBest: 'Nuevo récord', withHelp: 'Con ayuda, así que no hay récord', best: 'Récord {time}', cleared: '{n} % despejado',
  secondFlag: 'Hazlo sin ayuda para la segunda bandera', thirdFlag: 'Menos de {time} para la tercera bandera', flagsOf: '{n} de 3 banderas',
  takeBack: 'Deshacer', showMines: 'Ver las minas', couldI: '¿Podía saberlo?', changeBlock: 'Cambiar bloque', share: 'Compartir', tryAgain: 'Otra vez', repeatLesson: 'Repetir lección',
  next: 'Siguiente: {name}', challenge: 'Retar a un amigo', sendBack: 'Devolver el reto',
  fewest: 'Mínimo sin banderas', fewestTip: 'El mínimo de clics que despeja este bloque sin banderas. Abrir alrededor de números marcados puede mejorarlo. Los jugadores lo llaman 3BV.', moves: 'Jugadas', thrift: 'Eficiencia', speed: 'Velocidad', perSecond: '{n}/s',
  unlocked: 'Nuevo en Ajustes: {name}', wear: 'Usar',

  shareDaily: 'Determine, diario {day}', shareBoard: '{shape} {dims}, {n|# mina|# minas}', shareWon: 'Despejado en {time}', shareHelp: 'Despejado en {time} con ayuda',
  shareLost: 'Explotó al {n} %', shareDays: '{n} días seguidos', copied: 'Copiado.', noCopy: 'No se pudo copiar.',
  shareChallenge: 'Despejé este bloque en {time}. Las mismas minas, te toca:',

  whyMine: 'Sí. Ese cubo tenía que ser una mina.', whySafe: 'Sí. Ese cubo tenía que ser seguro.',
  whyOtherSafe: 'Ese no, pero {n|otro cubo era seguro|otros # eran seguros} sin duda.', whyOtherMine: 'Ese no, pero {n|otro cubo era una mina|otros # eran minas} sin duda.',
  whyNone: 'No. No se podía demostrar que ningún cubo fuera seguro, había que adivinar.',
  whyLater: 'Hacía falta más de un paso. El primero: {why}', whyFlagged: 'Sí. Abriste alrededor de un número que tenía una bandera en un cubo seguro.',

  hEmpty: 'Un hueco vacío no toca ninguna mina.', hOnly: '{n|Solo un cubo cerrado toca este 1|Solo # cubos cerrados tocan este #}.',
  hHas: '{n|El 1 ya tiene su mina|El # ya tiene sus # minas}.',
  hMoreSame: 'Un {a} necesita {k|1 mina|# minas} más que el otro {a}, y solo {k|1 cubo toca|# cubos tocan} el primero y no el segundo.',
  hMore: 'El {a} necesita {k|1 mina|# minas} más que el {b}, y solo {k|1 cubo toca|# cubos tocan} el {a} pero no el {b}.',
  hSameSame: 'Todos los cubos cerrados junto a un {a} también tocan el otro {a}, así que {m|la misma mina cuenta|las mismas minas cuentan} para los dos.',
  hSame: 'Todos los cubos cerrados junto al {a} también tocan el {b}, así que {m|la misma mina cuenta|las mismas minas cuentan} para los dos.',
  hCases: '{n|Todas las formas de cumplir este número coinciden|Todas las formas de cumplir estos # números coinciden}.', hCount: 'Fíjate en cuántas minas quedan.',
  hWrong: '{n|Esta bandera está|Estas banderas están} en un cubo seguro.', hSafe: '{n|Este cubo se puede|Estos # cubos se pueden} abrir sin riesgo.',
  hFlag: '{n|Este cubo es una mina. Márcalo|Estos # cubos son minas. Márcalos}.', hDefuse: '{n|Este cubo es una mina. Desactívala|Estos # cubos son minas. Desactívalas}.',
  hNone: 'Desde aquí no se puede demostrar nada. Toca adivinar.',

  sayFlagged: 'Tiene bandera. Quítala para abrirlo.', sayOpenFirst: 'Abre primero un cubo.', sayTapNumber: 'Toca el número resaltado.', sayClickNumber: 'Haz clic en el número resaltado.',
  sayGlowing: 'Empieza por el cubo que brilla.', sayTurn: 'Gira primero el bloque.', sayFinding: 'Buscando un tablero que puedas resolver...',
  sayTookOut: '{n|1 mina menos|# minas menos}, para que nunca tengas que adivinar.', sayAnySafe: 'Puedes empezar por cualquier cubo.', sayBroken: 'No se pudo recuperar esa partida.',
  replaced: 'Reemplazado: {name}, en {time}.', undo: 'Deshacer', noGraphics: 'Los gráficos se han interrumpido. Un momento.',
  spokenAt: 'Columna {x}, fila {y}, capa {z}', spFlagged: 'con bandera', spClosed: 'cerrado', spEmpty: 'vacío', spTouches: '{v}, toca {n|1 cubo cerrado|# cubos cerrados}', spDone: '{v}, completo', spReady: ', listo para abrir',

  l1: 'Mira alrededor', l1touch: 'Arrastra para girar el bloque. Pellizca para acercarte.', l1pad: 'Desliza dos dedos para girar el bloque, o haz clic y arrastra. Pellizca para acercarte.', l1mouse: 'Arrastra para girar el bloque. Usa la rueda para acercarte.',
  l2: 'Abre un cubo', l2touch: 'Toca el cubo que brilla. El primero siempre es seguro.', l2click: 'Haz clic en el cubo que brilla. El primero siempre es seguro.',
  l3: 'Lee un número', l3touch: 'Un número cuenta las minas que lo tocan, también por las esquinas. Toca el resaltado para iluminar los cubos que toca.', l3click: 'Un número cuenta las minas que lo tocan, también por las esquinas. Haz clic en el resaltado para iluminar los cubos que toca.',
  l4: 'Marca la mina', l4touch: 'Quedan tantos cubos cerrados como dice el número, así que este tiene que ser una mina. Mantenlo pulsado para marcarlo.', l4pad: 'Quedan tantos cubos cerrados como dice el número, así que este tiene que ser una mina. Haz clic con dos dedos, o apunta y pulsa F, para marcarlo.', l4mouse: 'Quedan tantos cubos cerrados como dice el número, así que este tiene que ser una mina. Haz clic derecho, o apunta y pulsa F, para marcarlo.',
  l5: 'Abre el resto', l5touch: 'El número resaltado ya tiene su bandera, así que lo demás a su alrededor es seguro. Toca los cubos iluminados para abrirlos.', l5click: 'El número resaltado ya tiene su bandera, así que lo demás a su alrededor es seguro. Haz clic en los cubos iluminados para abrirlos.',
  l6: 'Termina el bloque', l6touch: 'Abre todos los cubos que no son minas. Separar deja ver el centro, y Pista explica la próxima jugada. En las demás partidas los números no iluminan nada, salvo que lo actives en Ajustes.', l6click: 'Abre todos los cubos que no son minas. Separar deja ver el centro, y Pista (H) explica la próxima jugada. En las demás partidas los números no iluminan nada, salvo que lo actives en Ajustes.',

  rules: 'Reglas', rulesClassic: 'Abre todos los cubos que no son minas. Pon banderas en los que sí.', rulesDefuse: 'Quita las minas en vez de marcarlas. Cada una que desactivas baja los números de alrededor. Si desactivas un cubo seguro, explota.',
  style: 'Ayuda', normal: 'Normal', competitive: 'Competición', normalAbout: 'Pistas, deshacer una mina y números que desaparecen al terminarlos.', competitiveAbout: 'Sin pistas, sin deshacer, sin ayuda con los números, y todos se quedan. Los mejores tiempos van aparte.', strictName: '{name}, competición',
  size: 'Tamaño', width: 'Ancho', height: 'Alto', depth: 'Fondo', mines: 'Minas', shape: 'Forma', tiny: 'Demasiado pequeño para resolverlo. Hazlo más grande.', cubesMines: '*{c}* cubos, {m|*1* mina|*#* minas}', bestIs: ', récord *{time}*',

  flagsWhy: 'Una bandera por despejar un bloque, dos si fue sin ayuda, tres si además fuiste rápido. Tienes *{n}* de {of}.', nMines: '{n|# mina|# minas}', nMinesDefuse: '{n|# mina|# minas}, desactivar', locked: '{id}. Bloqueada',
  zSmall: 'Pequeñas', zOdd: 'Formas raras', zBig: 'Más grandes', zDense: 'Más densas', zLast: 'Las cuatro últimas',
  m1: 'Cuatro al cubo', m2: 'Losa', m3: 'Escalera', m4: 'Artificieros', m5: 'Marco', m6: 'Caja hueca', m7: 'Guiza', m8: 'Cruce', m9: 'Bola de demolición', m10: 'Portal',
  m11: 'Canica', m12: 'Chapa ondulada', m13: 'Cable rojo', m14: 'Reloj de arena', m15: 'Seta venenosa', m16: 'Diamante en bruto', m17: 'Caja fuerte', m18: 'Chimenea', m19: 'Rosquilla', m20: 'Zigurat',
  m21: 'Primeros auxilios', m22: 'Planeta pequeño', m23: 'Cable azul', m24: 'Mil',

  noStats: 'Nada todavía. Termina una partida y aparecerá aquí.', games: 'Partidas', won: 'Ganadas', timePlayed: 'Tiempo jugado', cubesOpened: 'Cubos abiertos',
  bestTime: 'Récord', bestStreak: 'Racha', none: 'ninguno', nOf: '{n} de {of}', fourWeeks: 'Diario, últimas cuatro semanas', erase: 'Borrar los datos', eraseSure: 'Toca otra vez para borrarlo todo',
  statsNote: 'La velocidad y la eficiencia comparan tus clics con el mínimo necesario sin banderas, así que son justas entre tableros fáciles y difíciles. Son las de tu mejor victoria.',

  theme: 'Tema', matchDevice: 'Automático', night: 'Noche', hazard: 'Peligro', felt: 'Fieltro', paper: 'Papel', desert: 'Desierto', radar: 'Radar',
  cubes: 'Cubos', keys: 'Teclas', crate: 'Caja', steel: 'Acero', ice: 'Hielo',
  uCrate: 'Gana {n|una partida|# partidas}', uPaper: 'Completa {n|1 misión|# misiones}', uSteel: 'Gana un tablero medio sin ayuda', uDesert: 'Completa {n|1 diario|# diarios}', uIce: 'Consigue {n|1 bandera|# banderas} en misiones', uRadar: 'Gana un tablero difícil sin ayuda', uSoFar: 'llevas {n}',
  controls: 'Controles', swipe: 'Deslizar dos dedos o rueda', swipeAbout: 'Auto distingue un trackpad de un ratón', auto: 'Auto', turn: 'Girar', zoom: 'Zoom', reverse: 'Invertir la dirección al deslizar', turnSpeed: 'Velocidad de giro',
  noGuess: 'Sin adivinar', noGuessAbout: 'Solo tableros que la lógica puede resolver', zoomNumbers: 'Acercarse a un número al hacer clic', zoomTouch: 'Desactivado: tocar ilumina lo que toca, mantener acerca', zoomClick: 'Desactivado: un clic ilumina lo que toca, Z acerca',
  plain: 'Números de un solo color', plainAbout: 'Distínguelos por la forma, no por el color', pace: 'Ritmo', paceAbout: 'Muestra tu ventaja sobre tu mejor victoria',
  numberHelp: 'Números', numberHelpAbout: 'Para partidas normales y misiones. En competición, diario, carreras y retos todo esto está desactivado.', tidy: 'Quitar los números terminados', tidyAbout: 'Cuando todos los cubos a su alrededor están abiertos o marcados', highlight: 'Iluminar lo que toca un número', highlightAbout: 'Al señalarlo o tocarlo. Sin récords mientras esté activado', around: 'Abrir alrededor de números terminados', aroundAbout: 'Con todas sus minas marcadas, se abre lo demás alrededor de un número: al hacer clic en él, o solo con la última bandera. Una bandera mal puesta puede hacer estallar una mina. Sin récords mientras esté activado', off: 'No', onClick: 'Al clic', onFlag: 'Al marcar',
  soundMotion: 'Sonido y movimiento', volume: 'Volumen', vibration: 'Vibración', effects: 'Efectos', effectsAbout: 'Menos: sin sacudidas, sin trozos volando, sin esperas', full: 'Todos', less: 'Menos',
  language: 'Idioma', data: 'Tus datos', counts: 'Ayudar a mejorar el juego', countsAbout: 'Suma totales anónimos, como partidas empezadas y terminadas. Nada que diga quién eres.', privacy: 'Qué se guarda y dónde',

  account: 'Guarda tu progreso', accountAbout: 'Entra con una llave de acceso para ver el mismo progreso en todos tus dispositivos. Sin correo ni contraseña: tu teléfono u ordenador comprueba que eres tú.',
  makeKey: 'Crear llave de acceso', haveKey: 'Ya tengo una', signedIn: 'Sesión iniciada. Tu progreso se guarda con tu llave de acceso.', syncedAt: 'Última sincronización: {time}', signOut: 'Cerrar sesión', deleteAccount: 'Eliminar mi cuenta', deleteSure: 'Toca otra vez para eliminarla',
  deleted: 'Tu cuenta ya no existe. Este dispositivo conserva su propio progreso.', keyFailed: 'No ha funcionado. No se ha cambiado nada.', noKeys: 'Este navegador no admite llaves de acceso.', signedInToast: 'Sesión iniciada.',

  dailyIntro: 'Un bloque al día, el mismo para todos.', dailyRules: 'Reglas de competición. Tu primer intento cuenta para la clasificación si no usas pistas ni deshaces nada. La pausa no detiene su reloj.',
  boardToday: 'Clasificación', yesterday: 'Ayer', todayTab: 'Hoy', playAgain: 'Jugar otra vez', nobody: 'Nadie lo ha despejado todavía.', tally: '{n|1 persona lo ha|# personas lo han} intentado, lo despejaron {m}.',
  yourName: 'Nombre en la clasificación', nameHint: 'Hasta 16 caracteres', save: 'Guardar', namePlease: 'Puesto {n} de {of} hoy. Añade un nombre para que sepan a quién ganar.', ranked: 'Puesto {n} de {of} hoy.', you: 'Tú', nameless: 'Sin nombre',
  notFirst: 'Ya usaste tu primer intento, así que este es solo para ti.', notClean: 'Con ayuda, así que no entra en la clasificación.', notCounted: 'La clasificación no pudo aceptar esta partida.', notOnline: 'No tenías conexión, así que esta no entra en la clasificación.', triedOut: 'Ese era tu intento para la clasificación. Aún puedes terminar el bloque.', nameRefused: 'Elige otro nombre.', seeBoard: 'Clasificación',
  offline: 'Esto necesita conexión. Todo lo demás funciona sin ella.', busy: 'Un momento...', retry: 'Reintentar',

  challenged: 'Te han retado', challengedBy: '{name} despejó este bloque en {time}.', challengedAnon: 'Alguien despejó este bloque en {time}.', challengeRules: 'El mismo bloque, las mismas minas, reglas de competición. Al pulsar Jugar se abre el primer cubo y empieza a contar el tiempo.',
  notNow: 'Ahora no', toBeat: '{time} por batir', oldLink: 'Ese enlace es de una versión anterior del juego y su tablero ya no existe.', badLink: 'Ese enlace está dañado.',
  youWinBy: 'Ganaste por {time} s', theyWinBy: 'Perdiste por {time} s', tie: 'Exactamente el mismo tiempo',

  raceIntro: 'Hasta cuatro personas despejan el mismo bloque a la vez, con reglas de competición. Una mina cuesta diez segundos.', raceMake: 'Crear una carrera', raceJoin: 'Unirse', raceCode: 'Código', raceName: 'Tu nombre', raceInvite: 'Envía este enlace a quien quieras retar.', raceCopy: 'Copiar enlace',
  raceReady: 'Listo', raceNotReady: 'Aún no', raceGo: 'Empezar', raceNeed: 'Todos tienen que estar listos.', raceAlone: 'Hace falta al menos otra persona.', raceHost: 'El anfitrión elige el bloque y empieza la carrera.', raceLeave: 'Salir de la carrera', raceGone: 'Esa carrera ya no existe.', raceFull: 'Esa carrera está completa.', raceStarted: 'Esa carrera ya ha empezado.',
  raceLost: 'Conexión perdida. Reintentando...', raceStarts: 'Empieza en', racePenalty: 'Una mina. Diez segundos.', raceWon: 'Has ganado la carrera', racePlace: 'Puesto {n} de {of}', raceAgain: 'Otra carrera', raceOut: 'se fue', raceWins: '{n|1 victoria|# victorias}', raceGuest: 'Jugador {n}',
  raceHosts: 'Anfitrión', raceWait: 'Espera, aún no', raceUnderway: 'Los demás siguen jugando.', raceJoinMe: 'Compite conmigo en un bloque de minas:',
  raceBusy: 'No hay tablero nuevo durante una carrera.',

  howRules1: 'Algunos cubos esconden minas. Abre todos los demás.', howRules2: 'Un número cuenta las minas que lo tocan, por caras, aristas y esquinas. Un cubo tiene hasta 26 vecinos.', howRules3: 'Cuando un número tiene todas sus banderas, lo demás a su alrededor es seguro.',
  howRules4: 'Cuando a un número le quedan tantos cubos cerrados como minas, todos son minas.', howRules5: 'Los números desaparecen cuando ya no tienen nada que decirte, salvo en competición.', howRules6: 'En Desactivar quitas las minas en vez de marcarlas, y los números de alrededor bajan.',
  playLesson: 'Hacer la lección', controlsFor: 'Controles para', trackpad: 'Trackpad', mouse: 'Ratón', touch: 'Táctil',
  kDrag: 'Arrastrar', kZoomSlide: 'Zoom y mover', kTwoFingers: 'Dos dedos', kTap: 'Tocar', kHoldFlag: 'Mantener pulsado, o cambiar la herramienta a Bandera', kSee: 'Ver qué toca un número', kTapIt: 'Tocarlo', kZoomNumber: 'Acercarse a un número', kHoldIt: 'Mantenerlo pulsado',
  kSwipe: 'Deslizar dos dedos, o arrastrar', kPinch: 'Pellizcar', kWheel: 'Rueda', kSlide: 'Mover', kShiftDrag: 'Mayús y arrastrar', kClickOr: 'Clic, o', kTwoClickOr: 'Clic con dos dedos, o', kRightOr: 'Clic derecho, o', kPoint: 'Apuntarlo', kBehind: 'Llegar a un cubo tapado', kCrack: 'Apunta por la rendija', kRecentre: 'Centrar', kTurnKeys: 'Girar con teclas', kMove: 'Moverse entre cubos', kArrows: 'Flechas, con Mayús para acercar y alejar', kSpace: 'Espacio',

  paused: 'Pausa', resume: 'Seguir', startOver: 'Empezar de nuevo', quit: 'Volver al inicio', close: 'Cerrar',
  broke: 'Algo se ha roto. Tus datos están a salvo.', reload: 'Recargar', unsupported: 'Este juego dibuja en 3D con WebGL 2, y este navegador no lo tiene o lo tiene desactivado. Prueba una versión actual de Chrome, Safari, Firefox o Edge con la aceleración por hardware activada.',
  boardLabel: 'El tablero. Flechas para moverte entre cubos, Espacio para abrir, F para marcar.',

  p1: '*En este dispositivo.* Tus ajustes, partidas sin terminar y datos se quedan en este navegador. Si borras los datos del sitio, se borran.',
  p2: '*Clasificación.* Jugar el diario con conexión guarda un número aleatorio para este navegador, tu tiempo, tus jugadas y el nombre que escribas, si pones uno. Se borran a los 60 días.',
  p3: '*Carreras.* Una carrera guarda los nombres y las jugadas de sus participantes mientras está abierta, y nada después.',
  p4: '*Llave de acceso.* Si creas una, el servidor guarda su mitad pública, una copia de tus datos de juego y tu apodo, si tienes. Una cookie mantiene la sesión. Sin correo. Eliminar tu cuenta lo borra todo a la vez, salvo los tiempos de la clasificación, que se van a los 60 días.',
  p5: '*Totales anónimos.* Totales por día, como cuántos tableros medios se empezaron y cuántos se ganaron, con el idioma y si la pantalla era táctil. Sin identificador, dirección ni cookie, así que no se pueden relacionar con nadie. Se apagan en Ajustes, y también con No rastrear o Global Privacy Control de tu navegador.',
  p6: '*Enlaces de reto.* Todo va en el propio enlace. El servidor nunca lo ve.',
} satisfies Pack;
