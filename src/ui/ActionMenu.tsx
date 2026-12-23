import { useState, type ComponentType, type ReactNode, type SVGProps } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Button, buttonBase, buttonSize, buttonVariants } from './Button'
import { Modal } from './Modal'
import { MoreIcon } from './icons'

type Icon = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>

/** ⋯ and the sheet it opens (1.50): what is seldom used, one row each. Touching any row closes it. */
export function ActionMenu({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return (
    <>
      <Button variant="ghost" icon={MoreIcon} className="-mr-2 px-3" onClick={() => setOpen(true)} aria-label={t('common.moreOptions')} title={t('common.moreOptions')} />
      <Modal sheet open={open} title={title} onClose={close} footer={<Button big className="w-full" onClick={close}>{t('common.close')}</Button>}>
        <ul className="-mx-2" onClick={close}>{children}</ul>
      </Modal>
    </>
  )
}

const row = 'min-h-12 w-full !justify-start !px-3 !text-base'

export function MenuItem({ icon: Icon, to, onClick, mutates, disabled, danger, children }: {
  icon: Icon
  to?: string
  onClick?: () => void
  mutates?: boolean
  disabled?: boolean
  danger?: boolean
  children: ReactNode
}) {
  return (
    <li>
      {to
        ? <Link to={to} className={`${buttonBase} ${buttonSize()} ${buttonVariants.ghost} ${row}`}><Icon size={18} aria-hidden className="shrink-0" />{children}</Link>
        : <Button variant="ghost" icon={Icon} mutates={mutates} disabled={disabled} className={`${row} ${danger ? '!text-alert' : ''}`} onClick={onClick}>{children}</Button>}
    </li>
  )
}

/** Secondary button beside or under the big one: icon over its name. `label`: the full name, for screen readers. */
export function Tile({ icon: Icon, onClick, mutates, disabled, label, children }: { icon: Icon; onClick: () => void; mutates?: boolean; disabled?: boolean; label?: string; children: ReactNode }) {
  return (
    <Button mutates={mutates} disabled={disabled} aria-label={label} title={label} className="min-h-16 min-w-0 flex-col !gap-1 rounded-xl !px-1 leading-tight max-[359px]:text-sm" onClick={onClick}>
      <Icon size={22} className="shrink-0" />{children}
    </Button>
  )
}
