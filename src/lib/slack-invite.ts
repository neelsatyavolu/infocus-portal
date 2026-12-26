import { z } from "zod";

/** The class Slack invite link: https on slack.com only, since everyone signed in is sent to it. */
export const slackInviteUrlSchema = z
  .string()
  .trim()
  .max(500)
  .url()
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && url.hostname.endsWith(".slack.com") && !url.username && !url.port;
    } catch {
      return false;
    }
  });
