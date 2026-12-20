import { formatDay } from "@/lib/tasks";

const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// All app text in English, the source for the other languages.
// A function fills in a count or a name. Keep the same words as the design guide.
export const en = {
  // App shell
  "app.skip": "Skip to the page",
  "nav.main": "Main",
  "nav.home": "Home",
  "nav.spaces": "Subjects",
  "nav.items": "Saved work",
  "nav.tasks": "Tasks",
  "nav.formats": "Formats",
  "nav.settings": "Settings",

  // Shared
  "common.loading": "Loading...",
  "common.stillLoading": "Still loading...",
  "common.back": "Back",
  "delete.start": "Delete",
  "delete.sure": "Yes, delete it",
  "delete.busy": "Deleting...",
  "delete.named": (label: string, name: string) => `${label}: ${name}`,
  "signOut.start": "Sign out",
  "signOut.busy": "Signing out...",
  "notHere.title": "This page is not here",
  "notHere.text": "The link may be old, or the item was removed.",
  "notHere.home": "Go home",
  "error.title": "This did not load",
  "error.text":
    "Check your connection, then try again. What you typed is still on this device.",
  "error.retry": "Try again",
  "space.optional": "Subject (optional)",
  "space.none": "No subject",
  "space.archivedMark": " (archived)",

  // Guide
  "guide.pickTitle": "Pick a format",
  "guide.pickText":
    "Each one knows the layout of one kind of task. Tap it on Home and type what the task is.",
  "guide.copyTitle": "Copy the prompt",
  "guide.copyText":
    "Paste it in your AI chat, and attach your photos or files there.",
  "guide.saveTitle": "Save the answer",
  "guide.saveText":
    "Paste the answer back here and save it. Then download it as Word or PDF, and fill in the parts marked BLANK yourself.",
  "guide.show": "Show the guide",
  "guide.step": (step: number, total: number) => `Step ${step} of ${total}`,
  "guide.skip": "Skip",
  "guide.next": "Next",
  "guide.done": "Done",

  // Home
  // One line with the name, so a screen reader reads it with no gap.
  "home.greeting": (name: string) =>
    name ? `Kumusta, ${name}!` : "Kumusta!",
  "home.question": "Andam na ka?",
  "home.noTemplates": "No formats yet",
  "home.noTemplatesText":
    "A format keeps the layout of one kind of task, such as a report with 5 parts. Yours are added when you sign in, so sign out and in again to get them.",
  "home.start": "Pick a format to start",
  "home.startText": "Your saved work will show here.",
  "home.seeFormats": "See your formats",
  "home.seeAll": "See all",
  "home.open": "Open Andam",
  "common.save": "Save",
  "common.saving": "Saving...",
  "common.cancel": "Cancel",
  "common.adding": "Adding...",
  "common.archived": "Archived",
  "common.archivedCount": (count: number) => `Archived (${count})`,

  // Spaces
  "spaces.intro":
    "One subject for each thing you work on, such as a class or a project.",
  "spaces.empty": "Wala pay subject",
  "spaces.emptyText": "Add your first subject to keep its files in one place.",
  "spaces.pick": "Pick a subject to see its saved work, files and tasks here.",
  "spaces.newName": "Name of the new subject",
  "spaces.add": "Add a subject",
  "spaces.rename": "Rename",
  "spaces.renameNamed": (name: string) => `Rename ${name}`,
  "spaces.archive": "Archive",
  "spaces.archiveNamed": (name: string) => `Archive ${name}`,
  "spaces.restore": "Restore",
  "spaces.restoreNamed": (name: string) => `Restore ${name}`,
  "spaces.newNameFor": (name: string) => `New name for ${name}`,
  "spaces.all": "All subjects",
  "spaces.noWork":
    "None yet. Pick this subject when you fill in a format, then save the answer.",
  "spaces.files": "Files",
  "spaces.detailsText":
    "For work in this subject only. Leave one empty to use the one in Settings.",

  // Tasks
  "tasks.task": "Task",
  "tasks.dueOptional": "Due date (optional)",
  "tasks.add": "Add task",
  "tasks.empty": "Wala kay buluhaton karon",
  "tasks.emptyText": "Enjoy the break.",
  "tasks.emptySubject": "No tasks in this subject",
  "tasks.emptySubjectText": "Tasks you add here show on this page.",
  "tasks.allDone": "Everything is done.",
  "tasks.doneCount": (count: number) => `Done (${count})`,
  "tasks.overdue": (date: string, today?: string) =>
    `Overdue: ${formatDay(date, today)}`,
  "tasks.today": (date: string, today?: string) =>
    `Today: ${formatDay(date, today)}`,
  "tasks.due": (date: string, today?: string) =>
    `Due ${formatDay(date, today)}`,
  "tasks.statusOf": (title: string) => `Status of ${title}`,
  "tasks.edit": "Edit",
  "tasks.editNamed": (title: string) => `Edit ${title}`,
  "status.todo": "To do",
  "status.doing": "Doing",
  "status.done": "Done",

  // Saved work
  "items.empty": "Wala pa. No saved work yet",
  "items.emptyText":
    "Pick a format on Home, copy the prompt into your AI chat, then paste the answer back and save it.",
  "items.pickFormat": "Pick a format",
  "items.pick": "Pick a saved work to read, edit or download it here.",
  "items.all": "All saved work",
  "download.label": "Download",
  "download.paper": "Paper",
  "download.kind": (kind: string) => `Download ${kind} file`,
  "download.making": "Making...",
  "download.failed":
    "The file was not made. Check your connection and try again. If it keeps happening, reload the page.",
  "download.missing": (characters: string) =>
    `The PDF cannot show ${characters} and has a box there. Use the Word file for those.`,
  "download.photosFailed": (count: number) =>
    `${count === 1 ? "1 photo" : `${count} photos`} did not load and ${count === 1 ? "has" : "have"} a yellow mark in the file. Check your connection and download again.`,
  // The "Andam na!" moment, on a finished download or a full Send to AI.
  "finish.download": (title: string, kind: string) =>
    `Andam na! ${title} is ready as a ${kind} file.`,
  "finish.sent":
    "Andam na! Your files are sent to the AI app. The prompt is copied too, so paste it if the app left it out.",
  "paper.a4": "A4",
  "paper.short": "Short (8.5 x 11 in)",
  "work.detailsKept":
    "Parts such as the header use your saved details from the day you saved this.",
  "work.notSaved": (labels: string) =>
    `Not saved yet: ${labels}. They show as yellow blanks.`,
  "work.addInSettings": "Add them in Settings",
  "work.orIn": " or in ",
  "work.editTitle": "Edit saved work",
  "work.title": "Title",
  "work.text": "Text",
  "work.marks":
    "# makes a heading, **two stars** make bold text, and - makes a list.",
  "work.addedToSpace": (file: string) =>
    `${file} was added to the subject's files. Pick it from the list.`,
  "photos.title": "Your photos",
  "photos.needSpace":
    "Put this work in a subject first, with Edit below. Your photos are kept in its files.",
  "photos.intro":
    "They go in as they are, at the end of each part, in the page, Word and PDF.",
  "photos.number": (n: number) => `photo ${n}`,
  "photos.gone": "This photo was deleted from the subject's files.",
  "photos.captionFor": (name: string) => `Caption for ${name}`,
  "photos.captionExample": "Example: Figure 1. The set-up",
  "photos.takeOut": "Take out",
  "photos.takeOutNamed": (name: string, part: string) =>
    `Take ${name} out of ${part}`,
  "photos.addTo": (part: string) => `Add photos to ${part}`,
  "photos.pickOne": "Or pick one already in this subject",
  "photos.choose": "Choose a photo",
  "photos.sending": (name: string, percent: number) =>
    `Sending ${name}: ${percent < 100 ? `${percent}%` : "saving..."}`,

  // Files
  "files.add": "Add files",
  "files.types": "Photos, PDF, Word or PowerPoint, up to 25 MB each.",
  "files.retryNamed": (name: string) => `Try again: ${name}`,
  "files.close": "Close",
  "files.closeNamed": (name: string) => `Close the message about ${name}`,
  "files.waiting": "Waiting",
  "files.sendingNamed": (name: string) => `Sending ${name}`,
  "files.added": (count: number) =>
    count === 1 ? "1 file added." : `${count} files added.`,

  // Saved details
  "details.title": "Saved details",
  "details.save": "Save details",
  "details.saved": "Saved.",
  "details.fromSettings": (value: string) => `Settings: ${value}`,
  "details.notInSettings": "Not saved in Settings",
  "details.text":
    "Andam puts these in your saved work, such as in a header, so you never type them in a task. A subject can have its own. The date is added for you.",

  // Settings
  "settings.guide": "How Andam works",
  "settings.account": "Account",
  "settings.signedInAs": (email: string) => `Signed in as ${email}`,
  "language.title": "Language",
  "language.main": "Language of the app",
  "language.answers": "AI answers",
  "language.touches": "Bisaya touches",
  "language.touchesNote":
    "A few friendly lines in Bisaya, such as \"Andam na!\" when you copy a prompt. Off shows them in the language of the app.",
  "language.mix": "Mix in a second language",
  "language.noMix": "No mix",
  "language.mixWith": (main: string, mix: string) => `${main} with ${mix}`,
  "language.mixNote":
    "The AI explains in a mix of both, such as Taglish. Buttons and menus stay in the first language.",
  "look.title": "Theme",
  "look.color": "Color",
  "look.mode": "Light or dark",
  "theme.pink": "Pink",
  "theme.black-and-white": "Black and white",
  "theme.lavender": "Lavender",
  "theme.green": "Green",
  "mode.light": "Light",
  "mode.dark": "Dark",
  "mode.system": "Follow the device",
  "install.title": "Install on your phone",
  "install.iphone": "open Andam in Safari, tap Share, then Add to Home Screen.",
  "install.android":
    "open Andam in Chrome, tap the three dots, then Install app or Add to Home screen.",
  "install.signIn": "The installed app may ask you to sign in once more.",

  // New prompt
  "formats.editTitle": "Edit format",
  "formats.edit": "Edit this format",
  "formats.edited": "Not the same as the starting format.",
  "formats.keep": "No, keep my changes",
  "formats.name": "Name",
  "formats.partsNote": "Change what each part asks the AI to write. The parts and their order stay the same.",
  "formats.rules": "Rules",
  "formats.rulesNote": "One rule a line. The app always tells the AI never to make up your own results.",
  "formats.save": "Save format",
  "formats.saved": "Saved. Prompts use it from now on.",
  "formats.use": "Use this format",
  "formats.reset": "Reset to the original",
  "formats.resetSure": "Yes, reset it",
  "formats.resetting": "Resetting...",
  "formats.resetNote": "Reset puts back the starting format and removes your changes.",
  "formats.resetDone": "Reset. This is the starting format again.",
  "color.title": "Color",
  "color.none": "No color",
  "color.red": "Red",
  "color.orange": "Orange",
  "color.yellow": "Yellow",
  "color.green": "Green",
  "color.teal": "Teal",
  "color.blue": "Blue",
  "color.purple": "Purple",
  "color.pink": "Pink",
  "load.title": "Set up from your study load",
  "load.intro": "Pick the study load PDF from your school portal. Andam reads the subjects and their schedules, and you check every row before anything is saved. The file stays on your device, and your name, ID and fees are never kept.",
  "load.file": "Study load (PDF)",
  "load.fileNote": "Use the PDF from your school portal. For a printed copy, scan it to PDF with a scanner app that recognizes text.",
  "load.reading": "Reading the file...",
  "load.notPdf": "Pick a PDF file.",
  "load.tooBig": "This file is over 10 MB. Use the PDF from your school portal.",
  "load.unreadable": "This file could not be read. Use the PDF from your school portal, or paste the subject list below.",
  "load.noText": "This PDF has no text to read, like a scan saved as a picture. Scan it again with an app that recognizes text (OCR), use the PDF from your school portal, or paste the subject list below.",
  "load.noSubjects": "No subjects were found. Check that it is your study load, or paste the subject list below, one subject a line.",
  "load.paste": "Or paste the subject list",
  "load.pasteNote": "One subject a line, starting with its code, such as: IT 316 Systems Integration 3 MW 7:30-9:00 AM NGE 301",
  "load.read": "Read the list",
  "load.check": "Check each subject. Fix a name or schedule that was read wrong, and untick any you do not take.",
  "load.keep": "Set up this subject",
  "load.name": "Subject name",
  "load.updates": "You have a subject with this name. It gets this schedule, and a color if it has none. Nothing else changes.",
  "load.days": "Days",
  "load.time": "Time",
  "load.room": "Room",
  "load.setUp": (count: number) => `Set up ${count} ${count === 1 ? "subject" : "subjects"}`,
  "load.pasteEmpty": "Paste the subject list first.",
  "load.addTime": "Add a class time",
  "load.removeTime": "Remove",
  "load.removeTimeNamed": (n: number) => `Remove class time ${n}`,
  "load.addSubject": "Add a subject that was missed",
  "load.startOver": "Start over",
  "load.done": (count: number) => `${count} ${count === 1 ? "subject is" : "subjects are"} set up.`,
  "load.seeSubjects": "See your subjects",
  "spaces.fromLoad": "Set up from your study load",

  // Today on Home and class times
  "today.title": "Today",
  "today.date": (date: string) => formatDay(date),
  "today.classes": "Classes",
  "today.now": "Now",
  "today.noClasses": "No classes today.",
  "today.noSchedule": "Add class times to your subjects, and today's classes show here.",
  "today.addTimes": "Go to your subjects",
  "today.due": "Due today",
  "today.nothingDue": "Nothing is due today.",
  "today.late": (count: number) => `${count} late ${count === 1 ? "task" : "tasks"}`,
  "today.seeTasks": "See your tasks",
  "schedule.title": "Class times",
  "schedule.note": "Write the days like MWF, TTh or Sat, and the time like 7:30-9:00 AM. Home shows each class on its days.",
  "schedule.none": "No class times yet.",
  // `days` is the day numbers run together, Sunday as 0, such as "135".
  "schedule.reads": (days: string) =>
    `Read as ${[...days].map((d) => WEEK[Number(d)]).filter(Boolean).join(", ")}`,
  "schedule.unreadable": "These days cannot be read yet.",
  "schedule.timeUnreadable": "This time cannot be read yet.",
  "today.unread": "Some class times cannot be read, so they are not shown. Fix them here:",
  "schedule.save": "Save class times",
  "schedule.saved": "Class times saved.",
  "fill.back": "All formats",
  "fill.task": "What is the task?",
  "fill.clear": "Clear",
  "fill.undoClear": "Undo clear",
  "fill.taskExample":
    "Example: Make Activity 4 from the photo I attach. Answer every question in simple English.",
  "fill.kept": "Kept only on this device, until you clear it or sign out.",
  "fill.typeTask": "Type what the task is first.",
  "fill.filesTitle": (template: string) => `${template} files`,
  "fill.copy": "Copy prompt",
  "fill.copied": "Andam na! Copied. Now paste it in your AI chat.",
  "fill.blocked":
    "Your browser blocked copying. The prompt is selected below, so copy it by hand.",
  "fill.attach":
    "Attach your photos or files in the chat too. They are not part of the prompt.",
  "fill.attachResults": (parts: string) =>
    `If your results for ${parts} are ready, attach a photo of them too.`,
  "fill.photosNotNeeded": (parts: string) =>
    `Your photos for ${parts} are not needed in the chat.`,
  "fill.prompt": "Your prompt",
  "fill.parts": "Parts in this format",
  "fill.blankSaved":
    "Your saved details go here. The AI leaves it out, so you never type them.",
  "fill.blankFile": "Your own photos go here. The AI leaves it blank.",
  "fill.blankResult":
    "Your own results. Attach a photo of them, and the AI copies them exactly.",
  "fill.notSaved": (labels: string) => `Not saved yet: ${labels}.`,
  "fill.addInSettings": "Add them in Settings",
  "fill.changeInSettings": "Change them in Settings",
  "fill.ai": "AI help",
  "fill.aiWrite": "Write it here",
  "fill.aiWriting": "Writing...",
  "fill.aiLeft": (left: number, limit: number) =>
    `${left} of ${limit} AI answers left today.`,
  "fill.aiNote":
    "Andam sends only your task to Groq, a free AI service. Your files and photos stay here.",
  "fill.aiNoResults": (parts: string) =>
    `AI help cannot see your files, so ${parts} stay blank. Use Send to AI or your own AI chat for those.`,
  "fill.aiDone": "Done. The answer is below. Check it, then save it.",
  "fill.aiCut": "The answer stopped before the end. Check what is missing, or try a shorter task.",
  "fill.aiUndo": "Put back the answer you had",
  "module.study": "Study",
  "module.studyAbout": "Reviewers, quizzes, simple notes and flashcards from your modules.",
  "module.writing": "Writing",
  "module.writingAbout": "Letters, scripts and a cleanup of your own answers.",
  "module.teaching": "Teaching",
  "module.teachingAbout": "Tests for your learners, with an answer key and a table of specifications.",
  "module.group": "Group lead",
  "module.groupAbout": "Peer rating sheets. To hand in your group's parts as one file, use Put together on the subject's page.",
  "module.research": "Research and field study",
  "module.researchAbout": "A research outline, consent letters, observation logs and reflection journals. Your own notes are copied as they are.",
  "module.more": "More formats",
  "together.link": "Put together",
  "together.title": "Put saved work together",
  "together.intro":
    "Tick the works in the order they go. They download as one PDF or Word file, with a line between each, and no words are added.",
  "together.fileName": "File name",
  "together.place": (place: number) => `Number ${place} in the file`,
  "together.picked": (count: number) => `${count} picked`,
  "together.pickOne": "Tick at least one work to download.",
  "together.back": "Back to the subject",
  "together.more": (count: number) => `Only the ${count} most recent works are shown.`,
  "quiz.take": "Take the quiz",
  "quiz.check": "Check my answers",
  "quiz.again": "Try again",
  "quiz.score": (score: number, total: number) => `You got ${score} of ${total}.`,
  "quiz.right": "Right.",
  "quiz.wrong": (answer: string) => `Not quite. The answer is ${answer}.`,
  "make.title": "Study from this",
  "make.note": "AI help makes flashcards or a quiz from this text and saves them as new work. It uses one of today's answers, and only this text, its title and the subject's name are sent.",
  "make.tooLong": "This work is too long for AI help. Make flashcards or a quiz from a work of 12,000 characters or fewer.",
  "make.flashcards": "Make flashcards",
  "make.quiz": "Make a quiz",
  "make.making": "Making...",
  "study.pageTitle": "Study",
  "study.pageText": "Your saved quizzes and flashcards, newest first.",
  "study.open": "Open Study, your quizzes and flashcards",
  "study.quizzes": "Quizzes",
  "study.flashcardSets": "Flashcards",
  "study.empty": "No quizzes or flashcards yet",
  "study.emptyText": "Open saved notes or a reviewer and tap Make flashcards or Make a quiz. Or save one from the Quiz or Flashcards format.",
  "make.cut": "The answer stopped before the end, so part of it may be missing. It is saved as new work.",
  "make.openCut": "Open it to check",
  "study.emptyTextNoAi": "Save one from the Quiz or Flashcards format, and it shows here.",
  "study.cards": "Study the cards",
  "study.count": (card: number, total: number) => `Card ${card} of ${total}`,
  "study.show": "Show answer",
  "study.hide": "Show question",
  "study.next": "Next card",
  "study.previous": "Previous card",
  "answer.title": "Save the answer",
  "answer.text":
    "In the chat, use the copy button under the answer, so headings and tables come along. Then paste it here.",
  "answer.label": "The answer",
  "answer.titleExample": "Example: Activity 4",
  "answer.checked": (parts: string) =>
    `I checked ${parts}: every value matches my own results, or is still a blank.`,
  "send.title": "Files to send (optional)",
  "send.fromSpace": "From this subject. Add more on its page.",
  "send.toApp": "Send to AI app",
  "send.getting": "Getting files ready...",
  "send.onePdf": "Save as one PDF",
  "send.notLoaded": (names: string) =>
    `These did not load: ${names}. Check your connection and try again.`,
  "send.filesFailed":
    "Your files did not load. Check your connection and try again.",
  "send.attachYourself": (names: string) =>
    `Attach these in the chat yourself: ${names}.`,
  "send.sent":
    "Sent. The prompt is copied too, so paste it if the app left it out.",
  "send.onlyPrompt":
    "Only the prompt was sent, since this phone cannot share these files.",
  "send.tapAgain": "Your files are ready. Tap Send to AI app once more.",
  "send.failed":
    "Sending did not work. Copy the prompt and attach your files in the chat.",
  "send.pdfSaved": "Saved. Attach the PDF in your AI chat.",
  "send.noPdf": "No PDF was saved.",
  "send.pdfFailed": (count: number) =>
    count === 1
      ? "1 file did not load or could not be read, so it is not in it."
      : `${count} files did not load or could not be read, so they are not in it.`,
  "send.pdfNotMade":
    "The PDF was not made. Check your connection and try again.",

  // Messages from the server, in English there. translateMessage finds them by their text,
  // so each must match the message word for word.
  "msg.formatName": "Type a name for the format.",
  "msg.partInstructions": "Type the instructions for each part.",
  "msg.partLength": "Use 2000 characters or fewer for each part.",
  "msg.ruleLength": "Use 500 characters or fewer for each rule.",
  "msg.tooManyRules": "Use 20 rules or fewer.",
  "msg.aiOffShort": "AI help is off for now.",
  "msg.aiUsedUpShort": "You used all of today's AI help. Try again tomorrow.",
  "msg.aiBusyShort": "The free AI is busy right now. Try again in a minute.",
  "msg.aiWorkTooLong": "This work is too long for AI help. Use one of 12,000 characters or fewer.",
  "msg.aiFailedShort": "AI help did not work this time. Try again.",
  "msg.noFormat": "This format is not in your formats yet.",
  "msg.loadName": "Type a name for each subject you keep.",
  "msg.loadNone": "Keep at least one subject.",
  "msg.loadMany": "Use 20 subjects or fewer.",
  "msg.loadColor": "Pick one of the colors.",
  "msg.loadLong": "Use 40 characters or fewer for each day, time and room.",
  "msg.loadTimes": "Use 4 class times or fewer for each subject.",
  "msg.scheduleDays": "Write the days like MWF, TTh or Sat.",
  "msg.scheduleTime": "Write the time like 7:30-9:00 AM.",
  "msg.gone": "This is no longer here. Reload the page.",
  "msg.notSaved": "Not saved. Please try again.",
  "msg.notSavedConnection": "Not saved. Check your connection and try again.",
  "msg.didNotWork":
    "That did not work. Check your connection and try again. If it keeps happening, reload the page.",
  "msg.spaceName": "Type a name for the subject.",
  "msg.spaceNameLength": "Use a name of 80 characters or fewer.",
  "msg.taskText": "Type what the task is.",
  "msg.taskLength": "Use 200 characters or fewer.",
  "msg.pickDate": "Pick a date from the calendar.",
  "msg.title": "Type a title.",
  "msg.titleLength": "Use a title of 200 characters or fewer.",
  "msg.pasteWork": "Paste the finished work first.",
  "msg.workLength": "This is too long. Use 200,000 characters or fewer.",
  "msg.captionLength": "Use a caption of 300 characters or fewer.",
  "msg.tooManyPhotos": "Use 40 photos or fewer.",
  "msg.detailLength": "Use 2000 characters or fewer for each detail.",
  "msg.tooManyDetails": "Too many details.",
  "msg.mixSame": "Pick a second language that is not the same as the first.",
  "msg.fileNotAdded": "This file cannot be added.",
  "msg.uploadNotStarted": "The upload did not start. Please try again.",
  "msg.fileType":
    "This type cannot be added. Use a photo, PDF, Word or PowerPoint file.",
  "msg.fileEmpty": "This file is empty.",
  "msg.fileTooBig": "This file is over 25 MB. Use a smaller one.",
  "msg.notAdded": "Not added. Please try again.",
  "msg.notAddedConnection": "Not added. Check your connection and try again.",
  "msg.usePhoto": "use a JPG, PNG or WebP photo.",
  "msg.aiOff": "AI help is off for now. Copy the prompt and paste it in your AI chat.",
  "msg.aiUsedUp": "You used all of today's AI help. Copy the prompt and paste it in your AI chat.",
  "msg.aiBusy": "The free AI is busy right now. Try again in a minute, or copy the prompt.",
  "msg.aiTooLong": "This task is too long for AI help. Make it shorter, or copy the prompt.",
  "msg.aiFailed": "AI help did not work this time. Try again, or copy the prompt.",
  "msg.aiTaskLength": "Use 12,000 characters or fewer for AI help.",
};

export type Strings = typeof en;

// The friendly Bisaya lines above, plain, for when "Bisaya touches" is off.
export const enPlain: Partial<Strings> = {
  "home.greeting": (name: string) =>
    name ? `Hi, ${name}!` : "Hi!",
  "home.question": "Ready?",
  "spaces.empty": "No subjects yet",
  "tasks.empty": "No tasks right now",
  "items.empty": "No saved work yet",
  "fill.copied": "Ready! Copied. Now paste it in your AI chat.",
  "finish.download": (title: string, kind: string) =>
    `Ready! ${title} is ready as a ${kind} file.`,
  "finish.sent":
    "Ready! Your files are sent to the AI app. The prompt is copied too, so paste it if the app left it out.",
};
