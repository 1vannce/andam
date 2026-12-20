import { type DayNames, formatDay } from "@/lib/tasks";
import type { Strings } from "./en";

// All app text in Bisaya (Cebuano).
// NEEDS CHECK: Clabelle checks this wording before it ships to anyone else.
// Product words (subject, format, prompt, AI) stay in English, as in the design guide.

// Short names for dates, Sunday first.
const DAYS: DayNames = {
  days: ["Dom", "Lun", "Mar", "Miy", "Huw", "Biy", "Sab"],
  months: ["Ene", "Peb", "Mar", "Abr", "May", "Hun", "Hul", "Ago", "Set", "Okt", "Nob", "Dis"],
};

export const ceb: Strings = {
  // App shell
  "app.skip": "Adto sa page",
  "nav.main": "Main",
  "nav.home": "Home",
  "nav.spaces": "Subjects",
  "nav.items": "Mga na-save",
  "nav.tasks": "Mga buluhaton",
  "nav.formats": "Mga format",
  "nav.settings": "Settings",

  // Shared
  "common.loading": "Nag-load...",
  "common.stillLoading": "Kadiyot lang...",
  "common.back": "Balik",
  "delete.start": "Papasa",
  "delete.sure": "Oo, papasa",
  "delete.busy": "Gipapas...",
  "delete.named": (label: string, name: string) => `${label}: ${name}`,
  "signOut.start": "Sign out",
  "signOut.busy": "Nag-sign out...",
  "notHere.title": "Wala ni nga page",
  "notHere.text": "Basin karaan na ang link, o natangtang na ang item.",
  "notHere.home": "Balik sa Home",
  "error.title": "Wala ni na-load",
  "error.text":
    "Tan-awa ang imong connection, dayon sulayi pag-usab. Naa pa sa device ang imong gi-type.",
  "error.retry": "Sulayi pag-usab",
  "space.optional": "Subject (kung gusto)",
  "space.none": "Walay subject",
  "space.archivedMark": " (naka-archive)",

  // Guide
  "guide.pickTitle": "Pili og format",
  "guide.pickText":
    "Ang matag usa kahibalo sa han-ay sa usa ka klase sa buluhaton. I-tap kini sa Home ug i-type kung unsa ang buluhaton.",
  "guide.copyTitle": "Kopyaha ang prompt",
  "guide.copyText":
    "I-paste kini sa imong AI chat, ug i-attach didto ang imong mga litrato o file.",
  "guide.saveTitle": "I-save ang tubag",
  "guide.saveText":
    "I-paste dinhi ang tubag ug i-save. Dayon i-download isip Word o PDF, ug ikaw na ang mopuno sa mga bahin nga naay BLANK.",
  "guide.show": "Ipakita ang giya",
  "guide.step": (step: number, total: number) => `Lakang ${step} sa ${total}`,
  "guide.skip": "Laktawi",
  "guide.next": "Sunod",
  "guide.done": "Human na",

  // Home
  "home.greeting": (name: string) =>
    name ? `Kumusta, ${name}!` : "Kumusta!",
  "home.question": "Andam na ka?",
  "home.noTemplates": "Wala pay format",
  "home.noTemplatesText":
    "Ang format nagtipig sa han-ay sa usa ka klase sa buluhaton, sama sa report nga naay 5 ka bahin. Madugang ang imo inig sign in, busa sign out ug sign in pag-usab aron makuha kini.",
  "home.start": "Pili og format aron magsugod",
  "home.seeFormats": "Tan-awa ang imong mga format",
  "home.startText": "Makita dinhi ang imong na-save nga trabaho.",
  "home.seeAll": "Tan-awa tanan",
  "home.open": "Ablihi ang Andam",
  "common.save": "I-save",
  "common.saving": "Nag-save...",
  "common.cancel": "Ayaw na",
  "common.adding": "Gidugang...",
  "common.archived": "Naka-archive",
  "common.archivedCount": (count: number) => `Naka-archive (${count})`,

  // Spaces
  "spaces.intro":
    "Usa ka subject sa matag butang nga imong gitrabaho, sama sa klase o project.",
  "spaces.empty": "Wala pay subject",
  "spaces.emptyText":
    "Idugang ang imong unang subject aron matipig sa usa ka dapit ang mga file niini.",
  "spaces.pick":
    "Pili og subject aron makita dinhi ang na-save nga trabaho, mga file ug buluhaton niini.",
  "spaces.newName": "Ngalan sa bag-ong subject",
  "spaces.add": "Dugangi og subject",
  "spaces.rename": "Ilisi ang ngalan",
  "spaces.renameNamed": (name: string) => `Ilisi ang ngalan sa ${name}`,
  "spaces.archive": "I-archive",
  "spaces.archiveNamed": (name: string) => `I-archive ang ${name}`,
  "spaces.restore": "Ibalik",
  "spaces.restoreNamed": (name: string) => `Ibalik ang ${name}`,
  "spaces.newNameFor": (name: string) => `Bag-ong ngalan sa ${name}`,
  "spaces.all": "Tanang subjects",
  "spaces.noWork":
    "Wala pa. Pilia kini nga subject inig puno nimo og format, dayon i-save ang tubag.",
  "spaces.files": "Mga file",
  "spaces.detailsText":
    "Para sa trabaho niini nga subject lang. Biyai nga blangko aron gamiton ang naa sa Settings.",

  // Tasks
  "tasks.task": "Buluhaton",
  "tasks.dueOptional": "Deadline (kung gusto)",
  "tasks.add": "Dugangi og buluhaton",
  "tasks.empty": "Wala kay buluhaton karon",
  "tasks.emptyText": "Enjoy sa pahulay.",
  "tasks.emptySubject": "Wala pay buluhaton niini nga subject",
  "tasks.emptySubjectText": "Ang idugang nimo dinhi makita niini nga page.",
  "tasks.allDone": "Human na tanan.",
  "tasks.doneCount": (count: number) => `Human na (${count})`,
  "tasks.overdue": (date: string, today?: string) =>
    `Lapas na: ${formatDay(date, today, DAYS)}`,
  "tasks.today": (date: string, today?: string) =>
    `Karon: ${formatDay(date, today, DAYS)}`,
  "tasks.due": (date: string, today?: string) =>
    `Deadline ${formatDay(date, today, DAYS)}`,
  "tasks.statusOf": (title: string) => `Status sa ${title}`,
  "tasks.edit": "Usba",
  "tasks.editNamed": (title: string) => `Usba ang ${title}`,
  "status.todo": "Buhaton",
  "status.doing": "Gibuhat",
  "status.done": "Human na",

  // Saved work
  "items.empty": "Wala pa. Wala pay na-save nga trabaho",
  "items.emptyText":
    "Pili og format sa Home, kopyaha ang prompt ngadto sa imong AI chat, dayon i-paste dinhi ang tubag ug i-save.",
  "items.pickFormat": "Pili og format",
  "items.pick":
    "Pili og na-save nga trabaho aron basahon, usbon o i-download dinhi.",
  "items.all": "Tanang na-save nga trabaho",
  "download.label": "I-download",
  "download.paper": "Papel",
  "download.kind": (kind: string) => `I-download ang ${kind} file`,
  "download.making": "Gihimo...",
  "download.failed":
    "Wala nahimo ang file. Tan-awa ang imong connection ug sulayi pag-usab. Kung magbalik-balik, i-reload ang page.",
  "download.missing": (characters: string) =>
    `Dili maipakita sa PDF ang ${characters} ug kahon ang mogawas. Gamita ang Word file para niini.`,
  "download.photosFailed": (count: number) =>
    `${count === 1 ? "1 ka litrato" : `${count} ka litrato`} ang wala na-load ug naay dalag nga marka sa file. Tan-awa ang imong connection ug i-download pag-usab.`,
  "finish.download": (title: string, kind: string) =>
    `Andam na! Naa na ang ${kind} file sa ${title}.`,
  "finish.sent":
    "Andam na! Napadala na sa AI app ang imong mga file. Nakopya pud ang prompt, busa i-paste kung wala kini maapil sa app.",
  "paper.a4": "A4",
  "paper.short": "Short (8.5 x 11 in)",
  "work.detailsKept":
    "Ang mga bahin sama sa header naggamit sa imong saved details sa adlaw nga gi-save nimo kini.",
  "work.notSaved": (labels: string) =>
    `Wala pa na-save: ${labels}. Dalag nga blangko ang mogawas.`,
  "work.addInSettings": "Idugang sa Settings",
  "work.orIn": " o sa ",
  "work.editTitle": "Usba ang na-save nga trabaho",
  "work.title": "Titulo",
  "work.text": "Sulod",
  "work.marks":
    "Ang # himoon nga heading, ang **duha ka bituon** himoon nga bold, ug ang - himoon nga lista.",
  "work.addedToSpace": (file: string) =>
    `Nadugang ang ${file} sa mga file sa subject. Pilia kini sa lista.`,
  "photos.title": "Imong mga litrato",
  "photos.needSpace":
    "Ibutang usa kini nga trabaho sa usa ka subject, gamit ang Usba sa ubos. Didto sa mga file niini matipig ang imong mga litrato.",
  "photos.intro":
    "Isulod sila sama sa ilang hitsura, sa katapusan sa matag bahin, sa page, Word ug PDF.",
  "photos.number": (n: number) => `litrato ${n}`,
  "photos.gone": "Kini nga litrato napapas na sa mga file sa subject.",
  "photos.captionFor": (name: string) => `Caption sa ${name}`,
  "photos.captionExample": "Pananglitan: Figure 1. Ang set-up",
  "photos.takeOut": "Kuhaa",
  "photos.takeOutNamed": (name: string, part: string) =>
    `Kuhaa ang ${name} sa ${part}`,
  "photos.addTo": (part: string) => `Dugangi og litrato ang ${part}`,
  "photos.pickOne": "O pili og usa nga naa na niini nga subject",
  "photos.choose": "Pili og litrato",
  "photos.sending": (name: string, percent: number) =>
    `Gipadala ang ${name}: ${percent < 100 ? `${percent}%` : "nag-save..."}`,

  // Files
  "files.add": "Dugangi og file",
  "files.types": "Litrato, PDF, Word o PowerPoint, hangtod 25 MB matag usa.",
  "files.retryNamed": (name: string) => `Sulayi pag-usab: ${name}`,
  "files.close": "Sirad-i",
  "files.closeNamed": (name: string) => `Sirad-i ang mensahe bahin sa ${name}`,
  "files.waiting": "Naghulat",
  "files.sendingNamed": (name: string) => `Gipadala ang ${name}`,
  "files.added": (count: number) =>
    count === 1 ? "1 ka file ang nadugang." : `${count} ka file ang nadugang.`,

  // Saved details
  "details.title": "Saved details",
  "details.save": "I-save ang details",
  "details.saved": "Na-save na.",
  "details.fromSettings": (value: string) => `Settings: ${value}`,
  "details.notInSettings": "Wala na-save sa Settings",
  "details.text":
    "Ibutang kini sa Andam sa imong na-save nga trabaho, sama sa header, aron dili na nimo i-type sa buluhaton. Ang subject pwede adunay iyaha. Ang petsa automatic na.",

  // Settings
  "settings.guide": "Unsaon paggamit ang Andam",
  "settings.account": "Account",
  "settings.signedInAs": (email: string) => `Naka-sign in isip ${email}`,
  "language.title": "Pinulongan",
  "language.main": "Pinulongan sa app",
  "language.answers": "Mga tubag sa AI",
  "language.touches": "Bisaya touches",
  "language.touchesNote":
    "Pipila ka linya sa Bisaya, sama sa \"Andam na!\" inig kopya nimo og prompt. Kung off, mogawas sila sa pinulongan sa app.",
  "language.mix": "Isagol og ikaduhang pinulongan",
  "language.noMix": "Walay sagol",
  "language.mixWith": (main: string, mix: string) =>
    `${main} nga sagol og ${mix}`,
  "language.mixNote":
    "Mopasabot ang AI sa sagol nga duha, sama sa Bislish. Ang mga button ug menu magpabilin sa unang pinulongan.",
  "look.title": "Theme",
  "look.color": "Kolor",
  "look.mode": "Light o dark",
  "theme.pink": "Pink",
  "theme.black-and-white": "Itom ug puti",
  "theme.lavender": "Lavender",
  "theme.green": "Berde",
  "mode.light": "Light",
  "mode.dark": "Dark",
  "mode.system": "Sunda ang device",
  "install.title": "I-install sa imong phone",
  "install.iphone":
    "ablihi ang Andam sa Safari, i-tap ang Share, dayon Add to Home Screen.",
  "install.android":
    "ablihi ang Andam sa Chrome, i-tap ang tulo ka tuldok, dayon Install app o Add to Home screen.",
  "install.signIn":
    "Basin mangayo ang na-install nga app nga mo-sign in ka pag-usab.",

  // New prompt
  "formats.editTitle": "Usba ang format",
  "formats.edit": "Usba kining format",
  "formats.edited": "Dili na pareho sa sinugdanang format.",
  "formats.keep": "Dili, ayaw usba",
  "formats.name": "Ngalan",
  "formats.partsNote": "Usba kung unsa ang ipasulat sa AI sa matag bahin. Ang mga bahin ug ang ilang han-ay dili mausab.",
  "formats.rules": "Mga lagda",
  "formats.rulesNote": "Usa ka lagda sa matag linya. Kanunay ingnon sa app ang AI nga dili gyud mohimo-himo sa imong kaugalingong resulta.",
  "formats.save": "I-save ang format",
  "formats.saved": "Na-save. Gamiton na kini sa mga prompt.",
  "formats.use": "Gamita kining format",
  "formats.reset": "Ibalik sa orihinal",
  "formats.resetSure": "Oo, ibalik",
  "formats.resetting": "Ginabalik...",
  "formats.resetNote": "Ibalik niini ang sinugdanang format ug mawala ang imong mga giusab.",
  "formats.resetDone": "Nabalik. Mao na usab kini ang sinugdanang format.",

  // Own formats
  "own.make": "Paghimo og imong kaugalingong format",
  "own.title": "Paghimo og imong kaugalingong format",
  "own.editTitle": "Usba ang imong format",
  "own.intro": "Para sa buluhaton nga walay mohaom nga format diri. Hatagi og ngalan, ilista ang mga bahin sa han-ay, ug isulti kung unsay sulod sa matag usa.",
  "own.group": "Imong kaugalingong mga format",
  "own.start": "Sugdi gikan sa",
  "own.blank": "Blangko nga page",
  "own.go": "Sugdi",
  "own.copyOf": (name: string) => `Kopya sa ${name}`,
  "own.copyName": (name: string) => `${name} (akong kopya)`,
  "own.partsNote": "Ang matag bahin usa ka heading sa buluhaton, niini nga han-ay.",
  "own.part": (n: number) => `Bahin ${n}`,
  "own.partTitle": "Titulo",
  "own.filledBy": "Kinsay mopuno",
  "own.byAi": "Ang AI ang mosulat",
  "own.byResult": "Akong kaugalingong data, kopyahon gyud",
  "own.byFile": "Akong mga litrato o scan",
  "own.instructions": "Unsay sulod niini nga bahin",
  "own.savedNote": (labels: string) => `Pun-on gikan sa imong na-save nga detalye: ${labels}.`,
  "own.moveUp": "Ibalhin pataas",
  "own.moveDown": "Ibalhin paubos",
  "own.remove": "Tangtanga",
  "own.moveUpNamed": (n: number) => `Ibalhin pataas: bahin ${n}`,
  "own.moveDownNamed": (n: number) => `Ibalhin paubos: bahin ${n}`,
  "own.removeNamed": (n: number) => `Tangtanga ang bahin ${n}`,
  "own.addPart": "Dugangi og bahin",
  "own.save": "I-save ug gamita",
  "own.saveChanges": "I-save ang format",
  "own.deleteNote": "Kung papason ni nga format, magpabilin ang mga buluhaton nga imong na-save gamit niini.",
  "color.title": "Kolor",
  "color.none": "Walay kolor",
  "color.red": "Pula",
  "color.orange": "Orange",
  "color.yellow": "Dalag",
  "color.green": "Berde",
  "color.teal": "Teal",
  "color.blue": "Asul",
  "color.purple": "Ube",
  "color.pink": "Pink",
  "load.title": "I-set up gikan sa imong study load",
  "load.intro": "Pilia ang PDF sa study load gikan sa portal sa imong eskwelahan. Basahon sa Andam ang mga subject ug ilang schedule, ug susihon nimo ang matag linya sa dili pa ma-save. Magpabilin ang file sa imong device, ug dili gyud tipigan ang imong ngalan, ID ug bayronon.",
  "load.file": "Study load (PDF)",
  "load.fileNote": "Gamita ang PDF gikan sa portal sa imong eskwelahan. Kon printed, i-scan kini isip PDF gamit ang scanner app nga makabasa og sulat.",
  "load.reading": "Ginabasa ang file...",
  "load.notPdf": "Pilia ang usa ka PDF file.",
  "load.tooBig": "Labaw sa 10 MB kini nga file. Gamita ang PDF gikan sa portal sa imong eskwelahan.",
  "load.unreadable": "Dili mabasa kini nga file. Gamita ang PDF gikan sa portal sa imong eskwelahan, o i-paste ang lista sa subject sa ubos.",
  "load.noText": "Walay sulat nga mabasa niini nga PDF, sama sa scan nga na-save isip hulagway. I-scan usab gamit ang app nga makabasa og sulat (OCR), gamita ang PDF gikan sa portal, o i-paste ang lista sa subject sa ubos.",
  "load.noSubjects": "Walay subject nga nakit-an. Susiha nga study load nimo kini, o i-paste ang lista sa subject sa ubos, usa ka subject matag linya.",
  "load.paste": "O i-paste ang lista sa subject",
  "load.pasteNote": "Usa ka subject matag linya, sugod sa code niini, sama sa: IT 316 Systems Integration 3 MW 7:30-9:00 AM NGE 301",
  "load.read": "Basaha ang lista",
  "load.check": "Susiha ang matag subject. Ayoha ang ngalan o schedule nga sayop ang pagkabasa, ug tangtangi ang tsek sa wala nimo gikuha.",
  "load.keep": "I-set up kini nga subject",
  "load.name": "Ngalan sa subject",
  "load.updates": "Naa kay subject nga ingon ani ang ngalan. Makuha niini kini nga schedule, ug kolor kon wala pa. Wala nay laing mausab.",
  "load.days": "Adlaw",
  "load.time": "Oras",
  "load.room": "Kwarto",
  "load.setUp": (count: number) => `I-set up ang ${count} ka subject`,
  "load.pasteEmpty": "I-paste una ang lista sa subject.",
  "load.addTime": "Dugangi og oras sa klase",
  "load.removeTime": "Tangtanga",
  "load.removeTimeNamed": (n: number) => `Tangtanga ang oras sa klase ${n}`,
  "load.addSubject": "Dugangi og subject nga nalaktawan",
  "load.startOver": "Sugod pag-usab",
  "load.done": (count: number) => `Na-set up na ang ${count} ka subject.`,
  "load.seeSubjects": "Tan-awa ang imong mga subject",
  "spaces.fromLoad": "I-set up gikan sa imong study load",

  // Today on Home and class times
  "today.title": "Karong adlawa",
  "today.date": (date: string) => formatDay(date, undefined, DAYS),
  "today.classes": "Mga klase",
  "today.now": "Karon",
  "today.noClasses": "Walay klase karon.",
  "today.noSchedule": "Ibutang ang oras sa klase sa imong mga subject, ug ang klase karon makita diri.",
  "today.addTimes": "Adto sa imong mga subject",
  "today.due": "Deadline karon",
  "today.nothingDue": "Walay deadline karon.",
  "today.late": (count: number) => `${count} ka buluhaton nga late na`,
  "today.seeTasks": "Tan-awa ang imong mga buluhaton",
  "schedule.title": "Oras sa klase",
  "schedule.note": "Isulat ang adlaw sama sa MWF, TTh o Sat, ug ang oras sama sa 7:30-9:00 AM. Ang Home magpakita sa matag klase sa iyang mga adlaw.",
  "schedule.none": "Wala pay oras sa klase.",
  "schedule.reads": (days: string) =>
    `Nabasa nga ${[...days].map((d) => DAYS.days[Number(d)]).filter(Boolean).join(", ")}`,
  "schedule.unreadable": "Dili pa mabasa kini nga mga adlaw.",
  "schedule.timeUnreadable": "Dili pa mabasa kini nga oras.",
  "today.unread": "Naay oras sa klase nga dili mabasa, mao nga wala gipakita. Ayuha diri:",
  "schedule.save": "I-save ang oras sa klase",
  "schedule.saved": "Na-save ang oras sa klase.",
  "fill.back": "Tanang format",
  "fill.task": "Unsa ang buluhaton?",
  "fill.clear": "Limpyohi",
  "fill.undoClear": "Ibalik",
  "fill.taskExample":
    "Pananglitan: Himoa ang Activity 4 gikan sa litrato nga akong i-attach. Tubaga ang matag pangutana sa simple nga Bisaya.",
  "fill.kept":
    "Niini nga device lang matipig, hangtod imong limpyohan o mo-sign out ka.",
  "fill.typeTask": "I-type usa kung unsa ang buluhaton.",
  "fill.filesTitle": (template: string) => `${template} files`,
  "fill.copy": "Kopyaha ang prompt",
  "fill.copied": "Andam na! Nakopya na. I-paste na sa imong AI chat.",
  "fill.blocked":
    "Gibabagan sa imong browser ang pagkopya. Napili na ang prompt sa ubos, busa kopyaha kini nimo.",
  "fill.attach":
    "I-attach pud sa chat ang imong mga litrato o file. Dili sila apil sa prompt.",
  "fill.attachResults": (parts: string) =>
    `Kung andam na ang imong resulta para sa ${parts}, i-attach pud ang litrato niini.`,
  "fill.photosNotNeeded": (parts: string) =>
    `Dili kinahanglan sa chat ang imong mga litrato para sa ${parts}.`,
  "fill.prompt": "Imong prompt",
  "fill.parts": "Mga bahin niini nga format",
  "fill.blankSaved":
    "Dinhi mosulod ang imong saved details. Dili kini isulat sa AI, busa dili na nimo i-type.",
  "fill.blankFile":
    "Dinhi mosulod ang imong kaugalingong litrato. Biyaan kini sa AI nga blangko.",
  "fill.blankResult":
    "Imong kaugalingong resulta. I-attach ang litrato niini, ug kopyahon kini sa AI sakto gyud.",
  "fill.notSaved": (labels: string) => `Wala pa na-save: ${labels}.`,
  "fill.addInSettings": "Idugang sa Settings",
  "fill.changeInSettings": "Usba sa Settings",
  "fill.ai": "AI help",
  "fill.aiWrite": "Isulat dinhi",
  "fill.aiWriting": "Ginasulat pa...",
  "fill.aiLeft": (left: number, limit: number) =>
    `${left} sa ${limit} ka AI nga tubag ang nabilin karon.`,
  "fill.aiNote":
    "Ang imong buluhaton ra ang ipadala sa Groq, usa ka libre nga AI. Ang imong mga file ug litrato magpabilin dinhi.",
  "fill.aiNoResults": (parts: string) =>
    `Dili makita sa AI help ang imong mga file, busa blangko ang ${parts}. Gamita ang Send to AI o ang imong kaugalingong AI chat para niini.`,
  "fill.aiDone": "Human na. Ania sa ubos ang tubag. Susiha, dayon i-save.",
  "fill.aiCut": "Nahunong ang tubag sa wala pa matapos. Susiha kung unsay kulang, o sulayi ang mas mubo nga buluhaton.",
  "fill.aiUndo": "Ibalik ang imong tubag kaniadto",
  "module.study": "Pagtuon",
  "module.studyAbout": "Reviewer, quiz, simple notes ug flashcards gikan sa imong mga module.",
  "module.writing": "Pagsulat",
  "module.writingAbout": "Sulat, script ug paglimpyo sa imong kaugalingong tubag.",
  "module.teaching": "Pagtudlo",
  "module.teachingAbout": "Mga test para sa imong mga estudyante, nga adunay answer key ug table of specifications.",
  "module.group": "Lider sa grupo",
  "module.groupAbout": "Peer rating sheet. Aron ihatag ang mga bahin sa imong grupo isip usa ka file, gamita ang Tipona sa page sa subject.",
  "module.research": "Research ug field study",
  "module.researchAbout": "Research outline, consent letter, observation log ug reflection journal. Kopyahon ra gyud ang imong kaugalingong notes sama sa pagkasulat.",
  "module.more": "Ubang format",
  "together.link": "Tipona",
  "together.title": "Tiponon ang na-save nga trabaho",
  "together.intro":
    "I-tsek ang mga trabaho sumala sa han-ay. Ma-download sila isip usa ka PDF o Word file, nga adunay linya sa matag usa, ug walay pulong nga madugang.",
  "together.fileName": "Ngalan sa file",
  "together.place": (place: number) => `Ika-${place} sa file`,
  "together.picked": (count: number) => `${count} ang napili`,
  "together.pickOne": "I-tsek una ang usa ka trabaho aron ma-download.",
  "together.back": "Balik sa subject",
  "together.more": (count: number) => `Ang ${count} ra ka pinakabag-o nga trabaho ang makita.`,
  "quiz.take": "Tubaga ang quiz",
  "quiz.check": "Susiha ang akong mga tubag",
  "quiz.again": "Sulayi pag-usab",
  "quiz.score": (score: number, total: number) => `Nakuha nimo ang ${score} sa ${total}.`,
  "quiz.right": "Sakto.",
  "quiz.wrong": (answer: string) => `Dili pa sakto. Ang tubag kay ${answer}.`,
  "make.title": "Tun-i gikan niini",
  "make.note": "Ang AI help maghimo og flashcards o quiz gikan niining sulat ug i-save kini isip bag-ong work. Mogamit kini og usa sa mga tubag karong adlawa, ug kining sulat, ang titulo niini ug ang ngalan sa subject ra ang ipadala.",
  "make.tooLong": "Taas kaayo kining work para sa AI help. Paghimo og flashcards o quiz gikan sa work nga 12,000 ka letra o mubo pa.",
  "make.flashcards": "Himoa og flashcards",
  "make.quiz": "Himoa og quiz",
  "make.making": "Ginahimo...",
  "study.pageTitle": "Pagtuon",
  "study.pageText": "Ang imong na-save nga mga quiz ug flashcards, ang pinakabag-o una.",
  "study.open": "Ablihi ang Pagtuon, imong mga quiz ug flashcards",
  "study.quizzes": "Mga quiz",
  "study.flashcardSets": "Flashcards",
  "study.empty": "Wala pay quiz o flashcards",
  "study.emptyText": "Ablihi ang na-save nga notes o reviewer ug i-tap ang Himoa og flashcards o Himoa og quiz. O i-save gikan sa Quiz o Flashcards nga format.",
  "make.cut": "Naputol ang tubag sa wala pa matapos, busa basin kulang ang bahin niini. Na-save kini isip bag-ong work.",
  "make.openCut": "Ablihi aron susihon",
  "study.emptyTextNoAi": "Pag-save og usa gikan sa Quiz o Flashcards nga format, ug makita kini dinhi.",
  "study.cards": "Tun-i ang mga card",
  "study.count": (card: number, total: number) => `Card ${card} sa ${total}`,
  "study.show": "Ipakita ang tubag",
  "study.hide": "Ipakita ang pangutana",
  "study.next": "Sunod nga card",
  "study.previous": "Miaging card",
  "answer.title": "I-save ang tubag",
  "answer.text":
    "Sa chat, gamita ang copy button sa ubos sa tubag, aron maapil ang mga heading ug table. Dayon i-paste dinhi.",
  "answer.label": "Ang tubag",
  "answer.titleExample": "Pananglitan: Activity 4",
  "answer.checked": (parts: string) =>
    `Gi-check nako ang ${parts}: ang matag value parehas sa akong kaugalingong resulta, o blangko pa.`,
  "send.title": "Mga file nga ipadala (kung gusto)",
  "send.fromSpace": "Gikan niini nga subject. Pagdugang pa sa iyang page.",
  "send.toApp": "Ipadala sa AI app",
  "send.getting": "Giandam ang mga file...",
  "send.onePdf": "I-save isip usa ka PDF",
  "send.notLoaded": (names: string) =>
    `Wala na-load kini: ${names}. Tan-awa ang imong connection ug sulayi pag-usab.`,
  "send.filesFailed":
    "Wala na-load ang imong mga file. Tan-awa ang imong connection ug sulayi pag-usab.",
  "send.attachYourself": (names: string) =>
    `Ikaw na ang mo-attach niini sa chat: ${names}.`,
  "send.sent":
    "Napadala na. Nakopya pud ang prompt, busa i-paste kung wala kini maapil sa app.",
  "send.onlyPrompt":
    "Ang prompt ra ang napadala, kay dili makapadala niini nga mga file ang phone.",
  "send.tapAgain":
    "Andam na ang imong mga file. I-tap pag-usab ang Ipadala sa AI app.",
  "send.failed":
    "Wala nahuman ang pagpadala. Kopyaha ang prompt ug i-attach ang imong mga file sa chat.",
  "send.pdfSaved": "Na-save na. I-attach ang PDF sa imong AI chat.",
  "send.noPdf": "Walay PDF nga na-save.",
  "send.pdfFailed": (count: number) =>
    count === 1
      ? "1 ka file ang wala na-load o wala mabasa, busa wala kini apil."
      : `${count} ka file ang wala na-load o wala mabasa, busa wala sila apil.`,
  "send.pdfNotMade":
    "Wala nahimo ang PDF. Tan-awa ang imong connection ug sulayi pag-usab.",

  // Messages from the server
  "msg.formatName": "I-type ang ngalan sa format.",
  "msg.partInstructions": "I-type ang instruksiyon sa matag bahin.",
  "msg.partLength": "Gamit og 2000 ka letra o mubo pa sa matag bahin.",
  "msg.ruleLength": "Gamit og 500 ka letra o mubo pa sa matag lagda.",
  "msg.tooManyRules": "Gamit og 20 ka lagda o gamay pa.",
  "msg.partTitle": "Isulat ang titulo sa matag bahin.",
  "msg.partTitleLength": "Gamit og 120 ka letra o gamay pa sa matag titulo.",
  "msg.partTitlesSame": "Hatagi og kaugalingong titulo ang matag bahin.",
  "msg.noParts": "Dugangi og bisan usa ka bahin.",
  "msg.tooManyParts": "Gamit og 30 ka bahin o gamay pa.",
  "msg.aiOffShort": "Sirado sa pagkakaron ang AI help.",
  "msg.aiUsedUpShort": "Nagamit na nimo tanan nga AI help karong adlawa. Sulayi usab ugma.",
  "msg.aiBusyShort": "Busy ang libre nga AI karon. Sulayi usab human sa usa ka minuto.",
  "msg.aiWorkTooLong": "Taas kaayo kining work para sa AI help. Gamit og 12,000 ka letra o mubo pa.",
  "msg.aiFailedShort": "Wala molihok ang AI help karon. Sulayi usab.",
  "msg.noFormat": "Wala pa kini nga format sa imong mga format.",
  "msg.loadName": "I-type ang ngalan sa matag subject nga imong gitipigan.",
  "msg.loadNone": "Pagbilin og bisan usa ka subject.",
  "msg.loadMany": "Gamit og 20 ka subject o gamay pa.",
  "msg.loadColor": "Pilia ang usa sa mga kolor.",
  "msg.loadLong": "Gamit og 40 ka letra o mubo pa sa matag adlaw, oras ug kwarto.",
  "msg.loadTimes": "Gamit og 4 ka oras sa klase o gamay pa sa matag subject.",
  "msg.scheduleDays": "Isulat ang adlaw sama sa MWF, TTh o Sat.",
  "msg.scheduleTime": "Isulat ang oras sama sa 7:30-9:00 AM.",
  "msg.gone": "Wala na ni dinhi. I-reload ang page.",
  "msg.notSaved": "Wala na-save. Palihug sulayi pag-usab.",
  "msg.notSavedConnection":
    "Wala na-save. Tan-awa ang imong connection ug sulayi pag-usab.",
  "msg.didNotWork":
    "Wala ni molampos. Tan-awa ang imong connection ug sulayi pag-usab. Kung magbalik-balik, i-reload ang page.",
  "msg.spaceName": "I-type ang ngalan sa subject.",
  "msg.spaceNameLength": "Gamit og ngalan nga 80 ka letra o mubo pa.",
  "msg.taskText": "I-type kung unsa ang buluhaton.",
  "msg.taskLength": "Gamit og 200 ka letra o mubo pa.",
  "msg.pickDate": "Pili og petsa sa kalendaryo.",
  "msg.title": "I-type ang titulo.",
  "msg.titleLength": "Gamit og titulo nga 200 ka letra o mubo pa.",
  "msg.pasteWork": "I-paste usa ang nahuman nga trabaho.",
  "msg.workLength": "Taas kaayo kini. Gamit og 200,000 ka letra o mubo pa.",
  "msg.captionLength": "Gamit og caption nga 300 ka letra o mubo pa.",
  "msg.tooManyPhotos": "Gamit og 40 ka litrato o gamay pa.",
  "msg.detailLength": "Gamit og 2000 ka letra o mubo pa sa matag detail.",
  "msg.tooManyDetails": "Daghan kaayo og details.",
  "msg.mixSame": "Pili og ikaduhang pinulongan nga lahi sa una.",
  "msg.fileNotAdded": "Dili madugang kini nga file.",
  "msg.uploadNotStarted": "Wala nagsugod ang upload. Palihug sulayi pag-usab.",
  "msg.fileType":
    "Dili madugang kini nga klase. Gamit og litrato, PDF, Word o PowerPoint file.",
  "msg.fileEmpty": "Walay sulod kini nga file.",
  "msg.fileTooBig": "Labaw sa 25 MB kini nga file. Gamit og mas gamay.",
  "msg.notAdded": "Wala nadugang. Palihug sulayi pag-usab.",
  "msg.notAddedConnection":
    "Wala nadugang. Tan-awa ang imong connection ug sulayi pag-usab.",
  "msg.usePhoto": "gamit og JPG, PNG o WebP nga litrato.",
  "msg.aiOff": "Sirado sa pagkakaron ang AI help. Kopyaha ang prompt ug i-paste sa imong AI chat.",
  "msg.aiUsedUp": "Nagamit na nimo tanan nga AI help karong adlawa. Kopyaha ang prompt ug i-paste sa imong AI chat.",
  "msg.aiBusy": "Busy ang libre nga AI karon. Sulayi usab human sa usa ka minuto, o kopyaha ang prompt.",
  "msg.aiTooLong": "Taas kaayo kini nga buluhaton para sa AI help. Mubo-a, o kopyaha ang prompt.",
  "msg.aiFailed": "Wala molihok ang AI help karon. Sulayi usab, o kopyaha ang prompt.",
  "msg.aiTaskLength": "Gamit og 12,000 ka letra o mubo pa para sa AI help.",
};
