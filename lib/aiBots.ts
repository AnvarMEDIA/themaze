import type { Two } from './admin/lang'

/**
 * The AI companies' crawlers that robots.txt names, and what each comes for
 * in the companies' own words (their help pages, January 2027). One list for
 * the file (app/robots.txt) and for the switches in the panel
 * (/login/seo/ai).
 *
 *   answers   looks pages up for an assistant's search: this is where a
 *             mention with a link comes from
 *   visit     opens a page because somebody asked the assistant about it
 *   training  collects text that models are taught on
 */
export type BotKind = 'answers' | 'visit' | 'training'

export interface AiBot {
  /** Also what is stored when it is closed. */
  id: string
  /** Every name it answers to in robots.txt, older ones included. */
  names: readonly string[]
  company: string
  kind: BotKind
  what: Two
}

export const AI_BOTS: readonly AiBot[] = [
  { id: 'OAI-SearchBot', names: ['OAI-SearchBot'], company: 'ChatGPT', kind: 'answers', what: ['Search inside ChatGPT: the sites it names and links to', 'Поиск внутри ChatGPT: сайты, на которые он ссылается'] },
  { id: 'Claude-SearchBot', names: ['Claude-SearchBot'], company: 'Claude', kind: 'answers', what: ['Search inside Claude', 'Поиск внутри Claude'] },
  { id: 'PerplexityBot', names: ['PerplexityBot'], company: 'Perplexity', kind: 'answers', what: ['Perplexity’s own search, with links to sources', 'Собственный поиск Perplexity со ссылками на источники'] },
  { id: 'YandexAdditional', names: ['YandexAdditional', 'YandexAdditionalBot'], company: 'Яндекс', kind: 'answers', what: ['Answers of Alice AI in Yandex search. Ordinary Yandex search does not depend on it', 'Ответы Алисы AI в поиске Яндекса. Обычный поиск Яндекса от него не зависит'] },
  { id: 'DuckAssistBot', names: ['DuckAssistBot'], company: 'DuckDuckGo', kind: 'answers', what: ['Short answers in DuckDuckGo', 'Короткие ответы в DuckDuckGo'] },
  { id: 'YouBot', names: ['YouBot'], company: 'You.com', kind: 'answers', what: ['Search and answers of You.com', 'Поиск и ответы You.com'] },

  { id: 'ChatGPT-User', names: ['ChatGPT-User'], company: 'ChatGPT', kind: 'visit', what: ['Opens a page when a person asks ChatGPT about it. May come even when closed', 'Открывает страницу, когда человек спрашивает о ней ChatGPT. Может прийти и при запрете'] },
  { id: 'Claude-User', names: ['Claude-User'], company: 'Claude', kind: 'visit', what: ['Opens a page when a person asks Claude about it', 'Открывает страницу, когда человек спрашивает о ней Claude'] },
  { id: 'Perplexity-User', names: ['Perplexity-User'], company: 'Perplexity', kind: 'visit', what: ['Opens a page when a person asks Perplexity. May come even when closed', 'Открывает страницу по вопросу человека в Perplexity. Может прийти и при запрете'] },

  { id: 'GPTBot', names: ['GPTBot'], company: 'OpenAI', kind: 'training', what: ['Text for the future models of ChatGPT', 'Тексты для будущих моделей ChatGPT'] },
  { id: 'ClaudeBot', names: ['ClaudeBot', 'anthropic-ai', 'Claude-Web'], company: 'Anthropic', kind: 'training', what: ['Text for the future models of Claude', 'Тексты для будущих моделей Claude'] },
  { id: 'Google-Extended', names: ['Google-Extended'], company: 'Google', kind: 'training', what: ['Gemini: training and answers in its app. Google search and its AI answers do not depend on it', 'Gemini: обучение и ответы в его приложении. Поиск Google и ИИ-ответы в нём от него не зависят'] },
  { id: 'Applebot-Extended', names: ['Applebot-Extended'], company: 'Apple', kind: 'training', what: ['Apple Intelligence. Siri and Spotlight search do not depend on it', 'Apple Intelligence. Поиск Siri и Spotlight от него не зависит'] },
  { id: 'Meta-ExternalAgent', names: ['Meta-ExternalAgent', 'FacebookBot'], company: 'Meta', kind: 'training', what: ['Meta AI in Instagram, Facebook and WhatsApp', 'Meta AI в Instagram, Facebook и WhatsApp'] },
  { id: 'Amazonbot', names: ['Amazonbot'], company: 'Amazon', kind: 'training', what: ['Alexa and other Amazon services', 'Alexa и другие сервисы Amazon'] },
  { id: 'CCBot', names: ['CCBot'], company: 'Common Crawl', kind: 'training', what: ['An open archive of the web that many models are taught on', 'Открытый архив интернета, на котором учатся многие модели'] },
  { id: 'cohere-ai', names: ['cohere-ai'], company: 'Cohere', kind: 'training', what: ['Models for companies', 'Модели для компаний'] },
  { id: 'Bytespider', names: ['Bytespider'], company: 'ByteDance', kind: 'training', what: ['Models of TikTok’s owner', 'Модели владельца TikTok'] },
]

const IDS: ReadonlySet<string> = new Set(AI_BOTS.map((b) => b.id))
export const isBotId = (v: unknown): v is string => typeof v === 'string' && IDS.has(v)
