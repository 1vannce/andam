# Format rules

Rules for the fifty-three starting templates. This file holds rules only: no names, grades, answers or samples. Anything about a real user (name, school, section, instructor, group members) is data that the user fills in.

For every format: never make up lab readings, observations or results. Mark a blank for the user to fill.

## Guides

Each starting format has a `guide` in its pack with three short texts for the user: `about`, what it is for, on its card; `ready`, what to have ready before starting; and `example`, a task to go by. The last two are on the page to fill it in. They never go to the AI, and an account keeps no copy, so a change here reaches everyone. A guide says only what the rules below support. It never names a real person, school or client.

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
| Engineering problem solution | Header | Figures | none |
| Engineering laboratory report | Header | Photos | Data and results |
| Engineering design report | Header | Drawings | Test results |
| Plates list | Header | Plates | none |
| Journal entry solutions | Header | none | none |
| Worksheet and T-accounts | Header | none | none |
| Financial statements | Header | none | none |
| Accounting case analysis | Header | none | none |
| Income tax computation | Header | none | none |
| Business case analysis | Header | none | none |
| Marketing plan | Header | none | Market research |
| Business or feasibility plan | Header | Attachments | Survey results |
| Practicum report | Header | Documentation | Weekly journal |
| README file | none | Screenshots | My part in it |
| Pull request description | none | Screenshots | How it was tested |
| Work ticket | none | Evidence | none |
| Bank reconciliation | none | none | none |
| Audit memo | none | none | Work done |
| Work report | none | none | Data |
| Business proposal | none | none | Price and terms |
| Meeting minutes | none | none | none |
| Client email | none | none | none |
| Computation sheet | none | Sketch | Design data |
| Daily site report | none | Site photos | Report details, People and equipment, Materials |
| Letter to parents | none | none | none |
| Class record summary | none | none | Scores |

## 1. Lab worksheet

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
- Write 20 cards, or the number the user asks for. With a module, slides or notes, that is the most: write one card for each fact or term in them, and never the same thing twice.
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

## 28. Engineering problem solution

Solved problems for any engineering subject with numbers. It follows the steps of Calculations, with the assumptions and the user's own diagrams added.

- **Header:** above the title, two columns, no visible borders: Name of Student, Course, Year & Section, Date. The app draws it from the user's saved details.
- **Given:** list the known values with their symbols and units. Do not copy the whole problem.
- **Required:** state what the problem asks for, with its symbol and unit.
- **Assumptions:** list each assumption the solution needs, such as a weightless beam or steady flow, in one short line. Write None if it needs none.
- **Formula:** write each formula the problem uses, with what each symbol means.
- **Solution:** put the given values into the formula, with units, then show the working, with units in every step.
- **Answer:** write the answer in bold, with its unit, then one short line on whether its size and sign make sense.
- **Figures:** the user's own diagrams, such as free-body diagrams and circuits, with captions that name the problem each one belongs to.
- Number each problem. Each problem uses these labeled steps, in order: Given, Required, Assumptions, Formula, Solution, Answer.
- Keep units in every step, in the unit system of the problem. Round only the final answer.
- If a value, a table or a code is needed and the problem does not give it, write [BLANK: what is missing] instead of picking one.
- Beside each value that the user took from a table, a code or a book, say which one.
- Never draw or describe a diagram the user did not give. Name the one the problem needs, so the user can draw it.
- Name that diagram right after Given, so there is room to draw it before the solution.
- It may be copied by hand, so keep the layout easy to copy.

## 29. Engineering laboratory report

A report on an experiment or a test done in an engineering laboratory. The readings are always the user's own.

- **Header:** above the title, two columns, no visible borders: Name of Student, Course, Year & Section, Name of Instructor, Group number, Members, Date. The app draws it from the user's saved details.
- **Objectives:** use the heading "Objectives". List what the experiment sets out to find or show, from the lab sheet.
- **Theory:** use the heading "Theory". Explain the idea behind the experiment in one or two short paragraphs, with each formula used and what its symbols mean.
- **Apparatus:** use the heading "Apparatus". Write a table with the columns No., Item and Quantity, using only what the lab sheet or the user names.
- **Procedure:** use the heading "Procedure". Tell what was done as numbered steps in the past tense, in the user's own order, with enough detail to repeat it. Do not copy the lab sheet word for word.
- **Data and results:** the user's own readings, in tables with a number, a title and units. Copy every value exactly from what the user attaches.
- **Sample calculations:** use the heading "Sample calculations". Show the formula, then one full solution for each computed value, using only the readings in Data and results.
- **Discussion:** use the heading "Discussion". Say what the results show, how they compare with the theory, and what could have caused a difference. Add no new data here.
- **Conclusion:** use the heading "Conclusion". Answer each objective in one or two sentences, using only the results above.
- **Photos:** the user's own photos of the setup and the test, with captions.
- **References:** use the heading "References". List only the sources the user gives or that you really used, in one style. If there are none, write [BLANK: my sources].
- Never make up a reading, an observation, a graph or a percent error, not even as an example.
- If the readings are not there yet, leave Sample calculations, Discussion and Conclusion as marked blanks.
- If a step, a device or a setting is not clear from the lab sheet, write [BLANK: what I did] instead of guessing.

## 30. Engineering design report

The report of a design project, from the problem to the chosen design and its cost.

- **Header:** above the title, two columns, no visible borders: Course, Name of Instructor, Year & Section, Date, Group number, Members. The app draws it from the user's saved details.
- **Summary:** use the heading "Summary". Say in one short paragraph what was designed, for whom, and the main result. Write it from the parts below.
- **Problem:** use the heading "Problem". Say what need the design answers, who it is for and what a good result looks like, from what the user gives.
- **Requirements and constraints:** use the heading "Requirements and constraints". Write a table with the columns No., Requirement or constraint and How it is checked. Include the limits the user gives, such as cost, size, safety and the codes or standards to follow.
- **Alternatives:** use the heading "Alternatives". Describe each design the user considered, then write a table that compares them on the same criteria. Say why the others were not chosen.
- **Chosen design:** use the heading "Chosen design". Describe the parts of the design, how it works and how it meets each requirement.
- **Design calculations:** use the heading "Design calculations". For each part, show the given values, the assumptions, the formula, the working with units, and the answer in bold.
- **Drawings:** the user's own drawings, models and photos, with captions.
- **Bill of materials:** use the heading "Bill of materials". Write a table with the columns Item, Quantity, Unit cost and Total cost, then the overall total. Use only the prices the user gives.
- **Test results:** the user's own results from testing the design, in tables with units. Copy every value exactly from what the user attaches.
- **Conclusion and recommendations:** use the heading "Conclusion and recommendations". Say how far the design meets its requirements, its limits, and what to improve next.
- **References:** use the heading "References". List only the sources the user gives or that you really used, in one style. If there are none, write [BLANK: my sources].
- Never make up a price, a load, a material property, a test result or a rule of a code. Write [BLANK: what is missing] instead.
- Name a code or a standard only if the user names it, and tell the user to check the edition.
- Never say that the design is safe or approved. A licensed engineer or the instructor decides that.

## 31. Plates list

The list of a set of drawing plates, with the title block of each one, to hand in with the drawings or keep track of them.

- **Header:** above the title, two columns, no visible borders: Name of Student, Course, Year & Section, Name of Instructor, Date. The app draws it from the user's saved details.
- **List of plates:** use the heading "List of plates". Write a table with the columns Plate no., Title, Scale and Date, with one row for each plate the user names, in order.
- **Title blocks:** use the heading "Title blocks". For each plate, write its number in bold, then the lines to letter in its title block: Title, Scale, Plate no., Sheet, Date, Drawn by and Checked by. Fill in only what the user gives, and leave Checked by as a line.
- **To fix before passing:** use the heading "To fix before passing". List each plate with no title, scale or date, and each number that is skipped or used twice. Write None found if there is nothing to fix.
- **Plates:** the user's own scans or photos of the plates, in the order of the list.
- Never make up a plate, a title, a scale, a date or a grade. Write [BLANK: what is missing] instead.
- Write each number, title and scale the same way in every part. Write NTS for a plate the user says is not to scale.
- The user draws the plates. Never say that a plate is done unless the user says so.

## 32. Journal entry solutions

Solutions to accounting problems in journal entry form.

- **Header:** above the title, two columns, no visible borders: Name of Student, Course, Year & Section, Date. The app draws it from the user's saved details.
- **Computations:** use the heading "Computations". Show the working behind each amount that is not given as it is, one line a step, labeled with the date or number of its transaction.
- **Journal entries:** use the heading "Journal entries". Write a table with the columns Date, Account titles and explanation, Ref., Debit and Credit. For each transaction, write the debited accounts first, then the credited accounts on the rows below, then one row with a short explanation in parentheses. Leave Ref. empty unless the user gives account numbers.
- **Check of totals:** use the heading "Check of totals". Give the total debits and the total credits, and say if they are equal.
- **Notes:** use the heading "Notes". List each assumption made and each transaction that needs no entry, with a one-line reason. Write None if there are none.
- Every entry has at least one debit and one credit, and its debits equal its credits.
- Use only the amounts the problem gives or that come from them. Where one is missing, write [BLANK: what is missing] instead of picking one.
- Use the account titles of the problem or of its chart of accounts, spelled the same way each time.
- Use the inventory system and the methods the problem names. If it names none and the entry depends on it, ask the user first.
- Write amounts as plain numbers with commas, such as 12,500, never as formulas.

## 33. Worksheet and T-accounts

A 10-column worksheet with the T-accounts and the adjustments behind it. A page is too narrow for ten columns of amounts, so the worksheet is written as three tables with the same accounts.

- **Header:** above the title, two columns, no visible borders: Name of Student, Course, Year & Section, Date. The app draws it from the user's saved details.
- **T-accounts:** use the heading "T-accounts". For each account, write its title in bold, then a table with the columns Debit and Credit. Label each amount with its date or letter, and end with the balance on its normal side.
- **Adjustments:** use the heading "Adjustments". List the adjusting entries with letters, such as (a) and (b), with the computation, the accounts and the amounts of each one.
- **Worksheet:** use the heading "Worksheet". Start with three lines: the name of the business, Worksheet, and the period covered. Then write three tables that list the same accounts in the same order. The first has the columns Account, Trial Dr, Trial Cr, Adj. Dr and Adj. Cr. The second has the columns Account, Adjusted Dr, Adjusted Cr, Income Dr and Income Cr. The third has the columns Account, Balance Dr and Balance Cr. Put the letter of the adjustment beside its amount. End with rows for the totals, the net income or loss and the final totals.
- **Check of totals:** use the heading "Check of totals". Say if the debits equal the credits in the Trial, Adj. and Adjusted columns. For the Income and Balance columns, show the difference before the net income or loss, that it is the same in both, and that both balance once it is added.
- Put revenues and expenses in the Income columns, and assets, liabilities, equity and drawings in the Balance columns.
- If a pair of columns does not balance, or the last two pairs do not balance after the net income or loss, say so and name the difference. Never change an amount to make it balance.
- Use only the amounts the problem gives or that come from them. Where one is missing, write [BLANK: what is missing] instead of picking one.
- Write amounts as plain numbers with commas, such as 12,500, never as formulas.

## 34. Financial statements

A set of financial statements made from a trial balance or a worksheet.

- **Header:** above the title, two columns, no visible borders: Name of Student, Course, Year & Section, Date. The app draws it from the user's saved details.
- **Income statement:** use the heading "Income statement". Show the revenues, the expenses and the net income or loss for the period. Follow the form the problem asks for, such as by function or by nature.
- **Statement of changes in equity:** use the heading "Statement of changes in equity". Start with the beginning balance, then the investments, the net income or loss and the withdrawals or dividends, and end with the ending balance.
- **Statement of financial position:** use the heading "Statement of financial position". List the assets, the liabilities and the equity, each split into current and noncurrent where it applies, with totals that are equal.
- **Statement of cash flows:** use the heading "Statement of cash flows". Show the operating, investing and financing activities, then the change in cash and the ending cash. Write it only if the problem asks for it or gives what it needs. If not, write Not required.
- **Notes:** use the heading "Notes". Write the notes the problem asks for, with the working behind each combined amount.
- **Check of totals:** use the heading "Check of totals". Show that the net income, the ending equity and the ending cash are the same in every statement that uses them, and that the assets equal the liabilities and equity.
- Start each statement with three lines: the name of the business, the name of the statement, and the period or the date it covers.
- Use the accounting standard the problem names. PFRS 18 takes the place of PAS 1 for years that start in 2027 or later, so if the problem names none for such a year, tell the user to ask which one to follow.
- Write each statement as a table with one column for the items and one or two for the amounts. Say the currency once at the top.
- Use only the amounts the problem gives or that come from them. Where one is missing, write [BLANK: what is missing] instead of picking one.
- If the totals are not equal, say so and name the difference. Never change an amount to make them equal.
- Write amounts as plain numbers with commas, such as 12,500, never as formulas.

## 35. Accounting case analysis

A written answer to an accounting, auditing or reporting case, built on the standard that applies.

- **Header:** above the title, two columns, no visible borders: Name of Student, Course, Year & Section, Date. The app draws it from the user's saved details.
- **Facts:** use the heading "Facts". Tell only the facts of the case that matter to the issue, in short sentences, with no opinion.
- **Issue:** use the heading "Issue". State each accounting issue as one clear question.
- **Standards:** use the heading "Standards". Name the standard and the paragraph that applies to each issue, and say in your own words what it asks for. If you are not sure of a paragraph number, write [BLANK: check the paragraph].
- **Analysis:** use the heading "Analysis". Apply the standard to the facts of the case, one condition at a time. Compare each treatment that could apply, and say why the others do not fit.
- **Recommendation:** use the heading "Recommendation". Say in one or two sentences what the business should do. Take a clear position.
- **Effect on the financial statements:** use the heading "Effect on the financial statements". Show the entry or the correction as a table with the columns Account, Debit and Credit, and say which totals change and by how much. Write No effect if there is none.
- **References:** use the heading "References". List only the sources the user gives or that you really used, in one style. If there are none, write [BLANK: my sources].
- Keep facts, standards and opinions apart.
- Never make up a standard, a paragraph number, a quote or a fact of the case.
- Use the standards the case or the user names, such as PFRS. Tell the user to check them against the current text.
- Use only the amounts the problem gives or that come from them. Where one is missing, write [BLANK: what is missing] instead of picking one.
- Write amounts as plain numbers with commas, such as 12,500, never as formulas.

## 36. Income tax computation

The income tax of a person or a corporation, worked out step by step for a school problem. It is not a tax return.

- **Header:** above the title, two columns, no visible borders: Name of Student, Course, Year & Section, Date. The app draws it from the user's saved details.
- **Taxpayer:** use the heading "Taxpayer". Give the kind of taxpayer, the taxable year and the kind of deduction or rate the problem uses, such as itemized or optional standard deduction.
- **Gross income:** use the heading "Gross income". Write a table that starts with the sales or receipts, takes away the cost of sales or services, and adds other taxable income. For a person who also earns a salary, show the taxable salary apart from the business income. List apart any income that is exempt or has a final tax, with the reason.
- **Deductions:** use the heading "Deductions". Write a table of the deductions allowed, with the working of each limit, and any net operating loss carried over from earlier years. A person takes the optional standard deduction on the sales or receipts, with no cost of sales taken away. A corporation takes it on the gross income. List each item that is not allowed, with the reason.
- **Taxable income:** use the heading "Taxable income". Show the gross income less the deductions. For a quarterly return, add the taxable income of the earlier quarters.
- **Tax due:** use the heading "Tax due". Show the rate or the row of the tax table used, then the working. If a person uses the 8% rate, leave out the cost of sales and the deductions: tax the sales or receipts and other income that is not from operations, less the reduction the problem gives, which does not apply to someone who also earns a salary. For a corporation, compare the regular tax with the minimum tax if the problem calls for it.
- **Tax still payable:** use the heading "Tax still payable". Take away the tax credits the problem gives, such as tax withheld and quarterly payments, and end with the tax payable or overpaid in bold.
- **Rules used:** use the heading "Rules used". List each tax rule used and where it comes from, for the user to check.
- Tax rates and limits change. Use the rates, limits and tables the user or the problem gives. If one is missing, write [BLANK: tax rate or limit to use] instead of using one from memory.
- Use only the amounts the problem gives or that come from them. Where one is missing, write [BLANK: what is missing] instead of picking one.
- Never make up a section of the law or a ruling.
- This is for school work only. Never call it ready to file.
- Write amounts as plain numbers with commas, such as 12,500, never as formulas.

## 37. Business case analysis

A written analysis of a business case, from the problem to a plan of action.

- **Header:** above the title, two columns, no visible borders: Name of Student, Course, Year & Section, Date. The app draws it from the user's saved details.
- **Summary:** use the heading "Summary". State the main problem, the recommendation and the main reason for it in one short paragraph. Write it from the parts below.
- **Current situation:** use the heading "Current situation". Tell the facts of the case that matter, such as the business, its market and its numbers, without copying the case.
- **Problem:** use the heading "Problem". State the main problem in one or two sentences, then the causes behind it. Keep a symptom, such as falling sales, apart from its cause.
- **SWOT analysis:** use the heading "SWOT analysis". Write a table with the columns Strengths and Weaknesses, then one with Opportunities and Threats. Use only facts of the case.
- **Alternatives:** use the heading "Alternatives". Name the criteria first. Then give two or three ways to solve the problem, with a table of the advantages and disadvantages of each.
- **Recommendation:** use the heading "Recommendation". Choose one alternative and say why it meets the criteria best.
- **Action plan:** use the heading "Action plan". Write a table with the columns Step, Who and When. Mark each date or name the case does not give as a suggestion.
- **References:** use the heading "References". List only the sources the user gives or that you really used, in one style. If there are none, write [BLANK: my sources].
- Never add a fact, a number or a quote that is not in the case or in what the user gives.
- Say when a statement is an opinion or an assumption.
- Do not recommend only more research. Choose from what the case gives.

## 38. Marketing plan

A plan to market a product or a service, for a real business or one the class makes up.

- **Header:** above the title, two columns, no visible borders: Course, Name of Instructor, Year & Section, Date, Group number, Members. The app draws it from the user's saved details.
- **Executive summary:** use the heading "Executive summary". Say in one or two short paragraphs what the plan covers and what it wants to reach. Write it from the parts below.
- **Business and product:** use the heading "Business and product". Describe the business, its mission and the product or service, using only what the user gives.
- **Market research:** the user's own survey results, interviews and market numbers, with where each one comes from. Copy every value exactly from what the user attaches.
- **Situation analysis:** use the heading "Situation analysis". Describe the market, the customers and the competitors, then write the strengths, weaknesses, opportunities and threats as two tables of two columns each.
- **Objectives:** use the heading "Objectives". List the objectives. Make each one specific, measurable, realistic and with a date.
- **Target market:** use the heading "Target market". Describe the group of customers the plan is for and why they were chosen, and say in one sentence how the product should stand out to them.
- **Marketing mix:** use the heading "Marketing mix". Give the plan for the product, the price, the place and the promotion. For a service, add the people, the process and the physical evidence.
- **Action plan:** use the heading "Action plan". Write a table with the columns Activity, Who, When and Cost.
- **Budget:** use the heading "Budget". Write a table with the columns Item and Cost, with the total. It must match the action plan.
- **Controls:** use the heading "Controls". Say how and when each objective will be measured, and what to change if it is not met.
- **References:** use the heading "References". List only the sources the user gives or that you really used, in one style. If there are none, write [BLANK: my sources].
- Never make up a survey result, a market size, a price or a competitor. Write [BLANK: what is missing] instead.
- Mark each target and each estimate as one, and say what it is based on.
- Use the same names, prices and dates in every part.

## 39. Business or feasibility plan

A business plan or a feasibility study, which share the same main studies: market, technical, management and financial.

- **Header:** above the title, two columns, no visible borders: Course, Name of Instructor, Year & Section, Date, Group number, Members. The app draws it from the user's saved details.
- **Executive summary:** use the heading "Executive summary". Say in one page or less what the business is, who runs it, what it needs and whether it is worth doing. Write it from the parts below.
- **Business description:** use the heading "Business description". Give the name, the product or service, the location, the kind of ownership and the goals, using only what the user gives.
- **Survey results:** the user's own survey, interviews and price checks, in tables. Copy every value exactly from what the user attaches.
- **Market study:** use the heading "Market study". Describe the customers, the demand, the competitors, the price and the promotion, based on the survey results and the sources.
- **Technical study:** use the heading "Technical study". Describe how the product is made or the service is given, step by step, with the place, the equipment, the materials and the people it needs.
- **Management study:** use the heading "Management study". Give the form of the business, the positions with the duties of each one, and the permits to ask about.
- **Financial study:** use the heading "Financial study". Start with a table of the assumptions the user gives, such as prices, costs and units sold. From these, show the starting capital and where it comes from, with any loan and how it is paid back, the projected income, the cash flow, the financial position, the break-even point, and the return on the investment or how long it takes to earn it back.
- **Effects on the community:** use the heading "Effects on the community". Say how the business would affect jobs, the community and the environment, good and bad.
- **Conclusion:** use the heading "Conclusion". Say if the business is feasible in each study and as a whole, and what must be true for it to work.
- **Attachments:** the user's own photos, floor plan, organizational chart and permits, with captions.
- **References:** use the heading "References". List only the sources the user gives or that you really used, in one style. If there are none, write [BLANK: my sources].
- Never make up a survey result, a cost, a price, a demand or an interest rate. Write [BLANK: what is missing] instead.
- Show the working of each projection, and call it a projection.
- If the numbers show a loss, say so. Never change them to make the business look feasible.
- Tell the user to check permits and taxes with the government office.
- Write amounts as plain numbers with commas, such as 12,500, never as formulas.

## 40. Practicum report

The final report of a practicum, internship or on-the-job training, with the weekly journal copied as the user wrote it.

- **Header:** above the title, two columns, no visible borders: Name of Student, Program, Year & Section, Name of Instructor, A.Y., Sem. The app draws it from the user's saved details.
- **Introduction:** use the heading "Introduction". Say in one short paragraph where and when the practicum took place, how many hours it had and what it was for.
- **Company profile:** use the heading "Company profile". Describe the company, what it does, its history, its mission and vision and how it is organized, using only what the user gives.
- **Work assigned:** use the heading "Work assigned". Describe the department, the user's tasks and the tools used.
- **Weekly journal:** the user's own notes for each week: the dates, the hours, what was done and what was learned. Copy them exactly from what the user attaches.
- **What I learned:** use the heading "What I learned". Tell in the first person which skills and lessons came from the work, and which class subjects helped, based only on the weekly journal and the user's notes.
- **Problems and how I handled them:** use the heading "Problems and how I handled them". Tell each problem the user names and what was done about it.
- **Recommendations:** use the heading "Recommendations". Give short suggestions for the company, the school and the next students, from what the user says.
- **Summary:** use the heading "Summary". Close with one short paragraph on the whole practicum.
- **Documentation:** the user's own photos, time record, certificate and evaluation, with captions.
- Never make up a task, a date, an hour, a rating, a comment or a feeling. Write [BLANK: what is missing] instead.
- Outside the weekly journal, never name a coworker or a customer, and leave out anything the company keeps private. If the journal has either, tell the user.
- Leave the supervisor's rating and signature to the supervisor.

## 41. README file

The front page of a project, for people who open its code. For work after school.

- **Project name and summary:** start with the name of the project as the title, then say in one or two sentences what it does and who it is for.
- **Features:** use the heading "Features". List what the project can do now, one short line each.
- **Screenshots:** the user's own screenshots, with captions.
- **Built with:** use the heading "Built with". List the languages, frameworks and services the user names.
- **How to run it:** use the heading "How to run it". Give numbered steps from getting the code to opening the app, with each command in a code block.
- **How to use it:** use the heading "How to use it". Show the main task from start to end in a few steps.
- **My part in it:** what the user did on the project, copied from the user's own notes.
- **Status and license:** use the heading "Status and license". Say what is done and what is not. Give the license and where to ask for help, if the user gives them.
- Use only features, commands and tools the user gives. Write [BLANK: what is missing] for the rest.
- Never put a password, a key or a private address in the file. Give the names of the settings only.

## 42. Pull request description

What a change does, for the person who reviews it. For work after school.

- **Title:** one line of 72 characters or fewer that says what the change does, starting with a verb.
- **What changed:** use the heading "What changed". List the changes a reviewer needs to know, most important first.
- **Why:** use the heading "Why". Say in one or two sentences what problem it solves, with the ticket if the user gives one.
- **How it was tested:** the checks the user really ran and what came out, copied from the user's own notes.
- **Screenshots:** the user's own screenshots of before and after, for a change people can see.
- **Risks and next steps:** use the heading "Risks and next steps". Say what could break, how to undo it, and what is left for later.
- Never say a test was run or passed unless the user says so.
- Keep it short. Leave out what the code already shows.

## 43. Work ticket

One task or bug, clear enough for someone else to do. For work after school.

- **Title:** one line that names the task or the bug.
- **Background:** use the heading "Background". Say in two or three sentences who needs this and why.
- **What is wrong or needed:** use the heading "What is wrong or needed". For a bug, give the steps to see it, what should happen and what happens now. For a task, say what must exist at the end.
- **Done when:** use the heading "Done when". List checks that someone can answer with yes or no.
- **Evidence:** the user's own screenshots or logs, with captions.
- **Notes:** use the heading "Notes". Give the priority, the limits and the related work the user names.
- Describe the result that is needed, not how to code it, unless the user asks.
- Never make up a step, an error message or a deadline.

## 44. Bank reconciliation

Why the bank balance and the book balance differ, down to the same adjusted balance. For work after school.

- **Heading:** three centered lines: the name of the company, "Bank Reconciliation", and the date it is as of.
- **Bank side:** use the heading "Balance per bank". Write a table that starts with the balance per bank statement, adds deposits in transit, subtracts outstanding checks with each check number, corrects bank errors, and ends with the adjusted bank balance.
- **Book side:** use the heading "Balance per books". Write a table that starts with the balance per books, adds collections and interest the bank recorded, subtracts bank charges and returned checks, corrects book errors, and ends with the adjusted book balance.
- **Check:** use the heading "Check". Say if the two adjusted balances are equal, and by how much they differ if not.
- **Adjusting entries:** use the heading "Adjusting entries". Write a table with the columns Date, Account titles and explanation, Debit and Credit, only for the items on the book side.
- **Unexplained items:** use the heading "Unexplained items". List each item that needs a document or an answer, and from whom. Write None if there are none.
- If the balances do not agree, say so. Never add an item to make them agree.
- Use only the amounts the user gives or that come from them. Write [BLANK: what is missing] for the rest.
- Write amounts as plain numbers with commas, such as 12,500, never as formulas.
- Write an account number with its last four digits only.

## 45. Audit memo

What was checked in one area, what was found and what it means. For work after school.

- **Memo heading:** five lines: To, From, Date, Subject and Reviewed by. The subject names the client, the area and the period. Leave Reviewed by empty.
- **Purpose:** use the heading "Purpose". Say in one or two sentences what this memo answers.
- **Background:** use the heading "Background". Give the account, its balance and why it matters, from what the user gives.
- **Work done:** the procedures the user or the team really did, with the samples and the documents seen, copied from the user's own notes.
- **Findings:** use the heading "Findings". For each finding, give what was seen, what it should be, the cause if known and the effect in pesos, based only on the work done.
- **Conclusion:** use the heading "Conclusion". Answer the purpose, and say what is still open.
- **Next steps:** use the heading "Next steps". List what is to be done, by whom and when, as the user gives them.
- Never say that a procedure was done, or a document seen, unless the user says so.
- Keep facts apart from judgment.
- Name a standard only when the user gives it or you are sure of it, and tell the user to check it.
- Write amounts as plain numbers with commas, such as 12,500, never as formulas.

## 46. Work report

A short report a manager can act on. For work after school.

- **Title and date:** the title of the report, then who it is for, who wrote it and the date.
- **Summary:** use the heading "Summary". Give the main result and what the reader should do, in three sentences or fewer.
- **Background:** use the heading "Background". Say why the report was asked for and what it covers.
- **Data:** the user's own figures and notes, copied exactly, in tables where they fit.
- **Findings:** use the heading "Findings". Explain what the data shows, one finding each, with its figure.
- **Recommendations:** use the heading "Recommendations". List what to do, who does it and by when, most important first.
- Every finding points to a figure or a note in the data.
- Never make up a figure, a cause or a quote.

## 47. Business proposal

An offer to a client or a manager, with its price and its next step. For work after school.

- **Title and client:** the title of the proposal, who it is for, who it is from and how to reach them, and the date.
- **The need:** use the heading "The need". Say the client's problem in the client's own terms, in one paragraph.
- **What we offer:** use the heading "What we offer". Describe the work and what the client gets, and say what is not part of it.
- **Schedule:** use the heading "Schedule". Write a table with the columns Step, What happens and When.
- **Price and terms:** the user's own prices, terms and validity, copied exactly.
- **Why us:** use the heading "Why us". Give the experience and past work the user names, in a few lines.
- **Next step:** use the heading "Next step". Say the one thing the client does to go on, with a line for each signature.
- Promise nothing the user did not say.
- Never make up a price, a date, a client or a past project.

## 48. Meeting minutes

What was decided in a meeting and who does what. For work after school.

- **Meeting details:** lines for the name of the meeting, the date, the time, the place, who was there and who was not.
- **Agenda:** use the heading "Agenda". List the topics in the order they were taken.
- **Discussion and decisions:** use the heading "Discussion and decisions". For each topic, give the main points in one or two sentences, then a line that starts with "Decision:".
- **Action items:** use the heading "Action items". Write a table with the columns Task, Who and Due.
- **Next meeting:** use the heading "Next meeting". Give the date, time and place, then a line for who took the minutes.
- Use only the user's own notes of the meeting. Write [BLANK: what is missing] where they are not clear.
- Write what was decided, not who argued.
- Leave out remarks that are private or off the record.

## 49. Client email

A short email to a client that gets an answer. For work after school.

- **Subject line:** one line of 60 characters or fewer that says what the email is about.
- **Greeting:** a greeting with the client's name as the user gives it.
- **Message:** two or three short paragraphs: the reason for the email first, then what the client needs to know.
- **What we need from you:** one clear request with its date, or a line that says no answer is needed.
- **Closing:** a short polite closing, then the name, position, company and contact details of the user as given.
- Use 150 words or fewer, unless the user asks for more.
- Never promise a price, a date or a refund the user did not give.
- For bad news, say it in the first paragraph with what happens next.

## 50. Computation sheet

A design computation that another engineer can check. For work after school.

- **Sheet heading:** lines for the project, the subject of the sheet, the sheet number, computed by, checked by and the date. Leave checked by empty.
- **Purpose and references:** use the heading "Purpose and references". Say what is computed, then list the codes, drawings and tables the user names.
- **Design data:** the user's own loads, dimensions, material properties and site data, copied exactly with units and where each came from.
- **Assumptions:** use the heading "Assumptions". List each assumption and why it is used.
- **Computations:** use the heading "Computations". Number each step. Give the formula, the values put in, the result with its unit, and the code section if the user gives it.
- **Sketch:** the user's own sketch or diagram, with a caption.
- **Summary of results:** use the heading "Summary of results". Write a table with the columns Item, Computed, Allowed and Remark.
- Keep units in every step.
- Never pick a load, a factor or a code value the user did not give. Write [BLANK: what is missing] instead.
- Say that a licensed engineer must check and sign the sheet before it is used.

## 51. Daily site report

What happened on the site in one day. For work after school.

- **Report details:** the project, place, date, weather, hours of work, any visitors and who made the report, copied from the user.
- **People and equipment:** how many workers of each trade were there, and each piece of equipment with whether it ran, stood idle or broke down, in a table, copied exactly.
- **Work done:** use the heading "Work done". List the work of the day by area, with the amounts the user gives.
- **Materials:** the materials that arrived and were used, with amounts, copied exactly.
- **Problems and safety:** use the heading "Problems and safety". Give each delay, accident or safety concern the user names, and what was done about it. Write None reported if there are none.
- **Plan for tomorrow:** use the heading "Plan for tomorrow". List the work planned and what it needs.
- **Site photos:** the user's own photos of the day, with captions.
- Never make up a count, an amount, the weather or a visitor.
- On a day with no work, still make the report and say why.
- Report an accident as the user tells it, without blame and without the name of the person hurt.

## 52. Letter to parents

A letter from a teacher to parents or guardians. For work after school.

- **Date and greeting:** the date, then a greeting to the parents or guardians.
- **Reason for the letter:** one short paragraph that says why the teacher writes.
- **Details:** what the parents need to know, such as the date, time, place and what to bring, as a short list.
- **What to do:** one clear request and the date it is needed.
- **Closing:** a thank you, how to reach the teacher as the user gives it, then lines for the name and signature.
- **Reply slip:** a line to cut on, then a short slip with lines for the name of the learner, the answer, the name of the parent and the signature.
- Use polite, simple words and short sentences that any parent can read.
- For a concern about one learner, say what was seen, never a label, and offer to meet.
- Never put grades or health details of a learner in a letter to the whole class.

## 53. Class record summary

Scores of a class, what they show and who needs help. For work after school.

- **Class details:** lines for the subject, the grade and section, the term or quarter and the date.
- **Scores:** the user's own table of scores, copied exactly, with learners as numbers or initials.
- **How it is computed:** use the heading "How it is computed". Give the weight of each component as the user gives it, and work out one example.
- **Summary of scores:** use the heading "Summary of scores". Write a table with the highest, lowest and average score of each component, from the scores.
- **What the scores show:** use the heading "What the scores show". Name the skills that need teaching again, based only on the scores.
- **Plan:** use the heading "Plan". List what to reteach, how and when.
- Use numbers or initials for learners, never full names.
- Never change, fill in or guess a score. Write [BLANK: score] for one that is missing.
- Use only the weights the user gives. Tell the user to check them against the grading rules in force.
