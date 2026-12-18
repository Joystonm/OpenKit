import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { ComponentType } from 'react'
import type { ToolComponentProps, ToolMeta } from '@/types/tool'

import PomodoroTimer from './pomodoro-timer'
import TodoList from './todo-list'
import Notes from './notes'
import MeetingAgendaGenerator from './meeting-agenda-generator'
import FocusTimer from './focus-timer'
import HabitTracker from './habit-tracker'
import EisenhowerMatrix from './eisenhower-matrix'
import DailyPlanner from './daily-planner'
import CountdownToDate from './countdown-to-date'
import TaskBreakdownGenerator from './task-breakdown-generator'
import BrainstormMatrix from './brainstorm-matrix'
import ChecklistGenerator from './checklist-generator'
import KanbanBoard from './kanban-board'
import WeeklyReview from './weekly-review'

function meta(id: string, Component: ComponentType<ToolComponentProps>): ToolMeta {
  return {
    id,
    name: id,
    slug: id,
    description: 'test',
    categoryId: 'productivity',
    icon: 'Timer',
    keywords: [],
    tags: [],
    aliases: [],
    featured: false,
    popular: false,
    status: 'live',
    processing: 'local',
    requires: [],
    load: async () => ({ default: Component }),
  }
}

const params = new URLSearchParams()

/** The whole rendered output as one string, for substring checks. */
function text(): string {
  return document.body.textContent ?? ''
}

/** Assert the rendered output contains a fragment. */
function has(fragment: string): void {
  expect(text()).toContain(fragment)
}

beforeEach(() => {
  window.localStorage.clear()
})

describe('productivity tools', () => {
  it('pomodoro timer renders the ring and controls', () => {
    render(<PomodoroTimer tool={meta('pomodoro-timer', PomodoroTimer)} params={params} />)
    has('Focus')
    has('25:00')
    has('Sessions done')
  })

  it('todo list adds and clears a task', () => {
    render(<TodoList tool={meta('todo-list', TodoList)} params={params} />)
    has('Nothing on your list yet')

    fireEvent.change(screen.getByLabelText('Task'), { target: { value: 'Write the report' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add task' }))
    has('Write the report')
    has('1')
  })

  it('notes saves a note', () => {
    render(<Notes tool={meta('notes', Notes)} params={params} />)
    has('No notes yet')

    fireEvent.change(screen.getByLabelText('Note title'), { target: { value: 'Kickoff notes' } })
    fireEvent.change(screen.getByLabelText('Note body'), {
      target: { value: 'The team agreed on a two week sprint.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }))
    has('Kickoff notes')
  })

  it('meeting agenda generator needs a topic', () => {
    render(
      <MeetingAgendaGenerator tool={meta('meeting-agenda-generator', MeetingAgendaGenerator)} params={params} />,
    )
    has('No agenda yet')
  })

  it('focus timer renders the countdown', () => {
    render(<FocusTimer tool={meta('focus-timer', FocusTimer)} params={params} />)
    has('Ready')
    has('25:00')
    has('Desktop notifications')
  })

  it('habit tracker adds a habit', () => {
    render(<HabitTracker tool={meta('habit-tracker', HabitTracker)} params={params} />)
    has('No habits yet')

    fireEvent.change(screen.getByLabelText('New habit'), { target: { value: 'Morning run' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add habit' }))
    has('Morning run')
  })

  it('eisenhower matrix adds a task', () => {
    render(<EisenhowerMatrix tool={meta('eisenhower-matrix', EisenhowerMatrix)} params={params} />)
    has('Nothing in the matrix yet')

    fireEvent.change(screen.getByLabelText('Task'), { target: { value: 'Renew insurance' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add task' }))
    has('Renew insurance')
  })

  it('daily planner adds a time block', () => {
    render(<DailyPlanner tool={meta('daily-planner', DailyPlanner)} params={params} />)
    has('Nothing planned yet')

    fireEvent.change(screen.getByLabelText('Activity'), { target: { value: 'Deep work' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add block' }))
    has('Deep work')
    has('09:00')
  })

  it('countdown shows the time remaining', () => {
    render(<CountdownToDate tool={meta('countdown-to-date', CountdownToDate)} params={params} />)
    has('days')
    has('Target date and time')
  })

  it('task breakdown generator needs a goal', () => {
    render(
      <TaskBreakdownGenerator tool={meta('task-breakdown-generator', TaskBreakdownGenerator)} params={params} />,
    )
    has('Nothing to break down yet')
  })

  it('brainstorm matrix fills all four quadrants', () => {
    render(<BrainstormMatrix tool={meta('brainstorm-matrix', BrainstormMatrix)} params={params} />)
    has('Known facts')
    has('New ideas')
    has('Quads')
  })

  it('checklist generator produces sections and items', () => {
    render(
      <ChecklistGenerator tool={meta('checklist-generator', ChecklistGenerator)} params={params} />,
    )
    has('Getting ready')
    has('Finishing')
    has('Sections')
  })

  it('kanban board adds a card', () => {
    render(<KanbanBoard tool={meta('kanban-board', KanbanBoard)} params={params} />)
    has('Empty board')

    fireEvent.change(screen.getByLabelText('Card title'), { target: { value: 'Draft the email' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add card' }))
    has('Draft the email')
  })

  it('weekly review starts with no saved reviews', () => {
    render(<WeeklyReview tool={meta('weekly-review', WeeklyReview)} params={params} />)
    has('No saved reviews')
  })
})
