import { useCallback, useEffect, useState } from 'react'
import api from '../../../lib/api'

const LOAD_FAILED = 'تعذّر تحميل الشهادات. حاول مرة أخرى.'
const certsOf = (studentId) => api.get(`/certificates/student/${studentId}`).then((r) => r.data)

/** The signed-in student's certificates: their student id is resolved first. */
const loadMine = () => api.get('/students/me').then((r) => certsOf(r.data.summary.id))

/** Every certificate of a parent's children, in the children's order. */
const loadChildren = async () => {
  const { data: children } = await api.get('/students/children')
  const lists = await Promise.all(children.map((c) => certsOf(c.id)))
  return lists.flat()
}

const LOADERS = { mine: loadMine, children: loadChildren }

/** Loads certificates through a two-step lookup (`mine` or `children`) with loading, error and retry. */
export function useCertificates(kind) {
  const [state, setState] = useState({ certs: null, loading: true, error: null })
  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }))
    return LOADERS[kind]()
      .then((certs) => setState({ certs, loading: false, error: null }))
      .catch(() => setState({ certs: null, loading: false, error: LOAD_FAILED }))
  }, [kind])
  useEffect(() => { load() }, [load])
  return { ...state, reload: load }
}
