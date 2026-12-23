import { createContext, useContext } from 'react'
import type { useStoryMode } from './useStoryMode'

/** The running story, for whoever wants to start one. */
export const StoryModeContext = createContext<ReturnType<typeof useStoryMode> | null>(null)

export function useStories() {
  const mode = useContext(StoryModeContext)
  if (!mode) throw new Error('useStories needs the StoryModeContext')
  return mode
}
