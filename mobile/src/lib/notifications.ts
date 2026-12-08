export type NotificationTriggerType =
  | "pr_upgrade"
  | "body_pic"
  | "selfie_private"
  | "selfie_broadcast";

export interface TemplateVars {
  user_name?: string;
  exercise_name?: string;
  pr_value?: string;
}

const TEMPLATES: Record<NotificationTriggerType, { title: string; body: string }[]> = {
  pr_upgrade: [
    {
      title: "New PR Alert! 🚨",
      body: "🚨 Alert: {user_name} just smashed a new PR in {exercise_name} ({pr_value})! Your weights are feeling lonely. 👀",
    },
    {
      title: "Fresh PR Delivered! 🔥",
      body: "Ding dong! Fresh PR delivered by {user_name} ({exercise_name} — {pr_value}). Tap to hype them up before they cool down! 🔥",
    },
  ],
  body_pic: [
    {
      title: "Gains Spotted! 💪",
      body: "Gains spotted in the wild! 💪 {user_name} just dropped a progress update. Go drop a 🔥!",
    },
    {
      title: "Pure Grind Delivered! 🚀",
      body: "No 10-minute delivery for abs, just pure grind. Check out {user_name}'s latest update!",
    },
  ],
  selfie_private: [
    {
      title: "Vault Check-In Saved 🔒",
      body: "Mirror, mirror on the wall, who’s the most consistent of them all? You! 📸 Selfie saved safely to your private vault.",
    },
    {
      title: "Consistency Stacked! 🔒",
      body: "Another day, another check-in logged! Keep stacking those days. 🔒",
    },
  ],
  selfie_broadcast: [
    {
      title: "Fresh Check-In Alert! 📸",
      body: "📸 Fresh check-in alert! {user_name} just shared their latest selfie with the squad. Show some love!",
    },
    {
      title: "Squad Check-In Live! 👏",
      body: "Look who showed up today! {user_name} just posted a live check-in in Community. Tap to react! 👏",
    },
  ],
};

export function renderMotivationalNotification(
  type: NotificationTriggerType,
  vars: TemplateVars
): { title: string; body: string } {
  const pool = TEMPLATES[type];
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  const rep = (txt: string) =>
    txt
      .replaceAll("{user_name}", vars.user_name || "Athlete")
      .replaceAll("{exercise_name}", vars.exercise_name || "Forearm Plank Hold")
      .replaceAll("{pr_value}", vars.pr_value || "new best");
  return { title: rep(chosen.title), body: rep(chosen.body) };
}
