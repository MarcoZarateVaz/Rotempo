import { useTranslation } from 'react-i18next'
import type { CatalogItem } from '../domain/types'

/** Built-in catalog items are translated; user-created ones show their own name. */
export function useCatalogName() {
  const { t } = useTranslation()
  return (kind: 'jobTypes' | 'stages' | 'pauseReasons', item: CatalogItem) =>
    item.builtinKey ? t(`seed.${kind}.${item.builtinKey}`) : (item.name ?? '')
}
