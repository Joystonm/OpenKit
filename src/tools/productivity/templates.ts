/**
 * Deterministic templates for the productivity generators.
 *
 * These are not random filler — each task type has a hand-written structure
 * that reflects how that kind of work is actually done. The user's input is
 * woven into the wording so the output is specific to their goal.
 */

/* ------------------------------------------------------------------ *
 * Shared helpers
 * ------------------------------------------------------------------ */

/** Lower-case the first letter and trim, for weaving into a sentence. */
export function lowerFirst(text: string): string {
  const clean = text.trim()
  if (!clean) return ''
  return clean.charAt(0).toLowerCase() + clean.slice(1)
}

/** Capitalise the first letter. */
export function upperFirst(text: string): string {
  const clean = text.trim()
  if (!clean) return ''
  return clean.charAt(0).toUpperCase() + clean.slice(1)
}

/** Split a comma / newline separated list into clean entries. */
export function splitList(text: string): string[] {
  return text
    .split(/[\n,;]+/)
    .map((item) => item.trim())
    .filter(Boolean)
}

/** Extract meaningful keywords from free text. */
export function extractKeywords(text: string, limit = 6): string[] {
  const stop = new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'our', 'their',
    'your', 'have', 'has', 'are', 'was', 'were', 'will', 'would', 'should', 'could',
    'about', 'after', 'before', 'over', 'under', 'them', 'they', 'been', 'being',
    'what', 'when', 'where', 'which', 'while', 'some', 'more', 'most', 'other',
    'also', 'just', 'like', 'make', 'made', 'need', 'want', 'goal', 'task',
  ])

  const seen = new Set<string>()
  const words: string[] = []

  for (const raw of text.split(/[^a-zA-Z0-9'-]+/)) {
    const word = raw.trim().toLowerCase()
    if (word.length < 3) continue
    if (stop.has(word)) continue
    if (seen.has(word)) continue
    seen.add(word)
    words.push(word)
    if (words.length >= limit) break
  }

  return words
}

/** Turn a keyword into an adjective-ish phrase usable in a template line. */
export function topicPhrase(keywords: string[], fallback: string): string {
  if (keywords.length === 0) return fallback
  if (keywords.length === 1) return `${keywords[0]} ${fallback}`
  return `${keywords.slice(0, 2).join(' and ')} ${fallback}`
}

/* ------------------------------------------------------------------ *
 * Task breakdown
 * ------------------------------------------------------------------ */

export type TaskType =
  | 'feature'
  | 'migration'
  | 'research'
  | 'event'
  | 'content'
  | 'marketing'
  | 'hiring'
  | 'process'
  | 'general'

export const TASK_TYPES: { value: TaskType; label: string }[] = [
  { value: 'feature', label: 'Software feature' },
  { value: 'migration', label: 'Migration / upgrade' },
  { value: 'research', label: 'Research / investigation' },
  { value: 'event', label: 'Event / launch' },
  { value: 'content', label: 'Content / document' },
  { value: 'marketing', label: 'Marketing campaign' },
  { value: 'hiring', label: 'Hiring / onboarding' },
  { value: 'process', label: 'Process improvement' },
  { value: 'general', label: 'General project' },
]

export interface BreakdownPhase {
  name: string
  goal: string
  tasks: string[]
}

const FEATURE_PHASES: BreakdownPhase[] = [
  {
    name: '1. Define',
    goal: 'Agree exactly what will be built before anyone writes code.',
    tasks: [
      'Write a one-paragraph problem statement for {goal}',
      'List the must-have and nice-to-have requirements separately',
      'Draft the user story with acceptance criteria',
      'Identify the out-of-scope cases explicitly',
      'Get sign-off from the people who will use it',
    ],
  },
  {
    name: '2. Design',
    goal: 'Work out how the pieces fit together.',
    tasks: [
      'Map the current flow and mark where it changes',
      'Sketch the interface or data model',
      'List the components, services or sections involved',
      'Decide what is built in-house versus reused',
      'Note the edge cases the design must handle',
    ],
  },
  {
    name: '3. Build',
    goal: 'Turn the agreed design into working parts.',
    tasks: [
      'Set up the branch, ticket and test scaffolding',
      'Build the core path end to end first',
      'Add the error and empty states',
      'Wire up logging and error reporting',
      'Write unit tests for the new logic',
    ],
  },
  {
    name: '4. Verify',
    goal: 'Prove it works before anyone depends on it.',
    tasks: [
      'Test the happy path against the acceptance criteria',
      'Test the edge cases you listed during design',
      'Check the performance on realistic data volumes',
      'Have someone who did not build it try the feature',
      'Fix what the review turns up',
    ],
  },
  {
    name: '5. Ship',
    goal: 'Get it live without surprising anyone.',
    tasks: [
      'Write the release notes and the migration steps',
      'Prepare a rollback plan',
      'Ship behind a flag or to a small slice first',
      'Watch the dashboards for the first day',
      'Tell the people affected that it is live',
    ],
  },
]

const MIGRATION_PHASES: BreakdownPhase[] = [
  {
    name: '1. Assess',
    goal: 'Know exactly what you are moving and what depends on it.',
    tasks: [
      'Inventory every component that touches {goal}',
      'Record the current versions and configuration',
      'List the known incompatibilities and breaking changes',
      'Estimate the data volume that has to move',
      'Capture the current behaviour so it can be compared later',
    ],
  },
  {
    name: '2. Plan',
    goal: 'Choose a route that can be undone.',
    tasks: [
      'Compare the options against your constraints',
      'Pick a staged approach and write down why',
      'Design the rollback path and confirm it works',
      'Define the cutover window and who is available',
      'Set the go / no-go criteria',
    ],
  },
  {
    name: '3. Prepare',
    goal: 'Get everything ready before the switch.',
    tasks: [
      'Test the migration on a copy of production',
      'Dry-run the migration and measure the runtime',
      'Fix the failures found in the dry run',
      'Write the runbook with the exact commands',
      'Brief everyone involved on their role',
    ],
  },
  {
    name: '4. Migrate',
    goal: 'Do the actual move, carefully.',
    tasks: [
      'Take the agreed backup and verify it restores',
      'Freeze the changes that could conflict',
      'Run the migration and monitor it as it goes',
      'Reconcile the data and check the record counts',
      'Run the verification queries',
    ],
  },
  {
    name: '5. Clean up',
    goal: 'Leave the system tidy and documented.',
    tasks: [
      'Remove the old code, jobs and configuration',
      'Update the runbooks and the architecture notes',
      'Close out the monitoring dashboards',
      'Schedule a review one week later',
      'Record what went wrong for next time',
    ],
  },
]

const RESEARCH_PHASES: BreakdownPhase[] = [
  {
    name: '1. Frame the question',
    goal: 'Know what a good answer would look like.',
    tasks: [
      'Write the question you are trying to answer about {goal}',
      'State what decision the answer will drive',
      'Set the scope and what is explicitly out of scope',
      'List the assumptions you are starting from',
      'Decide what evidence would change your mind',
    ],
  },
  {
    name: '2. Gather',
    goal: 'Collect more than one kind of evidence.',
    tasks: [
      'Collect existing internal data and documents',
      'Interview the people closest to {goal}',
      'Look at what competitors and prior art do',
      'Gather primary sources rather than summaries',
      'Keep a running log of where each piece came from',
    ],
  },
  {
    name: '3. Analyse',
    goal: 'Make sense of what you collected.',
    tasks: [
      'Organise the findings by theme',
      'Check the findings against your assumptions',
      'Look for the patterns that repeat',
      'Note the contradictions rather than smoothing them over',
      'Quantify what you can and mark what you cannot',
    ],
  },
  {
    name: '4. Recommend',
    goal: 'Turn the analysis into a clear recommendation.',
    tasks: [
      'Draft the recommendation in one sentence',
      'List the supporting evidence for each part',
      'State the risks and what would change the answer',
      'Estimate the cost, effort and timeline',
      'Name the owner and the first concrete step',
    ],
  },
  {
    name: '5. Communicate',
    goal: 'Make sure the findings actually get used.',
    tasks: [
      'Choose the format that fits the audience',
      'Write the summary and the supporting detail separately',
      'Present the findings and take the questions',
      'Send the written version to everyone affected',
      'Agree what happens next and who does it',
    ],
  },
]

const EVENT_PHASES: BreakdownPhase[] = [
  {
    name: '1. Define',
    goal: 'Fix the purpose and the shape of the event.',
    tasks: [
      'Write what success looks like for {goal}',
      'Name the audience and the date',
      'Set the budget and what it covers',
      'Decide the format and the running order',
      'Agree the decision this event is meant to produce',
    ],
  },
  {
    name: '2. Plan',
    goal: 'Line up the people, content and logistics.',
    tasks: [
      'Book the venue or the call details',
      'Confirm speakers and get their materials',
      'Send the invitations and track RSVPs',
      'Plan the run sheet minute by minute',
      'Set up registration and the ticketing',
    ],
  },
  {
    name: '3. Prepare',
    goal: 'Rehearse everything that can go wrong.',
    tasks: [
      'Test the audio, video and screen sharing',
      'Walk through the run sheet with everyone',
      'Print or prepare the materials people need',
      'Prepare the backup plan for each speaker',
      'Brief the helpers on who to contact',
    ],
  },
  {
    name: '4. Run',
    goal: 'Deliver the event and keep it on time.',
    tasks: [
      'Set up and test the room before anyone arrives',
      'Keep the run sheet visible and stick to it',
      'Take the questions and log the answers',
      'Capture the feedback as people leave',
      'Watch the clock and cut the overrun',
    ],
  },
  {
    name: '5. Follow up',
    goal: 'Make the event count after it ends.',
    tasks: [
      'Send the notes and the materials to attendees',
      'Send the feedback survey',
      'Work through the action items raised',
      'Write down what to change next time',
      'Report the outcome against the goal you set',
    ],
  },
]

const CONTENT_PHASES: BreakdownPhase[] = [
  {
    name: '1. Plan',
    goal: 'Decide what the piece is for before writing it.',
    tasks: [
      'Define the audience for {goal}',
      'Write the single message you want them to remember',
      'Choose the format and the target length',
      'List the three points the piece must make',
      'Set the deadline and the review stages',
    ],
  },
  {
    name: '2. Research',
    goal: 'Gather the substance, not just the structure.',
    tasks: [
      'Collect the facts, figures and quotes you will use',
      'Check each source before you rely on it',
      'Note the counter-arguments you should address',
      'Talk to the people who know this best',
      'Keep a source list as you go',
    ],
  },
  {
    name: '3. Draft',
    goal: 'Get a complete first version down quickly.',
    tasks: [
      'Write the opening so it earns the next paragraph',
      'Draft each section against the outline',
      'Use concrete examples instead of abstractions',
      'Do not edit as you write — leave it rough',
      'Get to the end before you polish the start',
    ],
  },
  {
    name: '4. Edit',
    goal: 'Make it clear, correct and worth reading.',
    tasks: [
      'Cut the first draft down by a fifth',
      'Check every claim and number against the sources',
      'Fix the grammar, spelling and formatting',
      'Read it aloud to catch the awkward sentences',
      'Get a second pair of eyes on the key sections',
    ],
  },
  {
    name: '5. Publish',
    goal: 'Get it out and see how it lands.',
    tasks: [
      'Apply the house style and the final formatting',
      'Add the metadata, summary and links',
      'Schedule or publish it',
      'Share it with the right channels',
      'Track the responses and note what to change',
    ],
  },
]

const MARKETING_PHASES: BreakdownPhase[] = [
  {
    name: '1. Strategy',
    goal: 'Know who you are talking to and why they should care.',
    tasks: [
      'Define the target audience for {goal}',
      'Write the positioning in one sentence',
      'Choose the channels your audience actually uses',
      'Set the budget and the realistic reach',
      'Define the single action you want people to take',
    ],
  },
  {
    name: '2. Assets',
    goal: 'Build the materials the campaign runs on.',
    tasks: [
      'Draft the core message and the supporting points',
      'Produce the copy for each channel',
      'Create the visuals or commission them',
      'Write the landing page and the email sequence',
      'Prepare the press release and the social posts',
    ],
  },
  {
    name: '3. Set up',
    goal: 'Get the tracking and the logistics in place.',
    tasks: [
      'Set up the analytics and the conversion tracking',
      'Build the landing page and test it on real devices',
      'Schedule the posts and the sends',
      'Create the ad campaigns and set the budgets',
      'Prepare the sales and support teams',
    ],
  },
  {
    name: '4. Run',
    goal: 'Launch and adjust.',
    tasks: [
      'Soft-launch to a small slice and check the numbers',
      'Fix anything broken before scaling up',
      'Publish and send on the schedule',
      'Watch the spend and the response daily',
      'Shift the budget towards what is working',
    ],
  },
  {
    name: '5. Review',
    goal: 'Know whether it worked and what to do next.',
    tasks: [
      'Measure against the target you set',
      'Compare each channel by cost per result',
      'Collect the qualitative feedback',
      'Decide what to keep, stop or double down on',
      'Write up the learnings for the next campaign',
    ],
  },
]

const HIRING_PHASES: BreakdownPhase[] = [
  {
    name: '1. Define the role',
    goal: 'Be clear about what you need before you look for it.',
    tasks: [
      'Write the job description for {goal}',
      'List the must-have and the nice-to-have skills',
      'Agree the salary band and the location',
      'Decide how you will assess each stage',
      'Define what success looks like in the first 90 days',
    ],
  },
  {
    name: '2. Source',
    goal: 'Reach people who could actually do the job.',
    tasks: [
      'Write the posting and publish it in the right places',
      'Reach out to people you already know',
      'Use the referral channels that work for you',
      'Track every applicant in one place',
      'Screen out against the must-have list',
    ],
  },
  {
    name: '3. Assess',
    goal: 'Compare candidates fairly against the same criteria.',
    tasks: [
      'Run the structured interview the same way for everyone',
      'Use the same exercise for every candidate',
      'Score against the rubric, not against the CV',
      'Write the notes up right after each interview',
      'Keep the hiring panel consistent',
    ],
  },
  {
    name: '4. Decide',
    goal: 'Make the offer and close the candidate.',
    tasks: [
      'Compare the finalists against the criteria',
      'Check the references properly',
      'Agree the offer and the start date',
      'Make the offer clearly and quickly',
      'Keep the other candidates warm and informed',
    ],
  },
  {
    name: '5. Onboard',
    goal: 'Get the new person productive and settled.',
    tasks: [
      'Prepare the equipment and the accounts',
      'Write the first-week plan',
      'Book the introductions with the key people',
      'Set the 30 / 60 / 90 day goals',
      'Check in regularly in the first month',
    ],
  },
]

const PROCESS_PHASES: BreakdownPhase[] = [
  {
    name: '1. Observe',
    goal: 'See how the work actually happens today.',
    tasks: [
      'Write down the goal of {goal} as it stands',
      'Watch the process end to end and time each step',
      'List where work waits, gets repeated or goes missing',
      'Ask the people doing the work what annoys them',
      'Record the baseline you will compare against',
    ],
  },
  {
    name: '2. Analyse',
    goal: 'Understand what is really causing the problem.',
    tasks: [
      'Map the steps on one diagram',
      'Mark the steps that add no value',
      'Find the bottleneck and the most common rework',
      'Group the causes into controllable and not',
      'Pick the one change with the biggest effect',
    ],
  },
  {
    name: '3. Design',
    goal: 'Write down the improved way of working.',
    tasks: [
      'Draft the new steps and the new rules',
      'Define who does what and when',
      'Decide what has to change in the tools or templates',
      'Plan the handover points and the checks',
      'Set the measure that will show it worked',
    ],
  },
  {
    name: '4. Pilot',
    goal: 'Try it in a small safe place first.',
    tasks: [
      'Run the new process with one team or one case',
      'Keep the old process available in case it fails',
      'Collect feedback at the end of each run',
      'Adjust the steps based on what actually happened',
      'Compare the numbers with the baseline',
    ],
  },
  {
    name: '5. Roll out',
    goal: 'Make the new process the default.',
    tasks: [
      'Document the process and where to find it',
      'Train everyone who uses it',
      'Move to the new process for everyone',
      'Check in on the first few weeks',
      'Retire the old process properly',
    ],
  },
]

const GENERAL_PHASES: BreakdownPhase[] = [
  {
    name: '1. Define',
    goal: 'Agree what done looks like.',
    tasks: [
      'Restate the goal: {goal}',
      'Write the deliverables that prove it is done',
      'List the constraints: time, budget, people',
      'Identify who decides and who is affected',
      'Set the deadline and the checkpoints',
    ],
  },
  {
    name: '2. Plan',
    goal: 'Break the work into steps you can start on tomorrow.',
    tasks: [
      'List everything that has to be done',
      'Order the steps by dependency',
      'Give each step an owner',
      'Estimate the effort for each step',
      'Mark the two or three steps that carry the risk',
    ],
  },
  {
    name: '3. Prepare',
    goal: 'Remove the blockers before you start.',
    tasks: [
      'Gather the inputs, access and materials',
      'Resolve the open questions',
      'Schedule the people you need to talk to',
      'Set up the tracking so progress is visible',
      'Tell the stakeholders what is coming',
    ],
  },
  {
    name: '4. Execute',
    goal: 'Do the work in the order you planned.',
    tasks: [
      'Start with the riskiest step',
      'Work in short focused blocks',
      'Record what you learn as you go',
      'Review progress against the checkpoints',
      'Adjust the plan when reality differs',
    ],
  },
  {
    name: '5. Close out',
    goal: 'Finish properly and hand over cleanly.',
    tasks: [
      'Check the deliverables against the definition of done',
      'Hand over to whoever takes it next',
      'Document what was built and why',
      'Run the closing review with the stakeholders',
      'Capture the lessons for the next project',
    ],
  },
]

const PHASES_BY_TYPE: Record<TaskType, BreakdownPhase[]> = {
  feature: FEATURE_PHASES,
  migration: MIGRATION_PHASES,
  research: RESEARCH_PHASES,
  event: EVENT_PHASES,
  content: CONTENT_PHASES,
  marketing: MARKETING_PHASES,
  hiring: HIRING_PHASES,
  process: PROCESS_PHASES,
  general: GENERAL_PHASES,
}

/** Build a full breakdown for a goal and a task type. */
export function buildBreakdown(goal: string, type: TaskType): BreakdownPhase[] {
  const phases = PHASES_BY_TYPE[type]
  const subject = goal.trim() || 'the goal'
  return phases.map((phase) => ({
    name: phase.name,
    goal: phase.goal,
    tasks: phase.tasks.map((task) => task.replace(/\{goal\}/g, subject)),
  }))
}

/* ------------------------------------------------------------------ *
 * Meeting agenda
 * ------------------------------------------------------------------ */

export interface AgendaItem {
  title: string
  minutes: number
  detail: string
  lead: string
}

/**
 * Split `total` minutes between `count` blocks.
 *
 * The result always sums to exactly `total` and every block gets at least one
 * minute. If there are more blocks than minutes, the extra blocks are dropped.
 */
function allocateMinutes(total: number, count: number): number[] {
  const usable = Math.min(count, total)
  const base = Math.floor(total / usable)
  const extra = total % usable
  return Array.from({ length: usable }, (_, index) => base + (index < extra ? 1 : 0))
}

/**
 * Build a time-boxed meeting agenda.
 *
 * The opening and closing blocks are fixed; the middle is driven by the
 * objectives the user supplied, then by the meeting type.
 */
export function buildAgenda(
  topic: string,
  minutes: number,
  attendees: string[],
  objectives: string[],
  kind: string,
): AgendaItem[] {
  const total = Math.max(10, minutes)
  const openShare = Math.round(total * 0.1)
  const closeShare = Math.round(total * 0.1)
  const middle = Math.max(5, total - openShare - closeShare)

  const items: AgendaItem[] = [
    {
      title: 'Welcome and context',
      minutes: openShare,
      detail: topic.trim()
        ? `Set the scene for "${topic.trim()}" and confirm the aim of the session.`
        : 'Set the scene and confirm the aim of the session.',
      lead: attendees[0] ?? 'Facilitator',
    },
  ]

  const objList = objectives.length > 0 ? objectives : null

  if (objList) {
    // Split the middle block between the objectives, keeping whole minutes.
    const blocks = allocateMinutes(middle, objList.length)
    objList.slice(0, blocks.length).forEach((objective, index) => {
      items.push({
        title: objective,
        minutes: blocks[index],
        detail: `Discuss ${lowerFirst(objective)}. Capture the options, the objections and the conclusion.`,
        lead: attendees[index % Math.max(1, attendees.length)] ?? 'Facilitator',
      })
    })
  } else {
    const defaultBlocks: { title: string; detail: string }[] =
      kind === 'review'
        ? [
            {
              title: 'Progress against the last agreed actions',
              detail: 'Walk through each action from the previous session and confirm it is closed or carried forward.',
            },
            {
              title: 'Results and metrics',
              detail: 'Share the numbers that show how things are tracking.',
            },
            {
              title: 'Problems and blockers',
              detail: 'Surface what is not working and agree what would unblock it.',
            },
            {
              title: 'Decisions required',
              detail: 'Take the decisions that need the whole group.',
            },
          ]
        : kind === 'planning'
          ? [
              {
                title: 'Where we are now',
                detail: 'Agree the starting point before planning forward.',
              },
              {
                title: 'What success looks like',
                detail: 'Define the measures that will show the plan worked.',
              },
              {
                title: 'The plan',
                detail: 'Work through the options and agree the sequence.',
              },
              {
                title: 'Owners and dates',
                detail: 'Assign each workstream an owner and a date.',
              },
            ]
          : [
              {
                title: 'What we are trying to decide',
                detail: 'Agree the decision this meeting needs to produce.',
              },
              {
                title: 'The options',
                detail: 'Lay out the realistic options and what each one costs.',
              },
              {
                title: 'Discussion',
                detail: 'Work through the options and note the objections.',
              },
              {
                title: 'Decision',
                detail: 'Make the decision and record the reasoning.',
              },
            ]

    const blocks = allocateMinutes(middle, defaultBlocks.length)
    defaultBlocks.slice(0, blocks.length).forEach((block, index) => {
      items.push({
        title: block.title,
        minutes: blocks[index],
        detail: block.detail,
        lead: attendees[index % Math.max(1, attendees.length)] ?? 'Facilitator',
      })
    })
  }

  items.push({
    title: 'Decisions, actions and close',
    minutes: closeShare,
    detail: 'Read back every decision, confirm each action has an owner and a date, and close the meeting.',
    lead: attendees[0] ?? 'Facilitator',
  })

  return items
}

/* ------------------------------------------------------------------ *
 * Brainstorm matrix
 * ------------------------------------------------------------------ */

export interface MatrixCell {
  title: string
  items: string[]
}

/**
 * Fill a 2×2 matrix with prompts driven by the topic and its keywords.
 *
 * Rows are "known" versus "new", columns are "lower impact" versus
 * "higher impact" — the classic fact-versus-idea brainstorming frame.
 */
export function buildBrainstormMatrix(topic: string, keywords: string[]): MatrixCell[][] {
  const subject = topic.trim() || 'the topic'
  const k = keywords.length > 0 ? keywords : ['scope', 'value', 'risk']
  const k1 = k[0] ?? 'scope'
  const k2 = k[1] ?? 'value'
  const k3 = k[2] ?? 'risk'
  const k4 = k[3] ?? 'effort'

  return [
    [
      {
        title: 'Known facts — lower impact',
        items: [
          `What is already true about ${subject} today?`,
          `Which existing ${k1} process touches ${subject}?`,
          `What data do we already have on ${k1}?`,
          `Who already complains about ${k1}?`,
          `What did the last attempt at ${subject} achieve?`,
        ],
      },
      {
        title: 'Known facts — higher impact',
        items: [
          `What is the single biggest constraint on ${subject}?`,
          `Which decision about ${subject} has the most leverage?`,
          `What does ${k2} currently cost us?`,
          `What is the hard part that nobody has solved?`,
          `Which assumption, if wrong, breaks ${subject}?`,
        ],
      },
    ],
    [
      {
        title: 'New ideas — lower impact',
        items: [
          `What is the cheap version of ${subject}?`,
          `Could we borrow ${k1} from another team?`,
          `What would we automate first?`,
          `Could ${subject} start smaller than planned?`,
          `What could we simply stop doing?`,
        ],
      },
      {
        title: 'New ideas — higher impact',
        items: [
          `What would change everything if we solved ${k3}?`,
          `How would you design ${subject} from scratch?`,
          `What technology would make this trivial?`,
          `What would a competitor have to copy to beat us on ${k2}?`,
          `What is the 10x version of ${k4} here?`,
        ],
      },
    ],
  ]
}

/* ------------------------------------------------------------------ *
 * Checklist generator
 * ------------------------------------------------------------------ */

export interface ChecklistSection {
  name: string
  items: string[]
}

const CHECKLIST_TEMPLATES: Record<TaskType, ChecklistSection[]> = {
  feature: [
    {
      name: 'Before you start',
      items: [
        'The problem and the user are written down',
        'The acceptance criteria are agreed',
        'The scope boundary is explicit',
        'A ticket and a branch exist',
        'Someone has reviewed the design',
      ],
    },
    {
      name: 'While you build',
      items: [
        'The core path works end to end',
        'Loading, empty and error states are handled',
        'Input is validated',
        'The code is formatted and linted',
        'Tests cover the new logic',
      ],
    },
    {
      name: 'Before you ship',
      items: [
        'A second person has reviewed the change',
        'The feature flag or rollout plan is set',
        'The release notes are written',
        'Analytics and error tracking are wired up',
        'The rollback plan is understood',
      ],
    },
  ],
  migration: [
    {
      name: 'Assessment',
      items: [
        'Every affected component is listed',
        'The current versions are recorded',
        'Known incompatibilities are documented',
        'The data volume is measured',
        'The downtime window is agreed',
      ],
    },
    {
      name: 'Preparation',
      items: [
        'A backup has been taken and tested',
        'The migration has run on a production copy',
        'The runbook is written and reviewed',
        'The team and the stakeholders are briefed',
        'The rollback path has been rehearsed',
      ],
    },
    {
      name: 'Execution',
      items: [
        'Changes that could conflict are frozen',
        'The migration is monitored while it runs',
        'Record counts are reconciled',
        'The verification queries pass',
        'Monitoring stays on for the agreed period',
      ],
    },
  ],
  research: [
    {
      name: 'Framing',
      items: [
        'The research question is written down',
        'The decision it informs is named',
        'The scope is defined',
        'The assumptions are listed',
      ],
    },
    {
      name: 'Evidence',
      items: [
        'Primary sources have been gathered',
        'Interviews have been scheduled and held',
        'Prior art and alternatives have been reviewed',
        'A source log has been kept',
      ],
    },
    {
      name: 'Analysis and reporting',
      items: [
        'Findings are grouped into themes',
        'Assumptions were checked against the evidence',
        'Contradictions are recorded, not smoothed over',
        'The recommendation fits in one sentence',
        'The risks and next steps are stated',
      ],
    },
  ],
  event: [
    {
      name: 'One week before',
      items: [
        'The venue or call details are confirmed',
        'The speakers have confirmed and sent materials',
        'The invitations have been sent and RSVPs tracked',
        'The run sheet is written',
        'The budget is on track',
      ],
    },
    {
      name: 'Day of the event',
      items: [
        'The room is set up and tested',
        'Audio, video and screen sharing work',
        'Registration is ready',
        'Someone is watching the clock',
        'Feedback is being collected',
      ],
    },
    {
      name: 'After the event',
      items: [
        'Notes and materials have been sent',
        'The feedback survey has gone out',
        'Action items have owners and dates',
        'The outcome is reported against the goal',
      ],
    },
  ],
  content: [
    {
      name: 'Planning',
      items: [
        'The audience is defined',
        'The single message is written down',
        'The format and length are agreed',
        'The deadline and review stages are set',
      ],
    },
    {
      name: 'Drafting',
      items: [
        'The sources are gathered and checked',
        'The outline covers the three main points',
        'The first draft is complete before editing',
        'Examples replace abstractions where possible',
      ],
    },
    {
      name: 'Editing and publishing',
      items: [
        'The draft has been cut by at least a fifth',
        'Every claim and figure has been checked',
        'It has been read aloud for the awkward sentences',
        'A second reader has reviewed it',
        'Metadata, links and formatting are in place',
      ],
    },
  ],
  marketing: [
    {
      name: 'Before launch',
      items: [
        'The target audience is defined',
        'The message and the call to action are written',
        'The channel plan is agreed',
        'The budget and the success metric are set',
        'Analytics and tracking are in place',
      ],
    },
    {
      name: 'Launch',
      items: [
        'The landing page is tested on a real device',
        'The emails and posts are scheduled',
        'The ads are live with the correct budgets',
        'The sales and support teams are briefed',
      ],
    },
    {
      name: 'After launch',
      items: [
        'The spend and the response are checked daily',
        'The budget is shifted towards what is working',
        'The results are measured against the target',
        'The learnings are written up',
      ],
    },
  ],
  hiring: [
    {
      name: 'Before advertising',
      items: [
        'The role and its outcomes are clearly defined',
        'The must-have and nice-to-have skills are listed',
        'The salary band is agreed',
        'The interview stages and the rubric are written',
      ],
    },
    {
      name: 'Assessing candidates',
      items: [
        'The same process is used for every candidate',
        'Every candidate is scored against the rubric',
        'Notes are written up straight after each interview',
        'References are checked properly',
      ],
    },
    {
      name: 'Closing',
      items: [
        'The offer is made clearly and quickly',
        'Other candidates are kept informed',
        'The first-week plan is prepared',
        'The 30 / 60 / 90 day goals are agreed',
      ],
    },
  ],
  process: [
    {
      name: 'Understand',
      items: [
        'The current process is mapped and timed',
        'The waste and the waiting points are listed',
        'The people doing the work have been consulted',
        'A baseline has been recorded',
      ],
    },
    {
      name: 'Improve',
      items: [
        'The new steps and rules are written down',
        'Ownership of each step is clear',
        'The measures that will show success are defined',
        'The pilot ran with real work',
        'The findings were compared with the baseline',
      ],
    },
    {
      name: 'Roll out',
      items: [
        'The process is documented',
        'Everyone who uses it has been trained',
        'The old process has been retired',
        'A check-in is scheduled for a few weeks later',
      ],
    },
  ],
  general: [
    {
      name: 'Getting ready',
      items: [
        'The goal is written in one sentence',
        'The definition of done is agreed',
        'The constraints are known',
        'The owner and the deadline are set',
      ],
    },
    {
      name: 'Doing the work',
      items: [
        'The steps are broken down and ordered',
        'Each step has an owner',
        'The riskiest step is done first',
        'Progress is tracked and reviewed regularly',
      ],
    },
    {
      name: 'Finishing',
      items: [
        'The deliverables meet the definition of done',
        'The handover is done and written down',
        'The stakeholders are told the outcome',
        'The lessons are captured for next time',
      ],
    },
  ],
}

/** Build a checklist for a task type, weaving the description into the top. */
export function buildChecklist(type: TaskType, description: string, extra: string[]): ChecklistSection[] {
  const subject = description.trim() || 'the task'
  const sections = CHECKLIST_TEMPLATES[type].map((section) => ({
    name: section.name,
    items: section.items.map((item) => item.replace(/\{task\}/g, subject)),
  }))

  if (extra.length > 0) {
    sections[0] = {
      name: sections[0].name,
      items: [...sections[0].items, ...extra.map((e) => `Extra requirement: ${e}`)],
    }
  }

  return sections
}

/* ------------------------------------------------------------------ *
 * Weekly review prompts
 * ------------------------------------------------------------------ */

export const WEEKLY_REVIEW_PROMPTS = {
  wins: [
    'What went better than expected this week?',
    'Which thing you were avoiding turned out to be easy?',
    'Who helped you this week — and did you thank them?',
    'What progress are you most proud of?',
    'What did you learn that you did not know last week?',
  ],
  challenges: [
    'What took longer than planned, and why?',
    'Where did you feel blocked or overloaded?',
    'What was repeatedly interrupted?',
    'Which commitment did you have to drop or postpone?',
    'What did you avoid, and what was the real reason?',
  ],
  next: [
    'What are the three most important things for next week?',
    'What will you start on Monday morning?',
    'Which task has been sitting on your list too long?',
    'What needs to be delegated or dropped?',
    'What would make next week a success?',
  ],
}
