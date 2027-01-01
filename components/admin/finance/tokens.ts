import { tone } from '@/lib/admin/theme'

/**
 * What a colour means in Finance, in both themes. Money in is green and money
 * out is red, which is the worst pair there is for a colour-blind reader, so
 * neither is ever alone: an amount has its sign, a line its name and its pill.
 * A status always stands beside its name.
 */
export const FIN_COLORS = {
  income: tone('green'),
  expense: tone('red'),
  net: tone('blue'),
  none: tone('step3'),
  status: {
    lead: tone('yellow'),
    active: tone('green'),
    completed: tone('blue'),
    cancelled: tone('step3'),
  },
} as const
