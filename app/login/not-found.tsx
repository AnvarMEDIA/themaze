'use client'

import { useSay } from '@/components/admin/lang'
import { Empty, PAGE, Panel, button } from '@/components/admin/ui'

/** A record that is gone, or an address with a mistake in it. */
export default function NotFound() {
  const say = useSay()
  return (
    <div className={PAGE}>
      <Panel>
        <Empty title={say('There is nothing here', 'Здесь ничего нет')} hint={say('The record was deleted or the address has a mistake in it.', 'Запись удалена или в адресе ошибка.')}>
          <a href="/login" className={button('main')}>{say('To the front page', 'На главную')}</a>
        </Empty>
      </Panel>
    </div>
  )
}
