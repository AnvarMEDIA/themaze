import { unstable_cache } from 'next/cache'
import { readForKeeps, storeTag, type PublicKey } from './store'
import { getPublishedProjects } from './portfolio'
import { getPublishedPosts } from './posts'
import { getSettings } from './settings'
import { getTeam } from './team'
import { getPartners } from './partners'
import { getTestimonials } from './testimonials'
import { getHomeStats } from './homeStatsStore'
import { getWorldMap } from './worldMap'
import { getInternshipSettings } from './internshipStore'
import { getServiceCovers } from './serviceCovers'
import { getBriefContent } from './briefContent'
import { getSeo } from './seoStore'

/**
 * The studio's content as the public pages read it: kept, and shared by all
 * of them.
 *
 * A page that reads only through here is built once and served from the CDN.
 * Reading a key ties the page to that key's tag, and saving the key in the
 * admin (writeStore) drops every page tied to it, so the next visitor gets a
 * new one. Whatever was changed past the admin, in the store itself or from
 * another deployment, shows after two rounds of REFRESH at most: the first
 * brings in the new value, the second builds the page with it.
 *
 * A read that fails throws and is not kept: Next goes on serving the page it
 * has. So a page must not turn a failure into an empty list of its own.
 *
 * The admin, the API and anything about to be saved read the store directly.
 */
const REFRESH = 300 // seconds

// Kept values outlive a deployment; a new one may read them differently.
const DEPLOYMENT = process.env.VERCEL_DEPLOYMENT_ID ?? process.env.VERCEL_GIT_COMMIT_SHA ?? 'local'

// A build makes some two hundred pages at a time, and before the first of them
// has a value to share, each would ask the store for its own. The store
// answers so many requests with a refusal, and it is the one the live site
// reads from. So a build asks once, and all its pages show the same moment.
const BUILDING = process.env.NEXT_PHASE === 'phase-production-build'

function oncePerBuild<T>(read: () => Promise<T>): () => Promise<T> {
  if (!BUILDING) return read
  let asked: Promise<T> | undefined
  return () => asked ??= read().catch((err) => { asked = undefined; throw err })
}

const kept = <T>(key: PublicKey, read: () => Promise<T>): (() => Promise<T>) => {
  const fromStore = oncePerBuild(() => readForKeeps(read))
  return unstable_cache(() => fromStore(), [key, DEPLOYMENT], { tags: [storeTag(key)], revalidate: REFRESH })
}

export const publishedProjects   = kept('portfolio',           () => getPublishedProjects())
export const publishedPosts      = kept('posts',               () => getPublishedPosts())
export const siteSettings        = kept('settings',            () => getSettings())
export const siteTeam            = kept('team',                () => getTeam())
export const sitePartners        = kept('partners',            () => getPartners())
export const siteTestimonials    = kept('testimonials',        () => getTestimonials())
export const siteStats           = kept('homestats',           () => getHomeStats())
export const siteWorldMap        = kept('worldmap',            () => getWorldMap())
export const internshipSettings  = kept('internship_settings', () => getInternshipSettings())
export const serviceCovers       = kept('service-covers',      () => getServiceCovers())
export const briefContent        = kept('briefcontent',        () => getBriefContent())
export const seoSettings         = kept('seo',                 () => getSeo())
