import type { ApplicationConfig } from "@/src/lib/applications/config";

/**
 * The manager application template (kind "manager"): Social Media, Livestream, Equipment and
 * Website managers, run every semester. Applicants read the positions, pick a 1st and 2nd choice,
 * answer that position's questions plus two general short answers. No video, rough cut or
 * interviews. Self-contained (no imports from config.ts) so the two files don't load each other.
 */

const NOT_SELECTED_MESSAGE =
  "Thank you for applying to be an InFocus manager. We read every application carefully and really appreciate the time you put into yours. Unfortunately, we weren't able to offer you a manager position this semester.\n\nThere are more chances to lead every semester, and we hope you'll apply again. If you'd like to talk about your application, reach out to any of the executive producers.";

function acceptedMessage(position: string) {
  return `Congratulations! You've been selected as ${position} for InFocus this semester. Thank you for the time and effort you put into your application, and we're excited to work with you.\n\nThe executive producers will reach out soon about getting started. Please keep your result to yourself until the full list of managers is announced.`;
}

export const DEFAULT_MANAGER_CONFIG: ApplicationConfig = {
  kind: "manager",
  positions: [
    {
      key: "social",
      title: "Social Media Manager",
      summary: "Promotes InFocus on Instagram and TikTok, so more people watch our packages, shows and livestreams.",
      duties: [
        "Manages the InFocus Instagram and TikTok.",
        "Creates engaging content with tools like Canva and Visme.",
        "Posts packages after they air on the show.",
        "Announces livestream events before they happen."
      ],
      questions: [
        { prompt: "Why do you want to be Social Media Manager, and what makes you a good fit?", maxWords: 150 },
        { prompt: "What experience do you have with social media? Name the platforms and accounts, and what you made or ran.", maxWords: 150 },
        { prompt: "Pitch two posts you'd make for InFocus in your first two weeks: what each one is, where it goes, and why people would stop scrolling for it.", maxWords: 150 }
      ]
    },
    {
      key: "livestream",
      title: "Livestream Manager",
      summary:
        "Plans and produces livestreams of Paly sports, theater and music events with coaches, staff and student volunteers, including the Graduation livestream in the spring.",
      duties: [
        "Produces livestreams of Paly sporting, theater and musical events.",
        "- Makes thumbnails for livestreams (we'll teach you).",
        "- Troubleshoots tech issues.",
        "Works with Paly coaches and administrators to plan livestreams.",
        "In the second semester, works with Paly admins to plan the Graduation livestream.",
        "Announces livestreams to the class and finds volunteers.",
        "Makes sure everyone does at least two livestreams per semester.",
        "This role is logistics-heavy and needs strong communication skills."
      ],
      questions: [
        { prompt: "Why do you want to be Livestream Manager, and what makes you a good fit?", maxWords: 150 },
        {
          prompt:
            "Most livestreams start right after school. What does your after-school schedule usually look like, and what regularly gets in the way?",
          maxWords: 100
        },
        {
          prompt:
            "Walk us through planning one game livestream, from the week before to the final buzzer: who you'd talk to, what you'd set up, and what you'd do if something broke mid-stream.",
          maxWords: 150
        }
      ]
    },
    {
      key: "equipment",
      title: "Equipment Manager",
      summary: "Keeps every piece of InFocus gear accounted for, charged and organized, runs equipment sign-out, and helps decide what the class buys next.",
      duties: [
        "Inspects InFocus equipment regularly and takes inventory monthly.",
        "Manages equipment sign-out and approves sign-out requests.",
        "Organizes camera bags so every bag has all of its equipment.",
        "Makes sure batteries are charged.",
        "Maintains the equipment closet, including:",
        "- Keeping cables organized and wrapped on the wall.",
        "- Keeping all equipment organized and on its shelf.",
        "- Compiling lists of purchases for the class.",
        "- Tracking down overdue equipment.",
        "- Keeping the closet and studio free of trash.",
        "Is available at several lunches and after school for 15–30 minutes to check out equipment and clean up the studio.",
        "Is responsible for keeping all equipment accounted for, so none goes missing.",
        "Is willing to learn how all of our equipment and software work in depth, to teach and help others."
      ],
      questions: [
        { prompt: "Why do you want to be Equipment Manager, and what makes you a good fit?", maxWords: 150 },
        { prompt: "What cameras, audio gear or other broadcast equipment have you used? Be specific about what you know well and what you'd need to learn.", maxWords: 150 },
        {
          prompt:
            "A camera bag comes back missing a battery and a lav mic, and sign-out shows it was checked out three days ago. What do you do, step by step? What would you change so it doesn't happen again?",
          maxWords: 150
        }
      ]
    },
    {
      key: "website",
      title: "Website Manager",
      summary: "Keeps the InFocus website and YouTube channel up to date: new packages, the show twice a week, and staff profiles.",
      duties: [
        "Helps manage the InFocus website and YouTube channel.",
        "Organizes and updates content on the website and YouTube: uploading new packages, organizing shows on the channel, and more.",
        "Uploads the show to the website every Tuesday and Thursday at 8:30 AM (we'll teach you how).",
        "Makes updates and changes to the website as needed.",
        "Collects staff profiles and bios through a form and posts them on the website.",
        "Handles SNO badges and award entries."
      ],
      questions: [
        { prompt: "Why do you want to be Website Manager, and what makes you a good fit?", maxWords: 150 },
        { prompt: "What experience do you have with websites, WordPress, YouTube or other publishing tools?", maxWords: 100 },
        {
          prompt:
            "The show goes up every Tuesday and Thursday at 8:30 AM. How would you make sure it's never missed, even when you're sick or have a test first period? What would you change or add on the website or YouTube channel?",
          maxWords: 150
        }
      ]
    }
  ],
  availabilityOptions: [
    "Monday lunch",
    "Tuesday lunch",
    "Wednesday lunch",
    "Thursday lunch",
    "Friday lunch",
    "Monday after school",
    "Tuesday after school",
    "Wednesday after school",
    "Thursday after school",
    "Friday after school",
    "Weekends"
  ],
  roles: [
    "Reporter",
    "Associate Producer",
    "Executive Producer",
    "Social Media Manager",
    "Livestream Manager",
    "Equipment Manager",
    "Website Manager",
    "Show & Technical Director",
    "Livestream Director",
    "Digital Director"
  ],
  skills: [
    "Premiere / editing",
    "Camera",
    "Audio",
    "Graphics / Canva",
    "Livestream / switcher",
    "Social media",
    "Web / WordPress",
    "YouTube",
    "Photography",
    "Organization / logistics",
    "Communication / outreach",
    "Teaching / mentoring"
  ],
  gradeOptions: ["9", "10", "11", "12"],
  yearsOptions: ["1st year", "2nd year", "3rd year", "4th year"],
  hoursOptions: ["0–5", "5–10", "10–15", "15–20", "20+"],
  questions: [
    {
      prompt: "Tell us about a time other people were counting on you to get something done. What happened when it got hard, and what did you do?",
      maxWords: 150,
      softMinWords: 40
    },
    {
      prompt: "What's one thing you learned in InFocus this past semester that you'd bring to a manager role? You can point to anything that happened in class.",
      maxWords: 100,
      softMinWords: 30
    }
  ],
  // Unused by manager rounds (no rough cut); kept so the config shape is the same for both kinds.
  roughCut: {
    instructions: "",
    context: "",
    briefing: "",
    answerKey: "",
    categories: ["Other"],
    minNotes: 0,
    maxNotes: 20,
    noteMaxChars: 300,
    summaryPrompt: "Overall feedback",
    summaryMaxWords: 150,
    airOptions: ["Ready to air"],
    airReasonMaxWords: 40
  },
  video: { prompt: "No video for this application.", maxSeconds: 60 },
  rubric: [
    { key: "fit", label: "Fit", description: "Real experience or clear skills that match the duties of their first-choice position" },
    { key: "plans", label: "Plans", description: "Specific, realistic ideas and steps for the position, not general promises" },
    { key: "reliability", label: "Reliability", description: "Shows they follow through when others depend on them, and is realistic about their time" },
    { key: "effort", label: "Effort", description: "Detailed, thoughtful answers in complete sentences across both positions they applied for" }
  ],
  pickLists: [
    { key: "social", label: "Social Media Manager", count: 2 },
    { key: "livestream", label: "Livestream Manager", count: 2 },
    { key: "equipment", label: "Equipment Manager", count: 2 },
    { key: "website", label: "Website Manager", count: 1 }
  ],
  decisions: [
    { key: "accepted_social", label: "Accepted: Social Media Manager", message: acceptedMessage("a Social Media Manager"), tone: "success" },
    { key: "accepted_livestream", label: "Accepted: Livestream Manager", message: acceptedMessage("a Livestream Manager"), tone: "success" },
    { key: "accepted_equipment", label: "Accepted: Equipment Manager", message: acceptedMessage("an Equipment Manager"), tone: "success" },
    { key: "accepted_website", label: "Accepted: Website Manager", message: acceptedMessage("the Website Manager"), tone: "success" },
    { key: "not_selected", label: "Not selected", message: NOT_SELECTED_MESSAGE, tone: "neutral" }
  ],
  attestation: "I wrote this myself and followed the InFocus AI policy.",
  interviewSlots: []
};

export const MANAGER_INTRO =
  "Read the positions below before you apply. We want to see effort and passion: be detailed and thorough, use complete sentences, and apply for the positions you think you'll do best in.\n\nIf you were a manager last semester, you don't keep the position automatically, so apply again. You can point to anything from last semester in your answers.";
