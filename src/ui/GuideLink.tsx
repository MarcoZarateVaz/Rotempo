import { useTranslation } from 'react-i18next'
import { isLanguage } from '../i18n'
import { BookIcon } from './icons'
import { buttonBase, buttonSize, buttonVariants } from './Button'

/** The step-by-step guide with animations (public/guia, published next to the app), in the app's language. */
const guideHref = (lang: string) => `./guia/${isLanguage(lang) ? lang : 'en'}.html`

/** Opens the guide in the browser: it needs internet, so it is not part of the offline app. */
export function GuideLink({ variant = 'secondary', label }: { variant?: 'primary' | 'secondary'; label?: string }) {
  const { t, i18n } = useTranslation()
  return (
    <a href={guideHref(i18n.language)} target="_blank" rel="noopener" className={`${buttonBase} ${buttonSize(false)} ${buttonVariants[variant]}`}>
      <BookIcon size={18} />{label ?? t('guide.open')}
    </a>
  )
}
