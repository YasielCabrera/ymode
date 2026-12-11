# Writing issues

Write each issue for a reader who never saw the conversation that produced it: another agent, or the user weeks later. They should be able to pick it up, do the right thing, and know when to stop.

## Before creating

- Search for duplicates first. Run `iy_search` two or three times with different words (the component, the symptom, the screen), and run `iy_issue_list` with `query` set to the component name. When the problem is already tracked, tell the user and offer a comment on that issue instead. When it is related, add the relation.
- One problem or one deliverable per issue. When the request holds several, create the issue the user asked for and propose the others as a list. Create them when the user agrees: as sub-issues (`parent`) when they verify separately, or related with `blocked_by` when one must land first. An agent cannot delete an issue.
- Copy the facts into the issue. Never write "as discussed" or "see chat". Paste the decision, the user's words when they matter, and links to sources.

## Every issue

- **Title:** the problem or the outcome, not the fix, in about ten words. "Cancelling the copy dialog crashes the file list", not "Fix crash" or "Add null check in CopyDialog".
- **First paragraph:** what is wrong or needed, who it affects, and why it matters now.
- **Done when:** a checklist of pass-or-fail criteria, covering the main path and the failure paths. Include the check that proves each one: a command, a test, or a screen state.
- **Context:** repository, files, functions, related issues, PRs, and docs, as links or paths.
- **Out of scope:** what the reader should not touch or change.
- **Evidence:** exact error text in a code block, cut to the relevant lines. Versions, commits, and screenshots go in as attachments. Keep facts apart from guesses, and label a guess as one.
- Use the Markdown headings from the templates below. Leave out sections that have nothing in them.

## Templates

Bug:

```markdown
<What happens, where, and who it affects.>

## Steps to reproduce
1. ...

## Expected
## Actual
## Environment
Version or commit, OS or browser, and how often it happens (always, sometimes with the pattern seen, once).

## Evidence
<error or log excerpt, screenshots>

## Done when
- [ ] The steps above give the expected result.
- [ ] A test covers it: <test name or command>.
```

For a regression, add the last known good version or commit.

Feature or request:

```markdown
<The problem, who has it, and the outcome they need. Describe the problem first; a proposed solution is optional and labeled as one.>

## Done when
- [ ] ...

## Out of scope
## Context
```

Task or chore:

```markdown
<The single outcome and why it is needed.>

## Change
## Done when
- [ ] <check that proves it>
```

Investigation:

```markdown
<The one question to answer and the decision it feeds.>

## Time box
## Output
A comment with findings and a recommendation, a plan, or a prototype branch.

## Known so far
```

Design or UI request: state the screen, the states to cover (empty, loading, error, long content), the existing patterns or components to match, and objective criteria. "Make it nicer" is not a criterion.

## Fields

- **Labels:** use labels the project already has (`iy_project_get`), for type and area when they exist. Create a label only when the user asks.
- **Priority:** leave it unset unless the user gives one.
- **Estimate, assignees, dates, and cycle:** leave them to the user unless they give values.
- **Status:** the project's default, unless the user names another.
- **Publish:** omit `publish`. Set it only when the user asks for the issue on GitHub. When the result says it was not published, tell the user why.
- **Imports:** when copying an issue from another tracker, set `externalRef` (such as `linear:ENG-12`) and `origin`, so a repeat import returns the same issue.

## Never

- Secrets, tokens, keys, auth headers, or personal data. Redact them. A secret that already reached an issue is compromised, so tell the user to rotate it.
- Whole log dumps. Cut to the lines that show the problem.
- Results you did not observe, such as claiming a test fails without running it.
