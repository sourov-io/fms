// Stands in for the server in the preview build. Pins work; nothing else is saved.
import snapshot from './preview-data.json'

let role = null
const pins = { committee: [...snapshot.committee['pins'].pins], owner: [...snapshot.owner['pins'].pins] }

export async function previewRequest(path, method, body, ApiError) {
  await new Promise(r => setTimeout(r, 150))
  const who = r => ({ user: snapshot[r].session.user, building: snapshot[r].session.building })
  if (path === 'session') return role ? { ...snapshot[role].session } : { ...snapshot.owner.session, user: null, building: null }
  if (path === 'auth/request-code') {
    const digits = String(body.phone).replace(/\D/g, '').slice(-10)
    if (!/^1[3-9]\d{8}$/.test(digits)) throw new ApiError('Enter an 11-digit mobile number, like 01712 345678.', 400)
    return { phone: `+880${digits}`, wait: 60, test_code: '482731' }
  }
  if (path === 'auth/verify') {
    if (body.code !== '482731') throw new ApiError('That code is wrong or has expired. Check it, or ask for a new one.', 400)
    role = body.phone.endsWith('02') ? 'owner' : 'committee'
    return who(role)
  }
  if (path === 'auth/logout') { role = null; return { ok: true } }
  if (path === 'pins') {
    if (method === 'PUT') pins[role] = body.pins
    return { ...snapshot[role].pins, pins: pins[role] }
  }
  if (method !== 'GET') throw new ApiError("This preview uses sample data, so it can't save changes.", 400)
  const data = snapshot[role][path]
  if (!data) throw new ApiError('The preview has no sample data for this. Choose another month.', 404)
  return data
}
