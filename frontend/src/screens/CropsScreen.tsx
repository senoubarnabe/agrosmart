// @ts-nocheck
import { MaterialIcons } from "@expo/vector-icons";
import { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import { CompositeScreenProps, useFocusEffect } from "@react-navigation/native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Animated, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { AppButton } from "../components/AppButton";
import { AppHeader } from "../components/AppHeader";
import { Screen } from "../components/Screen";
import { images } from "../data/mockData";
import type { MainTabParamList, RootStackParamList } from "../navigation/RootNavigator";
import { AgrosmartService } from "../services/AgrosmartService";
import { colors, fonts, radius, shadow, spacing } from "../theme";

type Props = CompositeScreenProps<BottomTabScreenProps<MainTabParamList, "Crops">, NativeStackScreenProps<RootStackParamList>>;
type CropApi = {
  id: number;
  type_culture: string;
  nom: string;
  emoji?: string;
  stade: string;
  sante: string;
  alerte: boolean;
  semaine_actuelle: number;
  cycle_semaines: number;
  progression: number;
  prochain_arrosage: string;
  humidite_sol: { texte: string; valeur: number | null; niveau: string };
};

// Image mapping per crop type using Unsplash URLs
const CROP_IMAGES: Record<string, string> = {
  tomate: "https://images.unsplash.com/photo-1546470427-e26264be0b0a?w=400&q=80",
  piment: "https://images.unsplash.com/photo-1596647225145-c4530fc6e7c7?w=400&q=80", // Vraie plante de piment sans fond blanc
  oignon: "https://images.unsplash.com/photo-1508747703725-719777637510?w=400&q=80",
  laitue: "https://images.unsplash.com/photo-1622206151226-18ca2c9ab4a1?w=400&q=80",
  mais:   "https://images.unsplash.com/photo-1601593346740-925612772716?w=400&q=80",
  carotte:"https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?w=400&q=80",
};

function imageForCulture(type: string) {
  return CROP_IMAGES[type?.toLowerCase()] || images.tomatoes;
}

// ── Per-card health colors ────────────────────────────────────────────
function healthColor(sante: string, alerte: boolean) {
  if (alerte) return { dot: "#f97316", text: "#c2410c" };
  if (sante?.toLowerCase().includes("excellent")) return { dot: "#16a34a", text: "#15803d" };
  return { dot: "#f59e0b", text: "#b45309" };
}

export function CropsScreen({ navigation }: Props) {
  const [cultures, setCultures] = useState<CropApi[]>([]);
  const [totalActives, setTotalActives] = useState(0);
  const [parcellesDisponibles, setParcellesDisponibles] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const loadCultures = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await AgrosmartService.getCultures();
      setCultures(data?.cultures || []);
      setTotalActives(data?.total_actives || 0);
      setParcellesDisponibles(data?.parcelles_disponibles || 0);
      Animated.timing(fadeAnim, { toValue: 1, duration: 450, useNativeDriver: true }).start();
    } catch {
      setError("Impossible de charger vos cultures.");
      setCultures([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadCultures(); }, [loadCultures]));

  return (
    <Screen>
      <AppHeader />

      {/* Heading */}
      <View style={styles.heading}>
        <View>
          <Text style={styles.title}>Mes Cultures</Text>
          <Text style={styles.subtitle}>Suivi de la santé et croissance</Text>
        </View>
        <Pressable style={styles.filterBtn}>
          <MaterialIcons name="filter-list" size={22} color={colors.primary} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {loading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator color={colors.primary} size="large" />
            <Text style={styles.stateText}>Chargement de vos cultures...</Text>
          </View>
        ) : error ? (
          <Pressable onPress={loadCultures}>
            <View style={styles.stateBox}>
              <MaterialIcons name="wifi-off" size={36} color={colors.error} />
              <Text style={styles.stateText}>{error}</Text>
              <Text style={[styles.stateText, { color: colors.primary }]}>Touchez pour réessayer.</Text>
            </View>
          </Pressable>
        ) : cultures.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <MaterialIcons name="grass" size={36} color={colors.primary} />
            </View>
            <Text style={styles.emptyTitle}>Aucune culture enregistrée</Text>
            <Text style={styles.emptyCopy}>
              Ajoutez la culture plantée dans votre champ pour voir son stade, son humidité et son prochain arrosage.
            </Text>
          </View>
        ) : (
          <Animated.View style={{ opacity: fadeAnim }}>
            {cultures.map((culture) => {
              const hc = healthColor(culture.sante, culture.alerte);
              return (
                <Pressable
                  key={culture.id}
                  onPress={() => navigation.navigate("CultureDetail", { cultureId: culture.id, cultureName: culture.nom })}
                  style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
                >
                  {/* Top section: image + details */}
                  <View style={styles.cardTop}>
                    <Image
                      source={{ uri: imageForCulture(culture.type_culture) }}
                      style={styles.cropImg}
                    />
                    <View style={styles.cardInfo}>
                      <View style={styles.nameBadgeRow}>
                        <Text style={styles.cropName} numberOfLines={1}>
                          {culture.emoji ? `${culture.emoji} ` : ""}{culture.nom}
                        </Text>
                        <View style={[styles.stageBadge, culture.alerte && styles.stageBadgeAlert]}>
                          <Text style={[styles.stageText, culture.alerte && styles.stageTextAlert]}>
                            {culture.stade}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.healthRow}>
                        <View style={[styles.healthDot, { backgroundColor: hc.dot }]} />
                        <Text style={[styles.healthText, { color: hc.text }]}>{culture.sante}</Text>
                      </View>

                      <View style={styles.progressHeader}>
                        <Text style={styles.progressLabel}>
                          Croissance : Semaine {culture.semaine_actuelle}/{culture.cycle_semaines}
                        </Text>
                        <Text style={styles.progressPct}>{culture.progression}%</Text>
                      </View>
                      <View style={styles.progressTrack}>
                        <View style={[styles.progressFill, { width: `${culture.progression}%` }]} />
                      </View>
                    </View>
                  </View>

                  {/* Bottom section: watering + soil humidity */}
                  <View style={styles.cardBottom}>
                    <View style={styles.stat}>
                      <View style={[styles.statIconOrange, culture.alerte && culture.prochain_arrosage === "Immédiat" && styles.statIconUrgent]}>
                        <MaterialIcons 
                          name={culture.alerte && culture.prochain_arrosage === "Immédiat" ? "schedule" : "water-drop"} 
                          size={18} 
                          color={culture.alerte && culture.prochain_arrosage === "Immédiat" ? colors.error : "#ea580c"} 
                        />
                      </View>
                      <View>
                        <Text style={styles.statLabel}>PROCHAIN ARROSAGE</Text>
                        <Text style={[styles.statValue, culture.alerte && culture.prochain_arrosage === "Immédiat" && { color: colors.error }]}>
                          {culture.prochain_arrosage}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.stat}>
                      <View style={styles.statIconGreen}>
                        <MaterialIcons name={culture.alerte && culture.prochain_arrosage === "Immédiat" ? "grass" : "device-thermostat"} size={18} color={colors.primary} />
                      </View>
                      <View>
                        <Text style={styles.statLabel}>HUMIDITÉ SOL</Text>
                        <Text style={styles.statValue}>{culture.humidite_sol?.texte || "En attente"}</Text>
                      </View>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </Animated.View>
        )}

        {/* Add culture CTA */}
        <AppButton
          label="Ajouter une culture"
          icon="add-circle-outline"
          iconPosition="left"
          onPress={() => navigation.navigate("CultureRegistration", { mode: "addParcel" })}
          style={{ marginTop: 8, marginBottom: 8 }}
        />
        <Text style={styles.countText}>
          {totalActives} culture{totalActives > 1 ? "s" : ""} active{totalActives > 1 ? "s" : ""} sur {totalActives + parcellesDisponibles} parcelles disponibles
        </Text>

        {/* Summary cells */}
        <View style={styles.summaryRow}>
          <View style={styles.summaryCell}>
            <MaterialIcons name="grass" size={26} color={colors.secondary} />
            <Text style={styles.summaryLabel}>Surface cultivée</Text>
            <Text style={styles.summaryValue}>1.2 Ha</Text>
          </View>
          <View style={[styles.summaryCell, styles.summaryCellGreen]}>
            <MaterialIcons name="show-chart" size={26} color={colors.primary} />
            <Text style={styles.summaryLabel}>Efficacité eau</Text>
            <Text style={styles.summaryValue}>84%</Text>
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.mobile,
    paddingBottom: 16,
  },
  title: { fontSize: 28, fontFamily: fonts.heading, color: colors.onSurface },
  subtitle: { fontSize: 14, fontFamily: fonts.body, color: colors.onSurfaceVariant, marginTop: 2 },
  filterBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceContainerHigh,
    alignItems: "center",
    justifyContent: "center",
  },

  scroll: { paddingHorizontal: spacing.mobile, paddingBottom: 40 },

  stateBox: { alignItems: "center", justifyContent: "center", gap: 12, paddingVertical: 60 },
  stateText: { fontSize: 14, fontFamily: fonts.body, color: colors.onSurfaceVariant, textAlign: "center" },

  emptyCard: {
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.outline,
    padding: 28,
    alignItems: "center",
    marginBottom: 16,
    ...shadow.card,
  },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: "#dcfce7", alignItems: "center", justifyContent: "center", marginBottom: 16 },
  emptyTitle: { fontSize: 20, fontFamily: fonts.heading, color: colors.onSurface, textAlign: "center" },
  emptyCopy: { fontSize: 14, fontFamily: fonts.body, color: colors.onSurfaceVariant, textAlign: "center", marginTop: 8, lineHeight: 22 },

  // Crop card
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.outline,
    marginBottom: 16,
    overflow: "hidden",
    ...shadow.card,
  },
  cardPressed: { opacity: 0.94, transform: [{ scale: 0.99 }] },

  cardTop: { flexDirection: "row", padding: 14, gap: 14 },
  cropImg: { 
    width: 100, 
    height: 100, 
    borderRadius: radius.md, 
    backgroundColor: "#e8f0e1", // Vert sauge/pistache doux
    borderWidth: 1,
    borderColor: "rgba(22, 101, 52, 0.08)", // Bordure très légère, teintée en vert
  },

  cardInfo: { flex: 1, minWidth: 0, justifyContent: "space-between" },
  nameBadgeRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 },
  cropName: { fontSize: 22, fontFamily: fonts.heading, color: colors.onSurface, flex: 1 },
  stageBadge: { backgroundColor: "#fce7f3", borderRadius: radius.md, paddingHorizontal: 10, paddingVertical: 4, flexShrink: 0 },
  stageBadgeAlert: { backgroundColor: "#fff7ed" },
  stageText: { fontSize: 12, fontFamily: fonts.bodyMedium, color: "#9d174d" },
  stageTextAlert: { color: "#c2410c" },

  healthRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  healthDot: { width: 8, height: 8, borderRadius: 4 },
  healthText: { fontSize: 13, fontFamily: fonts.bodyMedium },

  progressHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 10 },
  progressLabel: { fontSize: 12, fontFamily: fonts.body, color: colors.onSurfaceVariant, flex: 1 },
  progressPct: { fontSize: 13, fontFamily: fonts.heading, color: colors.onSurface },
  progressTrack: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceContainer, overflow: "hidden", marginTop: 6 },
  progressFill: { height: "100%", borderRadius: 4, backgroundColor: "#4ade80" },

  cardBottom: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "rgba(0,0,0,0.06)",
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
  },
  stat: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  statIconOrange: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#fff7ed", alignItems: "center", justifyContent: "center" },
  statIconGreen: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#f0fdf4", alignItems: "center", justifyContent: "center" },
  statIconUrgent: { backgroundColor: "#fef2f2" },
  statLabel: { fontSize: 10, fontFamily: fonts.heading, color: colors.onSurfaceVariant, letterSpacing: 0.5 },
  statValue: { fontSize: 14, fontFamily: fonts.heading, color: colors.onSurface, marginTop: 2 },
  statDivider: { width: 1, height: 36, backgroundColor: colors.outline },

  countText: { fontSize: 14, fontFamily: fonts.body, color: colors.onSurfaceVariant, textAlign: "center", marginBottom: 20, marginTop: 8 },

  summaryRow: { flexDirection: "row", gap: 12, marginBottom: 8 },
  summaryCell: {
    flex: 1,
    backgroundColor: "#fff7ed",
    borderRadius: radius.card,
    padding: 16,
    alignItems: "center",
    gap: 6,
  },
  summaryCellGreen: { backgroundColor: colors.surfaceContainerHigh },
  summaryLabel: { fontSize: 12, fontFamily: fonts.body, color: colors.onSurfaceVariant, textAlign: "center" },
  summaryValue: { fontSize: 22, fontFamily: fonts.heading, color: colors.onSurface },
});
