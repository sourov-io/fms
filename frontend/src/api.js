export class ApiError extends Error {
  constructor(message, status, extra) {
    super(message)
    this.status = status
    Object.assign(this, extra)
  }
}

const cookie = name => document.cookie.split('; ').find(c => c.startsWith(`${name}=`))?.split('=')[1] ?? ''

async function request(path, method, body) {
  let response
  try {
    response = await fetch(`/api/${path}`, {
      method,
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': cookie('csrftoken') },
      body: body && JSON.stringify(body),
    })
  } catch {
    throw new ApiError('No connection. Check your internet and try again.', 0)
  }
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) {
    throw new ApiError(data?.error ?? 'Something went wrong on the server. Reload the page and try again.', response.status, { wait: data?.wait })
  }
  return data
}

export const isPreview = import.meta.env.MODE === 'preview'

export async function api(path, method = 'GET', body) {
  if (import.meta.env.MODE === 'preview') {
    const { previewRequest } = await import('./preview.js')
    return previewRequest(path, method, body, ApiError)
  }
  return request(path, method, body)
}
