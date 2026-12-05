# {{APP_NAME}} – Backlog

This document maintains a prioritized backlog of tasks to perform, as Stories of small, ordered
tasks. Its conventions are in section 0; the questions still to settle before some tasks are
closed are in section 1. Decisions already taken are recorded in [DECISIONS.md](./DECISIONS.md).

This document is split in three parts:

0. **Conventions** — how Stories and tasks are defined and executed.
1. **Questions and decisions to review** — questions to answer (or explicitly defer) before/while
   building the tasks.
2. **Backlog** — the prioritized Stories and tasks, as Stories made of small, ordered tasks (see
   the conventions of section 0).

---

## 0 - Conventions

Tasks whose acceptance criteria have been verified are deleted from this file — it only tracks
remaining work; the features they delivered are described in
[docs/en/guide/features.md](./docs/en/guide/features.md). Each decision that answers a question
here is moved to [DECISIONS.md](./DECISIONS.md).

### 0.1 Definitions conventions

#### 0.1.1 Story definition conventions

A Story groups the small, ordered tasks that deliver one feature or change. It lives in a priority
subsection of the Backlog (§2).

**Required attributes:**

- **Title:** `Story <STORY_ID> - <NAME>`. `<STORY_ID>` is made of the initials of `<NAME>`, in
  uppercase (e.g. `Template Identity` gives `TID`).
- **Introduction:** its purpose, scope, the facts to keep in mind and the design decisions already
  taken. A `Refinement` task upserts it.
- **Tasks:** an ordered list of tasks (see 0.1.2). The order is the definition order, and a task's
  `Pre-requisites` line gives its dependencies. A Story may start with `Refinement` tasks that
  define and analyse its requirements and build its `Action` tasks, keeping them as atomic as
  possible (one small, independently verifiable change per task).

Template of a Story:

```markdown
#### Story <STORY_ID> - <NAME>

<Introduction: purpose, scope, facts to keep in mind, design decisions.>

##### <STORY_ID>-00 - Refinement - <TASK_NAME>

<A `Refinement` task, optional: see 0.1.2.>

##### <STORY_ID>-01 - Action - <TASK_NAME>

<An `Action` task, following the template of 0.1.2.>
```

#### 0.1.2 Task definition conventions

A Story's task is titled `<STORY_ID>-<TASK-ID> - <TASK_TYPE> - <TASK_NAME>`. `<TASK-ID>` is a
two-digit number and `<TASK_TYPE>` is `Refinement` or `Action`.

**Task types:**

- A `Refinement` task defines and analyses the Story's requirements. It upserts the Story's
  introduction with its purpose, and builds the Story's `Action` tasks, keeping them as atomic as
  possible (one small, independently verifiable change per task), each with its `Agent` line and,
  when it applies, its `Persisted data impact` line.
- An `Action` task follows the template below.

**Agent level:** every task (`Refinement` and `Action`) has an `Agent` line: `<tier> / <effort> —
<why>`. Pick the **cheapest** pair that can do the task reliably, to keep its token consumption
minimal; a `Refinement` task sets it on each `Action` task it builds. The tiers are capability
tiers, not a specific vendor's model name, so the convention stays usable whichever coding agent a
project ends up using. Rule of thumb:

```text
| Task                                                                                                      | Agent                           |
| --------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Mechanical change: rename, wording, one-file fix, doc update following a known change                     | `small/fast model, low effort`   |
| Usual feature or bug fix on a few files, with its tests and docs                                          | `capable model, medium effort`   |
| Large but well-specified work: many files, long docs rewritten to match the code                          | `capable model, high effort`     |
| Analysis and task writing (`Refinement`), cross-cutting refactor, a subtle UI/UX rule                      | `most-capable model, medium effort` |
| Only when a cheaper level failed or the design is open: deep investigation, hard debugging                | `most-capable model, high effort` |

A higher effort/tier than these is never set by default.
```

**Usage examples:** a task that exposes a component for others to use (a UI component, a page to
build on, a function, a command, an interface, a configuration entry) documents an example of its
use in `docs/en/`, one that works as written, with a screenshot when the example changes what is on
screen. It is part of the task's acceptance, whether or not the task says so.

**Persisted data impact:** a task whose change touches what the app persists (a new settings file,
a new field of a JSON file already written, the exported/imported format) states it in a
`Persisted data impact` line of its template: the change, and whether it needs a migration for
files written by an earlier version (none is needed while nothing is released). A task without such
a change omits the line.

Template of an `Action` task:

```markdown
##### <STORY_ID>-<TASK-ID> - Action - <TASK_NAME>

- **Type:** Bug fix | Feature | Precision (refines an existing task).
- **Agent:** <tier> / <effort> — <why this level is enough, see the agent level rule>.
- **Pre-requisites:** <The tasks it depends on, or none.>
- **Persisted data impact:** <Optional — the change to what the app persists; omitted when there is none.>
- **Context:** <Current behavior/situation and why it's a problem or what's missing.>
- **Functional description:** <Expected behavior from the user's point of view: what they should see/do/get, including edge cases and the states involved — not how to build it.>
- **Functional requirements:**
  - <Requirement 1 — one observable, verifiable expectation.>
  - <Requirement 2 — …>
- **Technical details:** <Optional — how to build it: files, data, constraints.>
- **Acceptance criteria:** <Optional — how to verify it is done.>
- **Out of scope:** <Optional — anything explicitly excluded, to avoid over-scoping the task.>
```

#### 0.1.3 Question definition conventions

A question records a point the agent can't settle alone. It is written in section 1.1 and waits
there for the user's answer.

**When a question is created**, when the agent requires user input in one of these contexts:

- A confirmation or question to address following a `Refinement` task (a design point the
  refinement leaves open).
- A confirmation or question to address when the agent requires user input to continue a task's
  execution.

**Required attributes:**

- **Title:** `Q<NN> - <QUESTION_NAME>`, `<NN>` being a two-digit number, unique in the file.
- **Context:** why the question arises, with the task (or Story) it blocks or refines.
- **Examples:** concrete cases showing what each option changes for the user or the code.
- **Options:** two or more distinct options, each with its consequences; the **recommended
  option** is explicitly marked `(Recommended)`.
- **Response:** a placeholder the user fills in.

Template of a question:

```markdown
##### Q<NN> - <QUESTION_NAME>

- **Context:** <Why the question arises, and the task or Story it blocks or refines.>
- **Examples:** <Concrete cases illustrating the options.>
- **Options:**
  1. **<Option A> (Recommended)** — <what it means and its consequences.>
  2. **<Option B>** — <what it means and its consequences.>
- **Response:** _To be answered by the user._
```

**Upon the user's response**, the agent:

1. Completes [DECISIONS.md](./DECISIONS.md) with the decision (and its date), and removes the
   question from section 1.1.
2. Impacts the backlog: updates the Stories and tasks the response changes (their introduction,
   requirements, `Agent` and `Persisted data impact` lines, pre-requisites), and unblocks the
   tasks that waited for it.

### 0.2 Execution conventions

#### 0.2.1 Story execution conventions

When the user asks to perform, implement or execute a Story, execute all of its tasks as follows:

- Execute the tasks in their definition order (a `Refinement` task first, then the `Action` tasks
  it built or completed), respecting their `Pre-requisites`.
- Execute the pre-requisite tasks too, even when they belong to other Stories.
- Use subagents to comply with each task's `Agent` tier and effort level.
- When possible, parallelize the execution of tasks: only tasks with no dependency between them
  and no file in common may run at the same time.
- After the execution of the last task of a Story, run the Per-Change Checklist of
  [AGENTS.md](./AGENTS.md) once for the whole Story, then prepare one commit message for it.

#### 0.2.2 Task execution conventions

A task is executed when the user explicitly asks for it, or as a step of a Story execution (0.2.1).

- **Scope:** when asked to perform "the requested task(s) from TODO.md", to "continue the
  TODO.md", or similar open-ended phrasing, perform only the first not-yet-done task found in §2,
  in document order. Perform more than one task only when explicitly asked to do so.
- **Agent:** perform a task with the tier and effort level its `Agent` line gives, never a
  costlier one; if the task turns out harder than its level, stop and say so instead of raising it
  silently.
- **Post-execution actions:** the Per-Change Checklist of [AGENTS.md](./AGENTS.md).
- **Commit message:** when the execution was triggered by an explicit user request for this task,
  prepare a commit message once the post-execution actions are done. A task executed as a step of
  a Story execution doesn't: the Story's last task does it for the whole Story.

---

## 1. Questions and decisions to review

Decisions already taken are in [DECISIONS.md](./DECISIONS.md).

### 1.1 Questions to answer before building

No open question.

---

## 2. Backlog

Prioritized Stories and tasks.

No Story yet.
