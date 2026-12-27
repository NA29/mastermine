/** Every text in the game. `{n}` is a value. `{n|cube|# cubes}` picks by number, and # is the number. */
export const WORDS = {
  tagline: '3D minesweeper. No guessing.',

  continue: 'Continue', learn: 'Learn to play', twoMinutes: 'Two minutes', newGame: 'New game', daily: 'Daily', missions: 'Missions',
  race: 'Race', raceSub: 'With friends', stats: 'Stats', settings: 'Settings', help: 'How to play', soundOn: 'Sound on', soundOff: 'Sound off',
  mute: 'Mute', unmute: 'Unmute', inProgress: 'In progress, {time}', dayStreak: '{time}, day {n}', ofDone: 'of {n} done', toClear: 'to clear', play: 'Play',

  easy: 'Easy', medium: 'Medium', hard: 'Hard', custom: 'Custom', customSize: '4 to 12', classic: 'Classic', defuseMode: 'Defuse',
  block: 'Block', shell: 'Hollow', sphere: 'Sphere', diamond: 'Diamond', pyramid: 'Pyramid', ring: 'Ring', cross: 'Cross', wave: 'Wave',
  hourglass: 'Hourglass', stairs: 'Stairs', mushroom: 'Mushroom', arch: 'Arch',
  boardName: '{level} {low}', boardDefuse: '{level} {low}, defuse', firstLesson: 'First lesson', challengeRun: 'Challenge',

  menu: 'Menu', newBoard: 'New board', minesLeft: '{n|# mine left|# mines left}', time: 'Time {time}', tapAction: 'Tap action',
  open: 'Open', flag: 'Flag', defuse: 'Defuse', spread: 'Spread', spreadTip: 'Pull the cubes apart (X)', hint: 'Hint', hintTip: 'Show the next move (H)',
  toSwitch: '{tool} (T to switch)', dismissHint: 'Dismiss hint', wholeBlock: 'Show the whole block', stepOf: '{n} of {of}',
  ahead: '{n} s ahead of your best', behind: '{n} s behind your best', level: 'level with your best',

  lessonDone: 'Lesson done', allClear: 'All clear', hitMine: 'You hit a mine', notMine: 'That one was not a mine',
  newBest: 'New best time', withHelp: 'With help, so no record', best: 'Best {time}', cleared: '{n}% cleared',
  secondFlag: 'Clear it without help for a second flag', thirdFlag: 'Under {time} for a third flag', flagsOf: '{n} of 3 flags',
  takeBack: 'Take it back', showMines: 'Show the mines', changeBlock: 'Change block', share: 'Share', tryAgain: 'Try again', repeatLesson: 'Repeat lesson',
  next: 'Next: {name}', challenge: 'Challenge a friend', sendBack: 'Send it back',
  fewest: 'Fewest, no flags', fewestTip: 'The fewest clicks that clear this block without flags. Opening around flagged numbers can beat it. Players call it 3BV.', moves: 'Moves', thrift: 'Efficiency', speed: 'Speed', perSecond: '{n}/s',
  unlocked: 'New in Settings: {name}', wear: 'Use it',

  shareDaily: 'Determine, daily {day}', shareBoard: '{shape} {dims}, {n|# mine|# mines}', shareWon: 'Cleared in {time}', shareHelp: 'Cleared in {time} with help',
  shareLost: 'Blown up at {n}%', shareDays: '{n} days running', copied: 'Copied.', noCopy: 'Could not copy it.',
  shareChallenge: 'I cleared this block in {time}. Same mines, your turn:',

  hEmpty: 'An empty space touches no mines.', hOnly: '{n|Only one closed cube touches this 1|Only # closed cubes touch this #}.',
  hHas: '{n|The 1 already has its mine|The # already has all # of its mines}.',
  hMoreSame: 'One {a} needs {k|1 more mine|# more mines} than the other {a}, and only {k|1 cube touches|# cubes touch} the first and not the second.',
  hMore: 'The {a} needs {k|1 more mine|# more mines} than the {b}, and only {k|1 cube touches|# cubes touch} the {a} but not the {b}.',
  hSameSame: 'Every closed cube around one {a} also touches the other {a}, so the same {m|mine counts|mines count} for both.',
  hSame: 'Every closed cube around the {a} also touches the {b}, so the same {m|mine counts|mines count} for both.',
  hCases: '{n|Every way to satisfy this number agrees|Every way to satisfy these # numbers agrees}.', hCount: 'Go by the number of mines left.',
  hWrong: '{n|This flag is|These flags are} on a safe cube.', hSafe: '{n|This cube is|These # cubes are} safe to open.',
  hFlag: '{n|This cube is a mine. Flag it|These # cubes are mines. Flag them}.', hDefuse: '{n|This cube is a mine. Defuse it|These # cubes are mines. Defuse them}.',
  hNone: 'Nothing can be proven from here. This one is a guess.',

  sayFlagged: 'Flagged. Remove the flag to open it.', sayOpenFirst: 'Open a cube first.', sayTapNumber: 'Tap the highlighted number.', sayClickNumber: 'Click the highlighted number.',
  sayGlowing: 'Start with the glowing cube.', sayTurn: 'Turn the block first.', sayFinding: 'Finding a board you can solve...',
  sayTookOut: 'Took out {n|1 mine|# mines}, so you never have to guess.', sayAnySafe: 'Any cube is safe to start with.', sayBroken: 'That game could not be restored.',
  replaced: 'Replaced {name} at {time}.', undo: 'Undo', noGraphics: 'The graphics were interrupted. One moment.',
  spokenAt: 'Column {x}, row {y}, layer {z}', spFlagged: 'flagged', spClosed: 'closed', spEmpty: 'empty', spTouches: '{v}, touches {n|1 closed cube|# closed cubes}', spDone: '{v}, done', spReady: ', ready to open',

  l1: 'Look around', l1touch: 'Drag to turn the block. Pinch to zoom.', l1pad: 'Swipe with two fingers to turn the block, or click and drag. Pinch to zoom.', l1mouse: 'Drag to turn the block. Scroll to zoom.',
  l2: 'Open a cube', l2touch: 'Tap the glowing cube. The first one is always safe.', l2click: 'Click the glowing cube. The first one is always safe.',
  l3: 'Read a number', l3touch: 'A number counts the mines touching it, corners included. Tap the highlighted one to light up the cubes it touches.', l3click: 'A number counts the mines touching it, corners included. Click the highlighted one to light up the cubes it touches.',
  l4: 'Flag the mine', l4touch: 'As many closed cubes are left as the number says, so this one has to be a mine. Press and hold it to flag it.', l4pad: 'As many closed cubes are left as the number says, so this one has to be a mine. Click it with two fingers, or point at it and press F, to flag it.', l4mouse: 'As many closed cubes are left as the number says, so this one has to be a mine. Right-click it, or point at it and press F, to flag it.',
  l5: 'Open the rest', l5touch: 'The highlighted number has its flag, so everything else around it is safe. Tap the glowing cubes to open them.', l5click: 'The highlighted number has its flag, so everything else around it is safe. Click the glowing cubes to open them.',
  l6: 'Finish the block', l6touch: 'Open every cube that is not a mine. Spread pulls the cubes apart to show the middle, and Hint explains the next move. In other games numbers do not light up, unless you turn that on in Settings.', l6click: 'Open every cube that is not a mine. Spread pulls the cubes apart to show the middle, and Hint (H) explains the next move. In other games numbers do not light up, unless you turn that on in Settings.',

  rules: 'Rules', rulesClassic: 'Open every cube that is not a mine. Flag the ones that are.', rulesDefuse: 'Take the mines out instead of flagging them. Each one you defuse lowers the numbers around it. Defuse a safe cube and it goes off.',
  style: 'Help', easyMode: 'Easy mode', competitive: 'Competitive', easyModeAbout: 'Hints, taking back a mine, and finished numbers that go away.', competitiveAbout: 'No hints, nothing taken back, no help with numbers, and every number stays. Best times are kept apart.', easyName: '{name}, easy mode',
  size: 'Size', width: 'Width', height: 'Height', depth: 'Depth', mines: 'Mines', shape: 'Shape', tiny: 'Too small to solve. Make it bigger.', cubesMines: '*{c}* cubes, {m|*1* mine|*#* mines}', bestIs: ', best *{time}*',

  flagsWhy: 'One flag for clearing a block, two if you did it without help, three if you were also quick. You have *{n}* of {of}.', nMines: '{n|# mine|# mines}', nMinesDefuse: '{n|# mine|# mines}, defuse', locked: '{id}. Locked',
  zSmall: 'Small ones', zOdd: 'Odd shapes', zBig: 'Bigger', zDense: 'Thicker', zLast: 'The last four',
  m1: 'Four cubed', m2: 'Slab', m3: 'Staircase', m4: 'Bomb squad', m5: 'Picture frame', m6: 'Hollow box', m7: 'Giza', m8: 'Junction', m9: 'Wrecking ball', m10: 'Doorway',
  m11: 'Marble', m12: 'Corrugated', m13: 'Red wire', m14: 'Egg timer', m15: 'Toadstool', m16: 'Rough diamond', m17: 'Strongbox', m18: 'Chimney', m19: 'Doughnut', m20: 'Ziggurat',
  m21: 'First aid', m22: 'Small planet', m23: 'Blue wire', m24: 'One thousand',

  noStats: 'Nothing yet. Finish a game and it will show up here.', games: 'Games', won: 'Won', timePlayed: 'Time played', cubesOpened: 'Cubes opened',
  bestTime: 'Best time', bestStreak: 'Streak', none: 'none', nOf: '{n} of {of}', fourWeeks: 'Daily, last four weeks', erase: 'Erase stats', eraseSure: 'Tap again to erase everything',
  statsNote: 'Speed and efficiency compare your clicks with the fewest needed without flags, so they are fair between easy and hard boards. Both come from your best win.',

  theme: 'Theme', matchDevice: 'Match device', night: 'Night', hazard: 'Hazard', felt: 'Felt', paper: 'Paper', desert: 'Desert', radar: 'Radar',
  cubes: 'Cubes', keys: 'Keys', crate: 'Crate', steel: 'Steel', ice: 'Ice',
  uCrate: 'Win {n|a game|# games}', uPaper: 'Clear {n|1 mission|# missions}', uSteel: 'Win a medium board without help', uDesert: 'Clear {n|1 daily|# dailies}', uIce: 'Earn {n|1 flag|# flags} in missions', uRadar: 'Win a hard board without help', uSoFar: '{n} so far',
  controls: 'Controls', swipe: 'Two-finger swipe or wheel', swipeAbout: 'Auto tells a trackpad from a mouse', auto: 'Auto', turn: 'Turn', zoom: 'Zoom', reverse: 'Reverse swipe direction', turnSpeed: 'Turning speed',
  noGuess: 'No guessing', noGuessAbout: 'Only deal boards that logic can solve', zoomNumbers: 'Zoom in on a clicked number', zoomTouch: 'Off: a tap lights up what it touches, holding it zooms', zoomClick: 'Off: a click lights up what it touches, Z zooms',
  plain: 'Single-colour numbers', plainAbout: 'Tell them apart by shape, not colour', pace: 'Pace', paceAbout: 'Show how far ahead of your best win you are',
  numberHelp: 'Numbers', numberHelpAbout: 'For easy mode and missions. Competitive games, dailies, races and challenges leave all of this off.', tidy: 'Finished numbers go away', tidyAbout: 'Once every cube around them is open or flagged', highlight: 'Light up what a number touches', highlightAbout: 'When you point at it or tap it. No records while this is on', around: 'Open around finished numbers', aroundAbout: 'Once all its mines are flagged, the rest around a number opens: when you click it, or by itself with the last flag. A wrong flag can set off a mine. No records while this is on', off: 'Off', onClick: 'On click', onFlag: 'On last flag',
  soundMotion: 'Sound and motion', volume: 'Volume', vibration: 'Vibration', effects: 'Effects', effectsAbout: 'Less: no shaking, no flying pieces, no waiting', full: 'Full', less: 'Less',
  data: 'Your data', counts: 'Help improve the game', countsAbout: 'Adds anonymous counts, such as games started and finished. Nothing that says who you are.', privacy: 'What is stored, and where',

  account: 'Keep your progress', accountAbout: 'Sign in with a passkey to see the same progress on every device. No email and no password: your phone or computer checks that it is you.',
  makeKey: 'Create a passkey', haveKey: 'I have one', signedIn: 'Signed in. Your progress is kept with your passkey.', syncedAt: 'Last synced {time}', signOut: 'Sign out', deleteAccount: 'Delete my account', deleteSure: 'Tap again to delete it',
  deleted: 'Your account is gone. This device keeps its own progress.', keyFailed: 'That did not work. Nothing was changed.', noKeys: 'This browser cannot use passkeys.', signedInToast: 'Signed in.',

  dailyIntro: 'One block a day, the same for everyone.', dailyRules: 'Competitive rules. Your first try counts for the leaderboard, as long as you use no hints and take nothing back. Pausing does not stop its clock.',
  boardToday: 'Leaderboard', yesterday: 'Yesterday', todayTab: 'Today', playAgain: 'Play again', nobody: 'Nobody has cleared it yet.', tally: '{n|1 player has|# players have} tried it, {m} cleared it.',
  yourName: 'Name on the leaderboard', nameHint: 'Up to 16 characters', save: 'Save', namePlease: 'Place {n} of {of} today. Add a name so the others know who to beat.', ranked: 'Place {n} of {of} today.', you: 'You', nameless: 'No name',
  notFirst: 'Your first try has been used, so this one is just for you.', notClean: 'With help, so not on the leaderboard.', notCounted: 'The leaderboard could not accept this one.', notOnline: 'You were offline, so this one is not on the leaderboard.', triedOut: 'That was your try for the leaderboard. You can still finish the block.', nameRefused: 'Please pick another name.', seeBoard: 'Leaderboard',
  offline: 'This needs a connection. Everything else works without one.', busy: 'One moment...', retry: 'Try again',

  challenged: 'You have been challenged', challengedBy: '{name} cleared this block in {time}.', challengedAnon: 'Someone cleared this block in {time}.', challengeRules: 'Same block, same mines, competitive rules. The first cube opens when you press Play, and the clock starts.',
  notNow: 'Not now', toBeat: '{time} to beat', oldLink: 'That link is from an older version of the game, so its board no longer exists.', badLink: 'That link is damaged.',
  youWinBy: 'You won by {time} s', theyWinBy: '{time} s slower than theirs', tie: 'Exactly the same time',

  raceIntro: 'Up to four players clear the same block at the same time, by competitive rules. A mine costs you ten seconds.', raceMake: 'Start a race', raceJoin: 'Join', raceCode: 'Code', raceName: 'Your name', raceInvite: 'Send this link to whoever you want to race.', raceCopy: 'Copy link',
  raceReady: 'Ready', raceNotReady: 'Not ready', raceGo: 'Start', raceNeed: 'Everyone has to be ready.', raceAlone: 'You need at least one more player.', raceHost: 'The host picks the block and starts the race.', raceLeave: 'Leave race', raceGone: 'That race does not exist any more.', raceFull: 'That race is full.', raceStarted: 'That race has already started.',
  raceLost: 'Connection lost. Trying again...', raceStarts: 'Starts in', racePenalty: 'Mine. Ten seconds.', raceWon: 'You won the race', racePlace: 'Place {n} of {of}', raceAgain: 'Race again', raceOut: 'left', raceWins: '{n|1 win|# wins}', raceGuest: 'Player {n}',
  raceHosts: 'Host', raceWait: 'Wait, not yet', raceUnderway: 'The others are still playing.', raceJoinMe: 'Race me through a block of mines:',
  raceBusy: 'No new board during a race.',

  howRules1: 'Some cubes hide mines. Open all the others.', howRules2: 'A number counts the mines touching it, on every side, edge and corner. A cube has up to 26 neighbours.', howRules3: 'When a number has all its flags, everything else around it is safe.',
  howRules4: 'When a number has as many closed cubes left as mines, they are all mines.', howRules5: 'In easy mode and missions, numbers disappear when they have nothing left to tell you.', howRules6: 'In Defuse you remove mines instead of flagging them, and the numbers around them drop.',
  playLesson: 'Play the lesson', controlsFor: 'Controls for', trackpad: 'Trackpad', mouse: 'Mouse', touch: 'Touch',
  kDrag: 'Drag', kZoomSlide: 'Zoom and slide', kTwoFingers: 'Two fingers', kTap: 'Tap', kHoldFlag: 'Press and hold, or switch the tool to Flag', kSee: 'See what a number touches', kTapIt: 'Tap it', kZoomNumber: 'Zoom in on a number', kHoldIt: 'Press and hold it',
  kSwipe: 'Swipe with two fingers, or drag', kPinch: 'Pinch', kWheel: 'Wheel', kSlide: 'Slide', kShiftDrag: 'Shift and drag', kClickOr: 'Click, or', kTwoClickOr: 'Two-finger click, or', kRightOr: 'Right-click, or', kPoint: 'Point at it', kBehind: 'Reach a cube behind others', kCrack: 'Point through the crack', kRecentre: 'Recentre', kTurnKeys: 'Turn with keys', kMove: 'Move between cubes', kArrows: 'Arrow keys, with Shift for nearer and further', kSpace: 'Space',

  paused: 'Paused', resume: 'Resume', startOver: 'Start over', quit: 'Quit to title', close: 'Close',
  broke: 'Something broke. Your stats are safe.', reload: 'Reload', unsupported: 'This game draws in 3D with WebGL 2, and this browser has it turned off or does not have it. Try a current version of Chrome, Safari, Firefox or Edge, with hardware acceleration on.',
  boardLabel: 'The board. Use the arrow keys to move between cubes, Space to open, F to flag.',

  p1: '*On this device.* Your settings, unfinished games and stats stay in this browser. Erasing the browser\'s data for this site erases them.',
  p2: '*Leaderboard.* Playing the daily online stores a random number for this browser, your time, your moves and the name you typed, if any. They are deleted after 60 days.',
  p3: '*Races.* A room keeps the names and moves of its players for as long as it is open, and nothing afterwards.',
  p4: '*Passkey.* If you create one, the server stores its public half, a copy of your stats and your nickname, if any. One cookie keeps you signed in. No email. Deleting your account deletes all of it at once, except leaderboard times, which go after their 60 days.',
  p5: '*Anonymous counts.* Totals per day, such as how many medium boards were started and how many were won, and whether it was on a touch screen. No identifier, address or cookie, so they cannot be traced to anyone. The switch in Settings turns them off, and so does your browser\'s Do Not Track or Global Privacy Control.',
  p6: '*Challenge links.* Everything is in the link itself. The server never sees it.',
} as const satisfies Record<string, string>;

export type Key = keyof typeof WORDS;

export function t(k: Key, p?: Record<string, string | number>): string {
  if (!p) return WORDS[k];
  return WORDS[k].replace(/\{(\w+)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, name: string, one?: string, many?: string) => {
    const v = String(p[name] ?? '');
    return one === undefined ? v : (v === '1' ? one : many!).replaceAll('#', v);
  });
}
