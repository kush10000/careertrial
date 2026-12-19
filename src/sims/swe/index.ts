import type { CareerModule, Scenario } from "../../contracts";
import Component from "./SweSim";
import first from "./scenarios/first";
import feature from "./scenarios/feature";
import incident from "./scenarios/incident";
import deploy from "./scenarios/deploy";
import week from "./scenarios/week";
import { inHindi } from "./i18n";
const tasks: Record<string, string[]> = {
  standup: [
    "",
    "Morning standup",
    "Share the plan before work begins.",
    "Read today’s goal.",
    "Look at the first task.",
    "Start when ready.",
  ],
  spot_bug: [
    "code-reading attention-to-detail",
    "Find the wrong total",
    "Code is a list of instructions. A bug is a mistake in them. Tap the line that makes a discount increase the bill.",
    "Follow the running total.",
    "Delivery adds money. A coupon saves money.",
    "Check the sign beside discount.",
  ],
  pm_message: [
    "requirements",
    "Ask about delivery time",
    "A product manager explains what customers need. Ask for four details that make the feature testable.",
    "Ask for a starting time.",
    "How do extra items change it?",
    "Ask about an empty cart and the output format.",
  ],
  code_task: [
    "coding testing",
    "Build the estimate",
    "Tests compare your function’s answer with examples. Change the return line and run them.",
    "Return a number of minutes.",
    "Handle zero items separately.",
    "Start with 25 and add 5 per item.",
  ],
  alert: [
    "",
    "Investigate checkout",
    "A production incident affects real customers. Compare the spike with error logs and recent releases.",
    "Open Metrics.",
    "Filter for ERROR.",
    "Compare the first timeout with deploy times.",
  ],
  incident_decision: [
    "debugging systems-thinking",
    "Restore orders",
    "Choose the change responsible. A rollback undoes it. A hotfix edits it in place.",
    "Find the first failure.",
    "What changed just before 14:09?",
    "Look for a wait time of zero.",
  ],
  team_update: [
    "communication",
    "Update the team",
    "Write three lines covering impact, action and next steps.",
    "Name the failing service.",
    "Describe your fix.",
    "Say which metric you will monitor.",
  ],
  code_review: [
    "code-review judgement",
    "Review the change",
    "A pull request invites feedback before shipping. Address the bug and decide whether the style suggestion matters.",
    "Read both comments.",
    "Which affects a customer?",
    "Empty carts matter. Naming is optional.",
  ],
  ci_fix: [
    "ci-cd testing",
    "Repair the build",
    "Continuous integration (CI) runs tests on each change. Fix the empty cart failure.",
    "Try zero items.",
    "Zero should return zero.",
    "Use an if statement before the formula.",
  ],
  canary_deploy: [
    "ci-cd judgement",
    "Release gradually",
    "A canary sends a change to a small group first. Check errors before expanding.",
    "Start at 10%.",
    "Watch at least one new sample.",
    "Compare errors with the 5% line.",
  ],
  wrap_up: [
    "",
    "End of day",
    "Review your work before signing off.",
    "Recall the task.",
    "Review the result.",
    "Finish the session.",
  ],
};
const links = [
  [
    "code-reading coding attention-to-detail",
    "Programming Fundamentals",
    "B.Tech CSE, Year 1",
    "Trace arithmetic through a function.",
  ],
  [
    "debugging",
    "Data Structures and Operating Systems",
    "B.Tech CSE, Years 2–3",
    "Trace failures through ordered logs.",
  ],
  [
    "testing ci-cd code-review judgement",
    "Software Engineering",
    "B.Tech CSE, Year 3",
    "Use tests to decide when to ship.",
  ],
  [
    "systems-thinking",
    "Computer Networks and Distributed Systems",
    "B.Tech CSE, Years 3–4",
    "Study how timeouts affect checkout.",
  ],
  [
    "requirements communication",
    "Software Engineering and Professional Communication",
    "B.Tech, Years 1–3",
    "Turn questions into requirements.",
  ],
];
const scenarios: Scenario[] = [first, feature, incident, deploy, week].map(
  ([title, level, ...days], i) => {
    const sessions = days.map((day, d) => {
      let minute = 0;
      return {
        id: "s" + d,
        label:
          i === 4
            ? ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"][d]
            : "Your day",
        events: day.split(" ").map((type) => {
          const interrupted = type === "code_task" && day.includes("alert");
          const [tags, name, brief, ...mentorHints] = interrupted
            ? [
                "",
                "Recheck the estimate",
                "Run the tests on Tuesday’s change before the lunch rush ends.",
                "Read the function.",
                "Look at the expected times.",
                "Run the test suite to check the outputs.",
              ]
            : tasks[type];
          minute = interrupted
            ? 282
            : type === "alert"
              ? 284
              : type === "wrap_up"
                ? 450
                : type === "standup"
                  ? 0
                  : minute + 5;
          return {
            id: type,
            type,
            // Minutes from 9:00, the day start the platform and other modules use (standup is at 9:30).
            atMinute: minute + 30,
            skills: tags.split(" ").filter(Boolean),
            mentorHints,
            payload: { name, brief },
          };
        }),
      };
    });
    return {
      id: [
        "swe-l1-first-day",
        "swe-l2-feature-day",
        "swe-l3-prod-incident-day",
        "swe-l4-deployment-day",
        "swe-week",
      ][i],
      careerId: "swe",
      level,
      title,
      duration: i === 4 ? "week" : "day",
      locale: "en",
      intro: {
        role: "Junior engineer",
        company: "ChaiCart",
        // The shell shows this card before every session, so a week needs a brief that fits all five days.
        brief:
          i === 4
            ? "Five days, one feature: clarify it, build it, handle an incident, get it reviewed and release it."
            : String(sessions[0].events[1].payload.brief),
      },
      sessions,
      whyCollege: links.flatMap(([tags, subject, where, note]) =>
        tags
          .split(" ")
          .filter((skill) =>
            sessions.some((s) =>
              s.events.some((e) => e.skills.includes(skill)),
            ),
          )
          .map((skill) => ({ skill, subject, where, note })),
      ),
    };
  },
);
export default {
  careerId: "swe",
  displayName: "Software Engineer",
  tagline: "Ship features, fix production, deploy",
  scenarios: [...scenarios, ...scenarios.map(inHindi)],
  Component,
} satisfies CareerModule;
