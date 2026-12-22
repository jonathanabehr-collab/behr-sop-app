// Browser side. All database access goes through /api/data on the server.
async function send(method, query, body) {
  const res = await fetch(`/api/data?${query}`, {
    method,
    cache: 'no-store',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (res.status === 401) {
    window.location.reload() // session expired: back to the password screen
    throw new Error('Your session expired. Please sign in again.')
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(data?.error || 'Request failed')
  return data
}

export const db = {
  select: (table) => send('GET', `table=${table}`),
  insert: (table, row) => send('POST', `table=${table}`, row),
  upsert: (table, row) => send('POST', `table=${table}`, row),
  update: (table, id, row) => send('PATCH', `table=${table}&id=${id}`, row),
  delete: (table, id) => send('DELETE', `table=${table}&id=${id}`),
}
