/**
 * The campus groups the Coverage Map (/coverage) counts. The tagger may only pick ids from this
 * list, so counts stay comparable from year to year. Changing the list changes
 * COVERAGE_TAXONOMY_VERSION, which re-tags every story on the next sync.
 */

export const COVERAGE_AREAS = ["sports", "arts", "student-life", "academics", "school", "community"] as const;
export type CoverageArea = (typeof COVERAGE_AREAS)[number];

export const COVERAGE_AREA_LABELS: Record<CoverageArea, string> = {
  sports: "Sports",
  arts: "Arts and media",
  "student-life": "Clubs and student life",
  academics: "Academics",
  school: "School and district",
  community: "Community"
};

/** Paly's CIF seasons. A sports gap only matters while the team is playing. */
export type SportSeason = "fall" | "winter" | "spring";

export type CoverageGroup = {
  id: string;
  label: string;
  area: CoverageArea;
  /** What the tagger should file here, in a few words. */
  hint: string;
  season?: SportSeason;
};

const sport = (id: string, label: string, season: SportSeason, hint: string): CoverageGroup => ({ id, label, area: "sports", season, hint });
const group = (area: CoverageArea, id: string, label: string, hint: string): CoverageGroup => ({ id, label, area, hint });

export const COVERAGE_GROUPS: readonly CoverageGroup[] = [
  sport("football", "Football", "fall", "varsity and JV football"),
  sport("volleyball", "Volleyball", "fall", "girls' and boys' volleyball"),
  sport("water-polo", "Water polo", "fall", "boys' and girls' water polo"),
  sport("cross-country", "Cross country", "fall", "cross country running"),
  sport("field-hockey", "Field hockey", "fall", "field hockey"),
  sport("cheer", "Cheer", "fall", "cheer and stunt"),
  sport("basketball", "Basketball", "winter", "boys' and girls' basketball"),
  sport("soccer", "Soccer", "winter", "boys' and girls' soccer"),
  sport("wrestling", "Wrestling", "winter", "wrestling"),
  sport("baseball-softball", "Baseball and softball", "spring", "baseball and softball"),
  sport("track", "Track and field", "spring", "track and field"),
  sport("swim-dive", "Swim and dive", "spring", "swimming and diving"),
  sport("tennis-golf", "Tennis and golf", "spring", "tennis, golf and badminton"),
  sport("lacrosse", "Lacrosse", "spring", "boys' and girls' lacrosse"),
  group("sports", "athletics", "Athletics and PE", "the athletic program as a whole, PE, fitness, club and individual sports (kendo, climbing, fencing), equity in sports"),

  group("arts", "theatre", "Theatre", "Paly Theatre plays and musicals"),
  group("arts", "music", "Music", "band, orchestra, choir, student musicians"),
  group("arts", "dance", "Dance", "dance team and dance classes"),
  group("arts", "visual-arts", "Visual arts", "art classes, murals, ceramics, photography, art shows"),
  group("arts", "film", "Film and video", "student filmmakers, film festivals, movie reviews"),
  group("arts", "journalism", "Student journalism", "InFocus itself, the Campanile, Verde, C Magazine, Viking, other publications"),

  group("student-life", "clubs", "Clubs", "a club that is not a culture, service or arts club"),
  group("student-life", "culture-clubs", "Culture and identity", "culture, identity and affinity clubs and heritage months"),
  group("student-life", "service", "Service and volunteering", "volunteering, Best Buddies, charity drives, community service"),
  group("student-life", "asb", "ASB and student government", "ASB, class officers, student board representatives"),
  group("student-life", "spirit", "Spirit Week and rallies", "spirit week, rallies, school spirit"),
  group("student-life", "homecoming-dances", "Homecoming and dances", "homecoming, prom, winter formal, school dances"),
  group("student-life", "seniors", "Seniors and graduation", "seniors, senior traditions, graduation, college decisions day"),
  group("student-life", "freshmen", "Freshmen and new students", "freshmen, new and transfer students, orientation"),
  group("student-life", "wellbeing", "Student wellbeing", "mental health, stress, sleep, wellness center"),
  group("student-life", "student-voices", "Student voices and trends", "what students think, teen trends, pop culture reactions, advice"),

  group("academics", "stem", "Science and math", "science, math, robotics, engineering, science olympiad"),
  group("academics", "humanities", "English and social studies", "English, history, ethnic studies, debate, speech"),
  group("academics", "languages", "World languages", "world language classes and exchanges"),
  group("academics", "cte", "CTE and pathways", "career technical education, pathways, business, child development, culinary"),
  group("academics", "tech-ai", "Tech and AI in school", "AI, phones and technology in classes"),
  group("academics", "college", "College and careers", "college admissions, counseling, careers, internships, testing"),
  group("academics", "teachers", "Teachers and staff", "profiles of teachers, coaches and staff"),

  group("school", "paly-admin", "Paly administration", "principal, school rules, bell schedule, policies, discipline"),
  group("school", "district", "PAUSD and the board", "the school district, school board, budget, district policy, Gunn"),
  group("school", "campus", "Campus and facilities", "construction, buildings, the quad, parking, lunch and food on campus"),
  group("school", "safety", "Safety and security", "campus safety, emergencies, drills, vaping"),
  group("school", "alumni", "Alumni", "Paly and Gunn graduates and what they do now"),

  group("community", "city", "Palo Alto city", "city council, city services, local government, transportation, housing"),
  group("community", "local-business", "Local businesses and food", "restaurants, cafes, shops, downtown"),
  group("community", "local-events", "Local events and culture", "festivals, museums, parks, outings around the Peninsula"),
  group("community", "environment", "Environment and climate", "climate, sustainability, nature, animals"),
  group("community", "politics", "Elections and politics", "voting, elections, protests, national politics"),
  group("community", "world-news", "National and world news", "national or world events and issues"),
  group("community", "tech-industry", "Tech and science news", "Silicon Valley companies, startups, science discoveries")
];

/** Bump when COVERAGE_GROUPS or the tagging prompt changes. */
export const COVERAGE_TAXONOMY_VERSION = 1;

export const COVERAGE_GROUP_IDS: ReadonlySet<string> = new Set(COVERAGE_GROUPS.map((entry) => entry.id));
const GROUPS_BY_ID = new Map(COVERAGE_GROUPS.map((entry) => [entry.id, entry]));

export function coverageGroup(id: string): CoverageGroup | undefined {
  return GROUPS_BY_ID.get(id);
}

/** Months (0 = January) each season's teams are playing, including the playoffs. */
const SEASON_MONTHS: Record<SportSeason, readonly number[]> = {
  fall: [7, 8, 9, 10],
  winter: [10, 11, 0, 1],
  spring: [1, 2, 3, 4]
};

/** Whether a team is in season in `month` (0 = January). Groups with no season are always "in season". */
export function isInSeason(entry: CoverageGroup, month: number) {
  return !entry.season || SEASON_MONTHS[entry.season].includes(month);
}
