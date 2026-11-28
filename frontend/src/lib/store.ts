import { create } from 'zustand'

interface User {
  id: string
  email: string
  name: string
  role: string
}

interface AuthStore {
  user: User | null
  token: string | null
  isLoading: boolean
  setUser: (user: User | null) => void
  setToken: (token: string | null) => void
  setLoading: (loading: boolean) => void
  logout: () => void
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  token: null,
  isLoading: false,
  setUser: (user) => set({ user }),
  setToken: (token) => set({ token }),
  setLoading: (isLoading) => set({ isLoading }),
  logout: () => set({ user: null, token: null }),
}))

interface ContentStore {
  teachings: any[]
  talks: any[]
  sowModules: any[]
  setTeachings: (teachings: any[]) => void
  setTalks: (talks: any[]) => void
  setSOWModules: (modules: any[]) => void
}

export const useContentStore = create<ContentStore>((set) => ({
  teachings: [],
  talks: [],
  sowModules: [],
  setTeachings: (teachings) => set({ teachings }),
  setTalks: (talks) => set({ talks }),
  setSOWModules: (sowModules) => set({ sowModules }),
}))
