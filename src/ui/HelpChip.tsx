import { useTranslation } from 'react-i18next'
import type { TeamHelp } from '../domain/types'
import { helpText } from '../domain/help'
import { UsersIcon } from './icons'

/** Work done for another team (1.67, Joker). */
export function HelpChip({ help }: { help?: TeamHelp }) {
  const { t } = useTranslation()
  return help ? <span className="chip chip-warn max-w-full !whitespace-normal text-left" data-testid="help-chip"><UsersIcon size={13} className="shrink-0" />{helpText(t, help)}</span> : null
}
