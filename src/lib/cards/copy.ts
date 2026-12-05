export const BASE_URL = "https://luma.com/spacexai-b7hw";

export const COPY = {
  hero: "I will be here",
  meetup: "Meetup Douala X",
  dateLine: "Saturday, December 19, 2026 · 9:30 AM to 4:00 PM",
  venue: "Polytech Douala Amphitheater",
  access: "Free · Registration required",
  footer: "SpaceXSI for Cameroon · Part of The SpaceXSI Community",
  scan: "Scan to register",
  attendeeResume:
    "I will be at the Grok Bot Meetup Douala on December 19. Join me there.",
  volunteerResume:
    "I will be on site to welcome you, guide you and help make this Grok Bot Meetup a great day for everyone.",
} as const;

export type Badge = "ATTENDEE" | "VOLUNTEER";

export function resumeFor(badge: Badge) {
  return badge === "VOLUNTEER" ? COPY.volunteerResume : COPY.attendeeResume;
}

export function chipFor(badge: Badge) {
  return badge === "VOLUNTEER" ? "Volunteer" : "Attendee";
}
