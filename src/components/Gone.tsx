import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Empty } from './ui'

/** Shown when a record is missing. Waits a moment, because a record created just now arrives with the next live query. */
export function Gone({ what, to, action }: { what: string; to: string; action: string }) {
  const go = useNavigate()
  const [show, setShow] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setShow(true), 600)
    return () => clearTimeout(id)
  }, [])
  return show ? <Empty action={<Button onClick={() => go(to)}>{action}</Button>}>{what} no longer exists.</Empty> : null
}
