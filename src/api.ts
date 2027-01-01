import type { Board, ChoreInput, Goal, Idea } from '../shared/chores'

const API_URL: string = import.meta.env.VITE_API_URL ?? ''
const SESSION_KEY = 'doms-chores-token'
const HOUSE_KEY = 'doms-chores-house'
const PERSON_KEY = 'doms-chores-person'
const SEEN_WEEK_KEY = 'doms-chores-seen-week'

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

export const hasSession = () => localStorage.getItem(SESSION_KEY) !== null
export const endSession = () => localStorage.removeItem(SESSION_KEY)

export const savedPerson = () => Number(localStorage.getItem(PERSON_KEY))
export const savePerson = (id: number) => localStorage.setItem(PERSON_KEY, String(id))

/** The latest week whose results this device has shown. */
export const seenWeek = () => localStorage.getItem(SEEN_WEEK_KEY)
export const saveSeenWeek = (weekStart: string) => localStorage.setItem(SEEN_WEEK_KEY, weekStart)

async function makeRequest<T = Board>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_URL}/api/${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${localStorage.getItem(SESSION_KEY) ?? ''}`,
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Could not reach the board. Check your connection.')
  }
  const answer = await response.json().catch(() => ({ error: 'Something broke. Try again.' }))
  if (!response.ok) throw new ApiError(response.status, answer.error)
  return answer as T
}

export function openLiveSocket() {
  const url = new URL(`${API_URL}/api/live`, location.href)
  url.protocol = url.protocol.replace('http', 'ws')
  return new WebSocket(url, ['doms-chores', localStorage.getItem(SESSION_KEY) ?? ''])
}

export async function logIn(password: string) {
  const { token, house } = await makeRequest<{ token: string; house: string }>('POST', 'login', { password })
  // Ids start over in each house, so the saved person would be someone else there.
  if (house !== (localStorage.getItem(HOUSE_KEY) ?? '1')) {
    localStorage.removeItem(PERSON_KEY)
    localStorage.removeItem(SEEN_WEEK_KEY)
  }
  localStorage.setItem(HOUSE_KEY, house)
  localStorage.setItem(SESSION_KEY, token)
}

export const loadBoard = () => makeRequest('GET', 'board')
export const addPerson = (name: string) => makeRequest('POST', 'people', { name })
export const removePerson = (id: number) => makeRequest('DELETE', `people/${id}`)
export const saveGoal = (goal: Goal) => makeRequest('PUT', 'goal', goal)
export const addChore = (chore: ChoreInput) => makeRequest('POST', 'chores', chore)
export const saveChore = (id: string, chore: ChoreInput) => makeRequest('PUT', `chores/${id}`, chore)
export const savePinned = (ids: string[]) => makeRequest('PUT', 'chores/pinned', { ids })
export const deleteChore = (id: string) => makeRequest('DELETE', `chores/${id}`)
export const claim = (id: string, personId: number) => makeRequest('PUT', `chores/${id}/claim`, { personId })
export const putBack = (id: string) => makeRequest('DELETE', `chores/${id}/claim`)
export const finish = (id: string) => makeRequest('POST', `chores/${id}/finish`)
export const undo = (completionId: number) => makeRequest('DELETE', `completions/${completionId}`)
export const skipSuggestion = (title: string) => makeRequest('POST', 'suggestions/skip', { title })
export const loadIdeas = () => makeRequest<Idea[]>('GET', 'ideas')
export const sendIdea = (personId: number, text: string) => makeRequest<Idea[]>('POST', 'ideas', { personId, text })
export const deleteIdea = (id: number) => makeRequest<Idea[]>('DELETE', `ideas/${id}`)
