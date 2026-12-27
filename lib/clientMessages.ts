import type { AbstractIntlMessages } from 'next-intl'

/**
 * The texts that travel to the browser with every page.
 *
 * The whole message file used to: 96 KB of the Russian page's HTML, half of
 * it the nine service pages' articles and questions, which are already in
 * the HTML of their own pages and which no script reads. From those the
 * browser needs only the services' names (the homepage list and the contact
 * form's options). The About page's texts are the same case.
 *
 * A client component that starts to read `aboutPage`, or more of
 * `servicesPage` than the names, has to be let through here.
 */
export function clientMessages(messages: AbstractIntlMessages): AbstractIntlMessages {
  const out: AbstractIntlMessages = { ...messages }
  delete out.aboutPage

  const services = messages.servicesPage as { cluster?: Record<string, { title?: string }> } | undefined
  if (services?.cluster) {
    out.servicesPage = {
      cluster: Object.fromEntries(
        Object.entries(services.cluster).flatMap(([slug, c]) => (c.title ? [[slug, { title: c.title }]] : [])),
      ),
    }
  }
  return out
}
