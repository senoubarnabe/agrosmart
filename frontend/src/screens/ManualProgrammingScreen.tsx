import { MaterialIcons } from "@expo/vector-icons";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useMemo, useState } from "react";
import { GestureResponderEvent, PanResponder, Pressable, StyleSheet, Text, View } from "react-native";
import { AppButton } from "../components/AppButton";
import { AppHeader } from "../components/AppHeader";
import { Screen } from "../components/Screen";
import { colors, fonts, radius, shadow, spacing, type } from "../theme";
import type { RootStackParamList } from "../navigation/RootNavigator";

type Props = NativeStackScreenProps<RootStackParamList, "ManualProgramming">;

const parcels = ["Parcelle Nord", "Parcelle Est"];
const durations = ["15", "30", "45", "1 HEURE"];
const startModes = ["Maintenant", "Plus tard"];

export function ManualProgrammingScreen({ navigation }: Props) {
  const [parcel, setParcel] = useState("Parcelle Nord");
  const [duration, setDuration] = useState("30");
  const [startMode, setStartMode] = useState("Maintenant");
  const [volumePercent, setVolumePercent] = useState(0.68);
  const [sliderWidth, setSliderWidth] = useState(1);

  const volumeLitres = useMemo(() => Math.round(180 + volumePercent * 620), [volumePercent]);

  const updateVolume = (x: number) => {
    setVolumePercent(Math.max(0, Math.min(1, x / sliderWidth)));
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          updateVolume(evt.nativeEvent.locationX);
        },
        onPanResponderMove: (evt) => {
          updateVolume(evt.nativeEvent.locationX);
        },
      }),
    [sliderWidth]
  );

  return (
    <Screen>
      <AppHeader title="Programmer" back onBack={() => navigation.goBack()} />
      <Text style={styles.title}>Programmer l'arrosage</Text>

      <Text style={styles.section}>Choisir la parcelle</Text>
      <View style={styles.parcels}>
        {parcels.map((item) => (
          <ChoicePill key={item} label={item} active={parcel === item} onPress={() => setParcel(item)} />
        ))}
      </View>

      <Text style={styles.section}>Durée</Text>
      <View style={styles.grid}>
        {durations.map((item) => (
          <Pressable key={item} onPress={() => setDuration(item)} style={({ pressed }) => [styles.duration, duration === item && styles.durationActive, pressed && styles.pressed]}>
            <Text style={[styles.durationText, duration === item && styles.durationTextActive]}>{item}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.volumeCard}>
        <View style={styles.volumeRow}>
          <MaterialIcons name="water-drop" size={34} color={colors.water} />
          <View style={{ flex: 1 }}>
            <Text style={styles.volumeLabel}>Volume estimé</Text>
            <Text style={styles.volume}>{volumeLitres} Litres</Text>
          </View>
        </View>
        <View
          onLayout={(event) => setSliderWidth(event.nativeEvent.layout.width)}
          {...panResponder.panHandlers}
          style={styles.slider}
        >
          <View style={styles.sliderTrack} />
          <View style={[styles.sliderFill, { width: `${volumePercent * 100}%` }]} />
          <View style={[styles.knob, { left: `${Math.max(0, Math.min(100 - (24/sliderWidth)*100, volumePercent * 100))}%` }]} />
        </View>
        <View style={styles.sliderLabels}>
          <Text style={styles.sliderLabel}>180 L</Text>
          <Text style={styles.sliderLabel}>800 L</Text>
        </View>
      </View>

      <Text style={styles.section}>Démarrage</Text>
      <View style={styles.parcels}>
        {startModes.map((item) => (
          <ChoicePill key={item} label={item} active={startMode === item} onPress={() => setStartMode(item)} />
        ))}
      </View>

      <AppButton label="Démarrer l'arrosage" icon="play-arrow" onPress={() => navigation.navigate("IrrigationStarted")} style={{ marginTop: spacing.stackLg }} />
    </Screen>
  );
}

function ChoicePill({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.choice, active && styles.choiceActive, pressed && styles.pressed]}>
      <Text style={[styles.choiceText, active && styles.choiceTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { ...type.h1Mobile, fontFamily: fonts.heading, color: colors.onSurface, marginBottom: spacing.stackMd },
  section: { ...type.label, fontFamily: fonts.body, color: colors.onSurfaceVariant, marginBottom: 10, marginTop: 8 },
  parcels: { flexDirection: "row", gap: 10, marginBottom: 18 },
  choice: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceContainerHigh,
    borderRadius: radius.full,
    paddingHorizontal: 10,
  },
  choiceActive: { backgroundColor: colors.primary },
  choiceText: { ...type.label, fontFamily: fonts.body, color: colors.onSurfaceVariant, textAlign: "center" },
  choiceTextActive: { color: colors.onPrimary },
  pressed: { transform: [{ scale: 0.98 }], opacity: 0.9 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  duration: {
    width: "48%",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceContainerLowest,
    borderRadius: radius.card,
    paddingVertical: 24,
    overflow: "hidden",
    ...shadow.card,
  },
  durationActive: { backgroundColor: colors.secondary },
  durationText: { ...type.label, fontFamily: fonts.body, color: colors.onSurface, textAlign: "center", fontSize: 20 },
  durationTextActive: { color: colors.onSurface, fontFamily: fonts.heading },
  volumeCard: { borderRadius: radius.card, backgroundColor: colors.surfaceContainerLowest, padding: 18, marginVertical: 18, ...shadow.card },
  volumeRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 20 },
  volumeLabel: { ...type.labelSm, fontFamily: fonts.body, color: colors.onSurfaceVariant, textTransform: "uppercase" },
  volume: { ...type.h1Mobile, fontFamily: fonts.heading, color: colors.onSurface },
  slider: { height: 44, justifyContent: "center", overflow: "visible" },
  sliderTrack: { height: 12, borderRadius: 6, backgroundColor: colors.surfaceContainerHigh, position: "absolute", left: 0, right: 0 },
  sliderFill: { height: 12, borderRadius: 6, backgroundColor: colors.secondaryContainer, position: "absolute", left: 0 },
  knob: { position: "absolute", width: 24, height: 24, borderRadius: 12, backgroundColor: colors.onSecondaryContainer, borderWidth: 4, borderColor: colors.surfaceContainerLowest, elevation: 2, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 3 },
  sliderLabels: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
  sliderLabel: { ...type.labelSm, fontFamily: fonts.body, color: colors.outline },
});
