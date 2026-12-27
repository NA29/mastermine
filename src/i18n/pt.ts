import type { Pack } from '.';

export default {
  tagline: 'Campo minado em 3D. Sem chutar.',

  continue: 'Continuar', learn: 'Aprenda a jogar', twoMinutes: 'Dois minutos', newGame: 'Novo jogo', daily: 'Diário', missions: 'Missões',
  race: 'Corrida', raceSub: 'Com amigos', stats: 'Dados', settings: 'Ajustes', help: 'Como jogar', soundOn: 'Com som', soundOff: 'Sem som',
  mute: 'Tirar o som', unmute: 'Ligar o som', inProgress: 'Em jogo, {time}', dayStreak: '{time}, dia {n}', ofDone: 'de {n}', toClear: 'a fazer', play: 'Jogar',

  easy: 'Fácil', medium: 'Médio', hard: 'Difícil', custom: 'Sob medida', customSize: '4 a 12', classic: 'Clássico', defuseMode: 'Desarmar',
  block: 'Bloco', shell: 'Oco', sphere: 'Esfera', diamond: 'Losango', pyramid: 'Pirâmide', ring: 'Anel', cross: 'Cruz', wave: 'Onda',
  hourglass: 'Ampulheta', stairs: 'Escada', mushroom: 'Cogumelo', arch: 'Arco',
  boardName: '{shape}, {lev}', boardDefuse: '{shape}, {lev}, desarmar', firstLesson: 'Primeira lição', challengeRun: 'Desafio',

  menu: 'Menu', newBoard: 'Novo campo', minesLeft: '{n|Falta # mina|Faltam # minas}', time: 'Tempo {time}', tapAction: 'Ação ao tocar',
  open: 'Abrir', flag: 'Bandeira', defuse: 'Desarmar', spread: 'Separar', spreadTip: 'Separar os cubos (X)', hint: 'Dica', hintTip: 'Mostrar a próxima jogada (H)',
  toSwitch: '{tool} (T para trocar)', dismissHint: 'Fechar a dica', wholeBlock: 'Mostrar o bloco todo', stepOf: '{n} de {of}',
  ahead: '{n} s à frente do seu recorde', behind: '{n} s atrás do seu recorde', level: 'igual ao seu recorde',

  lessonDone: 'Lição concluída', allClear: 'Tudo limpo', hitMine: 'Você acertou uma mina', notMine: 'Essa não era uma mina',
  newBest: 'Novo recorde', withHelp: 'Com ajuda, então sem recorde', best: 'Recorde {time}', cleared: '{n}% limpo',
  secondFlag: 'Limpe sem ajuda para a segunda bandeira', thirdFlag: 'Menos de {time} para a terceira bandeira', flagsOf: '{n} de 3 bandeiras',
  takeBack: 'Desfazer', showMines: 'Ver as minas', couldI: 'Dava para saber?', changeBlock: 'Trocar bloco', share: 'Compartilhar', tryAgain: 'De novo', repeatLesson: 'Repetir lição',
  next: 'Próxima: {name}', challenge: 'Desafiar um amigo', sendBack: 'Devolver o desafio',
  fewest: 'Mínimo sem bandeiras', fewestTip: 'O menor número de cliques que limpa este bloco sem bandeiras. Abrir em volta de números marcados pode superar isso. Os jogadores chamam de 3BV.', moves: 'Jogadas', thrift: 'Eficiência', speed: 'Velocidade', perSecond: '{n}/s',
  unlocked: 'Novo em Ajustes: {name}', wear: 'Usar',

  shareDaily: 'Determine, diário {day}', shareBoard: '{shape} {dims}, {n|# mina|# minas}', shareWon: 'Limpo em {time}', shareHelp: 'Limpo em {time} com ajuda',
  shareLost: 'Explodiu em {n}%', shareDays: '{n} dias seguidos', copied: 'Copiado.', noCopy: 'Não deu para copiar.',
  shareChallenge: 'Limpei este bloco em {time}. As mesmas minas, sua vez:',

  whyMine: 'Sim. Aquele cubo tinha que ser uma mina.', whySafe: 'Sim. Aquele cubo tinha que ser seguro.',
  whyOtherSafe: 'Aquele não, mas {n|outro cubo era seguro|outros # eram seguros} com certeza.', whyOtherMine: 'Aquele não, mas {n|outro cubo era uma mina|outros # eram minas} com certeza.',
  whyNone: 'Não. Não dava para provar que algum cubo era seguro, era preciso chutar.',
  whyLater: 'Era preciso mais de um passo. O primeiro: {why}', whyFlagged: 'Sim. Você abriu em volta de um número que tinha uma bandeira em um cubo seguro.',

  hEmpty: 'Um espaço vazio não toca nenhuma mina.', hOnly: '{n|Só um cubo fechado toca este 1|Só # cubos fechados tocam este #}.',
  hHas: '{n|O 1 já tem sua mina|O # já tem suas # minas}.',
  hMoreSame: 'Um {a} precisa de {k|1 mina|# minas} a mais que o outro {a}, e só {k|1 cubo toca|# cubos tocam} o primeiro e não o segundo.',
  hMore: 'O {a} precisa de {k|1 mina|# minas} a mais que o {b}, e só {k|1 cubo toca|# cubos tocam} o {a} mas não o {b}.',
  hSameSame: 'Todo cubo fechado em volta de um {a} também toca o outro {a}, então {m|a mesma mina conta|as mesmas minas contam} para os dois.',
  hSame: 'Todo cubo fechado em volta do {a} também toca o {b}, então {m|a mesma mina conta|as mesmas minas contam} para os dois.',
  hCases: '{n|Todas as formas de cumprir este número concordam|Todas as formas de cumprir estes # números concordam}.', hCount: 'Veja quantas minas faltam.',
  hWrong: '{n|Esta bandeira está|Estas bandeiras estão} em um cubo seguro.', hSafe: '{n|Este cubo pode ser aberto|Estes # cubos podem ser abertos} sem risco.',
  hFlag: '{n|Este cubo é uma mina. Marque-o|Estes # cubos são minas. Marque-os}.', hDefuse: '{n|Este cubo é uma mina. Desarme-a|Estes # cubos são minas. Desarme-as}.',
  hNone: 'Daqui não dá para provar nada. É preciso chutar.',

  sayFlagged: 'Tem bandeira. Tire-a para abrir.', sayOpenFirst: 'Abra um cubo primeiro.', sayTapNumber: 'Toque no número destacado.', sayClickNumber: 'Clique no número destacado.',
  sayGlowing: 'Comece pelo cubo que brilha.', sayTurn: 'Gire o bloco primeiro.', sayFinding: 'Procurando um campo que você possa resolver...',
  sayTookOut: '{n|1 mina a menos|# minas a menos}, para você nunca precisar chutar.', sayAnySafe: 'Você pode começar por qualquer cubo.', sayBroken: 'Não foi possível recuperar esse jogo.',
  replaced: 'Substituído: {name}, em {time}.', undo: 'Desfazer', noGraphics: 'Os gráficos foram interrompidos. Um momento.',
  spokenAt: 'Coluna {x}, linha {y}, camada {z}', spFlagged: 'com bandeira', spClosed: 'fechado', spEmpty: 'vazio', spTouches: '{v}, toca {n|1 cubo fechado|# cubos fechados}', spDone: '{v}, completo', spReady: ', pronto para abrir',

  l1: 'Olhe em volta', l1touch: 'Arraste para girar o bloco. Use dois dedos para o zoom.', l1pad: 'Deslize dois dedos para girar o bloco, ou clique e arraste. Afaste os dedos para o zoom.', l1mouse: 'Arraste para girar o bloco. Use a roda para o zoom.',
  l2: 'Abra um cubo', l2touch: 'Toque no cubo que brilha. O primeiro é sempre seguro.', l2click: 'Clique no cubo que brilha. O primeiro é sempre seguro.',
  l3: 'Leia um número', l3touch: 'Um número conta as minas que o tocam, inclusive pelos cantos. Toque no destacado para acender os cubos que ele toca.', l3click: 'Um número conta as minas que o tocam, inclusive pelos cantos. Clique no destacado para acender os cubos que ele toca.',
  l4: 'Marque a mina', l4touch: 'Restam tantos cubos fechados quanto diz o número, então este tem que ser uma mina. Segure o dedo nele para marcar.', l4pad: 'Restam tantos cubos fechados quanto diz o número, então este tem que ser uma mina. Clique com dois dedos, ou aponte e aperte F, para marcar.', l4mouse: 'Restam tantos cubos fechados quanto diz o número, então este tem que ser uma mina. Clique com o botão direito, ou aponte e aperte F, para marcar.',
  l5: 'Abra o resto', l5touch: 'O número destacado já tem sua bandeira, então o resto em volta é seguro. Toque nos cubos acesos para abri-los.', l5click: 'O número destacado já tem sua bandeira, então o resto em volta é seguro. Clique nos cubos acesos para abri-los.',
  l6: 'Termine o bloco', l6touch: 'Abra todos os cubos que não são minas. Separar mostra o meio, e Dica explica a próxima jogada. Nos outros jogos os números não acendem nada, a menos que você ative isso em Ajustes.', l6click: 'Abra todos os cubos que não são minas. Separar mostra o meio, e Dica (H) explica a próxima jogada. Nos outros jogos os números não acendem nada, a menos que você ative isso em Ajustes.',

  rules: 'Regras', rulesClassic: 'Abra todos os cubos que não são minas. Ponha bandeiras nos que são.', rulesDefuse: 'Tire as minas em vez de marcá-las. Cada uma que você desarma baixa os números em volta. Se desarmar um cubo seguro, ele explode.',
  style: 'Ajuda', normal: 'Normal', competitive: 'Competição', normalAbout: 'Dicas, desfazer uma mina e números que somem quando terminados.', competitiveAbout: 'Sem dicas, sem desfazer, sem ajuda com os números, e todos ficam. Os melhores tempos são separados.', strictName: '{name}, competição',
  size: 'Tamanho', width: 'Largura', height: 'Altura', depth: 'Fundo', mines: 'Minas', shape: 'Forma', tiny: 'Pequeno demais para resolver. Aumente.', cubesMines: '*{c}* cubos, {m|*1* mina|*#* minas}', bestIs: ', recorde *{time}*',

  flagsWhy: 'Uma bandeira por limpar um bloco, duas se foi sem ajuda, três se também foi rápido. Você tem *{n}* de {of}.', nMines: '{n|# mina|# minas}', nMinesDefuse: '{n|# mina|# minas}, desarmar', locked: '{id}. Bloqueada',
  zSmall: 'Pequenas', zOdd: 'Formas estranhas', zBig: 'Maiores', zDense: 'Mais densas', zLast: 'As quatro últimas',
  m1: 'Quatro ao cubo', m2: 'Laje', m3: 'Escadaria', m4: 'Esquadrão', m5: 'Moldura', m6: 'Caixa oca', m7: 'Gizé', m8: 'Cruzamento', m9: 'Bola de demolição', m10: 'Portal',
  m11: 'Bola de gude', m12: 'Telha ondulada', m13: 'Fio vermelho', m14: 'Ampulheta', m15: 'Cogumelo', m16: 'Diamante bruto', m17: 'Cofre', m18: 'Chaminé', m19: 'Rosquinha', m20: 'Zigurate',
  m21: 'Primeiros socorros', m22: 'Planetinha', m23: 'Fio azul', m24: 'Mil',

  noStats: 'Nada ainda. Termine um jogo e ele aparece aqui.', games: 'Jogos', won: 'Vitórias', timePlayed: 'Tempo de jogo', cubesOpened: 'Cubos abertos',
  bestTime: 'Recorde', bestStreak: 'Sequência', none: 'nenhum', nOf: '{n} de {of}', fourWeeks: 'Diário, últimas quatro semanas', erase: 'Apagar os dados', eraseSure: 'Toque de novo para apagar tudo',
  statsNote: 'Velocidade e eficiência comparam seus cliques com o mínimo necessário sem bandeiras, então valem igual em campos fáceis e difíceis. São as da sua melhor vitória.',

  theme: 'Tema', matchDevice: 'Automático', night: 'Noite', hazard: 'Perigo', felt: 'Feltro', paper: 'Papel', desert: 'Deserto', radar: 'Radar',
  cubes: 'Cubos', keys: 'Teclas', crate: 'Caixote', steel: 'Aço', ice: 'Gelo',
  uCrate: 'Vença {n|um jogo|# jogos}', uPaper: 'Conclua {n|1 missão|# missões}', uSteel: 'Vença um campo médio sem ajuda', uDesert: 'Conclua {n|1 diário|# diários}', uIce: 'Ganhe {n|1 bandeira|# bandeiras} em missões', uRadar: 'Vença um campo difícil sem ajuda', uSoFar: 'já são {n}',
  controls: 'Controles', swipe: 'Deslizar dois dedos ou roda', swipeAbout: 'Auto distingue um trackpad de um mouse', auto: 'Auto', turn: 'Girar', zoom: 'Zoom', reverse: 'Inverter a direção ao deslizar', turnSpeed: 'Velocidade do giro',
  noGuess: 'Sem chutar', noGuessAbout: 'Só campos que a lógica resolve', zoomNumbers: 'Aproximar ao clicar em um número', zoomTouch: 'Desligado: tocar acende o que ele toca, segurar aproxima', zoomClick: 'Desligado: um clique acende o que ele toca, Z aproxima',
  plain: 'Números de uma só cor', plainAbout: 'Diferencie pela forma, não pela cor', pace: 'Ritmo', paceAbout: 'Mostra sua vantagem sobre a melhor vitória',
  numberHelp: 'Números', numberHelpAbout: 'Para jogos normais e missões. Em competição, no diário, em corridas e desafios tudo isto fica desligado.', tidy: 'Números terminados somem', tidyAbout: 'Quando todos os cubos em volta estão abertos ou marcados', highlight: 'Acender o que um número toca', highlightAbout: 'Ao apontar ou tocar nele. Sem recordes enquanto estiver ligado', around: 'Abrir em volta de números terminados', aroundAbout: 'Com todas as minas marcadas, o resto em volta de um número se abre: ao clicar nele, ou sozinho com a última bandeira. Uma bandeira errada pode detonar uma mina. Sem recordes enquanto estiver ligado', off: 'Não', onClick: 'Ao clicar', onFlag: 'Ao marcar',
  soundMotion: 'Som e movimento', volume: 'Volume', vibration: 'Vibração', effects: 'Efeitos', effectsAbout: 'Menos: sem tremor, sem pedaços voando, sem espera', full: 'Todos', less: 'Menos',
  language: 'Idioma', data: 'Seus dados', counts: 'Ajudar a melhorar o jogo', countsAbout: 'Soma totais anônimos, como jogos começados e terminados. Nada que diga quem você é.', privacy: 'O que é guardado, e onde',

  account: 'Guarde seu progresso', accountAbout: 'Entre com uma chave de acesso para ver o mesmo progresso em todos os aparelhos. Sem e-mail e sem senha: seu celular ou computador confere que é você.',
  makeKey: 'Criar chave de acesso', haveKey: 'Já tenho uma', signedIn: 'Conectado. Seu progresso fica com sua chave de acesso.', syncedAt: 'Última sincronização às {time}', signOut: 'Sair', deleteAccount: 'Excluir minha conta', deleteSure: 'Toque de novo para excluir',
  deleted: 'Sua conta foi excluída. Este aparelho mantém o próprio progresso.', keyFailed: 'Não funcionou. Nada foi alterado.', noKeys: 'Este navegador não aceita chaves de acesso.', signedInToast: 'Conectado.',

  dailyIntro: 'Um bloco por dia, o mesmo para todos.', dailyRules: 'Regras de competição. Sua primeira tentativa vale para o ranking, se você não usar dicas nem desfizer nada. Pausar não para o relógio.',
  boardToday: 'Ranking', yesterday: 'Ontem', todayTab: 'Hoje', playAgain: 'Jogar de novo', nobody: 'Ninguém limpou ainda.', tally: '{n|1 pessoa tentou|# pessoas tentaram}, {m} conseguiram.',
  yourName: 'Nome no ranking', nameHint: 'Até 16 caracteres', save: 'Salvar', namePlease: 'Lugar {n} de {of} hoje. Ponha um nome para os outros saberem quem vencer.', ranked: 'Lugar {n} de {of} hoje.', you: 'Você', nameless: 'Sem nome',
  notFirst: 'Você já usou sua primeira tentativa, então esta é só para você.', notClean: 'Com ajuda, então fora do ranking.', notCounted: 'O ranking não pôde aceitar este jogo.', notOnline: 'Você estava sem conexão, então este jogo fica fora do ranking.', triedOut: 'Essa era sua tentativa para o ranking. Você ainda pode terminar o bloco.', nameRefused: 'Escolha outro nome.', seeBoard: 'Ranking',
  offline: 'Isto precisa de conexão. Todo o resto funciona sem ela.', busy: 'Um momento...', retry: 'Tentar de novo',

  challenged: 'Você foi desafiado', challengedBy: '{name} limpou este bloco em {time}.', challengedAnon: 'Alguém limpou este bloco em {time}.', challengeRules: 'O mesmo bloco, as mesmas minas, regras de competição. Ao apertar Jogar, o primeiro cubo se abre e o tempo começa.',
  notNow: 'Agora não', toBeat: '{time} para bater', oldLink: 'Esse link é de uma versão antiga do jogo, e o campo não existe mais.', badLink: 'Esse link está danificado.',
  youWinBy: 'Você venceu por {time} s', theyWinBy: 'Você perdeu por {time} s', tie: 'Exatamente o mesmo tempo',

  raceIntro: 'Até quatro pessoas limpam o mesmo bloco ao mesmo tempo, com regras de competição. Uma mina custa dez segundos.', raceMake: 'Criar uma corrida', raceJoin: 'Entrar', raceCode: 'Código', raceName: 'Seu nome', raceInvite: 'Mande este link para quem você quer enfrentar.', raceCopy: 'Copiar link',
  raceReady: 'Pronto', raceNotReady: 'Ainda não', raceGo: 'Começar', raceNeed: 'Todos precisam estar prontos.', raceAlone: 'Falta pelo menos mais uma pessoa.', raceHost: 'O anfitrião escolhe o bloco e começa a corrida.', raceLeave: 'Sair da corrida', raceGone: 'Essa corrida não existe mais.', raceFull: 'Essa corrida está cheia.', raceStarted: 'Essa corrida já começou.',
  raceLost: 'Conexão perdida. Tentando de novo...', raceStarts: 'Começa em', racePenalty: 'Uma mina. Dez segundos.', raceWon: 'Você venceu a corrida', racePlace: 'Lugar {n} de {of}', raceAgain: 'Outra corrida', raceOut: 'saiu', raceWins: '{n|1 vitória|# vitórias}', raceGuest: 'Jogador {n}',
  raceHosts: 'Anfitrião', raceWait: 'Espere, ainda não', raceUnderway: 'Os outros ainda estão jogando.', raceJoinMe: 'Aposte uma corrida comigo em um bloco de minas:',
  raceBusy: 'Não há campo novo durante uma corrida.',

  howRules1: 'Alguns cubos escondem minas. Abra todos os outros.', howRules2: 'Um número conta as minas que o tocam, por faces, arestas e cantos. Um cubo tem até 26 vizinhos.', howRules3: 'Quando um número tem todas as bandeiras, o resto em volta é seguro.',
  howRules4: 'Quando sobram em volta de um número tantos cubos fechados quanto minas, todos são minas.', howRules5: 'Os números somem quando não têm mais nada a dizer, menos em competição.', howRules6: 'Em Desarmar você tira as minas em vez de marcá-las, e os números em volta baixam.',
  playLesson: 'Fazer a lição', controlsFor: 'Controles para', trackpad: 'Trackpad', mouse: 'Mouse', touch: 'Toque',
  kDrag: 'Arrastar', kZoomSlide: 'Zoom e mover', kTwoFingers: 'Dois dedos', kTap: 'Tocar', kHoldFlag: 'Segurar, ou trocar a ferramenta para Bandeira', kSee: 'Ver o que um número toca', kTapIt: 'Tocar nele', kZoomNumber: 'Aproximar um número', kHoldIt: 'Segurar o dedo nele',
  kSwipe: 'Deslizar dois dedos, ou arrastar', kPinch: 'Afastar os dedos', kWheel: 'Roda', kSlide: 'Mover', kShiftDrag: 'Shift e arrastar', kClickOr: 'Clique, ou', kTwoClickOr: 'Clique com dois dedos, ou', kRightOr: 'Clique direito, ou', kPoint: 'Apontar para ele', kBehind: 'Alcançar um cubo coberto', kCrack: 'Aponte pela fresta', kRecentre: 'Centralizar', kTurnKeys: 'Girar com teclas', kMove: 'Andar entre os cubos', kArrows: 'Setas, com Shift para perto e longe', kSpace: 'Espaço',

  paused: 'Pausa', resume: 'Voltar ao jogo', startOver: 'Recomeçar', quit: 'Voltar ao início', close: 'Fechar',
  broke: 'Algo quebrou. Seus dados estão a salvo.', reload: 'Recarregar', unsupported: 'Este jogo desenha em 3D com WebGL 2, e este navegador não o tem ou está desligado. Tente uma versão atual do Chrome, Safari, Firefox ou Edge, com a aceleração de hardware ligada.',
  boardLabel: 'O campo. Use as setas para andar entre os cubos, Espaço para abrir, F para marcar.',

  p1: '*Neste aparelho.* Seus ajustes, jogos em andamento e dados ficam neste navegador. Apagar os dados do site apaga tudo isso.',
  p2: '*Ranking.* Jogar o diário com conexão guarda um número aleatório para este navegador, seu tempo, suas jogadas e o nome que você digitar, se houver. Tudo é apagado depois de 60 dias.',
  p3: '*Corridas.* Uma corrida guarda os nomes e as jogadas de quem participa enquanto está aberta, e nada depois.',
  p4: '*Chave de acesso.* Se você criar uma, o servidor guarda a metade pública dela, uma cópia dos seus dados de jogo e seu apelido, se houver. Um cookie mantém você conectado. Sem e-mail. Excluir a conta apaga tudo de uma vez, menos os tempos do ranking, que somem após os 60 dias.',
  p5: '*Totais anônimos.* Totais por dia, como quantos campos médios foram começados e quantos foram vencidos, com o idioma e se a tela era de toque. Sem identificador, endereço ou cookie, então não dá para ligá-los a ninguém. Desligue em Ajustes, ou com Não rastrear ou Global Privacy Control no navegador.',
  p6: '*Links de desafio.* Tudo está no próprio link. O servidor nunca o vê.',
} satisfies Pack;
