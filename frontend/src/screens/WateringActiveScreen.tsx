import { MaterialIcons } from "@expo/vector-icons";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { StaticAppBottomBar } from "../components/StaticAppBottomBar";
import type { RootStackParamList } from "../navigation/RootNavigator";
import { colors, fonts, radius, shadow, spacing, type } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "WateringActive">;

export function WateringActiveScreen({ navigation, route }: Props) {
  const [secondsLeft, setSecondsLeft] = useState(522);
  const [volume, setVolume] = useState(124.5);
  const pulse = useRef(new Animated.Value(0)).current;
  const wave = useRef(new Animated.Value(0)).current;
  const fall = useRef(new Animated.Value(0)).current;
  const cultureName = route.params?.cultureName ?? "Tomates";

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((value) => Math.max(0, value - 1));
      setVolume((value) => value + 0.25);
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1050, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1050, useNativeDriver: true }),
      ])
    );
    const waveLoop = Animated.loop(Animated.timing(wave, { toValue: 1, duration: 3600, useNativeDriver: true }));
    const fallLoop = Animated.loop(Animated.timing(fall, { toValue: 1, duration: 1500, useNativeDriver: true }));

    pulseLoop.start();
    waveLoop.start();
    fallLoop.start();

    return () => {
      pulseLoop.stop();
      waveLoop.stop();
      fallLoop.stop();
    };
  }, [fall, pulse, wave]);

  const displayTime = useMemo(() => {
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }, [secondsLeft]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} style={styles.headerButton} hitSlop={10}>
            <MaterialIcons name="arrow-back" size={28} color={colors.onSurface} />
          </Pressable>
          <Text style={styles.headerTitle} numberOfLines={1}>Arrosage en cours</Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.mainCard}>
          <Animated.View
            style={[
              styles.waveLayer,
              {
                transform: [{ translateX: wave.interpolate({ inputRange: [0, 1], outputRange: [0, -120] }) }],
              },
            ]}
          >
            <WaterWave />
            <WaterWave />
          </Animated.View>

          <View style={styles.cardContent}>
            <View style={styles.statusBadge}>
              <Animated.View style={[styles.statusDot, { opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }) }]} />
              <Text style={styles.statusText}>Vanne active - Secteur 04</Text>
            </View>

            <Animated.View style={[styles.dropHalo, { transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.98, 1.02] }) }] }]}>
              <MaterialIcons name="water-drop" size={68} color={colors.primary} />
              <FloatingDrop fall={fall} style={styles.dropRight} delay={0} opacity={0.4} />
              <FloatingDrop fall={fall} style={styles.dropLeft} delay={0.35} opacity={0.3} />
            </Animated.View>

            <View style={styles.timerBlock}>
              <Text style={styles.timerLabel}>Temps Restant</Text>
              <Text style={styles.timerValue}>{displayTime}</Text>
            </View>

            <View style={styles.metricGrid}>
              <MetricBox icon="opacity" label="Volume livré" value={`${Math.floor(volume)} L`} />
              <MetricBox icon="speed" label="Débit actuel" value="15 L/min" />
            </View>
          </View>
        </View>

        <View style={styles.infoCard}>
          <View style={styles.infoIcon}>
            <MaterialIcons name="info" size={25} color={colors.secondary} />
          </View>
          <View style={styles.infoCopy}>
            <Text style={styles.infoTitle}>Culture : {cultureName} (Nord)</Text>
            <Text style={styles.infoText}>
              Le cycle s'arrêtera automatiquement une fois l'objectif de 250L atteint pour maintenir une humidité de sol optimale.
            </Text>
          </View>
        </View>

        <View style={styles.stopWrap}>
          <Pressable onPress={() => navigation.goBack()} style={({ pressed }) => [styles.stopButton, pressed && styles.stopButtonPressed]}>
            <MaterialIcons name="stop-circle" size={25} color={colors.onError} />
            <Text style={styles.stopText}>Arrêter l'arrosage</Text>
          </Pressable>
          <Text style={styles.stopHint}>L'arrêt d'urgence fermera immédiatement toutes les vannes.</Text>
        </View>
      </ScrollView>

      <StaticAppBottomBar navigation={navigation} active="Crops" />
    </SafeAreaView>
  );
}

function WaterWave() {
  return (
    <Svg width={240} height={96} viewBox="0 0 120 28">
      <Path
        d="M0 0c1.5 0 3 .5 4 1a9 9 0 0 1 8 0c1 .5 2.5 1 4 1s3-.5 4-1a9 9 0 0 1 8 0c1 .5 2.5 1 4 1s3-.5 4-1a9 9 0 0 1 8 0c1 .5 2.5 1 4 1s3-.5 4-1a9 9 0 0 1 8 0c1 .5 2.5 1 4 1s3-.5 4-1a9 9 0 0 1 8 0c1 .5 2.5 1 4 1s3-.5 4-1a9 9 0 0 1 8 0c1 .5 2.5 1 4 1v28H0V0z"
        fill={colors.primary}
      />
    </Svg>
  );
}

function FloatingDrop({ fall, style, opacity }: { fall: Animated.Value; style: object; delay: number; opacity: number }) {
  return (
    <Animated.View
      style={[
        styles.floatingDrop,
        style,
        {
          opacity: fall.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, opacity, 0] }),
          transform: [{ translateY: fall.interpolate({ inputRange: [0, 1], outputRange: [-18, 40] }) }],
        },
      ]}
    >
      <MaterialIcons name="water-drop" size={22} color={colors.primary} />
    </Animated.View>
  );
}

function MetricBox({ icon, label, value }: { icon: keyof typeof MaterialIcons.glyphMap; label: string; value: string }) {
  return (
    <View style={styles.metricBox}>
      <MaterialIcons name={icon} size={24} color={colors.primary} />
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  scroll: { width: "100%", maxWidth: 430, alignSelf: "center", paddingHorizontal: spacing.mobile, paddingBottom: 124 },
  header: { height: 64, flexDirection: "row", alignItems: "center", marginBottom: 18 },
  headerButton: { width: 48, height: 48, borderRadius: radius.full, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, ...type.h1Mobile, fontFamily: fonts.heading, color: colors.primary, textAlign: "center" },
  headerSpacer: { width: 48, height: 48 },
  mainCard: {
    minHeight: 462,
    borderRadius: 30,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    overflow: "hidden",
    position: "relative",
    ...shadow.lift,
  },
  waveLayer: { position: "absolute", left: 0, right: 0, bottom: -20, height: 170, opacity: 0.1, flexDirection: "row" },
  cardContent: { padding: spacing.mobile, alignItems: "center" },
  statusBadge: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: radius.full, backgroundColor: `${colors.primary}0F`, borderWidth: 1, borderColor: `${colors.primary}35`, paddingHorizontal: 14, paddingVertical: 9, marginBottom: spacing.stackMd },
  statusDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.secondary },
  statusText: { ...type.labelSm, fontFamily: fonts.body, color: colors.primary, textTransform: "uppercase", letterSpacing: 0.8 },
  dropHalo: { width: 132, height: 132, borderRadius: radius.full, backgroundColor: `${colors.primary}0D`, alignItems: "center", justifyContent: "center", position: "relative", marginBottom: spacing.stackMd },
  floatingDrop: { position: "absolute" },
  dropRight: { top: 6, right: 17 },
  dropLeft: { top: 34, left: 9 },
  timerBlock: { alignItems: "center", marginBottom: spacing.stackMd },
  timerLabel: { ...type.labelSm, fontFamily: fonts.body, color: colors.onSurfaceVariant, textTransform: "uppercase", letterSpacing: 1.2 },
  timerValue: { fontSize: 48, lineHeight: 56, fontWeight: "700", fontFamily: fonts.heading, color: colors.onSurface },
  metricGrid: { width: "100%", flexDirection: "row", gap: spacing.gutter },
  metricBox: { flex: 1, minHeight: 118, alignItems: "center", justifyContent: "center", borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.outlineVariant, padding: 12 },
  metricLabel: { ...type.labelSm, fontFamily: fonts.body, color: colors.onSurfaceVariant, marginTop: 7, textAlign: "center" },
  metricValue: { ...type.h2, fontFamily: fonts.heading, color: colors.primary, marginTop: 4, textAlign: "center" },
  infoCard: { marginTop: spacing.stackLg, flexDirection: "row", alignItems: "flex-start", gap: 14, borderRadius: radius.xl, backgroundColor: colors.surfaceContainerLowest, borderWidth: 1, borderColor: colors.outlineVariant, padding: 18, ...shadow.card },
  infoIcon: { width: 50, height: 50, borderRadius: radius.full, backgroundColor: `${colors.secondaryContainer}33`, alignItems: "center", justifyContent: "center" },
  infoCopy: { flex: 1, minWidth: 0 },
  infoTitle: { ...type.h1Mobile, fontSize: 20, lineHeight: 28, fontFamily: fonts.heading, color: colors.onSurface },
  infoText: { ...type.body, fontFamily: fonts.body, color: colors.onSurfaceVariant, marginTop: 4 },
  stopWrap: { paddingTop: spacing.stackLg },
  stopButton: { minHeight: 58, borderRadius: radius.full, backgroundColor: colors.error, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, ...shadow.lift },
  stopButtonPressed: { transform: [{ scale: 0.98 }], opacity: 0.92 },
  stopText: { ...type.h1Mobile, fontSize: 20, lineHeight: 28, fontFamily: fonts.heading, color: colors.onError },
  stopHint: { ...type.labelSm, fontFamily: fonts.body, color: colors.onSurfaceVariant, textAlign: "center", marginTop: 13 },
});
