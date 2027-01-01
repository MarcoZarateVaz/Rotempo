import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { exactName, findByName, looseName } from '../domain/names'
import { ExpandIcon, PencilIcon, PlusIcon } from './icons'

interface Props {
  label: string
  value: string
  onChange: (name: string) => void
  /** Everything already saved, by name. */
  names: string[]
  /** Said in the open list when nothing is saved yet. */
  empty: string
  help?: ReactNode
  /** With it, each saved name has a pencil to correct or delete it (1.49). */
  onEdit?: (name: string) => void
}

/**
 * A name picked from what is already saved, or a new one (1.43, Joker). Touching it shows the whole list; typing
 * filters it (accents, spaces and dashes don't count), and when no name is the one typed, the last row creates it.
 * The browser's own suggestions (<datalist>) hardly show on Android, so the list is ours.
 */
export function Combobox({ label, value, onChange, names, empty, help, onEdit }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  /** Only what is typed now filters: opening it on a name already picked still shows every name. */
  const [typing, setTyping] = useState(false)
  const [at, setAt] = useState(-1)

  const typed = value.trim()
  const needle = typing && typed ? looseName(typed) : ''
  const shown = names
    .filter((n) => !needle || looseName(n).includes(needle))
    .sort((a, b) => Number(looseName(b).startsWith(needle)) - Number(looseName(a).startsWith(needle)) || a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
  const isNew = !!typed && !findByName(names, typed, (n) => n)
  const rows = isNew ? [...shown, typed] : shown

  const show = () => { if (!open) { setOpen(true); setTyping(false); setAt(-1) } }
  const close = () => { setOpen(false); setAt(-1) }
  const choose = (name: string) => { onChange(name); close() }

  // The list must not stay behind the phone's keyboard or the bottom bar.
  useEffect(() => { if (open) box.current?.querySelector('[role=listbox]')?.scrollIntoView({ block: 'nearest' }) }, [open])
  useEffect(() => { if (at >= 0) document.getElementById(`${id}-${at}`)?.scrollIntoView({ block: 'nearest' }) }, [at, id])

  return (
    <div ref={box} className="relative" onBlur={(e) => { if (!box.current?.contains(e.relatedTarget)) close() }}>
      <label htmlFor={id} className="label">{label}</label>
      <div className="relative mt-1">
        <input ref={input} id={id} className="input pr-12" role="combobox" autoComplete="off" autoCorrect="off" spellCheck={false}
          aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={open && at >= 0 ? `${id}-${at}` : undefined}
          placeholder={t('jobs.pickOrType')} value={value}
          onFocus={show} onClick={show}
          onChange={(e) => { onChange(e.target.value); setOpen(true); setTyping(true); setAt(-1) }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              if (!open) return show()
              if (rows.length) setAt((i) => (e.key === 'ArrowDown' ? (i + 1) % rows.length : (i <= 0 ? rows.length : i) - 1))
            } else if (e.key === 'Enter' && open) {
              // Enter picks from the list; it does not save the form half-way.
              e.preventDefault()
              if (rows[at] !== undefined) choose(rows[at]); else close()
            } else if (e.key === 'Escape' && open) { e.preventDefault(); close() }
          }} />
        <button type="button" tabIndex={-1} aria-hidden className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted"
          onMouseDown={(e) => e.preventDefault()} onClick={() => { if (open) close(); else { input.current?.focus(); show() } }}>
          <ExpandIcon size={18} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>
      {open && (
        <ul id={`${id}-list`} role="listbox" aria-label={t('jobs.savedNames')} className="mini-down absolute inset-x-0 z-30 mt-1 max-h-64 scroll-mb-4 overflow-y-auto overscroll-contain rounded-lg border border-border-strong bg-surface-2 py-1 shadow-2xl"
          onMouseDown={(e) => e.preventDefault()}>
          {!names.length && !isNew && <li role="presentation" className="px-3 py-2 text-sm text-muted">{empty}</li>}
          {rows.map((name, i) => {
            const create = isNew && i === rows.length - 1
            const selected = !create && exactName(name) === exactName(value)
            return (
              <li key={create ? '+' : name} role="presentation" className={`flex items-stretch hover:bg-surface-3 ${i === at ? 'bg-surface-3' : ''} ${create ? 'not-first:border-t not-first:border-border' : ''}`}>
                <div id={`${id}-${i}`} role="option" aria-selected={selected} onClick={() => choose(name)}
                  className={`flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 px-3 py-2 ${selected || create ? 'font-semibold' : ''}`}>
                  {create && <PlusIcon size={18} className="shrink-0" />}
                  <span className="min-w-0 break-words">{create ? t('jobs.createName', { name }) : name}</span>
                </div>
                {/* Without the focus, the list does not open again over the form when the dialog closes. */}
                {onEdit && !create && (
                  <button type="button" tabIndex={-1} aria-label={t('names.editName', { name })} onClick={() => { input.current?.blur(); close(); onEdit(name) }}
                    className="grid w-12 shrink-0 place-items-center text-muted hover:text-text"><PencilIcon size={18} /></button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {help}
    </div>
  )
}
