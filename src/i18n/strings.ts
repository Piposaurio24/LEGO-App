// Every piece of UI text, in English and Spanish. Placeholders look like {name}.
// Part and colour names come from Rebrickable and stay in English.

export const en = {
  'tabs.sets': 'Sets',
  'tabs.settings': 'Settings',

  'common.cancel': 'Cancel',
  'common.remove': 'Remove',
  'common.tryAgain': 'Try again',

  'home.title': 'My sets',
  'home.setNumber': 'Set number',
  'home.placeholder': 'e.g. 31058',
  'home.badNumber': 'Type the number printed on the box, like 31058.',
  'home.findParts': 'Find parts',
  'home.whereNumber': 'The number is printed on the front of the box and the instruction book.',
  'home.saved': 'Saved',
  'home.scanBarcode': 'Scan box barcode',
  'home.scanHelp': 'Point the camera at the barcode instead of typing.',
  'home.removeTitle': 'Remove {name}?',
  'home.removeBody': 'Your found pieces for this set will be cleared too.',
  'home.longPressHint': 'Long press to remove',
  'home.foundOf': '{found} / {total} found',
  'home.notStarted': '{total} pieces · not started',
  'home.combine': 'Sort several sets together',
  'home.combineHelp': 'Pieces from several sets mixed in one pile? Pick the sets and get one list.',
  'home.pickSets': 'Tick the sets in your pile',
  'home.openCombined': 'Open {n} sets together',
  'home.pickTwo': 'Pick at least 2 sets',

  'scan.why': 'Point your phone at the barcode on the box to open its set.',
  'scan.caption': 'Point at the barcode on the box',
  'scan.previewA11y': 'Camera view for scanning a barcode',
  'scan.looking': 'Barcode read. Looking for the set…',
  'scan.unknown': "We don't know this barcode. Older sets often don't have one in our list.",
  'scan.choose': 'Several sets share this barcode. Which one is yours?',
  'scan.typeNumber': 'Type the set number',
  'scan.again': 'Scan again',

  'combo.title': '{n} sets together',
  'combo.loading': 'Loading {n} sets…',
  'combo.neededBy': 'Needed by: {list}',
  'combo.notInSets': 'This part is not in these sets.',

  'set.title': 'Set',
  'set.loading': 'Loading parts for {setNum}…',
  'set.piecesFound': 'pieces found',
  'set.piecesFoundA11y': '{found} of {total} pieces found',
  'set.missing': 'Missing',
  'set.all': 'All',
  'set.byColour': 'By colour',
  'set.byType': 'By type',
  'set.allColours': 'All colours',
  'set.allFound': 'Every piece found. Happy building!',
  'set.nothingMissingColour': 'Nothing missing in this colour.',
  'set.noParts': 'No parts to show.',
  'set.otherCategory': 'Other',

  'row.a11y': '{name}, {colour}, {found} of {qty} found',
  'row.hint': 'Opens the part so you can find it with the camera',
  'row.less': 'One less {name}',
  'row.more': 'Found one {name}',

  'find.title': 'Find it',
  'find.lookingFor': 'Looking for',
  'find.notInSet': 'This part is not in set {setNum}.',
  'find.partNeed': 'Part {part} · need {qty}',
  'find.spare': ' (+{n} spare)',
  'find.camera': 'Camera finder',
  'find.cameraSoon': 'Coming soon: point your phone at the pile and BrickFinder will box this part.',
  'find.cameraNever': "The camera won't be able to box this part: it is only learning the 50 most common shapes.",
  'find.tip': 'Tip for now: spread the pieces in one layer and look for the {colour} ones first.',
  'find.oneLess': 'One less',
  'find.foundOne': 'Found one',
  'find.countA11y': '{n} of {qty} found',
  'find.markAll': 'Mark all found',
  'find.allFound': 'All found',

  'thumb.noPicture': 'No picture',

  'camera.why': 'Hold your phone over the pile to look for this part.',
  'camera.enable': 'Turn on camera',
  'camera.denied': 'Camera access is off for BrickFinder. Turn it on in Settings to use the camera.',
  'camera.openSettings': 'Open Settings',
  'camera.error': "The camera couldn't start.",
  'camera.previewA11y': 'Camera view of your pile',
  'camera.lookFor': 'Look for {colour}',
  'camera.light': 'Light',
  'camera.lightOn': 'Light on',
  'camera.lightOff': 'Light off',

  'error.not-configured': "The app doesn't know its server. Add the Supabase values to .env and restart.",
  'error.not-found': "We couldn't find that set. Check the number on the box.",
  'error.auth': 'The server refused a key. It may have been changed.',
  'error.rate-limit': 'Rebrickable is busy. Wait a few seconds and try again.',
  'error.server': 'The parts list service is having problems. Try again in a minute.',
  'error.network': "Can't reach the server. Check your connection and try again.",
  'error.bad-response': 'The server sent something unexpected. Try again.',
  'error.generic': 'Something went wrong loading this set.',

  'settings.title': 'Settings',
  'settings.language': 'Language',
  'settings.system': 'Phone setting',
  'settings.colourBlind': 'Colour-blind friendly',
  'settings.colourBlindHelp':
    'Puts a letter code on every colour and marks finished parts with a tick and a line through, so nothing depends on telling colours apart.',
  'settings.showIntro': 'Show the intro again',
  'settings.namesNote': 'Part and colour names come from Rebrickable and are in English.',
  'settings.offline': 'Offline',
  'settings.offlineHelp':
    'Sets you open are saved on this phone with their pictures, so they work without internet.',

  'intro.skip': 'Skip',
  'intro.next': 'Next',
  'intro.start': 'Get started',
  'intro.1.title': 'Type your set number',
  'intro.1.body': "It's on the front of the box. BrickFinder downloads the full parts list once, then works offline.",
  'intro.2.title': 'Tick off your pieces',
  'intro.2.body': 'Tap + as you find each piece. Filter by colour or sort by type to search faster.',
  'intro.3.title': "Can't find one?",
  'intro.3.body': 'Tap the part to open it. Soon your camera will spot it in the pile for you.',
} as const;

export type StringKey = keyof typeof en;

export const es: Record<StringKey, string> = {
  'tabs.sets': 'Sets',
  'tabs.settings': 'Ajustes',

  'common.cancel': 'Cancelar',
  'common.remove': 'Quitar',
  'common.tryAgain': 'Reintentar',

  'home.title': 'Mis sets',
  'home.setNumber': 'Número de set',
  'home.placeholder': 'p. ej. 31058',
  'home.badNumber': 'Escribe el número que aparece en la caja, como 31058.',
  'home.findParts': 'Buscar piezas',
  'home.whereNumber': 'El número aparece en el frente de la caja y en el manual de instrucciones.',
  'home.saved': 'Guardados',
  'home.scanBarcode': 'Escanear código de barras',
  'home.scanHelp': 'Apunta la cámara al código de barras en vez de escribir.',
  'home.removeTitle': '¿Quitar {name}?',
  'home.removeBody': 'También se borrarán las piezas que marcaste como encontradas.',
  'home.longPressHint': 'Mantén pulsado para quitar',
  'home.foundOf': '{found} / {total} encontradas',
  'home.notStarted': '{total} piezas · sin empezar',
  'home.combine': 'Ordenar varios sets juntos',
  'home.combineHelp': '¿Piezas de varios sets mezcladas en un montón? Elige los sets y tendrás una sola lista.',
  'home.pickSets': 'Marca los sets de tu montón',
  'home.openCombined': 'Abrir {n} sets juntos',
  'home.pickTwo': 'Elige al menos 2 sets',

  'scan.why': 'Apunta el móvil al código de barras de la caja para abrir su set.',
  'scan.caption': 'Apunta al código de barras de la caja',
  'scan.previewA11y': 'Vista de la cámara para escanear un código de barras',
  'scan.looking': 'Código leído. Buscando el set…',
  'scan.unknown': 'No conocemos este código de barras. Muchos sets antiguos no tienen uno en nuestra lista.',
  'scan.choose': 'Varios sets comparten este código de barras. ¿Cuál es el tuyo?',
  'scan.typeNumber': 'Escribir el número de set',
  'scan.again': 'Escanear otra vez',

  'combo.title': '{n} sets juntos',
  'combo.loading': 'Cargando {n} sets…',
  'combo.neededBy': 'La necesitan: {list}',
  'combo.notInSets': 'Esta pieza no está en estos sets.',

  'set.title': 'Set',
  'set.loading': 'Cargando las piezas de {setNum}…',
  'set.piecesFound': 'piezas encontradas',
  'set.piecesFoundA11y': '{found} de {total} piezas encontradas',
  'set.missing': 'Faltan',
  'set.all': 'Todas',
  'set.byColour': 'Por color',
  'set.byType': 'Por tipo',
  'set.allColours': 'Todos los colores',
  'set.allFound': '¡Tienes todas las piezas! A construir.',
  'set.nothingMissingColour': 'No falta nada de este color.',
  'set.noParts': 'No hay piezas que mostrar.',
  'set.otherCategory': 'Otras',

  'row.a11y': '{name}, {colour}, {found} de {qty} encontradas',
  'row.hint': 'Abre la pieza para buscarla con la cámara',
  'row.less': 'Una menos: {name}',
  'row.more': 'Encontré una: {name}',

  'find.title': 'Buscar',
  'find.lookingFor': 'Buscando',
  'find.notInSet': 'Esta pieza no está en el set {setNum}.',
  'find.partNeed': 'Pieza {part} · necesitas {qty}',
  'find.spare': ' (+{n} de repuesto)',
  'find.camera': 'Buscador con cámara',
  'find.cameraSoon': 'Próximamente: apunta el móvil al montón y BrickFinder marcará esta pieza.',
  'find.cameraNever': 'La cámara no podrá marcar esta pieza: solo está aprendiendo las 50 formas más comunes.',
  'find.tip': 'Mientras tanto: extiende las piezas en una sola capa y busca primero las de color {colour}.',
  'find.oneLess': 'Una menos',
  'find.foundOne': 'Encontré una',
  'find.countA11y': '{n} de {qty} encontradas',
  'find.markAll': 'Marcar todas',
  'find.allFound': 'Todas encontradas',

  'thumb.noPicture': 'Sin imagen',

  'camera.why': 'Sostén el móvil sobre el montón para buscar esta pieza.',
  'camera.enable': 'Activar cámara',
  'camera.denied': 'BrickFinder no tiene acceso a la cámara. Actívalo en Ajustes para usarla.',
  'camera.openSettings': 'Abrir Ajustes',
  'camera.error': 'No se pudo iniciar la cámara.',
  'camera.previewA11y': 'Vista de la cámara de tu montón',
  'camera.lookFor': 'Busca {colour}',
  'camera.light': 'Luz',
  'camera.lightOn': 'Luz encendida',
  'camera.lightOff': 'Luz apagada',

  'error.not-configured': 'La app no conoce su servidor. Añade los valores de Supabase al archivo .env y reinicia.',
  'error.not-found': 'No encontramos ese set. Revisa el número de la caja.',
  'error.auth': 'El servidor rechazó una clave. Puede que se haya cambiado.',
  'error.rate-limit': 'Rebrickable está ocupado. Espera unos segundos y vuelve a intentarlo.',
  'error.server': 'El servicio de listas de piezas tiene problemas. Inténtalo de nuevo en un minuto.',
  'error.network': 'No se puede conectar con el servidor. Revisa tu conexión y vuelve a intentarlo.',
  'error.bad-response': 'El servidor respondió algo inesperado. Vuelve a intentarlo.',
  'error.generic': 'Algo salió mal al cargar este set.',

  'settings.title': 'Ajustes',
  'settings.language': 'Idioma',
  'settings.system': 'Del teléfono',
  'settings.colourBlind': 'Modo daltónico',
  'settings.colourBlindHelp':
    'Añade un código de letras a cada color y marca las piezas completas con un ✓ y tachadas, para no depender de distinguir colores.',
  'settings.showIntro': 'Ver la introducción otra vez',
  'settings.namesNote': 'Los nombres de piezas y colores vienen de Rebrickable y están en inglés.',
  'settings.offline': 'Sin conexión',
  'settings.offlineHelp':
    'Los sets que abres se guardan en el teléfono con sus imágenes, así funcionan sin internet.',

  'intro.skip': 'Saltar',
  'intro.next': 'Siguiente',
  'intro.start': 'Empezar',
  'intro.1.title': 'Escribe el número de tu set',
  'intro.1.body': 'Está en el frente de la caja. BrickFinder descarga la lista de piezas una vez y luego funciona sin conexión.',
  'intro.2.title': 'Marca tus piezas',
  'intro.2.body': 'Pulsa + cada vez que encuentres una pieza. Filtra por color u ordena por tipo para buscar más rápido.',
  'intro.3.title': '¿No encuentras una?',
  'intro.3.body': 'Pulsa la pieza para abrirla. Pronto la cámara la encontrará en el montón por ti.',
};

export type Lang = 'en' | 'es';
const tables: Record<Lang, Record<StringKey, string>> = { en, es };

export type Translate = (key: StringKey, params?: Record<string, string | number>) => string;

export function makeT(lang: Lang): Translate {
  const table = tables[lang];
  return (key, params) => {
    const s = table[key] ?? en[key];
    return params ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m)) : s;
  };
}
