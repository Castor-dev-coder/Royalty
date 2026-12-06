// Public team listing for "Meet Our Team". Returns ONLY display fields —
// never email, phone, or account ids — and only staff flagged show_on_team.
import { db } from '../../prisma/db.js'

export interface TeamMember {
  id: string
  firstName: string
  lastName: string
  photoUrl: string | null
  position: string | null
  bio: string | null
  specialties: Array<{ id: string; name: string }>
  coveredRoles: string[]
}

export async function listTeam(): Promise<TeamMember[]> {
  const staff = await db.orm.public.Staff.where({ showOnTeam: true }).all()
  if (staff.length === 0) return []

  // Batch the per-member lookups: the old loop issued two sequential queries
  // per member (links, then each category), which over the pooler turned
  // this public endpoint into dozens of round-trips. Both tables are tiny
  // (one row per staff/category pairing), so fetch each once and join in
  // memory.
  const staffIdSet = new Set(staff.map((member) => String(member.id)))
  const allLinks = await db.orm.public.StaffCategory.all()
  const links = allLinks.filter((link) => staffIdSet.has(String(link.staffId)))
  const categories = await db.orm.public.ServiceCategory.all()
  const categoryById = new Map(categories.map((category) => [String(category.id), category]))
  const linksByStaff = new Map<string, typeof links>()
  for (const link of links) {
    const key = String(link.staffId)
    if (!linksByStaff.has(key)) linksByStaff.set(key, [])
    linksByStaff.get(key)?.push(link)
  }

  const out: TeamMember[] = staff.map((member) => ({
    id: String(member.id),
    firstName: String(member.firstName),
    lastName: String(member.lastName),
    photoUrl: member.photoUrl ? String(member.photoUrl) : null,
    position: member.position ? String(member.position) : null,
    bio: member.bio ? String(member.bio) : null,
    specialties: (linksByStaff.get(String(member.id)) ?? []).flatMap((link) => {
      const category = categoryById.get(String(link.categoryId))
      return category ? [{ id: String(category.id), name: String(category.name) }] : []
    }),
    coveredRoles: Array.isArray(member.coveredRoles) ? member.coveredRoles.map(String) : [],
  }))
  // Stable display order.
  return out.sort((a, b) => (a.lastName + a.firstName).localeCompare(b.lastName + b.firstName))
}
