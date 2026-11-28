import axios, { AxiosInstance, AxiosError } from 'axios'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

const api: AxiosInstance = axios.create({
  baseURL: API_URL,
  // Do not set a default Content-Type: axios picks application/json for plain
  // objects, but a global JSON header turns FormData into JSON and breaks uploads.
})

// Add token to requests if available
api.interceptors.request.use(
  (config) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Handle response errors
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('token')
      const isLoginRequest = String(error.config?.url ?? '').includes('/auth/login')
      const alreadyOnSignIn = window.location.pathname === '/features/sign_in'
      // A failed sign-in returns 401 too. Don't reload the sign-in page in that
      // case, or the "Invalid email or password" message never gets displayed.
      if (!isLoginRequest && !alreadyOnSignIn) {
        window.location.assign('/features/sign_in')
      }
    }
    return Promise.reject(error)
  }
)

export default api
