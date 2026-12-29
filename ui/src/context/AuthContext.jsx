// No accounts offline: everyone is the local user.
const value = { user: { local: true }, loading: false }
export const useAuth = () => value
