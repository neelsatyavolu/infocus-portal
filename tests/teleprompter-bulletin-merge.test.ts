import { describe, expect, it } from "vitest";
import { mergeBulletinContent, parseBulletinBlocks } from "@/src/lib/teleprompter-bulletin-merge";

const SQUISHIES = "Sophomores can attend a Movie and Crafts event hosted by ASB during PRIME today in room 551.";
const SCHOLARSHIPS = "Scholarships with upcoming deadlines in the next two weeks can be found on the counseling page.";
const BLOOD_DRIVE = "The Red Cross blood drive runs all day tomorrow in the gym; sign up in the front office.";
const CLUB_FAIR = "Club fair applications close Friday, so turn yours in to the activities office.";

function a2(...texts: string[]) {
  const slots = ["CAM 3\n[ANCHOR]", "CAM 1\n[CO-ANCHOR]"];
  return ["BULLETIN", ...texts.map((text, index) => `${slots[index % 2]}\n${text}`)].join("\n\n");
}

describe("parseBulletinBlocks", () => {
  it("splits the header from each announcement's text", () => {
    const { header, blocks } = parseBulletinBlocks(a2(SQUISHIES, SCHOLARSHIPS));
    expect(header).toBe("BULLETIN");
    expect(blocks.map((block) => block.text)).toEqual([SQUISHIES, SCHOLARSHIPS]);
  });
});

describe("mergeBulletinContent", () => {
  const known = [SQUISHIES, SCHOLARSHIPS, BLOOD_DRIVE, CLUB_FAIR];

  it("replaces an untouched bulletin with tomorrow's announcements", () => {
    expect(mergeBulletinContent({ current: a2(SQUISHIES), fresh: [BLOOD_DRIVE, CLUB_FAIR], known })).toBe(a2(BLOOD_DRIVE, CLUB_FAIR));
  });

  it("keeps a producer's wording of an announcement that still runs", () => {
    const edited = SCHOLARSHIPS.replace("counseling page", "counseling page, linked in Schoology");
    const merged = mergeBulletinContent({ current: a2(SQUISHIES, edited), fresh: [SCHOLARSHIPS, BLOOD_DRIVE], known });
    expect(merged).toBe(a2(edited, BLOOD_DRIVE));
  });

  it("keeps a hand-written block after the announcements and drops stale ones", () => {
    const own = "Congratulations to the girls water polo team on their league title!";
    const merged = mergeBulletinContent({ current: a2(SQUISHIES, own), fresh: [BLOOD_DRIVE], known });
    expect(merged).toBe(a2(BLOOD_DRIVE, own));
  });

  it("keeps unmatched blocks when the full announcement list couldn't be read", () => {
    const merged = mergeBulletinContent({ current: a2(SQUISHIES), fresh: [BLOOD_DRIVE], known: [] });
    expect(merged).toBe(a2(BLOOD_DRIVE, SQUISHIES));
  });

  it("writes the header alone when nothing runs and nothing was hand-written", () => {
    expect(mergeBulletinContent({ current: a2(SQUISHIES), fresh: [], known })).toBe("BULLETIN");
  });
});
