import { storeToRefs } from 'pinia'
import { useAuthStore } from '../stores/auth.js'

export function useAuth() {
  const { isLoggedIn, isDemo, isAdmin, userId, cloudId, userName, account } = storeToRefs(useAuthStore())
  return { isLoggedIn, isDemo, isAdmin, userId, cloudId, userName, account }
}
