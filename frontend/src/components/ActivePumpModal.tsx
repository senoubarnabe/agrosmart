import { MaterialIcons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, radius, shadow } from "../theme";

interface ActivePumpModalProps {
  visible: boolean;
  pumpStatus: any;
  onCancel: () => void;
  onStopPump: () => void;
}

export function ActivePumpModal({ visible, pumpStatus, onCancel, onStopPump }: ActivePumpModalProps) {
  const [timeValue, setTimeValue] = useState(0);
  const hasDuration = pumpStatus?.duree_minutes && pumpStatus.duree_minutes > 0;

  useEffect(() => {
    if (!visible || !pumpStatus) {
      return;
    }
    
    // 1. Calculate the initial time exactly ONCE when the modal opens.
    let initialElapsed = 0;
    if (pumpStatus.debut_arrosage) {
      const startMs = new Date(pumpStatus.debut_arrosage).getTime();
      if (!isNaN(startMs)) {
        // If start time is in the future (timezone skew), Math.max ensures we don't get negative elapsed time.
        initialElapsed = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
      }
    }

    if (hasDuration) {
      const totalSecs = Math.floor(pumpStatus.duree_minutes * 60);
      setTimeValue(Math.max(0, totalSecs - initialElapsed));
    } else {
      setTimeValue(initialElapsed);
    }

    // 2. Simply tick the counter up or down by 1 every second!
    const interval = setInterval(() => {
      setTimeValue((prev) => {
        if (hasDuration) {
          if (prev <= 1) {
            clearInterval(interval);
            return 0;
          }
          return prev - 1; // Countdown
        } else {
          return prev + 1; // Count up (chronometer)
        }
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [visible, pumpStatus, hasDuration]);

  const mins = Math.floor(timeValue / 60);
  const secs = timeValue % 60;
  const timeString = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <MaterialIcons name="water-drop" size={40} color={colors.primary} />
          </View>
          <Text style={styles.title}>Arrosage en cours</Text>
          <Text style={styles.message}>
            Un arrosage est actuellement actif sur cette parcelle.{"\n\n"}
            {hasDuration ? "Il reste environ " : "Actif depuis "}
            <Text style={styles.timeText}>{timeString}</Text>.
          </Text>
          <View style={styles.buttons}>
            <Pressable onPress={onCancel} style={({ pressed }) => [styles.btnCancel, pressed && styles.pressed]}>
              <Text style={styles.btnCancelText} numberOfLines={2} adjustsFontSizeToFit>Ne pas perturber</Text>
            </Pressable>
            <Pressable onPress={onStopPump} style={({ pressed }) => [styles.btnConfirm, pressed && styles.pressed]}>
              <Text style={styles.btnConfirmText} numberOfLines={2} adjustsFontSizeToFit>Arrêter l'arrosage</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 24,
    width: "100%",
    maxWidth: 400,
    alignItems: "center",
    ...shadow.lift,
  },
  iconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.primaryContainer,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: 22,
    color: colors.onSurface,
    marginBottom: 12,
  },
  message: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.onSurfaceVariant,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 24,
  },
  timeText: {
    fontFamily: fonts.heading,
    color: colors.primary,
    fontSize: 18,
  },
  buttons: {
    flexDirection: "row",
    gap: 12,
    width: "100%",
    justifyContent: "center",
  },
  btnCancel: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: colors.surfaceContainerHighest,
    alignItems: "center",
    justifyContent: "center",
  },
  btnCancelText: {
    fontFamily: fonts.heading,
    fontSize: 14,
    color: colors.onSurface,
    textAlign: "center",
  },
  btnConfirm: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.error,
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  btnConfirmText: {
    fontFamily: fonts.heading,
    fontSize: 14,
    color: colors.error,
    textAlign: "center",
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.96 }],
  },
});
