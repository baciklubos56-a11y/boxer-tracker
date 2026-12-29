import { Download, Plus, RotateCcw, Trash2, Upload } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import {
  Button, Card, Field, GROUP_BG, GROUP_NAME, IconButton, MinSecInput, NumberInput, PageHeader, Section, Segmented, Sheet, Toggle,
  confirmDialog, cx, toast,
} from '../components/ui'
import { saveSettings } from '../db/actions'
import { createLocalBackup, deleteEverything, exportToFile, importData, parseBackup } from '../db/backup'
import { db } from '../db/db'
import { BASE_CATEGORIES } from '../db/seed'
import { fmtDate, mondayOf, toKey } from '../lib/dates'
import { plural } from '../lib/format'
import { newId } from '../lib/id'
import { useApp } from '../state/AppData'
import type { BackupData, Group } from '../types'

const stamp = (ms: number) => `${fmtDate(toKey(new Date(ms)))} ${new Date(ms).toLocaleTimeString('sk-SK', { hour: '2-digit', minute: '2-digit' })}`

function DataSection() {
  const { settings, sessions } = useApp()
  const file = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<BackupData | null>(null)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const backups = useLiveQuery(() => db.backups.orderBy('createdAt').reverse().toArray(), [])
  useEffect(() => { void navigator.storage?.persisted?.().then(setPersisted) }, [])

  const run = async (data: BackupData, mode: 'replace' | 'merge') => {
    setPending(null)
    try {
      await importData(data, mode)
      toast(mode === 'replace' ? 'Backup restored' : 'Backup merged')
    } catch (e) {
      toast(`Import failed, nothing was changed. ${(e as Error).message}`)
    }
  }
  return (
    <Section title="Your data">
      <Card className="grid gap-2">
        <p className="mb-2 text-sm text-muted">
          Everything is stored only on this device. {settings.lastExportAt ? `Last export: ${stamp(settings.lastExportAt)}.` : 'You have not exported a backup yet.'} Export one now and then and keep it in Files, iCloud or e-mail.
          {persisted === false && ' The browser may clear the data if space runs low, so exports matter.'}
        </p>
        <Button variant="primary" onClick={async () => { if (await exportToFile()) toast('Backup exported') }}><Download size={18} />Export data (JSON)</Button>
        <Button onClick={() => file.current?.click()}><Upload size={18} />Import data (JSON)</Button>
        <input
          ref={file} type="file" accept=".json,application/json" hidden aria-label="Backup file"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            try {
              setPending(parseBackup(await f.text()))
            } catch (err) {
              await confirmDialog({ title: 'This file cannot be imported', body: (err as Error).message, action: 'OK' })
            }
          }}
        />
      </Card>
      <Card className="mt-2">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold">Copies on this device</h3>
            <p className="text-sm text-muted">Made once a day and before every import. The last 7 are kept.</p>
          </div>
          <Button disabled={!sessions.length} onClick={async () => { await createLocalBackup('Manual'); toast('Copy saved') }}>Save copy</Button>
        </div>
        {!!backups?.length && (
          <ul className="mt-3 divide-y divide-line">
            {backups.map((b) => (
              <li key={b.id} className="flex min-h-14 items-center gap-2">
                <span className="flex-1">
                  <span className="block font-semibold">{stamp(b.createdAt)}</span>
                  <span className="block text-sm text-muted">{b.reason}, {plural(b.data.sessions.length, 'workout')}</span>
                </span>
                <IconButton
                  label={`Restore copy from ${stamp(b.createdAt)}`}
                  onClick={async () => {
                    if (await confirmDialog({ title: 'Restore this copy?', body: `Your data goes back to how it was on ${stamp(b.createdAt)}. The current state is saved as a copy first.`, action: 'Restore copy' })) await run(b.data, 'replace')
                  }}
                >
                  <RotateCcw size={19} />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Button
        variant="danger" className="mt-2 w-full"
        onClick={async () => {
          if (!(await confirmDialog({
            title: 'Delete all data?',
            body: 'Workouts, history, records, plans, settings and the copies on this device are deleted. This cannot be undone. The app starts again with the sample workouts.',
            action: 'Delete everything', danger: true, typeToConfirm: 'DELETE',
          }))) return
          await deleteEverything()
          location.hash = '#/'
          location.reload()
        }}
      >
        <Trash2 size={18} />Delete all data
      </Button>
      {pending && (
        <Sheet title="Import backup" onClose={() => setPending(null)}>
          <p className="text-muted">
            From {stamp(Date.parse(pending.exportedAt) || Date.now())}: {plural(pending.sessions.length, 'finished workout')}, {plural(pending.templates.length, 'workout plan')}, {plural(pending.exercises.length, 'exercise')}, {plural(pending.plan.length, 'planned day')}.
          </p>
          <div className="mt-5 grid gap-2">
            <Button variant="primary" onClick={() => run(pending, 'replace')}>Replace everything with this backup</Button>
            <Button onClick={() => run(pending, 'merge')}>Add it to the current data</Button>
          </div>
          <p className="mt-3 text-sm text-muted">The current data is saved as a copy on this device first.</p>
        </Sheet>
      )}
    </Section>
  )
}

function TypesSection() {
  const { types, templates } = useApp()
  const [name, setName] = useState('')
  const groups = Object.entries(GROUP_NAME) as [Group, string][]
  return (
    <Section title="Training categories">
      <Card>
        <p className="mb-2 text-sm text-muted">The group sets the colour and which weekly counter a workout adds to.</p>
        <ul className="divide-y divide-line">
          {types.map((t) => {
            const used = templates.filter((x) => x.typeId === t.id).map((x) => x.name)
            return (
              <li key={t.id} className="flex items-center gap-2 py-2">
                <span className={cx('h-8 w-1.5 shrink-0 rounded-full', GROUP_BG[t.group])} />
                <input
                  aria-label="Category name" className="field min-w-0 flex-1 px-3!" defaultValue={t.name} maxLength={40}
                  onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== t.name) void db.workoutTypes.update(t.id, { name: v }); else e.target.value = t.name }}
                />
                <select aria-label={`Group of ${t.name}`} className="field w-32! px-2!" value={t.group} onChange={(e) => void db.workoutTypes.update(t.id, { group: e.target.value as Group })}>
                  {groups.map(([g, l]) => <option key={g} value={g}>{l}</option>)}
                </select>
                <IconButton
                  label={`Delete ${t.name}`} disabled={types.length < 2}
                  onClick={async () => {
                    if (used.length) return toast(`Still used by ${used.join(', ')}`)
                    await db.workoutTypes.delete(t.id)
                    toast(`${t.name} deleted`, () => db.workoutTypes.add(t))
                  }}
                >
                  <Trash2 size={18} />
                </IconButton>
              </li>
            )
          })}
        </ul>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim()) return
            void db.workoutTypes.add({ id: newId(), name: name.trim(), group: 'other', order: Date.now() })
            setName('')
          }}
        >
          <input aria-label="New training category" className="field" placeholder="New category" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" disabled={!name.trim()}><Plus size={18} />Add</Button>
        </form>
      </Card>
    </Section>
  )
}

function ExerciseCategories() {
  const { settings, exercises, categories } = useApp()
  const [name, setName] = useState('')
  const exists = categories.some((c) => c.toLowerCase() === name.trim().toLowerCase())
  return (
    <Section title="Exercise categories">
      <Card>
        <p className="text-sm text-muted">Built in: {BASE_CATEGORIES.join(', ')}.</p>
        <ul className="mt-2 divide-y divide-line">
          {settings.customCategories.map((c) => (
            <li key={c} className="flex min-h-12 items-center justify-between">
              <span className="font-semibold">{c}</span>
              <IconButton
                label={`Delete ${c}`}
                onClick={() => {
                  if (exercises.some((e) => e.category === c)) return toast(`${c} is still used by an exercise`)
                  void saveSettings({ customCategories: settings.customCategories.filter((x) => x !== c) })
                }}
              >
                <Trash2 size={18} />
              </IconButton>
            </li>
          ))}
        </ul>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim() || exists) return
            void saveSettings({ customCategories: [...settings.customCategories, name.trim()] })
            setName('')
          }}
        >
          <input aria-label="New exercise category" className="field" placeholder="New category" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" disabled={!name.trim() || exists}><Plus size={18} />Add</Button>
        </form>
      </Card>
    </Section>
  )
}

export default function Settings() {
  const { settings } = useApp()
  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" />
      <Section title="Workout Mode">
        <Card>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Default rest"><MinSecInput label="Default rest" value={settings.restDefault} onChange={(n) => void saveSettings({ restDefault: n ?? 0 })} /></Field>
            <Field label="Weight step for +/− (kg)"><NumberInput label="Weight step in kg" value={settings.weightStep} onChange={(n) => n && void saveSettings({ weightStep: n })} /></Field>
          </div>
          <div className="mt-3 divide-y divide-line">
            <Toggle label="Start rest after each set" checked={settings.autoRest} onChange={(autoRest) => void saveSettings({ autoRest })} />
            <Toggle label="Bell when rest ends" hint="Needs the app on screen and the iPhone off silent." checked={settings.sound} onChange={(sound) => void saveSettings({ sound })} />
          </div>
        </Card>
      </Section>
      <Section title="App">
        <Card className="grid gap-4">
          <Field label="Week 01 starts on" hint={`Weeks run Monday to Sunday, so week 01 begins ${fmtDate(mondayOf(settings.programStart))}.`}>
            <input type="date" className="field appearance-none" value={settings.programStart} onChange={(e) => e.target.value && void saveSettings({ programStart: e.target.value })} />
          </Field>
          <Segmented
            label="Appearance" value={settings.theme} onChange={(theme) => void saveSettings({ theme })}
            options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }]}
          />
        </Card>
      </Section>
      <TypesSection />
      <ExerciseCategories />
      <DataSection />
    </div>
  )
}
