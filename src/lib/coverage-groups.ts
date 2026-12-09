import { DEFAULT_CLASS_POLICY } from "@/src/lib/class-policy";
import { moment, months, type CoverageTiming } from "@/src/lib/coverage-timing";
import { schoolYearLabel, type SemesterPolicy } from "@/src/lib/livestream";

/**
 * The campus and community groups the Coverage Map (/coverage) counts, researched in Nov 2026
 * from palyathletics.com, the 2026–27 Paly course catalog, Paly Theatre, The Paly Voice, The
 * Campanile, Verde, PAUSD and City of Palo Alto pages. The tagger may only pick ids from this list,
 * so counts stay comparable from year to year.
 *
 * `moments` are dated events by month; they repeat each school year. Review them every August.
 * Changing ids, labels or hints changes COVERAGE_TAXONOMY_VERSION, which re-tags every story.
 */

/** The school year the group calendars are labeled with (e.g. "2026–27"), from the configured school years. */
export function coverageCalendarYear(now: Date = new Date(), policy: SemesterPolicy = DEFAULT_CLASS_POLICY) {
  return schoolYearLabel(now, policy);
}

export const COVERAGE_AREAS = ["sports", "arts", "student-life", "academics", "school", "community", "world"] as const;
export type CoverageArea = (typeof COVERAGE_AREAS)[number];

export const COVERAGE_AREA_LABELS: Record<CoverageArea, string> = {
  sports: "Sports",
  arts: "Arts and media",
  "student-life": "Clubs and student life",
  academics: "Academics",
  school: "School and district",
  community: "Palo Alto and the Bay Area",
  world: "Nation and world"
};

export type CoverageGroup = CoverageTiming & {
  id: string;
  label: string;
  area: CoverageArea;
  /** What the tagger files here, in a few words. */
  hint: string;
  /** The real teams, clubs, programs or events that roll up into this group. */
  includes?: readonly string[];
  /** Story starters grounded in the research. */
  angles?: readonly string[];
};

type Extra = Omit<CoverageGroup, "id" | "label" | "area" | "hint">;

function entry(area: CoverageArea, id: string, label: string, hint: string, extra: Extra = {}): CoverageGroup {
  return { id, label, area, hint, ...extra };
}
const team = (id: string, label: string, hint: string, extra: Extra) => entry("sports", id, label, hint, { team: true, ...extra });

const FALL = months("Aug", "Nov");
const WINTER = months("Nov", "Feb");
const SPRING = months("Feb", "May");

const SPORTS: CoverageGroup[] = [
  team("football", "Football", "varsity and JV football, Friday night games", {
    active: FALL,
    angles: ["From 0–10 in 2025 to 6–6 and a CCS playoff win in 2026: what changed", "Why Paly and Gunn no longer play football, four years after the 2022 game was stopped"]
  }),
  team("flag-football", "Girls' flag football", "girls' flag football, one of Paly's newest teams", {
    active: months("Aug", "Oct"),
    angles: ["A new CIF sport at Paly: who plays it and how it went from 14–4 to winless in league", "Senior night for one of Paly's newest teams"]
  }),
  team("girls-volleyball", "Girls' volleyball", "girls' volleyball", {
    active: FALL,
    angles: ["2026 De Anza league champions, 11–1 in league", "What it takes to play in the CCS Open Division and the state regional"]
  }),
  team("girls-water-polo", "Girls' water polo", "girls' water polo", {
    active: FALL,
    moments: [moment("Nov", "CCS and NorCal finals")],
    angles: ["The double crown: CCS Division 1 and NorCal titles one week apart in Nov 2026", "The rematch with Mitty after the 2025 CCS loss"]
  }),
  team("boys-water-polo", "Boys' water polo", "boys' water polo", {
    active: months("Aug", "Nov"),
    angles: ["Turning the Gunn rivalry around: 0–3 in 2025 to 3–0 in 2026", "A rebuild season told by the players"]
  }),
  team("field-hockey", "Field hockey", "girls' field hockey", {
    active: FALL,
    angles: ["A sport most students have never watched, explained by the team", "The CCS run that ended one goal short at Los Altos"]
  }),
  team("cross-country", "Cross country", "cross country running", {
    active: FALL,
    moments: [moment("Nov", "CCS at Crystal Springs")],
    angles: ["Paly's biggest team: coaching 100-plus runners at one practice", "Race day on the CCS course at Crystal Springs"]
  }),
  team("girls-golf", "Girls' golf", "girls' golf", {
    active: FALL,
    angles: ["Paly won the 2019 state title, the first Northern California team to do it", "A day on the course with a team that never plays on campus"]
  }),
  team("girls-tennis", "Girls' tennis", "girls' tennis", {
    active: FALL,
    angles: ["Match day: how dual-match scoring works"]
  }),
  team("cheer", "Cheer", "sideline, competitive and stunt cheer", {
    active: months("Aug", "May"),
    includes: ["Sideline cheer (fall)", "Competitive cheer (winter)", "Stunt cheer (spring)"],
    angles: ["One program, three seasons: sideline, competitive and stunt", "What stunt is and how it differs from sideline cheer"]
  }),
  team("boys-basketball", "Boys' basketball", "boys' basketball", {
    active: WINTER,
    moments: [moment("Feb", "CCS playoffs")],
    angles: ["The 8–0 record in CCS finals that ended in the 2025 final", "Paly vs Gunn: last year's 54–52 game and the crosstown crowd"]
  }),
  team("girls-basketball", "Girls' basketball", "girls' basketball", {
    active: WINTER,
    moments: [moment("Feb", "CCS playoffs")],
    angles: ["A rematch season after January 2026's loss to Gunn", "What the Valkyries changed for girls' basketball players"]
  }),
  team("boys-soccer", "Boys' soccer", "boys' soccer", {
    active: months("Dec", "Feb"),
    angles: ["Building a program's identity in a tough De Anza league"]
  }),
  team("girls-soccer", "Girls' soccer", "girls' soccer", {
    active: months("Dec", "Feb"),
    angles: ["The CCS game that ended tied on the scoreboard and a loss on the record"]
  }),
  team("wrestling", "Wrestling", "boys' and girls' wrestling", {
    active: WINTER,
    angles: ["Girls' wrestling growing at Paly", "Cutting weight and dual meets against Gunn"]
  }),
  team("swim-dive", "Swim and dive", "swimming and diving", {
    active: SPRING,
    moments: [moment("May", "CCS championships")],
    angles: ["2025: the first program to win both the girls' and boys' CCS titles in one year", "The Paly–Gunn dual meet tradition"]
  }),
  team("track", "Track and field", "track and field", {
    active: SPRING,
    angles: ["One meet, many events: throwers, jumpers and sprinters in a day"]
  }),
  team("badminton", "Badminton", "badminton", {
    active: SPRING,
    angles: ["Badminton's fast rallies on camera", "Playing Gunn for league standing"]
  }),
  team("girls-lacrosse", "Girls' lacrosse", "girls' lacrosse", {
    active: SPRING,
    angles: ["Defending the program's first CCS title (May 2026)", "Three games against Gunn in 2026, two in overtime"]
  }),
  team("boys-lacrosse", "Boys' lacrosse", "boys' lacrosse", {
    active: SPRING,
    angles: ["League champions in 2026: can they get past Stevenson in CCS?"]
  }),
  team("softball", "Softball", "softball", {
    active: SPRING,
    angles: ["15–1 league champions in 2026: the season most students missed"]
  }),
  team("baseball", "Baseball", "baseball", {
    active: SPRING,
    angles: ["Senior day and the road to CCS"]
  }),
  team("boys-volleyball", "Boys' volleyball", "boys' volleyball", {
    active: SPRING,
    angles: ["El Camino champions and a clean sweep of Gunn in 2026"]
  }),
  team("boys-golf", "Boys' golf", "boys' golf", {
    active: SPRING,
    angles: ["Golf in spring vs fall: how the boys' and girls' programs differ"]
  }),
  team("boys-tennis", "Boys' tennis", "boys' tennis", {
    active: SPRING,
    angles: ["Viking's 2024 Boys Team of the Year: can they keep winning after their seniors left?"]
  }),
  entry("sports", "athletics", "Athletics program", "the athletic program as a whole, Gunn rivalry and fan conduct, trainers, boosters, signing day, PE, club and outside sports (ice hockey, kendo, climbing), equity in sports", {
    includes: ["Peery Family Center", "Athletic training", "Paly Sports Boosters", "Signing Day", "PE", "Paly Vikings Hockey (outside club)"],
    angles: ["The athletic trainer's day across three seasons", "Signing Day: who commits to play in college and how recruiting works now", "Gunn rivalry after the 2022 sanctions: what fan conduct rules look like now"]
  })
];

const ARTS: CoverageGroup[] = [
  entry("arts", "theatre", "Paly Theatre", "Paly Theatre plays, musicals and one-acts", {
    active: months("Aug", "May"),
    includes: ["Fall play: A Wrinkle in Time", "Play-in-a-Day", "Spring musical: Spamalot", "Senior Showcase"],
    moments: [moment("Nov", "A Wrinkle in Time (Nov 7–15)"), moment("Dec", "Play-in-a-Day (Dec 19)"), moment("Jan", "Spamalot auditions"), moment("Apr", "Spamalot (Apr 17–25)")],
    angles: ["Play-in-a-Day: a show written, rehearsed and performed in ten hours", "Spamalot from January auditions to April opening night"]
  }),
  entry("arts", "music", "Music", "band, orchestra, choir, jazz, student musicians", {
    includes: ["Bands and jazz", "Orchestras", "Choirs", "Viking Pep Band", "Music & Industry"],
    moments: [moment("Dec", "Madrigal Feaste"), moment("Mar", "Instrumental Pops Concert"), moment("May", "Spring choir concert")],
    angles: ["Behind the costumes of the Madrigal Feaste", "Music & Industry: student musicians building press kits for credit"]
  }),
  entry("arts", "dance", "Dance", "the dance team, dance classes, K-pop dance club, dance shows", {
    active: months("Sep", "May"),
    includes: ["Paly Dance Team", "PALYCE K-pop dance club", "Spring Dance Show"],
    moments: [moment("Mar", "USA Nationals in Anaheim"), moment("May", "Spring Dance Show")],
    angles: ["The road to Anaheim for a team that won USA Nationals in 2025", "Student choreographers building the Spring Dance Show"]
  }),
  entry("arts", "visual-arts", "Visual arts", "art classes, ceramics, glass blowing, photography, murals, art shows", {
    includes: ["2D art", "Ceramics", "Glass (Fiery Arts, now a CTE pathway)", "Photography", "AP Art & Design"],
    moments: [moment("Dec", "Winter Glass Sale"), moment("May", "PAUSD Youth Art Exhibit")],
    angles: ["Molten glass behind the ceramics room: the glass class becomes a CTE pathway", "Students pricing and selling their own work at the Winter Glass Sale"]
  }),
  entry("arts", "film", "Film and video", "student filmmakers, film festivals, movie reviews", {
    angles: ["A student film from script to screening", "Movie reviews in the students' own words"]
  }),
  entry("arts", "journalism", "Student journalism", "InFocus itself, the Campanile, Verde, C Magazine, Viking, the Paly Voice, Madrono yearbook, media camps", {
    includes: ["InFocus", "The Campanile", "Verde", "C Magazine", "Viking", "The Paly Voice", "Madrono"],
    angles: ["Nine outlets, one building: how Paly's media program splits a story", "Deadline night at a print publication"]
  })
];

const STUDENT_LIFE: CoverageGroup[] = [
  entry("student-life", "asb", "ASB and student government", "ASB, class officers, student elections, student board representatives", {
    moments: [moment("Mar", "ASB elections")],
    angles: ["How ASB plans a Prom 40 miles from campus", "ASB elections: what candidates promise and what changes"]
  }),
  entry("student-life", "spirit", "Spirit Week and rallies", "spirit week, rallies, floats, Quadchella, school spirit", {
    moments: [moment("Oct", "Fall Spirit Week"), moment("Jan", "Winter Rally"), moment("Apr", "Spring Spirit Week and Quadchella")],
    angles: ["Inside the Spirit Week points race", "Float build week before the final rally", "The Winter Rally: seniors vs staff basketball and the Prom reveal"]
  }),
  entry("student-life", "dances", "Homecoming and Prom", "homecoming, prom and other school dances", {
    moments: [moment("Oct", "Homecoming"), moment("Jan", "Prom venue reveal"), moment("May", "Prom")],
    angles: ["Prom from venue reveal in January to the night itself"]
  }),
  entry("student-life", "seniors", "Seniors and graduation", "seniors, senior traditions, college decisions, graduation", {
    moments: [moment("Aug", "Senior Sunrise"), moment("May", "Decision Day (May 1)"), moment("Jun", "Graduation")],
    angles: ["Senior Sunrise: the first morning of the last year", "Where the Class of 2027 is going, and how cost shaped it"]
  }),
  entry("student-life", "freshmen", "Freshmen and new students", "freshmen, new and transfer students, orientation, Link Crew", {
    moments: [moment("Aug", "Orientation with Link Crew")],
    angles: ["Link Crew: upperclassmen who show freshmen around", "Freshmen's first Spirit Week"]
  }),
  entry("student-life", "robotics", "Robotics", "Paly Robotics (FRC Team 8) and other robotics teams", {
    active: months("Jan", "May"),
    includes: ["Paly Robotics, FRC Team 8"],
    moments: [moment("Jan", "Build season kickoff"), moment("Mar", "District events"), moment("Apr", "State and World Championship"), moment("Oct", "Off-season events")],
    angles: ["Build season: kickoff to the first district event", "From a 2026 district win to Worlds in Houston"]
  }),
  entry("student-life", "academic-teams", "Academic competition teams", "Science Olympiad, math team, speech and debate, Model UN, mock trial, business competitions", {
    includes: ["Science Olympiad", "Math team", "Speech and Debate", "Model UN", "Mock Trial", "FBLA"],
    moments: [moment("Nov", "Berkeley Math Tournament"), moment("Feb", "Stanford Invitational (debate)"), moment("Mar", "Science Olympiad regionals")],
    angles: ["What a debate round looks like at a weekend tournament", "Science Olympiad's regional-to-state run"]
  }),
  entry("student-life", "culture-clubs", "Culture and identity clubs", "culture, identity and affinity clubs, heritage events on campus", {
    includes: ["Black Student Union", "Black Scholars United", "Latinos Unidos", "PALYCE"],
    moments: [moment("Feb", "Black History Month events"), moment("Apr", "Quadchella performances")],
    angles: ["The Student Center mural that came down: what replaces it and who decides", "BSU's Black History Month, told through one event"]
  }),
  entry("student-life", "service", "Service and volunteering", "volunteering, Key Club, Best Buddies, charity drives, community service", {
    includes: ["Key Club", "YCS-Interact", "Jail Mail Club", "Best Buddies"],
    moments: [moment("Apr", "Service Day on the Quad")],
    angles: ["Service Day: one lunch on the Quad, a dozen nonprofits", "Jail Mail Club: what students write and why"]
  }),
  entry("student-life", "clubs", "Clubs and interests", "a club that is not a culture, service, academic or arts club; Club Day", {
    moments: [moment("Sep", "Club Day"), moment("Feb", "Spring Club Day")],
    angles: ["About 150 clubs, two lunches: how ASB runs Club Day", "Which new clubs survive their first year?"]
  }),
  entry("student-life", "wellbeing", "Student wellbeing", "mental health, stress, sleep, the Wellness Center, peer support", {
    includes: ["Wellness Center (Tower Building)", "Tower Learning Center peer tutoring", "Peer SAT prep"],
    moments: [moment("May", "Mental Health Awareness Month")],
    angles: ["What the Wellness Center offers and how to use it (follow safe-messaging guidelines)", "Free peer SAT tutoring at the TLC vs paid prep"]
  }),
  entry("student-life", "student-voices", "Student voices and trends", "what students think, teen trends, pop culture reactions, advice, man on the street", {
    angles: ["Man on the street on the week's big news", "Advice from seniors to freshmen"]
  })
];

const ACADEMICS: CoverageGroup[] = [
  entry("academics", "english", "English", "English classes, electives, reading, writing", {
    angles: ["How English teachers handle AI in essays when each class sets its own rules", "What juniors and seniors pick when they choose electives"]
  }),
  entry("academics", "history", "History and social studies", "history, ethnic studies, government, economics, psychology", {
    includes: ["Ethnic Studies / World History", "US History", "Government and Economics"],
    angles: ["Ethnic Studies as a graduation requirement: what freshmen actually study", "How government classes prepared first-time voters"]
  }),
  entry("academics", "math", "Math", "math classes, placement and lanes, calculus, data science", {
    moments: [moment("Feb", "Course selection and lane changes")],
    angles: ["The Class of 2027, first through 'Reimagining Math': did it work?", "The placement test: who jumps lanes and the pressure that comes with it"]
  }),
  entry("academics", "science", "Science", "biology, chemistry, physics, marine biology, science fair", {
    moments: [moment("Jan", "Synopsys application deadline (Jan 8)"), moment("Mar", "Synopsys Championship (Mar 3–4)")],
    angles: ["Paly entrants at the Synopsys Championship, from project to judging day", "A day in Marine Biology or Anatomy labs"]
  }),
  entry("academics", "languages", "World languages", "ASL, French, Japanese, Mandarin, Spanish classes", {
    includes: ["American Sign Language", "French", "Japanese", "Mandarin", "Spanish"],
    angles: ["ASL at Paly: a four-level program in a visual language", "Immersion graduates reshaping upper-level Spanish and Mandarin"]
  }),
  entry("academics", "cte", "CTE and pathways", "career technical education: auto shop, computer science, business, child development, culinary, engineering, biotech", {
    includes: ["Automotive (EV and hybrid)", "Computer science", "Business", "Child Development", "Culinary", "Engineering", "Biotech"],
    moments: [moment("Jan", "Career Pathways Showcase")],
    angles: ["Auto shop in the EV era", "Child Development pathway: high schoolers teaching young kids for college credit"]
  }),
  entry("academics", "research", "Research and cohort programs", "Advanced Authentic Research, AP Seminar and Research, Social Justice Pathway, TEAM, Middle College", {
    includes: ["Advanced Authentic Research (AAR)", "AP Capstone", "Social Justice Pathway", "TEAM (9th grade)", "Middle College at Foothill"],
    moments: [moment("Apr", "AP Research defenses"), moment("May", "AAR presentations")],
    angles: ["One AAR project from question to spring presentation", "The Social Justice Pathway cohort and the issues they picked"]
  }),
  entry("academics", "supports", "Special education and supports", "special education, learning supports, independent study, alternative paths", {
    angles: ["Alternative paths to a diploma: Middle College and Independent Study"]
  }),
  entry("academics", "college", "College and careers", "college admissions, counseling, applications, financial aid, careers, internships", {
    moments: [moment("Nov", "UC deadline (Nov 30)"), moment("Dec", "Early decision results"), moment("Mar", "Regular decisions"), moment("May", "Decision Day (May 1)")],
    angles: ["UC deadline night: seniors finishing their essays", "How FAFSA and aid offers shape where seniors go"]
  }),
  entry("academics", "testing", "Testing and grades", "PSAT, SAT, ACT, AP exams, grading, dual enrollment", {
    moments: [moment("Oct", "PSAT"), moment("Dec", "SAT (Dec 5)"), moment("Mar", "SAT (Mar 6)"), moment("May", "AP exams (May 3–14)")],
    angles: ["AP goes digital: what the 2027 format changes mean", "The dual enrollment boom and the Foothill deadlines students miss"]
  }),
  entry("academics", "teachers", "Teachers and staff", "profiles of teachers, coaches and staff", {
    angles: ["A teacher's first year at Paly", "Can Paly staff afford to live near Paly?"]
  })
];

const SCHOOL: CoverageGroup[] = [
  entry("school", "schedule", "Bell schedule and school day", "bell schedule, passing periods, PRIME, the school calendar", {
    angles: ["Clock the 7-minute passing period from the Tower Building", "The petition to bring back 10-minute passing periods"]
  }),
  entry("school", "phones-ai", "Phones and AI rules", "phone policy, wearables, AI rules at school", {
    angles: ["A year into 'Off and Away': what changed in class", "Will PAUSD adopt the state's model AI policy?"]
  }),
  entry("school", "budget", "District budget", "PAUSD budget, cuts, parcel tax, layoffs", {
    moments: [moment("Feb", "Board budget-cut decisions"), moment("Jun", "Budget adoption")],
    angles: ["What a $33M cut could mean for Paly electives and class sizes", "Why Measure B lost, from supporters and opponents"]
  }),
  entry("school", "board", "Superintendent and school board", "the superintendent, the school board, board meetings, district policy", {
    moments: [moment("Dec", "New board members seated")],
    angles: ["The new board members' first months", "Six months in: what the new superintendent has changed"]
  }),
  entry("school", "contracts", "Teacher contracts", "teachers' union, staff pay and contracts", {
    moments: [moment("Dec", "Second bonus payment"), moment("Mar", "Bargaining opens")],
    angles: ["Raises vs cuts: how the 2026 contract and the shortfall connect, with both sides"]
  }),
  entry("school", "campus", "Campus and facilities", "construction, buildings, the quad, parking, food on campus, enrollment", {
    angles: ["Where did the students go? Enrollment decline and course offerings", "Status of Paly's delayed bond projects"]
  }),
  entry("school", "safety", "Safety and security", "campus safety, emergencies, drills, vaping, discipline", {
    angles: ["How a lockdown drill works and what students think of it"]
  }),
  entry("school", "alumni", "Alumni", "Paly and Gunn graduates and what they do now", {
    angles: ["Alumni who came back: Paly grads now teaching or coaching here"]
  })
];

const COMMUNITY: CoverageGroup[] = [
  entry("community", "city", "Palo Alto city", "city council, city budget, local measures, city services, libraries", {
    moments: [moment("Jan", "New council sworn in, mayor picked"), moment("Jun", "City budget adopted")],
    angles: ["Measure J explained: what a half-cent sales tax means for a teen buying lunch", "Which city services teens use are on the table in the June budget?"]
  }),
  entry("community", "housing", "Housing and downtown", "housing, rent, downtown and University Avenue changes, SB 79", {
    angles: ["Could Paly grads afford to live here?", "University Avenue's redesign and the street teens use"]
  }),
  entry("community", "transportation", "Transportation and bike safety", "Caltrain crossings, Churchill Avenue, biking and e-bikes, traffic, Safe Routes to School", {
    includes: ["Churchill Ave crossing", "E-bike rules on campus", "Safe Routes to School"],
    moments: [moment("Aug", "New e-bike rules"), moment("Dec", "Dark-commute safety")],
    angles: ["Churchill at 7:50 a.m. and the underpass plan", "E-bike ban, semester one: what happened at the bike racks"]
  }),
  entry("community", "local-business", "Local businesses and food", "restaurants, cafes, shops, downtown businesses", {
    angles: ["A new shop on University Ave: who runs it and why here", "Empty storefronts vs new openings since 2025"]
  }),
  entry("community", "local-events", "Community events", "Palo Alto festivals, parades, holiday events, museums, parks, outings", {
    includes: ["May Fete Parade", "Festival of the Arts", "Christmas Tree Lane", "Children's Theatre"],
    moments: [moment("Dec", "Christmas Tree Lane and tree lighting"), moment("May", "May Fete Parade"), moment("Aug", "Festival of the Arts")],
    angles: ["Christmas Tree Lane from the inside: how Fulton Street neighbors pull it off", "May Fete after its 100th year: the schools that march"]
  }),
  entry("community", "stanford", "Stanford", "Stanford events, Stanford athletics, Big Game, Stanford Powwow", {
    moments: [moment("Nov", "Big Game"), moment("May", "Stanford Powwow")],
    angles: ["Stanford Powwow, 15 minutes from Paly: Bay Area Native teens who dance there"]
  }),
  entry("community", "bay-area", "Bay Area culture", "San Francisco and Bay Area festivals, concerts, culture, trips", {
    moments: [moment("Feb", "SF Chinese New Year Parade (Feb 20)"), moment("Apr", "Cherry Blossom Festival (60th)"), moment("May", "Bay to Breakers"), moment("Oct", "Fleet Week")],
    angles: ["The 60th Cherry Blossom Festival: Peninsula families who still make the trip", "Lunar New Year at Paly vs the SF parade"]
  }),
  entry("community", "pro-sports", "Bay Area pro sports", "49ers, Warriors, Giants, Valkyries, Earthquakes, Sharks", {
    moments: [moment("Feb", "MLS season opens"), moment("Mar", "Giants opening day")],
    angles: ["What the Valkyries changed for girls' basketball", "MLS's calendar switch explained through Paly soccer players"]
  }),
  entry("community", "environment", "Environment and climate", "climate, sustainability, nature, animals, local climate goals", {
    moments: [moment("Apr", "Earth Day (Apr 22)")],
    angles: ["Track one Palo Alto climate goal against city data", "COP31 explained in 90 seconds by students who follow it"]
  })
];

const WORLD: CoverageGroup[] = [
  entry("world", "elections", "Elections and civics", "voting, elections, first-time voters, protests, Congress, national politics", {
    moments: [moment("Nov", "Election results"), moment("Jan", "New Congress sworn in")],
    angles: ["Paly's first-time voters: how seniors decided", "Youth turnout in Santa Clara County"]
  }),
  entry("world", "ca-law", "California laws", "new California laws, state policy affecting teens and schools", {
    moments: [moment("Jan", "New laws take effect (Jan 1)")],
    angles: ["Jan 1, 2027: what changes on students' phones under the new online-safety laws", "AI chatbots and teens under the new state rules"]
  }),
  entry("world", "tech-ai", "Tech and AI", "Silicon Valley companies, AI, startups, gadgets, science discoveries", {
    moments: [moment("Mar", "NVIDIA GTC in San Jose"), moment("May", "Google I/O"), moment("Jun", "Apple WWDC")],
    angles: ["GTC is 20 minutes down 101: what AI hype means for Paly families", "How students actually use AI for school"]
  }),
  entry("world", "heritage", "Heritage months and holidays", "heritage and awareness months, cultural and religious holidays", {
    moments: [
      moment("Nov", "Native American Heritage Month"),
      moment("Dec", "Hanukkah (Dec 4–12)"),
      moment("Feb", "Black History Month, Lunar New Year (Feb 6), Ramadan"),
      moment("Mar", "Women's History Month"),
      moment("May", "AAPI Heritage Month"),
      moment("Jun", "Pride Month")
    ],
    angles: ["Fasting through Ramadan during the March SAT", "How Paly families celebrate Lunar New Year locally"]
  }),
  entry("world", "national-news", "National news", "national events and issues, federal policy, space", {
    angles: ["Does PAUSD feel federal education changes?"]
  }),
  entry("world", "world-news", "World news", "world events, global issues, international sport", {
    moments: [moment("Jun", "Women's World Cup opens (Jun 24)")],
    angles: ["Paly's girls' soccer players on the Women's World Cup"]
  })
];

export const COVERAGE_GROUPS: readonly CoverageGroup[] = [...SPORTS, ...ARTS, ...STUDENT_LIFE, ...ACADEMICS, ...SCHOOL, ...COMMUNITY, ...WORLD];

/** Bump when COVERAGE_GROUPS' ids, labels or hints, or the tagging prompt change. */
export const COVERAGE_TAXONOMY_VERSION = 2;

export const COVERAGE_GROUP_IDS: ReadonlySet<string> = new Set(COVERAGE_GROUPS.map((group) => group.id));
const GROUPS_BY_ID = new Map(COVERAGE_GROUPS.map((group) => [group.id, group]));

export function coverageGroup(id: string): CoverageGroup | undefined {
  return GROUPS_BY_ID.get(id);
}
