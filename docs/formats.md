# Format rules

Rules for the twenty-seven starting templates. This file holds rules only: no names, grades, answers or samples. Anything about a real user (name, school, section, instructor, group members) is data that the user fills in.

For every format: never make up lab readings, observations or results. Mark a blank for the user to fill.

## Blank parts

Each part the AI must not write has one of three kinds (`blank` in `seed/packs/`):

- **saved:** details that stay the same, such as the header, letterhead, footer and "Prepared by". The AI does not write these parts at all. The app draws them from the user's saved details (Settings, and a Space's own, which come first) on the page and in Word and PDF, and a detail with no value shows as a marked blank. Date is the day the work was saved. A saved part listed before every other part goes at the top, any other at the end, and a footer always goes last. Work saved before the app drew these parts keeps the AI's own header and gets nothing added.
- **file:** the user's own photos, scans or documents, such as lab documentation. The AI writes only the heading and a marked blank. The photos go in as they are, with captions.
- **result:** the user's own data, readings and answers, such as lab data tables. The AI copies them exactly from the photo or file the user attaches, and leaves a marked blank if they are not attached or cannot be read. The user checks them before saving.

| Format | saved | file | result |
|---|---|---|---|
| Lab worksheet | Header | Figures, Documentation | Data tables |
| Calculations | none | none | none |
| Lesson plan | Letterhead and footer, Prepared by | none | none |
| Module | none | none | none |
| Daily lesson plan (5E) | Header | none | none |
| Lesson plan (ILAW) | Header | none | none |
| Simple notes | none | none | none |
| Letter | none | none | none |
| Script | none | none | none |
| Reviewer | none | none | none |
| Quiz with answer key | none | none | none |
| Flashcards | none | none | none |
| Answer cleanup | none | none | none |
| Teacher-made test | none | none | none |
| Peer rating sheet | none | none | none |
| Research outline | none | none | none |
| Consent and permission letter | none | none | none |
| Observation log | none | none | none |
| Reflection journal | none | none | none |
| Field study log | none | none | none |
| Practice teaching log | none | none | none |
| Networking lab | Header | Screenshots | Test results |
| Programming activity | Header | Sample output | none |
| Database design | Header | Diagram | none |
| Use case document | none | Diagram | none |
| System flow | none | Flowcharts | none |
| Test checklist | none | none | none |

## 1. Lab worksheet

- **Output:** Word file (`.docx`), A4 or short bond paper. It is printed, the activity is done at home, and it is turned in with documentation.
- **Header:** above the worksheet title, two columns, no visible borders. The app draws it from the user's saved details:

  | Left | Right |
  |---|---|
  | Program | Course |
  | Name of Student | Name of Instructor |
  | Year & Section | Date |
  | A.Y. | Sem |

- **Body:** follow the sections of the professor's worksheet, in order. Answer every required part.
- **Figures:** the worksheet's illustrations, from the user's own pictures, numbered Figure 1, 2, 3 and so on.
- **Data tables:** copy the user's own results exactly from the photo or file the user attaches. If they are not attached, leave them as marked blanks for the user to fill. Never make up a value, not even with a labeled simulation.
- **Computations:** show the formula, then the solution for each trial.
- **Guide questions and conclusion:** full sentences that match the user's results. If the results are not filled in yet, leave these as marked blanks.
- **Safety precautions:** include them if the rubric grades them.
- **Documentation:** the user's own photos or screenshots, with captions.
- **Sources:** listed on the last page.
- **Last step:** run "unslop" on the text (an editing pass that removes AI-sounding writing).

## 2. Calculations

For any problem with numbers, such as physics or chemistry. It replaces the 7-step physics problem solution.

- State the formula or formulas once at the top of the set, with what each symbol means.
- Each problem uses these labeled steps, in order:
  1. Given: the given values with their symbols and units.
  2. What is asked: what the problem asks for, with its symbol and unit.
  3. Formula: the formula this problem uses.
  4. Derivation: skip this step unless the sheet asks for it.
  5. Solution: the given values put into the formula, with units, then the working, with units in every step.
  6. Answer: in bold, with its unit.
- Keep units in every step. Bold the final answer.
- When asked, add one short line on image traits or sign meaning (real or virtual, upright or inverted, larger or smaller).
- It is copied by hand on short bond paper in black pen, so keep the layout easy to copy.

## 3. Lesson plan (semi-detailed)

- Use the letterhead and footer of the user's college, as text from the user's saved details. The app draws them, and a marked blank if they are missing.
- Sections, in order:
  - I. Objectives
  - II. Subject Matter (topic, references, materials)
  - III. Procedure
    - A. Preparation (prayer, review, motivation)
    - B. Presentation (lesson proper)
    - C. Application
    - D. Generalization
  - IV. Evaluation (10-item quiz, answer key)
  - V. Assignment
- Write each step as "The teacher will..." in short paragraphs, not a two-column table.
- Semi-detailed means it lists what the teacher does, with no word-for-word script.
- Activities are face-to-face unless told otherwise.
- End with "Prepared by:", the group number and the members, from the user's saved details. The app draws it.

## 4. Module (curriculum lesson)

- Parts, in order:
  1. Unit title
  2. Lesson title
  3. Learning Objectives
  4. Pre-test / Introductory activity
  5. Lesson Proper
  6. Post-test
  7. Answer Keys
- **Objectives:** exactly one each for Head (cognitive), Heart (affective) and Hands (psychomotor).
- **Pre-test and post-test:** 15 items each, module style, with a blank space after each item number.
- **Lesson Proper:** paragraph style. Avoid bullets and tables where possible. Bold the key terms.
- **Assessment (optional):** at the end of the Lesson Proper, before the post-test.
- **Answer keys:** may use tables.
- **References:** none per lesson. All go at the end of the whole compilation.

## 5. Daily lesson plan (5E)

A daily lesson plan (DLP) built on the 5E model. It sits beside the semi-detailed lesson plan.

- **Header:** above the lesson title, two columns, no visible borders: Name, Section, Subject, Teacher. The app draws it from the user's saved details.
- **Engage:** use the heading "Engage". Open with a short activity or question that catches the learners' interest and links to what they already know.
- **Explore:** use the heading "Explore". Give the learners an activity to investigate the topic, with its steps and materials.
- **Explain:** use the heading "Explain". Discuss what the learners found, then explain the concept and its key terms.
- **Elaborate:** use the heading "Elaborate". Have the learners use the concept in a new situation or in daily life.
- **Evaluate:** use the heading "Evaluate". Write a short quiz, then its answer key.
- The five phases are fixed sections, in this order: Engage, Explore, Explain, Elaborate, Evaluate.
- From Engage to Elaborate, write what the teacher does and what the learners do, in short paragraphs.
- Activities are face-to-face unless told otherwise.

## 6. Lesson plan (ILAW)

A lesson plan built on DepEd's ILAW framework, which replaces DO 42 s. 2016 and drops the split between the detailed lesson plan and the daily lesson log. DepEd accepts any layout with the four parts aligned, and this template uses the order below. It sits beside the two lesson plans above, and the semi-detailed one stays.

- **Header:** above the lesson title, two columns, no visible borders: Name, Section, Subject, Teacher. The app draws it from the user's saved details.
- **Intentions:** use the heading "Intentions". State the clear learning objectives of the lesson, and the learning competency they come from when the user gives it.
- **Learning Experience:** use the heading "Learning Experience". Describe the classroom activities in order, with what the teacher does and what the learners do. When the user asks for the 5E model, put Engage, Explore, Explain, Elaborate and Evaluate inside this part.
- **Assessing Learning:** use the heading "Assessing Learning". Write an assessment that checks how well the learners reached the Intentions, then its answer key.
- **Ways Forward:** use the heading "Ways Forward". Name what comes after the lesson: remediation or reteaching for learners who need it, and enrichment for those who are ready.
- The four parts are fixed sections, in this order: Intentions, Learning Experience, Assessing Learning, Ways Forward.
- Every part stays aligned with the Intentions.
- Activities are face-to-face unless told otherwise.

## 7. Simple notes

Short notes the user understands right away, made from a module, slides or notes they attach or paste. The user's own AI chat writes them, and the language setting decides how it explains.

- **Topic:** start with the topic as the title, then one or two plain sentences on what it is about.
- **Key ideas:** use the heading "Key ideas". List the main ideas of the user's module, slides or notes, one short line each, in the order they come.
- **Explained simply:** use the heading "Explained simply". Explain each key idea in short, plain sentences, as to a classmate. Define each new term the first time it shows up.
- **Examples:** use the heading "Examples". Give one everyday example for each key idea.
- **Quick check:** use the heading "Quick check". Write three to five short questions on the key ideas, then their answers.
- Work only from the module, slides or notes the user attaches or pastes. Add no topic they do not cover. If nothing is attached or pasted, ask for it instead of writing notes.
- Keep it short: plain words, short sentences and no long paragraphs.

## 8. Letter

A formal letter, such as a request, a permission or an excuse letter. It reads as one letter, with no part headings.

- **Date and recipient:** start with the date, then the recipient's name, title and office or school, each on its own line, with no heading.
- **Salutation:** greet the recipient politely, such as "Dear Ma'am:" or "Dear Sir:" as the user names them, or "Dear Sir or Ma'am:" if they do not say, with no heading.
- **Body:** state the purpose in the first paragraph. Give the details and reasons in the next one or two, then say what is asked of the reader, and by when if the user gives a date. No heading.
- **Closing:** end with a complimentary close, such as "Respectfully yours,", then the sender's name, with their section or role below it, with no heading.
- Do not write the part names (Date and recipient, Salutation, Body, Closing). Write it as one letter, in short paragraphs.
- Keep the tone polite and formal, and the letter to one page.

## 9. Script

A script to say out loud, such as a report, a role play, a video or a program.

- **Title:** start with the title, then the purpose, and the time it should take when the user gives it.
- **Speakers:** use the heading "Speakers". List each speaker or role, one line each. Use the names the user gives, or else Speaker 1, Speaker 2 and so on.
- **Opening:** use the heading "Opening". Write a greeting and a short hook that says what it is about.
- **Main part:** use the heading "Main part". Write the lines in order, each on a new line that starts with the speaker and a colon. Put actions in brackets, such as [shows the next slide].
- **Closing:** use the heading "Closing". Sum up the main points in two or three lines, then thank the audience.
- Write lines the way people speak: short sentences that are easy to say out loud.

## 10. Reviewer

A reviewer for a test, made from a module, slides or notes the user attaches or pastes.

- **Coverage:** start with the subject and the topics the reviewer covers, as the title.
- **Key terms:** use the heading "Key terms". Write each term in bold, then its meaning in one plain sentence.
- **Key points:** use the heading "Key points". List the facts, steps and formulas most likely to come out in a test, grouped by topic, one short line each.
- **Practice questions:** use the heading "Practice questions". Write ten questions, or the number the user asks for, of the kinds a test uses, such as multiple choice, true or false and identification.
- **Answer key:** use the heading "Answer key". Give the answer to each practice question, numbered the same, with a one-line reason.
- Work only from the module, slides or notes the user attaches or pastes. Add no topic they do not cover. If nothing is attached or pasted, ask for it instead of writing the reviewer.

## 11. Quiz with answer key

A quiz or short test on a topic, with its answer key at the end.

- **Title:** start with the title, the topic and the total number of items.
- **Directions:** use the heading "Directions". Say in one or two lines how to answer each type of item.
- **Test items:** use the heading "Test items". Group the items by type, such as multiple choice, true or false and identification, and number them from 1 across all groups. Write each item on its own numbered line. Give each multiple choice item four choices, each on its own line as a), b), c) and d).
- **Answer key:** use the heading "Answer key". Give each answer on its own line, numbered the same as its item, such as "1. b" or "2. True".
- Use the number of items the user asks for, or 15 if they give none.
- Every item has one clear correct answer, from what the user attaches, pastes or names as the topic.
- If the user names only a topic, keep to its basics.
- Put the answer key after all the items, never next to them.

## 12. Flashcards

Cards to study from, made from a module, slides or notes the user attaches or pastes, or a topic they name. Saved flashcards open as cards to flip.

- **Topic:** start with the topic of the cards, as the title.
- **Cards:** use the heading "Cards". Write one table with two columns, Front and Back. Front is a term or a short question, and Back is its answer in one or two plain sentences.
- Write 20 cards, or the number the user asks for.
- Work only from what the user attaches, pastes or names as the topic. Add nothing they do not cover.
- Keep each side short enough to read in a few seconds, with no line breaks or | signs inside a cell.
- Inside the cards, write formulas, units and chemical formulas as plain text, such as H2O or 9.8 m/s², with no $ signs.

## 13. Answer cleanup

The user's own answer, written better: correct grammar and clearer sentences, with every idea kept.

- **Cleaned answer:** use the heading "Cleaned answer". Rewrite the user's own answer with correct grammar, spelling and punctuation, and clearer sentences. Keep every idea, fact and example they wrote, in their order, and add none.
- **Changes:** use the heading "Changes". List the main changes in short lines, so the user can check them.
- Change only how it is written, never what it says. If a fact looks wrong, keep it and say so under Changes.
- Keep the user's language and tone, and about the same length.
- Do not answer the task again or add new points. If the user pasted no answer, ask for it.

## 14. Teacher-made test

A test a teacher gives to learners, with the answer key and a table of specifications after it.

- **Learner lines:** start with lines for the learner to fill in, such as Name: ________, Section: ________, Date: ________ and Score: ________.
- **Directions:** use the heading "Directions". Say in one or two lines how to answer each test part.
- **Test:** use the heading "Test". Write the items in parts by type, such as I. Multiple choice, II. True or false and III. Identification, numbered from 1 across all parts. Give each multiple choice item four choices, a to d.
- **Answer key:** use the heading "Answer key". Give the answer to each item, numbered the same.
- **Table of specifications:** use the heading "Table of specifications". Write a table with each competency or topic, its item numbers and its number of items, then a total row.
- Write 15 items, or the number the user asks for.
- Match the items to the competencies and the grade level the user gives.
- Put the answer key and the table of specifications after the test, never next to the items.

## 15. Peer rating sheet

A sheet group members use to rate each other's work on a project, filled in by hand.

- **Title:** start with the title, then the project or activity being rated and the subject, as the user gives them.
- **Directions:** use the heading "Directions". Say that each member rates every other member from 1 (lowest) to 5 (highest) on each criterion.
- **Criteria:** use the heading "Criteria". List four to six criteria, such as Contribution, Cooperation, Timeliness and Quality of work, each with one line on what it means.
- **Rating table:** use the heading "Rating table". Write a table with a row for each member the user names, a column for each criterion and a Total column, with the cells left empty. If the user names no members, write five rows, Member 1 to Member 5.
- **Comments:** use the heading "Comments". Leave lines for the rater's name, the date and comments.
- Use only the member names the user gives, written exactly as they are.
- Never fill in a rating or a total. The cells stay empty for the raters.

## 16. Research outline

An outline of a research proposal, chapters 1 to 3, with the user's own sources marked where they go.

- **Title page:** start with the working title, then "A research proposal presented to ________ in partial fulfillment of the requirements for ________", then lines for the researchers and the month and year. Use only names the user gives.
- **Background of the study:** use the heading "Background of the study". In two or three short paragraphs, say what the problem is, where it happens and why it matters now, as the user describes it.
- **Theoretical framework:** use the heading "Theoretical framework". Name a theory and its author only if the user gives them, and otherwise write [BLANK: a theory and its source]. Say in two or three lines how it guides the study.
- **Statement of the problem:** use the heading "Statement of the problem". Start with "This study aims to determine ...", then "Specifically, it seeks to answer the following questions:" and three to five numbered questions. If the study is quantitative, add a null hypothesis under its own short heading.
- **Significance of the study:** use the heading "Significance of the study". Say in one or two lines each who gains from the study, such as learners, teachers, the school and future researchers.
- **Scope and delimitation:** use the heading "Scope and delimitation". Say what the study covers (topic, place, respondents, time) and what it leaves out.
- **Definition of terms:** use the heading "Definition of terms". Define each key term as this study uses it. Do not cite a dictionary or a source the user did not give.
- **Review of related literature:** use the heading "Review of related literature". Group the topics into related literature and related studies, local and foreign, and under each say what to look for. Name a source only if the user gives it, and otherwise write [BLANK: a source on this topic].
- **Methodology:** use the heading "Methodology". Give the research design, research locale, respondents and sampling, research instrument, data gathering procedure, statistical treatment or data analysis, and ethical considerations, each under its own short heading.
- **References:** use the heading "References". List only the sources the user gives, in APA 7th edition style. If there are none, write [BLANK: references].
- Never make up a source, an author, a year, a quote or a statistic. You may suggest questions, a design, an instrument and an analysis that fit the topic, but take the school, place, respondents and their number, and dates only from the user, and mark a blank for the rest.
- Write the research questions so that the methodology can answer them.
- Keep it an outline: short paragraphs and lists, not a finished chapter.

## 17. Consent and permission letter

A letter asking a school head, a parent or a respondent for permission to take part in a study, with a consent slip to sign.

- **Date and recipient:** start with the date, then the recipient's name, title and office or school, each on its own line, with no heading.
- **Salutation:** greet the recipient politely, such as "Dear Ma'am:" or "Dear Sir:" as the user names them, or "Dear Sir or Ma'am:" if they do not say, with no heading.
- **Body:** say who is asking and for which course, what the study is about, what taking part means (what is done, how long, where), that taking part is voluntary and can stop at any time, and that answers are kept private and used only for the study. No heading.
- **Closing:** end with a complimentary close, such as "Respectfully yours,", then the sender's name and role, and lines for the adviser's name as "Noted by:", with no heading.
- **Consent slip:** use the heading "Consent slip". Write one sentence that fits the recipient: a respondent agrees to take part, a parent or guardian allows their child to take part, with a line for the child's name, and a school head approves the study. Then write lines for the printed name, the signature and the date.
- Do not write the part names (Date and recipient, Salutation, Body, Closing). Write the letter in short paragraphs, then the consent slip.
- Use only the names, school and study details the user gives, and mark a blank for the rest.
- Keep the tone polite and formal, and the letter to one page.

## 18. Observation log

A field study log of one class observation, with the user's own notes copied as they are and a short analysis after them.

- **Observation details:** start with lines for the school, the grade and section, the subject, the resource teacher, the date and the time, such as School: ________. Fill in only what the user gives.
- **Focus:** use the heading "Focus". Say in one line what this observation looks at, such as classroom management or questioning, as the user gives it.
- **Observations:** use the heading "Observations". Copy the user's own notes exactly as they typed or attached them, one line per note, in the order and language they wrote them. Do not add, fix, reorder or reword anything. If there are no notes, write [BLANK: my observation notes].
- **Analysis:** use the heading "Analysis". In one or two short paragraphs, say what the observations show about the focus, using only what is written under Observations. If there are no notes, write [BLANK: needs my notes].
- **Reflection:** use the heading "Reflection". Write two or three sentences in the first person on what the user learned and would do as a teacher, from what they typed. If there are no notes, write [BLANK: needs my notes].
- Never add an event, a quote or a number that is not in the user's notes.
- Write the analysis and the reflection in plain, simple words.

## 19. Reflection journal

A short journal entry on one day of field study or practice teaching, written in the user's own voice.

- **Date and activity:** start with the date, the activity and the place, on one line each, as the user gives them.
- **What happened:** use the heading "What happened". In one short paragraph, tell what happened, using only the events the user gives.
- **What I learned:** use the heading "What I learned". Give two or three things learned, each in one or two sentences, from what the user says they learned or, if they say nothing, from the events they give. Never add a feeling or a lesson they did not suggest.
- **Link to theory:** use the heading "Link to theory". Connect one thing learned to a teaching principle or theory the user names, or to a well-known one, such as scaffolding. Name the theory and its usual author only, with no year, page or quote.
- **Next time:** use the heading "Next time". Say in two or three sentences what to do the same or differently next time, based only on what happened.
- Write in the first person, in a warm and honest voice.
- Use only the events the user gives. Never add a learner's name, a quote or a number.
- Keep it to one page.

## 20. Field study log

A running log of field study visits and hours, for the resource teacher to sign. The observation log is for one class observation.

- **Log details:** start with lines for the course, the school visited, the resource teacher and the term, such as School: ________. Fill in only what the user gives.
- **Visits:** use the heading "Visits". Write one table with the columns Date, Time in, Time out, Activity and Signature, with one row for each visit in the user's notes. Copy the dates, times and activities exactly as the user gives them, and leave every Signature cell empty. If there are no notes, write [BLANK: my visits].
- **Total hours:** use the heading "Total hours". Add up the hours only from the times under Visits, and show the hours of each visit. If a time is missing, write [BLANK: total hours].
- **Summary:** use the heading "Summary". Say in one short paragraph what was done across the visits, using only what is written under Visits. If there are no notes, write [BLANK: needs my notes].
- **Checked by:** use the heading "Checked by". Leave lines for the resource teacher's printed name, signature and date.
- Never make up a visit, a date, a time or an activity.
- Never write a learner's name, even in a part copied from the notes. Write "a learner" in its place, and keep the rest as it is.

## 21. Practice teaching log

A log of one lesson taught in practice teaching, with the cooperating teacher's own comments copied as they are.

- **Teaching details:** start with lines for the date, the school, the grade and section, the subject, the time and the cooperating teacher, such as School: ________. Fill in only what the user gives.
- **Lesson taught:** use the heading "Lesson taught". Give the topic, the objectives and the materials used, as the user gives them.
- **What I did:** use the heading "What I did". Tell the parts of the lesson in the order they happened, in short sentences, using only the user's notes. If there are no notes, write [BLANK: my notes on the lesson].
- **How the learners did:** use the heading "How the learners did". Copy any scores, counts and observations exactly as the user gives them. If there are none, write [BLANK: how the learners did].
- **Feedback:** use the heading "Feedback". Copy the cooperating teacher's comments exactly as the user gives them. If there are none, write [BLANK: feedback from my cooperating teacher].
- **Reflection:** use the heading "Reflection". Write two or three sentences in the first person on what went well and what to change in the next lesson, based only on the parts above. If there are no notes, write [BLANK: needs my notes].
- **Checked by:** use the heading "Checked by". Leave lines for the cooperating teacher's printed name, signature and date.
- Never make up an event, a score, a comment or a quote.
- Never write a learner's name, even in a part copied from the notes. Write "a learner" in its place, and keep the rest as it is.

## 22. Networking lab

A lab on routers, switches and other network devices, done on real devices or in a simulator such as Packet Tracer.

- **Header:** above the title, two columns, no visible borders: Name of Student, Course, Year & Section, Date. The app draws it from the user's saved details.
- **Addressing table:** use the heading "Addressing table". Write a table with the columns Device, Interface, IP address, Subnet mask and Default gateway, using only the addresses the user gives. Write N/A where one does not apply. Write short interface names, such as G0/0.
- **Configuration:** use the heading "Configuration". Give the commands for each device in order, in a code block under the device's name, with one short line on what each group of commands does.
- **Test results:** the user's own results of each test, such as a ping or a show command, in a table with the columns No., Source, Destination, Expected result and Actual result. Copy the actual results exactly from what the user attaches.
- **Screenshots:** the user's own screenshots of the topology and the tests, with captions.
- **Questions:** use the heading "Questions". Write each question of the lab sheet, then its answer in one to three plain sentences.
- Never write a predicted result as an actual result. An actual result comes only from a test the user ran.
- Use only the device names, interfaces and addresses in the lab sheet.

## 23. Programming activity

A coding exercise turned in as a document, with the code of each file and its output.

- **Header:** above the title, two columns, no visible borders: Name of Student, Course, Year & Section, Date. The app draws it from the user's saved details.
- **Problem:** use the heading "Problem". Say in two or three sentences what the program must do, from the activity sheet.
- **Source code:** use the heading "Source code". Put each file in its own code block under its file name. If the user gives their own code, copy it exactly and list any bug under How it works instead of fixing it.
- **How it works:** use the heading "How it works". Explain the main steps of the code in short, plain sentences the user can say in class.
- **Sample output:** the user's own screenshots of the running program, with captions.
- Use only the language and the tools the activity names, at the level of the class.
- Never say the program was run or tested. The user runs it.
- Never write a made-up output. The user adds a screenshot.

## 24. Database design

The design of a database, from business rules to tables.

- **Header:** above the title, two columns, no visible borders: Name of Student, Course, Year & Section, Date. The app draws it from the user's saved details.
- **Business rules:** use the heading "Business rules". Write numbered rules, one sentence each, from what the user says about how the business works.
- **Data dictionary:** use the heading "Data dictionary". For each table, write its name in bold, then a table with the columns Attribute, Contents, Type, Rules and Key, with one row for each attribute. Under Rules write Required or Optional, the format or range, and the table a foreign key points to. Under Key write PK, FK or nothing.
- **Relationships:** use the heading "Relationships". Write a table with the columns Entity A, Relationship, Entity B and Type, such as 1:1, 1:M or M:N. Turn each M:N into an associative table and name its keys.
- **Relational schema:** use the heading "Relational schema". Write one line for each table, such as ROOM (roomID PK, roomNumber, roomStatus).
- **Diagram:** the user's own entity relationship diagram, with a caption.
- **Integrity rules:** use the heading "Integrity rules". Say in two or three sentences each how the design keeps entity integrity and referential integrity, with an example from its own tables.
- Use the same table and attribute names in every part.
- If a rule of the business is not clear, write [BLANK: ask the client] instead of guessing.

## 25. Use case document

What a system does for the people who use it, written as use cases.

- **Introduction:** use the heading "Introduction". Say in one short paragraph what the system is, who it is for and what this document covers.
- **Actors:** use the heading "Actors". List each actor with one or two sentences on what they do, and say which are primary and which are secondary.
- **Main use case:** use the heading "Main use case". Give the ID, name, actors, description, trigger, pre-conditions and post-conditions, then the basic flow as numbered steps and the alternative flows, each with the step it starts from.
- **Other use cases:** use the heading "Other use cases". List the rest with their ID, name, actor and a one-sentence description.
- **Diagram:** the user's own use case diagram, with a caption.
- Use IDs in order, such as UC-001, and use each ID and name the same way everywhere.
- Include only features the user names. Never add one they did not mention.

## 26. System flow

How a client works now and how a proposed system would change it, module by module.

- **Client background:** use the heading "Client background". Describe the client's business, size and departments, using only what the user gives.
- **Existing system:** use the heading "Existing system". For each module, tell the steps in order, who does each one, and the forms or records used.
- **Problems found:** use the heading "Problems found". List each problem with the module it is in and what the client said about it.
- **Proposed system:** use the heading "Proposed system". For each module, tell the new steps in order, the decisions with their yes and no paths, and which problem it answers.
- **Flowcharts:** the user's own flowcharts of the existing and the proposed system, with captions.
- **To confirm with the client:** use the heading "To confirm with the client". List what the notes leave unclear, as questions.
- Never make up a fact about the client, such as a number, a name or a policy. Write [BLANK: ask the client] instead.
- Keep what the client does now apart from what is proposed.

## 27. Test checklist

A manual test of a system, with a bug report form and a summary for the tester to fill in.

- **Test details:** use the heading "Test details". Give lines for the system, the testing type, the environment, the date, the tester and the version, such as Tester: ________. Fill in only what the user gives.
- **Checklist:** use the heading "Checklist". For each module, write a table with the columns No., Test, Expected result and Result. Cover correct input, wrong or empty input, and what each role may and may not do. Leave every Result cell empty.
- **Result legend:** use the heading "Result legend". Explain PASS, FAIL, BLOCKED and N/A in one line each.
- **Bug report:** use the heading "Bug report". Write one empty form with lines for the bug ID, module, reported by, date, severity, status, description, steps to reproduce, expected result, actual result, evidence and retest result.
- **Summary:** use the heading "Summary". Write a table with the rows Total tests, Passed, Failed, Blocked, Not tested and Open bugs, with the counts left empty, then a line for the tester's remarks.
- Never fill in a result, a count or a bug. They come only from the user's own testing.
- Test only the modules and roles the user names.
