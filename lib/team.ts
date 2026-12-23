import { readStore, readStoreStrict, writeStore } from './store'
import en from '@/messages/en.json'
import ru from '@/messages/ru.json'
import uz from '@/messages/uz.json'
import teamUz from '@/content/team-uz.json'

export interface TeamMember {
  id:     string
  name:   string
  role:   string
  roleRu: string
  bio:    string
  bioRu:  string
  roleUz?: string
  bioUz?:  string
  photo:  string
  order:  number
}

const DEFAULT: TeamMember[] = [
  {
    id: '1', order: 1,
    name:   'Anvar Yusupov',
    role:   'Founder & Creative Director',
    roleRu: 'Основатель и Арт-директор',
    bio:    'Leads the studio\'s creative vision with 10+ years across branding, typography, and art direction.',
    bioRu:  'Руководит творческим видением студии с 10+ летним опытом в брендинге, типографике и арт-директинге.',
    photo:  '',
  },
  {
    id: '2', order: 2,
    name:   'Dilnoza Rashidova',
    role:   'Head of Strategy',
    roleRu: 'Руководитель стратегии',
    bio:    'Brand strategist who bridges business objectives and creative execution for measurable impact.',
    bioRu:  'Бренд-стратег, связывающий бизнес-цели и творческое исполнение для измеримых результатов.',
    photo:  '',
  },
  {
    id: '3', order: 3,
    name:   'Bobur Mirzaev',
    role:   'Lead UI/UX Designer',
    roleRu: 'Ведущий UI/UX дизайнер',
    bio:    'Designs intuitive digital experiences with deep expertise in design systems and user research.',
    bioRu:  'Создаёт интуитивные цифровые интерфейсы с глубокой экспертизой в дизайн-системах и UX-исследованиях.',
    photo:  '',
  },
  {
    id: '4', order: 4,
    name:   'Malika Toshmatova',
    role:   'Senior Graphic Designer',
    roleRu: 'Старший графический дизайнер',
    bio:    'Specialises in print, packaging, and environmental design with an eye for editorial craft.',
    bioRu:  'Специализируется на печатной продукции, упаковке и навигационном дизайне с вниманием к редакционному мастерству.',
    photo:  '',
  },
]

/**
 * Uzbek role and bio from the message file, by name, for a member whose
 * English or Russian text is still the one in the message file. A member the admin has
 * rewritten keeps their Russian (shown on Uzbek pages until roleUz/bioUz are
 * written), so the Uzbek never describes an older version of them.
 */
// Uzbek for the Russian role and bio texts the team had when the Uzbek
// version shipped (December 2026), keyed by the Russian. A text rewritten
// since has no entry and shows in Russian until its Uzbek is written.
const TEAM_UZ = teamUz as Record<string, string>

function withUzbek(m: TeamMember): TeamMember {
  const byRu = (ruText: string) => TEAM_UZ[ruText?.trim() ?? '']
  m = {
    ...m,
    roleUz: m.roleUz?.trim() ? m.roleUz : byRu(m.roleRu) ?? m.roleUz,
    bioUz:  m.bioUz?.trim()  ? m.bioUz  : byRu(m.bioRu)  ?? m.bioUz,
  }
  const i = en.aboutPage.team.findIndex((t) => t.name === m.name)
  if (i < 0) return m
  const e = en.aboutPage.team[i], r = ru.aboutPage.team[i], u = uz.aboutPage.team[i]
  // Unchanged: the English or the Russian is still the message file's.
  const same = (mine: string, en_: string, ru_: string, ruMine: string) => mine.trim() === en_ || ruMine.trim() === ru_
  return {
    ...m,
    roleUz: m.roleUz?.trim() ? m.roleUz : same(m.role, e.role, r.role, m.roleRu) ? u.role : m.roleUz,
    bioUz:  m.bioUz?.trim()  ? m.bioUz  : same(m.bio, e.bio, r.bio, m.bioRu) ? u.bio : m.bioUz,
  }
}

export async function getTeam(opts: { strict?: boolean } = {}): Promise<TeamMember[]> {
  // strict: throw StoreReadError when the store cannot be read, instead of
  // falling back to the seed file (sample data) — for the Markdown pages.
  const members = await (opts.strict ? readStoreStrict : readStore)<TeamMember[]>('team', DEFAULT)
  return [...members].sort((a, b) => a.order - b.order).map(withUzbek)
}

export async function saveTeam(members: TeamMember[]): Promise<void> {
  return writeStore('team', members)
}

export async function reorderTeam(orderedIds: string[]): Promise<void> {
  // Strict: the new order is saved over the whole list.
  const members = await readStoreStrict<TeamMember[]>('team', DEFAULT)
  const index = new Map(orderedIds.map((id, i) => [id, i + 1]))
  const next = members.map((m) => {
    const order = index.get(m.id)
    return order === undefined ? m : { ...m, order }
  })
  await writeStore('team', next)
}
