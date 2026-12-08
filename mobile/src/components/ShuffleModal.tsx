import React, { useState } from "react";
import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

interface ShuffleModalProps {
  visible: boolean;
  initialEquipment: string[];
  initialLevel: 1 | 2 | 3;
  onClose: () => void;
  onGenerate: (equipment: string[], level: 1 | 2 | 3) => void;
}

const EQUIPMENT_OPTIONS = [
  { key: "bodyweight", label: "Bodyweight", icon: "human" as const, locked: true },
  { key: "tennis_ball", label: "Tennis Ball", icon: "tennis-ball" as const, locked: false },
  { key: "chinup_bar", label: "Chinup Bar", icon: "dumbbell" as const, locked: false },
  { key: "dumbbell", label: "Dumbbell", icon: "dumbbell" as const, locked: false },
  { key: "resistance_band", label: "Resistance\nBand", icon: "vector-line" as const, locked: false },
  { key: "physioball", label: "Physioball", icon: "soccer" as const, locked: false },
];

const LEVEL_INFO: Record<1 | 2 | 3, { title: string; subtitle: string }> = {
  1: { title: "Basic Level", subtitle: "I train a few times per month" },
  2: { title: "Intermediate Level", subtitle: "I train consistently 2–4 times per week" },
  3: { title: "Advanced Level", subtitle: "Strong core control & regular training" },
};

export function ShuffleModal({
  visible,
  initialEquipment,
  initialLevel,
  onClose,
  onGenerate,
}: ShuffleModalProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [selectedEq, setSelectedEq] = useState<string[]>(
    initialEquipment.includes("bodyweight") ? initialEquipment : ["bodyweight", ...initialEquipment]
  );
  const [level, setLevel] = useState<1 | 2 | 3>(initialLevel);

  function toggleEq(key: string, locked: boolean) {
    if (locked) return;
    setSelectedEq((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close">
            <MaterialCommunityIcons name="close" size={22} color="#71717a" />
          </TouchableOpacity>

          {step === 1 ? (
            <View>
              <Text style={styles.title}>Select Your Equipment</Text>
              <Text style={styles.subtitle}>Bodyweight is always selected</Text>

              <View style={styles.grid}>
                {EQUIPMENT_OPTIONS.map((opt) => {
                  const active = selectedEq.includes(opt.key);
                  return (
                    <TouchableOpacity
                      key={opt.key}
                      onPress={() => toggleEq(opt.key, opt.locked)}
                      style={[styles.eqTile, active ? styles.eqTileActive : styles.eqTileIdle]}
                    >
                      <MaterialCommunityIcons
                        name={opt.icon}
                        size={28}
                        color={active ? "#ffffff" : "#a1a1aa"}
                      />
                      <Text style={styles.eqLabel}>{opt.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.footerRow}>
                <View style={styles.dots}>
                  <View style={[styles.dot, styles.dotActive]} />
                  <View style={styles.dot} />
                </View>
                <TouchableOpacity onPress={() => setStep(2)} style={styles.redBtn}>
                  <Text style={styles.redBtnText}>Next</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={{ alignItems: "center" }}>
              <Text style={styles.title}>Choose your fitness level:</Text>

              <View style={styles.levelRow}>
                <TouchableOpacity
                  onPress={() => setLevel((l) => (l > 1 ? ((l - 1) as 1 | 2 | 3) : 1))}
                  style={styles.circleRedBtn}
                  accessibilityLabel="Decrease level"
                >
                  <MaterialCommunityIcons name="minus" size={20} color="#ffffff" />
                </TouchableOpacity>

                <View style={styles.levelBadge}>
                  <MaterialCommunityIcons name="dumbbell" size={34} color="#ffffff" />
                  <Text style={styles.levelBadgeText}>Level {level}</Text>
                </View>

                <TouchableOpacity
                  onPress={() => setLevel((l) => (l < 3 ? ((l + 1) as 1 | 2 | 3) : 3))}
                  style={styles.circleRedBtn}
                  accessibilityLabel="Increase level"
                >
                  <MaterialCommunityIcons name="plus" size={20} color="#ffffff" />
                </TouchableOpacity>
              </View>

              <Text style={styles.levelTitle}>{LEVEL_INFO[level].title}</Text>
              <Text style={styles.levelSub}>{LEVEL_INFO[level].subtitle}</Text>

              <View style={[styles.footerRow, { width: "100%" }]}>
                <TouchableOpacity onPress={() => setStep(1)}>
                  <Text style={styles.backLink}>Back</Text>
                </TouchableOpacity>
                <View style={styles.dots}>
                  <View style={styles.dot} />
                  <View style={[styles.dot, styles.dotActive]} />
                </View>
                <TouchableOpacity
                  onPress={() => onGenerate(selectedEq, level)}
                  style={styles.redBtn}
                >
                  <Text style={styles.redBtnText}>Shuffle</Text>
                </TouchableOpacity>
              </View>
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
    backgroundColor: "rgba(0,0,0,0.8)",
    justifyContent: "center",
    padding: 20,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 20,
    position: "relative",
  },
  closeBtn: {
    position: "absolute",
    right: 12,
    top: 12,
    padding: 6,
    zIndex: 10,
  },
  title: {
    fontSize: 19,
    fontWeight: "800",
    color: "#111827",
    textAlign: "center",
    marginTop: 6,
  },
  subtitle: {
    fontSize: 12,
    color: "#4b5563",
    textAlign: "center",
    marginTop: 4,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: 18,
    gap: 10,
  },
  eqTile: {
    width: "30%",
    backgroundColor: "#09090b",
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: "center",
    borderWidth: 2,
  },
  eqTileActive: {
    borderColor: "#E10600",
  },
  eqTileIdle: {
    borderColor: "#e4e4e7",
    opacity: 0.72,
  },
  eqLabel: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 6,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 22,
  },
  dots: {
    flexDirection: "row",
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#d4d4d8",
  },
  dotActive: {
    backgroundColor: "#E10600",
  },
  redBtn: {
    backgroundColor: "#E10600",
    borderRadius: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  redBtnText: {
    color: "#ffffff",
    fontWeight: "800",
    fontSize: 14,
  },
  levelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
    marginTop: 22,
  },
  circleRedBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#E10600",
    alignItems: "center",
    justifyContent: "center",
  },
  levelBadge: {
    width: 96,
    height: 96,
    borderRadius: 14,
    backgroundColor: "#09090b",
    alignItems: "center",
    justifyContent: "center",
  },
  levelBadgeText: {
    color: "#ffffff",
    fontWeight: "800",
    fontSize: 14,
    marginTop: 4,
  },
  levelTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
    marginTop: 14,
  },
  levelSub: {
    fontSize: 13,
    color: "#4b5563",
    marginTop: 4,
    textAlign: "center",
  },
  backLink: {
    fontSize: 13,
    fontWeight: "700",
    color: "#52525b",
    textDecorationLine: "underline",
  },
});
