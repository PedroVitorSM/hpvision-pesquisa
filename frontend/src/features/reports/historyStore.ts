import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface Entry {
  id: string
  userId: string
  title: string
  format: string
  rows: number
  createdAt: string
}
export const useReportHistory = create<{
  entries: Entry[]
  record: (entry: Omit<Entry, 'id' | 'createdAt'>) => void
}>()(
  persist(
    (set) => ({
      entries: [],
      record: (entry) =>
        set((s) => ({
          entries: [
            { ...entry, id: crypto.randomUUID(), createdAt: new Date().toISOString() },
            ...s.entries,
          ].slice(0, 100),
        })),
    }),
    { name: 'hpvision.report-history', partialize: (s) => ({ entries: s.entries }) },
  ),
)
