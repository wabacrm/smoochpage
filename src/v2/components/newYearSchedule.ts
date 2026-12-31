export const midnight = Date.parse('2027-01-01T00:00:00+05:30')
const day = 86400000
const preview = import.meta.env.DEV && new URLSearchParams(location.search).has('celebrate')

export function isNewYear(now=Date.now()) {
  return preview || (now >= midnight - 7*day && now < midnight + 3*day)
}
