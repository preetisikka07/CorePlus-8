import React, { useEffect, useState } from "react";
import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

export type MobilePaywallTrigger = "week5_gate" | "dm_limit" | "cycle2_gate" | "early_upgrade";

interface MobilePaywallModalProps {
  visible: boolean;
  trigger: MobilePaywallTrigger;
  lockedWeekNumber?: number;
  onClose: () => void;
  onUnlockPro: () => void;
  onClaimRewardedAd?: (rewardType: "extra_chat" | "week5_preview") => void;
}

export function PaywallModal({
  visible,
  trigger,
  lockedWeekNumber,
  onClose,
  onUnlockPro,
  onClaimRewardedAd,
}: MobilePaywallModalProps) {
  const [watchingAd, setWatchingAd] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(5);

  const rewardType: "extra_chat" | "week5_preview" | null =
    trigger === "dm_limit" ? "extra_chat" : trigger === "week5_gate" ? "week5_preview" : null;

  useEffect(() => {
    if (!watchingAd) return;
    if (secondsLeft <= 0) {
      setWatchingAd(false);
      if (rewardType && onClaimRewardedAd) {
        onClaimRewardedAd(rewardType);
      }
      onClose();
      return;
    }
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [watchingAd, secondsLeft, rewardType, onClaimRewardedAd, onClose]);

  const headline =
    trigger === "week5_gate"
      ? `Unlock Week ${lockedWeekNumber ?? 5}–8 Peak Strength & Go Ad-Free`
      : trigger === "cycle2_gate"
        ? "Unlock Cycle 2 (Weeks 9–16) & Go Ad-Free"
        : trigger === "dm_limit"
          ? "Unlock Unlimited 1-on-1 DMs & Go Ad-Free"
          : "Go 100% Ad-Free + Unlock Every Week";

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <MaterialCommunityIcons name="crown" size={20} color="#E10600" />
              <Text style={styles.kicker}>COREPULSE PRO • ₹99/MONTH</Text>
            </View>
            <TouchableOpacity onPress={onClose}>
              <MaterialCommunityIcons name="close" size={22} color="#a1a1aa" />
            </TouchableOpacity>
          </View>

          <Text style={styles.headline}>{headline}</Text>
          <Text style={styles.sub}>
            Weeks 1–4 across all 4 tracks, Community feed, Squads & up to 10 unique 1-on-1 DMs stay
            free forever.
          </Text>

          <View style={styles.bullets}>
            <Text style={styles.bullet}>✓ Full Weeks 5–8 + Cycle 2 (Weeks 9–16)</Text>
            <Text style={styles.bullet}>✓ Zero ads across feeds, banners & rest days</Text>
            <Text style={styles.bullet}>✓ Unlimited 1-on-1 DMs (removes 10-chat cap)</Text>
          </View>

          {watchingAd ? (
            <View style={styles.adBox}>
              <Text style={styles.adTitle}>Sponsored Rewarded Preview</Text>
              <Text style={styles.adTimer}>Unlocking in {secondsLeft}s...</Text>
              <Text style={styles.adNote}>Never interrupts workouts or voice coaching.</Text>
            </View>
          ) : (
            <View style={{ gap: 10, marginTop: 14 }}>
              <TouchableOpacity
                onPress={() => {
                  onUnlockPro();
                  onClose();
                }}
                style={styles.ctaPrimary}
              >
                <Text style={styles.ctaPrimaryText}>Unlock Everything Ad-Free — ₹99/mo</Text>
              </TouchableOpacity>

              {rewardType && (
                <TouchableOpacity
                  onPress={() => {
                    setSecondsLeft(5);
                    setWatchingAd(true);
                  }}
                  style={styles.ctaSecondary}
                >
                  <Text style={styles.ctaSecondaryText}>
                    {rewardType === "extra_chat"
                      ? "Watch a short ad to unlock 1 extra DM chat"
                      : "Watch a short ad to preview Week 5 Day 1 (24h)"}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.85)",
    justifyContent: "center",
    padding: 16,
  },
  card: {
    backgroundColor: "#0d0d10",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#27272a",
    padding: 18,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  kicker: { color: "#fcd34d", fontSize: 11, fontWeight: "800" },
  headline: { color: "#ffffff", fontSize: 18, fontWeight: "900", marginTop: 10 },
  sub: { color: "#a1a1aa", fontSize: 12, marginTop: 6, lineHeight: 17 },
  bullets: {
    backgroundColor: "#141418",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#27272a",
    padding: 12,
    gap: 6,
    marginTop: 14,
  },
  bullet: { color: "#e4e4e7", fontSize: 12, fontWeight: "600" },
  ctaPrimary: {
    backgroundColor: "#E10600",
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
  },
  ctaPrimaryText: { color: "#ffffff", fontSize: 13, fontWeight: "900" },
  ctaSecondary: {
    backgroundColor: "#18181b",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#3f3f46",
    paddingVertical: 11,
    alignItems: "center",
  },
  ctaSecondaryText: { color: "#d4d4d8", fontSize: 12, fontWeight: "700" },
  adBox: {
    backgroundColor: "rgba(120,53,15,0.28)",
    borderColor: "#b45309",
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginTop: 14,
    alignItems: "center",
    gap: 4,
  },
  adTitle: { color: "#fcd34d", fontSize: 11, fontWeight: "800" },
  adTimer: { color: "#ffffff", fontSize: 16, fontWeight: "900" },
  adNote: { color: "#a1a1aa", fontSize: 11 },
});
