import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

export type MobileAdPlacement =
  | "post_workout"
  | "community_feed"
  | "nutrition_banner"
  | "rest_day";

interface MobileAdSlotProps {
  placement: MobileAdPlacement;
  isPro: boolean;
  onUpgradePro: () => void;
}

const AD_COPY: Record<
  MobileAdPlacement,
  { badge: string; title: string; subtitle: string }
> = {
  post_workout: {
    badge: "Sponsored • Post-Workout",
    title: "Electrolyte Hydration & Clean Whey Fuel",
    subtitle: "Zero added sugar post-session blends. Never shown mid-set.",
  },
  community_feed: {
    badge: "Sponsored",
    title: "Adjustable Cast-Iron Dumbbell Pair (5–24 kg)",
    subtitle: "Space-saving home strength upgrade for Full-Body tracks.",
  },
  nutrition_banner: {
    badge: "Sponsored",
    title: "High-Protein Pantry Essentials — Lab-Tested Nutrition",
    subtitle: "Banner unmounts automatically on CorePulse Pro (₹99/mo).",
  },
  rest_day: {
    badge: "Sponsored • Recovery Corner",
    title: "Cork Mobility Mat & Deep-Tissue Foam Roller",
    subtitle: "Active recovery partner unit for Day 3 & Day 7 rest days.",
  },
};

export function AdSlot({ placement, isPro, onUpgradePro }: MobileAdSlotProps) {
  if (isPro) return null;

  const copy = AD_COPY[placement];
  const admobUnit = process.env.EXPO_PUBLIC_ADMOB_BANNER_ID;

  if (placement === "nutrition_banner") {
    return (
      <View style={styles.bannerWrap}>
        <View style={{ flex: 1, marginRight: 8 }}>
          <Text style={styles.badgeText} numberOfLines={1}>
            {copy.badge} • {copy.title}
          </Text>
          <Text style={styles.subText} numberOfLines={1}>
            {admobUnit ? `AdMob (${admobUnit})` : copy.subtitle}
          </Text>
        </View>
        <TouchableOpacity onPress={onUpgradePro} style={styles.proChip}>
          <Text style={styles.proChipText}>Ad-Free ₹99</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.cardWrap}>
      <View style={styles.topRow}>
        <View style={styles.badgePill}>
          <Text style={styles.badgePillText}>{copy.badge}</Text>
        </View>
        <TouchableOpacity onPress={onUpgradePro}>
          <Text style={styles.linkText}>Go Ad-Free • ₹99/mo</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.title}>{copy.title}</Text>
      <Text style={styles.subText}>{copy.subtitle}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cardWrap: {
    backgroundColor: "#121214",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#27272a",
    padding: 14,
    gap: 6,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  badgePill: {
    backgroundColor: "#27272a",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgePillText: { color: "#d4d4d8", fontSize: 10, fontWeight: "700" },
  linkText: { color: "#E10600", fontSize: 11, fontWeight: "800" },
  title: { color: "#ffffff", fontSize: 14, fontWeight: "800", marginTop: 2 },
  subText: { color: "#a1a1aa", fontSize: 11, lineHeight: 16 },
  badgeText: { color: "#ffffff", fontSize: 11, fontWeight: "700" },
  bannerWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#121214",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#27272a",
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginHorizontal: 12,
    marginBottom: 8,
  },
  proChip: {
    backgroundColor: "rgba(225,6,0,0.18)",
    borderColor: "rgba(225,6,0,0.6)",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  proChipText: { color: "#fecaca", fontSize: 10, fontWeight: "800" },
});
