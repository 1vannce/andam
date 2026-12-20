import { type DayNames, formatDay } from "@/lib/tasks";
import type { Strings } from "./en";

// All app text in Tagalog.
// NEEDS CHECK: Clabelle checks this wording before it ships to anyone else.
// Product words (subject, format, prompt, AI) stay in English, as in the design guide.

// Short names for dates, Sunday first.
const DAYS: DayNames = {
  days: ["Lin", "Lun", "Mar", "Miy", "Huw", "Biy", "Sab"],
  months: ["Ene", "Peb", "Mar", "Abr", "May", "Hun", "Hul", "Ago", "Set", "Okt", "Nob", "Dis"],
};

export const tl: Strings = {
  // App shell
  "app.skip": "Pumunta sa page",
  "nav.main": "Main",
  "nav.home": "Home",
  "nav.spaces": "Subjects",
  "nav.items": "Mga naka-save",
  "nav.tasks": "Mga gawain",
  "nav.formats": "Mga format",
  "nav.settings": "Settings",

  // Shared
  "common.loading": "Naglo-load...",
  "common.stillLoading": "Sandali lang...",
  "common.back": "Bumalik",
  "delete.start": "Burahin",
  "delete.sure": "Oo, burahin",
  "delete.busy": "Binubura...",
  "delete.named": (label: string, name: string) => `${label}: ${name}`,
  "signOut.start": "Mag-sign out",
  "signOut.busy": "Nagsa-sign out...",
  "notHere.title": "Wala ang page na ito",
  "notHere.text": "Baka luma na ang link, o natanggal na ang item.",
  "notHere.home": "Bumalik sa Home",
  "error.title": "Hindi ito nag-load",
  "error.text":
    "Tingnan ang iyong connection, saka subukan ulit. Nasa device pa ang tinype mo.",
  "error.retry": "Subukan ulit",
  "space.optional": "Subject (kung gusto)",
  "space.none": "Walang subject",
  "space.archivedMark": " (naka-archive)",

  // Guide
  "guide.pickTitle": "Pumili ng format",
  "guide.pickText":
    "Alam ng bawat isa ang ayos ng isang uri ng gawain. I-tap ito sa Home at i-type kung ano ang gawain.",
  "guide.copyTitle": "Kopyahin ang prompt",
  "guide.copyText":
    "I-paste ito sa iyong AI chat, at i-attach doon ang iyong mga litrato o file.",
  "guide.saveTitle": "I-save ang sagot",
  "guide.saveText":
    "I-paste dito ang sagot at i-save. Saka i-download bilang Word o PDF, at ikaw na ang magpupuno sa mga bahaging may BLANK.",
  "guide.show": "Ipakita ang gabay",
  "guide.step": (step: number, total: number) => `Hakbang ${step} sa ${total}`,
  "guide.skip": "Laktawan",
  "guide.next": "Susunod",
  "guide.done": "Tapos na",

  // Home
  "home.greeting": (name: string) =>
    name ? `Kumusta, ${name}!` : "Kumusta!",
  "home.question": "Handa ka na?",
  "home.noTemplates": "Wala pang format",
  "home.noTemplatesText":
    "Nagtatago ang format ng ayos ng isang uri ng gawain, gaya ng report na may 5 bahagi. Idinadagdag ang sa iyo pag nag-sign in ka, kaya mag-sign out at sign in ulit para makuha ang mga ito.",
  "home.start": "Pumili ng format para magsimula",
  "home.seeFormats": "Tingnan ang iyong mga format",
  "home.startText": "Dito lalabas ang iyong naka-save na gawa.",
  "home.seeAll": "Tingnan lahat",
  "home.open": "Buksan ang Andam",
  "common.save": "I-save",
  "common.saving": "Sine-save...",
  "common.cancel": "Huwag na",
  "common.adding": "Idinadagdag...",
  "common.archived": "Naka-archive",
  "common.archivedCount": (count: number) => `Naka-archive (${count})`,

  // Spaces
  "spaces.intro":
    "Isang subject sa bawat bagay na ginagawa mo, gaya ng klase o project.",
  "spaces.empty": "Wala pang subject",
  "spaces.emptyText":
    "Idagdag ang una mong subject para nasa iisang lugar ang mga file nito.",
  "spaces.pick":
    "Pumili ng subject para makita dito ang naka-save na gawa, mga file at gawain nito.",
  "spaces.newName": "Pangalan ng bagong subject",
  "spaces.add": "Magdagdag ng subject",
  "spaces.rename": "Palitan ang pangalan",
  "spaces.renameNamed": (name: string) => `Palitan ang pangalan ng ${name}`,
  "spaces.archive": "I-archive",
  "spaces.archiveNamed": (name: string) => `I-archive ang ${name}`,
  "spaces.restore": "Ibalik",
  "spaces.restoreNamed": (name: string) => `Ibalik ang ${name}`,
  "spaces.newNameFor": (name: string) => `Bagong pangalan ng ${name}`,
  "spaces.all": "Lahat ng subjects",
  "spaces.noWork":
    "Wala pa. Piliin ang subject na ito pag nagpuno ka ng format, saka i-save ang sagot.",
  "spaces.files": "Mga file",
  "spaces.detailsText":
    "Para sa gawa sa subject na ito lang. Iwanang blangko para gamitin ang nasa Settings.",

  // Tasks
  "tasks.task": "Gawain",
  "tasks.dueOptional": "Deadline (kung gusto)",
  "tasks.add": "Magdagdag ng gawain",
  "tasks.empty": "Wala kang gawain ngayon",
  "tasks.emptyText": "Enjoy ang pahinga.",
  "tasks.emptySubject": "Wala pang gawain sa subject na ito",
  "tasks.emptySubjectText": "Lalabas sa page na ito ang idadagdag mo dito.",
  "tasks.allDone": "Tapos na lahat.",
  "tasks.doneCount": (count: number) => `Tapos na (${count})`,
  "tasks.overdue": (date: string, today?: string) =>
    `Lampas na: ${formatDay(date, today, DAYS)}`,
  "tasks.today": (date: string, today?: string) =>
    `Ngayon: ${formatDay(date, today, DAYS)}`,
  "tasks.due": (date: string, today?: string) =>
    `Deadline ${formatDay(date, today, DAYS)}`,
  "tasks.statusOf": (title: string) => `Status ng ${title}`,
  "tasks.edit": "Baguhin",
  "tasks.editNamed": (title: string) => `Baguhin ang ${title}`,
  "status.todo": "Gagawin",
  "status.doing": "Ginagawa",
  "status.done": "Tapos na",

  // Saved work
  "items.empty": "Wala pa. Wala pang naka-save na gawa",
  "items.emptyText":
    "Pumili ng format sa Home, kopyahin ang prompt sa iyong AI chat, saka i-paste dito ang sagot at i-save.",
  "items.pickFormat": "Pumili ng format",
  "items.pick":
    "Pumili ng naka-save na gawa para basahin, baguhin o i-download dito.",
  "items.all": "Lahat ng naka-save na gawa",
  "download.label": "I-download",
  "download.paper": "Papel",
  "download.kind": (kind: string) => `I-download ang ${kind} file`,
  "download.making": "Ginagawa...",
  "download.failed":
    "Hindi nagawa ang file. Tingnan ang iyong connection at subukan ulit. Kung paulit-ulit, i-reload ang page.",
  "download.missing": (characters: string) =>
    `Hindi maipakita ng PDF ang ${characters} at kahon ang lalabas. Gamitin ang Word file para dito.`,
  "download.photosFailed": (count: number) =>
    `${count === 1 ? "1 litrato" : `${count} litrato`} ang hindi nag-load at may dilaw na marka sa file. Tingnan ang iyong connection at i-download ulit.`,
  "finish.download": (title: string, kind: string) =>
    `Andam na! Nandito na ang ${kind} file ng ${title}.`,
  "finish.sent":
    "Andam na! Naipadala na sa AI app ang iyong mga file. Nakopya rin ang prompt, kaya i-paste ito kung hindi naisama ng app.",
  "paper.a4": "A4",
  "paper.short": "Short (8.5 x 11 in)",
  "work.detailsKept":
    "Ang mga bahagi gaya ng header ay gumagamit ng iyong saved details noong araw na sinave mo ito.",
  "work.notSaved": (labels: string) =>
    `Hindi pa naka-save: ${labels}. Dilaw na blangko ang lalabas.`,
  "work.addInSettings": "Idagdag sa Settings",
  "work.orIn": " o sa ",
  "work.editTitle": "Baguhin ang naka-save na gawa",
  "work.title": "Pamagat",
  "work.text": "Laman",
  "work.marks":
    "Ang # ay gumagawa ng heading, ang **dalawang bituin** ay bold, at ang - ay listahan.",
  "work.addedToSpace": (file: string) =>
    `Naidagdag ang ${file} sa mga file ng subject. Piliin ito sa listahan.`,
  "photos.title": "Iyong mga litrato",
  "photos.needSpace":
    "Ilagay muna ang gawang ito sa isang subject, gamit ang Baguhin sa ibaba. Doon sa mga file nito itatago ang iyong mga litrato.",
  "photos.intro":
    "Isinasama sila nang buo, sa dulo ng bawat bahagi, sa page, Word at PDF.",
  "photos.number": (n: number) => `litrato ${n}`,
  "photos.gone": "Nabura na ang litratong ito sa mga file ng subject.",
  "photos.captionFor": (name: string) => `Caption ng ${name}`,
  "photos.captionExample": "Halimbawa: Figure 1. Ang set-up",
  "photos.takeOut": "Alisin",
  "photos.takeOutNamed": (name: string, part: string) =>
    `Alisin ang ${name} sa ${part}`,
  "photos.addTo": (part: string) => `Magdagdag ng litrato sa ${part}`,
  "photos.pickOne": "O pumili ng isang nasa subject na ito",
  "photos.choose": "Pumili ng litrato",
  "photos.sending": (name: string, percent: number) =>
    `Ipinapadala ang ${name}: ${percent < 100 ? `${percent}%` : "sine-save..."}`,

  // Files
  "files.add": "Magdagdag ng file",
  "files.types": "Litrato, PDF, Word o PowerPoint, hanggang 25 MB bawat isa.",
  "files.retryNamed": (name: string) => `Subukan ulit: ${name}`,
  "files.close": "Isara",
  "files.closeNamed": (name: string) => `Isara ang mensahe tungkol sa ${name}`,
  "files.waiting": "Naghihintay",
  "files.sendingNamed": (name: string) => `Ipinapadala ang ${name}`,
  "files.added": (count: number) =>
    count === 1 ? "1 file ang naidagdag." : `${count} file ang naidagdag.`,

  // Saved details
  "details.title": "Saved details",
  "details.save": "I-save ang details",
  "details.saved": "Na-save na.",
  "details.fromSettings": (value: string) => `Settings: ${value}`,
  "details.notInSettings": "Hindi naka-save sa Settings",
  "details.text":
    "Inilalagay ito ng Andam sa iyong naka-save na gawa, gaya ng sa header, para hindi mo na i-type sa gawain. Puwedeng may sariling ganito ang isang subject. Kusang nilalagay ang petsa.",

  // Settings
  "settings.guide": "Paano gamitin ang Andam",
  "settings.account": "Account",
  "settings.signedInAs": (email: string) => `Naka-sign in bilang ${email}`,
  "language.title": "Wika",
  "language.main": "Wika ng app",
  "language.answers": "Mga sagot ng AI",
  "language.touches": "Bisaya touches",
  "language.touchesNote":
    "Ilang linya sa Bisaya, gaya ng \"Andam na!\" pag kinopya mo ang prompt. Kapag naka-off, nasa wika ng app ang mga ito.",
  "language.mix": "Maghalo ng pangalawang wika",
  "language.noMix": "Walang halo",
  "language.mixWith": (main: string, mix: string) =>
    `${main} na may halong ${mix}`,
  "language.mixNote":
    "Magpapaliwanag ang AI sa halo ng dalawa, gaya ng Taglish. Mananatili sa unang wika ang mga button at menu.",
  "look.title": "Theme",
  "look.color": "Kulay",
  "look.mode": "Light o dark",
  "theme.pink": "Pink",
  "theme.black-and-white": "Itim at puti",
  "theme.lavender": "Lavender",
  "theme.green": "Berde",
  "mode.light": "Light",
  "mode.dark": "Dark",
  "mode.system": "Sundin ang device",
  "install.title": "I-install sa iyong phone",
  "install.iphone":
    "buksan ang Andam sa Safari, i-tap ang Share, saka Add to Home Screen.",
  "install.android":
    "buksan ang Andam sa Chrome, i-tap ang tatlong tuldok, saka Install app o Add to Home screen.",
  "install.signIn":
    "Baka hilingin ng na-install na app na mag-sign in ka ulit.",

  // New prompt
  "formats.editTitle": "Baguhin ang format",
  "formats.edit": "Baguhin ang format na ito",
  "formats.edited": "Hindi na kapareho ng panimulang format.",
  "formats.keep": "Huwag, panatilihin",
  "formats.name": "Pangalan",
  "formats.partsNote": "Baguhin kung ano ang ipasusulat sa AI sa bawat bahagi. Hindi nagbabago ang mga bahagi at ang ayos nila.",
  "formats.rules": "Mga tuntunin",
  "formats.rulesNote": "Isang tuntunin bawat linya. Laging sinasabi ng app sa AI na huwag gumawa-gawa ng sarili mong resulta.",
  "formats.save": "I-save ang format",
  "formats.saved": "Na-save. Gagamitin na ito sa mga prompt.",
  "formats.use": "Gamitin ang format na ito",
  "formats.reset": "Ibalik sa orihinal",
  "formats.resetSure": "Oo, ibalik",
  "formats.resetting": "Ibinabalik...",
  "formats.resetNote": "Ibinabalik nito ang panimulang format at aalisin ang mga binago mo.",
  "formats.resetDone": "Naibalik. Ito na ulit ang panimulang format.",

  // Own formats
  "own.make": "Gumawa ng sarili mong format",
  "own.title": "Gumawa ng sarili mong format",
  "own.editTitle": "Baguhin ang iyong format",
  "own.intro": "Para sa gawaing walang tugmang format dito. Pangalanan ito, ilista ang mga bahagi nang sunod-sunod, at sabihin kung ano ang laman ng bawat isa.",
  "own.group": "Sarili mong mga format",
  "own.start": "Simulan mula sa",
  "own.blank": "Blangkong page",
  "own.go": "Simulan",
  "own.copyOf": (name: string) => `Kopya ng ${name}`,
  "own.copyName": (name: string) => `${name} (aking kopya)`,
  "own.partsNote": "Ang bawat bahagi ay isang heading sa gawa, sa ganitong pagkakasunod.",
  "own.part": (n: number) => `Bahagi ${n}`,
  "own.partTitle": "Pamagat",
  "own.filledBy": "Sino ang pupuno",
  "own.byAi": "Ang AI ang susulat",
  "own.byResult": "Sarili kong data, kokopyahin nang eksakto",
  "own.byFile": "Aking mga larawan o scan",
  "own.instructions": "Ano ang laman ng bahaging ito",
  "own.savedNote": (labels: string) => `Pupunan mula sa iyong naka-save na detalye: ${labels}.`,
  "own.moveUp": "Iakyat",
  "own.moveDown": "Ibaba",
  "own.remove": "Alisin",
  "own.moveUpNamed": (n: number) => `Iakyat: bahagi ${n}`,
  "own.moveDownNamed": (n: number) => `Ibaba: bahagi ${n}`,
  "own.removeNamed": (n: number) => `Alisin ang bahagi ${n}`,
  "own.addPart": "Magdagdag ng bahagi",
  "own.save": "I-save at gamitin",
  "own.saveChanges": "I-save ang format",
  "own.deleteNote": "Kapag binura ang format na ito, mananatili ang mga gawang na-save mo gamit ito.",
  "color.title": "Kulay",
  "color.none": "Walang kulay",
  "color.red": "Pula",
  "color.orange": "Kahel",
  "color.yellow": "Dilaw",
  "color.green": "Berde",
  "color.teal": "Teal",
  "color.blue": "Asul",
  "color.purple": "Lila",
  "color.pink": "Rosas",
  "load.title": "I-set up mula sa iyong study load",
  "load.intro": "Piliin ang PDF ng study load mula sa portal ng iyong paaralan. Babasahin ng Andam ang mga subject at ang schedule nila, at susuriin mo ang bawat linya bago may ma-save. Mananatili ang file sa iyong device, at hindi kailanman itatago ang iyong pangalan, ID at bayarin.",
  "load.file": "Study load (PDF)",
  "load.fileNote": "Gamitin ang PDF mula sa portal ng iyong paaralan. Kung printed, i-scan ito bilang PDF gamit ang scanner app na nakakabasa ng teksto.",
  "load.reading": "Binabasa ang file...",
  "load.notPdf": "Pumili ng PDF file.",
  "load.tooBig": "Lampas 10 MB ang file na ito. Gamitin ang PDF mula sa portal ng iyong paaralan.",
  "load.unreadable": "Hindi mabasa ang file na ito. Gamitin ang PDF mula sa portal ng iyong paaralan, o i-paste ang listahan ng subject sa ibaba.",
  "load.noText": "Walang tekstong mababasa sa PDF na ito, gaya ng scan na na-save bilang larawan. I-scan ulit gamit ang app na nakakabasa ng teksto (OCR), gamitin ang PDF mula sa portal, o i-paste ang listahan ng subject sa ibaba.",
  "load.noSubjects": "Walang nakitang subject. Tingnan kung study load mo ito, o i-paste ang listahan ng subject sa ibaba, isang subject bawat linya.",
  "load.paste": "O i-paste ang listahan ng subject",
  "load.pasteNote": "Isang subject bawat linya, simula sa code nito, gaya ng: IT 316 Systems Integration 3 MW 7:30-9:00 AM NGE 301",
  "load.read": "Basahin ang listahan",
  "load.check": "Suriin ang bawat subject. Ayusin ang pangalan o schedule na mali ang pagkabasa, at alisin ang tsek sa hindi mo kinuha.",
  "load.keep": "I-set up ang subject na ito",
  "load.name": "Pangalan ng subject",
  "load.updates": "May subject ka na ganito ang pangalan. Makukuha nito ang schedule na ito, at kulay kung wala pa. Walang ibang magbabago.",
  "load.days": "Araw",
  "load.time": "Oras",
  "load.room": "Silid",
  "load.setUp": (count: number) => `I-set up ang ${count} subject`,
  "load.pasteEmpty": "I-paste muna ang listahan ng subject.",
  "load.addTime": "Magdagdag ng oras ng klase",
  "load.removeTime": "Alisin",
  "load.removeTimeNamed": (n: number) => `Alisin ang oras ng klase ${n}`,
  "load.addSubject": "Magdagdag ng subject na nalaktawan",
  "load.startOver": "Magsimula ulit",
  "load.done": (count: number) => `Na-set up na ang ${count} subject.`,
  "load.seeSubjects": "Tingnan ang iyong mga subject",
  "spaces.fromLoad": "I-set up mula sa iyong study load",

  // Today on Home and class times
  "today.title": "Ngayong araw",
  "today.date": (date: string) => formatDay(date, undefined, DAYS),
  "today.classes": "Mga klase",
  "today.now": "Ngayon",
  "today.noClasses": "Walang klase ngayon.",
  "today.noSchedule": "Ilagay ang oras ng klase sa iyong mga subject, at makikita rito ang mga klase ngayon.",
  "today.addTimes": "Pumunta sa iyong mga subject",
  "today.due": "Deadline ngayon",
  "today.nothingDue": "Walang deadline ngayon.",
  "today.late": (count: number) => `${count} na gawaing late na`,
  "today.seeTasks": "Tingnan ang iyong mga gawain",
  "schedule.title": "Oras ng klase",
  "schedule.note": "Isulat ang mga araw tulad ng MWF, TTh o Sat, at ang oras tulad ng 7:30-9:00 AM. Ipapakita ng Home ang bawat klase sa mga araw nito.",
  "schedule.none": "Wala pang oras ng klase.",
  "schedule.reads": (days: string) =>
    `Nabasa bilang ${[...days].map((d) => DAYS.days[Number(d)]).filter(Boolean).join(", ")}`,
  "schedule.unreadable": "Hindi pa mabasa ang mga araw na ito.",
  "schedule.timeUnreadable": "Hindi pa mabasa ang oras na ito.",
  "today.unread": "May mga oras ng klase na hindi mabasa, kaya hindi ipinapakita. Ayusin dito:",
  "schedule.save": "I-save ang oras ng klase",
  "schedule.saved": "Na-save ang oras ng klase.",
  "fill.back": "Lahat ng format",
  "fill.task": "Ano ang gawain?",
  "fill.clear": "Burahin",
  "fill.undoClear": "Ibalik",
  "fill.taskExample":
    "Halimbawa: Gawin ang Activity 4 mula sa litratong i-a-attach ko. Sagutin ang bawat tanong sa simpleng Tagalog.",
  "fill.kept":
    "Sa device na ito lang itatago, hanggang burahin mo o mag-sign out ka.",
  "fill.typeTask": "I-type muna kung ano ang gawain.",
  "fill.filesTitle": (template: string) => `${template} files`,
  "fill.copy": "Kopyahin ang prompt",
  "fill.copied": "Andam na! Nakopya na. I-paste na sa iyong AI chat.",
  "fill.blocked":
    "Hinarang ng iyong browser ang pagkopya. Napili na ang prompt sa ibaba, kaya kopyahin mo ito nang mano-mano.",
  "fill.attach":
    "I-attach din sa chat ang iyong mga litrato o file. Hindi sila kasama sa prompt.",
  "fill.attachResults": (parts: string) =>
    `Kung handa na ang resulta mo para sa ${parts}, i-attach din ang litrato nito.`,
  "fill.photosNotNeeded": (parts: string) =>
    `Hindi kailangan sa chat ang iyong mga litrato para sa ${parts}.`,
  "fill.prompt": "Iyong prompt",
  "fill.parts": "Mga bahagi ng format na ito",
  "fill.blankSaved":
    "Dito pupunta ang iyong saved details. Hindi ito isusulat ng AI, kaya hindi mo na kailangang i-type.",
  "fill.blankFile":
    "Dito pupunta ang sarili mong mga litrato. Iiwan itong blangko ng AI.",
  "fill.blankResult":
    "Sarili mong resulta. I-attach ang litrato nito, at kokopyahin ito ng AI nang eksakto.",
  "fill.notSaved": (labels: string) => `Hindi pa naka-save: ${labels}.`,
  "fill.addInSettings": "Idagdag sa Settings",
  "fill.changeInSettings": "Baguhin sa Settings",
  "fill.ai": "AI help",
  "fill.aiWrite": "Isulat dito",
  "fill.aiWriting": "Isinusulat pa...",
  "fill.aiLeft": (left: number, limit: number) =>
    `${left} sa ${limit} na sagot ng AI ang natitira ngayong araw.`,
  "fill.aiNote":
    "Ang iyong gawain lang ang ipinapadala sa Groq, isang libreng AI. Nandito lang ang iyong mga file at litrato.",
  "fill.aiNoResults": (parts: string) =>
    `Hindi nakikita ng AI help ang iyong mga file, kaya blangko ang ${parts}. Gamitin ang Send to AI o ang sarili mong AI chat para rito.`,
  "fill.aiDone": "Tapos na. Nasa ibaba ang sagot. Tingnan ito, saka i-save.",
  "fill.aiCut": "Huminto ang sagot bago matapos. Tingnan kung ano ang kulang, o subukan ang mas maikling gawain.",
  "fill.aiUndo": "Ibalik ang dati mong sagot",
  "module.study": "Pag-aaral",
  "module.studyAbout": "Reviewer, quiz, simple notes at flashcards mula sa iyong mga module.",
  "module.writing": "Pagsulat",
  "module.writingAbout": "Liham, script at paglilinis ng sarili mong sagot.",
  "module.teaching": "Pagtuturo",
  "module.teachingAbout": "Mga test para sa iyong mga estudyante, may answer key at table of specifications.",
  "module.group": "Lider ng grupo",
  "module.groupAbout": "Peer rating sheet. Para maipasa ang mga bahagi ng iyong grupo bilang isang file, gamitin ang Pagsamahin sa page ng subject.",
  "module.research": "Research at field study",
  "module.researchAbout": "Research outline, consent letter, observation log at reflection journal. Kinokopya nang eksakto ang sarili mong notes.",
  "module.more": "Iba pang format",
  "together.link": "Pagsamahin",
  "together.title": "Pagsamahin ang naka-save na gawa",
  "together.intro":
    "I-tsek ang mga gawa ayon sa pagkakasunod. Mada-download sila bilang isang PDF o Word file, may linya sa pagitan ng bawat isa, at walang salitang madadagdag.",
  "together.fileName": "Pangalan ng file",
  "together.place": (place: number) => `Ika-${place} sa file`,
  "together.picked": (count: number) => `${count} ang napili`,
  "together.pickOne": "Mag-tsek muna ng isang gawa para ma-download.",
  "together.back": "Bumalik sa subject",
  "together.more": (count: number) => `Ang ${count} na pinakabagong gawa lang ang makikita.`,
  "quiz.take": "Sagutan ang quiz",
  "quiz.check": "Tingnan ang aking mga sagot",
  "quiz.again": "Subukan ulit",
  "quiz.score": (score: number, total: number) => `Nakakuha ka ng ${score} sa ${total}.`,
  "quiz.right": "Tama.",
  "quiz.wrong": (answer: string) => `Hindi pa tama. Ang sagot ay ${answer}.`,
  "make.title": "Mag-aral mula rito",
  "make.note": "Gagawa ang AI help ng flashcards o quiz mula sa tekstong ito at ise-save ito bilang bagong work. Gagamit ito ng isa sa mga sagot ngayong araw, at ang tekstong ito, ang pamagat nito at ang pangalan ng subject lang ang ipapadala.",
  "make.tooLong": "Masyadong mahaba ang work na ito para sa AI help. Gumawa ng flashcards o quiz mula sa work na 12,000 letra o mas maikli.",
  "make.flashcards": "Gumawa ng flashcards",
  "make.quiz": "Gumawa ng quiz",
  "make.making": "Ginagawa...",
  "study.pageTitle": "Pag-aaral",
  "study.pageText": "Ang mga na-save mong quiz at flashcards, pinakabago muna.",
  "study.open": "Buksan ang Pag-aaral, ang mga quiz at flashcards mo",
  "study.quizzes": "Mga quiz",
  "study.flashcardSets": "Flashcards",
  "study.empty": "Wala pang quiz o flashcards",
  "study.emptyText": "Buksan ang na-save na notes o reviewer at i-tap ang Gumawa ng flashcards o Gumawa ng quiz. O mag-save mula sa Quiz o Flashcards na format.",
  "make.cut": "Naputol ang sagot bago matapos, kaya maaaring may kulang. Na-save ito bilang bagong work.",
  "make.openCut": "Buksan para tingnan",
  "study.emptyTextNoAi": "Mag-save ng isa mula sa Quiz o Flashcards na format, at lalabas ito rito.",
  "study.cards": "Pag-aralan ang mga card",
  "study.count": (card: number, total: number) => `Card ${card} sa ${total}`,
  "study.show": "Ipakita ang sagot",
  "study.hide": "Ipakita ang tanong",
  "study.next": "Susunod na card",
  "study.previous": "Nakaraang card",
  "answer.title": "I-save ang sagot",
  "answer.text":
    "Sa chat, gamitin ang copy button sa ilalim ng sagot, para kasama ang mga heading at table. Saka i-paste dito.",
  "answer.label": "Ang sagot",
  "answer.titleExample": "Halimbawa: Activity 4",
  "answer.checked": (parts: string) =>
    `Tiningnan ko ang ${parts}: tugma ang bawat value sa sarili kong resulta, o blangko pa.`,
  "send.title": "Mga file na ipapadala (kung gusto)",
  "send.fromSpace": "Mula sa subject na ito. Magdagdag pa sa page nito.",
  "send.toApp": "Ipadala sa AI app",
  "send.getting": "Inihahanda ang mga file...",
  "send.onePdf": "I-save bilang isang PDF",
  "send.notLoaded": (names: string) =>
    `Hindi nag-load ang mga ito: ${names}. Tingnan ang iyong connection at subukan ulit.`,
  "send.filesFailed":
    "Hindi nag-load ang iyong mga file. Tingnan ang iyong connection at subukan ulit.",
  "send.attachYourself": (names: string) =>
    `Ikaw na ang mag-attach nito sa chat: ${names}.`,
  "send.sent":
    "Naipadala na. Nakopya rin ang prompt, kaya i-paste kung hindi ito naisama ng app.",
  "send.onlyPrompt":
    "Prompt lang ang naipadala, dahil hindi kayang ipadala ng phone na ito ang mga file na ito.",
  "send.tapAgain":
    "Handa na ang iyong mga file. I-tap ulit ang Ipadala sa AI app.",
  "send.failed":
    "Hindi natuloy ang pagpapadala. Kopyahin ang prompt at i-attach ang iyong mga file sa chat.",
  "send.pdfSaved": "Na-save na. I-attach ang PDF sa iyong AI chat.",
  "send.noPdf": "Walang PDF na na-save.",
  "send.pdfFailed": (count: number) =>
    count === 1
      ? "1 file ang hindi nag-load o hindi mabasa, kaya hindi ito kasama."
      : `${count} file ang hindi nag-load o hindi mabasa, kaya hindi sila kasama.`,
  "send.pdfNotMade":
    "Hindi nagawa ang PDF. Tingnan ang iyong connection at subukan ulit.",

  // Messages from the server
  "msg.formatName": "I-type ang pangalan ng format.",
  "msg.partInstructions": "I-type ang mga tagubilin sa bawat bahagi.",
  "msg.partLength": "Gumamit ng 2000 letra o mas maikli sa bawat bahagi.",
  "msg.ruleLength": "Gumamit ng 500 letra o mas maikli sa bawat tuntunin.",
  "msg.tooManyRules": "Gumamit ng 20 tuntunin o mas kaunti.",
  "msg.partTitle": "Mag-type ng pamagat para sa bawat bahagi.",
  "msg.partTitleLength": "Gumamit ng 120 character o mas kaunti para sa bawat pamagat.",
  "msg.partTitlesSame": "Bigyan ng sariling pamagat ang bawat bahagi.",
  "msg.noParts": "Magdagdag ng kahit isang bahagi.",
  "msg.tooManyParts": "Gumamit ng 30 bahagi o mas kaunti.",
  "msg.aiOffShort": "Naka-off muna ang AI help.",
  "msg.aiUsedUpShort": "Nagamit mo na ang lahat ng AI help ngayong araw. Subukan ulit bukas.",
  "msg.aiBusyShort": "Abala ang libreng AI ngayon. Subukan ulit pagkalipas ng isang minuto.",
  "msg.aiWorkTooLong": "Masyadong mahaba ang work na ito para sa AI help. Gumamit ng 12,000 letra o mas maikli.",
  "msg.aiFailedShort": "Hindi gumana ang AI help ngayon. Subukan ulit.",
  "msg.noFormat": "Wala pa ang format na ito sa mga format mo.",
  "msg.loadName": "I-type ang pangalan ng bawat subject na itatago mo.",
  "msg.loadNone": "Mag-iwan ng kahit isang subject.",
  "msg.loadMany": "Gumamit ng 20 subject o mas kaunti.",
  "msg.loadColor": "Pumili ng isa sa mga kulay.",
  "msg.loadLong": "Gumamit ng 40 letra o mas maikli sa bawat araw, oras at silid.",
  "msg.loadTimes": "Gumamit ng 4 na oras ng klase o mas kaunti sa bawat subject.",
  "msg.scheduleDays": "Isulat ang mga araw tulad ng MWF, TTh o Sat.",
  "msg.scheduleTime": "Isulat ang oras tulad ng 7:30-9:00 AM.",
  "msg.gone": "Wala na ito dito. I-reload ang page.",
  "msg.notSaved": "Hindi na-save. Pakisubukan ulit.",
  "msg.notSavedConnection":
    "Hindi na-save. Tingnan ang iyong connection at subukan ulit.",
  "msg.didNotWork":
    "Hindi ito gumana. Tingnan ang iyong connection at subukan ulit. Kung paulit-ulit, i-reload ang page.",
  "msg.spaceName": "I-type ang pangalan ng subject.",
  "msg.spaceNameLength": "Gumamit ng pangalang 80 letra o mas maikli.",
  "msg.taskText": "I-type kung ano ang gawain.",
  "msg.taskLength": "Gumamit ng 200 letra o mas maikli.",
  "msg.pickDate": "Pumili ng petsa sa kalendaryo.",
  "msg.title": "I-type ang pamagat.",
  "msg.titleLength": "Gumamit ng pamagat na 200 letra o mas maikli.",
  "msg.pasteWork": "I-paste muna ang tapos na gawa.",
  "msg.workLength":
    "Masyado itong mahaba. Gumamit ng 200,000 letra o mas maikli.",
  "msg.captionLength": "Gumamit ng caption na 300 letra o mas maikli.",
  "msg.tooManyPhotos": "Gumamit ng 40 litrato o mas kaunti.",
  "msg.detailLength": "Gumamit ng 2000 letra o mas maikli sa bawat detail.",
  "msg.tooManyDetails": "Masyadong maraming details.",
  "msg.mixSame": "Pumili ng pangalawang wika na iba sa una.",
  "msg.fileNotAdded": "Hindi maidaragdag ang file na ito.",
  "msg.uploadNotStarted": "Hindi nagsimula ang upload. Pakisubukan ulit.",
  "msg.fileType":
    "Hindi maidaragdag ang uri na ito. Gumamit ng litrato, PDF, Word o PowerPoint file.",
  "msg.fileEmpty": "Walang laman ang file na ito.",
  "msg.fileTooBig": "Lampas 25 MB ang file na ito. Gumamit ng mas maliit.",
  "msg.notAdded": "Hindi naidagdag. Pakisubukan ulit.",
  "msg.notAddedConnection":
    "Hindi naidagdag. Tingnan ang iyong connection at subukan ulit.",
  "msg.usePhoto": "gumamit ng JPG, PNG o WebP na litrato.",
  "msg.aiOff": "Naka-off muna ang AI help. Kopyahin ang prompt at i-paste sa iyong AI chat.",
  "msg.aiUsedUp": "Nagamit mo na ang lahat ng AI help ngayong araw. Kopyahin ang prompt at i-paste sa iyong AI chat.",
  "msg.aiBusy": "Abala ang libreng AI ngayon. Subukan ulit pagkalipas ng isang minuto, o kopyahin ang prompt.",
  "msg.aiTooLong": "Masyadong mahaba ang gawaing ito para sa AI help. Paikliin ito, o kopyahin ang prompt.",
  "msg.aiFailed": "Hindi gumana ang AI help ngayon. Subukan ulit, o kopyahin ang prompt.",
  "msg.aiTaskLength": "Gumamit ng 12,000 letra o mas maikli para sa AI help.",
};

// The friendly Bisaya lines above, plain, for when "Bisaya touches" is off.
export const tlPlain: Partial<Strings> = {
  "items.empty": "Wala pang naka-save na gawa",
  "fill.copied": "Handa na! Nakopya na. I-paste na sa iyong AI chat.",
  "finish.download": (title: string, kind: string) =>
    `Handa na! Nandito na ang ${kind} file ng ${title}.`,
  "finish.sent":
    "Handa na! Naipadala na sa AI app ang iyong mga file. Nakopya rin ang prompt, kaya i-paste ito kung hindi naisama ng app.",
};
