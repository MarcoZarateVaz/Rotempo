import { useTranslation } from 'react-i18next'
import { FolderIcon, SettingsIcon, TrashIcon, UsersIcon, WrenchIcon } from '../../ui/icons'
import { LinkList, LinkRow } from '../../ui/LinkList'

/** "More" on the area lead's phone (1.50): what is opened now and then, each with what it is for. */
export function MorePage() {
  const { t } = useTranslation()
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">{t('nav.more')}</h1>
      <LinkList label={t('nav.more')}>
        <LinkRow to="/admin/people" icon={UsersIcon} title={t('nav.people')} help={t('more.people')} />
        <LinkRow to="/admin/catalogs" icon={FolderIcon} title={t('nav.catalogs')} help={t('more.catalogs')} />
        <LinkRow to="/work" icon={WrenchIcon} title={t('work.title')} help={t('more.board')} />
        <LinkRow to="/admin/jobs/trash" icon={TrashIcon} title={t('trash.title')} help={t('more.trash')} />
        <LinkRow to="/admin/settings" icon={SettingsIcon} title={t('nav.settings')} help={t('more.settings')} />
      </LinkList>
    </div>
  )
}
