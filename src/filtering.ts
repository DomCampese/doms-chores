import { LIMITS } from '../shared/chores'

const PARAM = 'label'

/** The filter is in the address, so a shared link and a reload both keep it. */
export const readFilter = () => new URLSearchParams(location.search).get(PARAM)?.trim().slice(0, LIMITS.label) ?? ''

export const filterPath = (label: string) => (label ? `?${new URLSearchParams({ [PARAM]: label })}` : '')

export const saveFilter = (label: string) => history.replaceState(null, '', location.pathname + filterPath(label))
