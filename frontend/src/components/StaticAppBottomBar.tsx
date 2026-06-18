import { MaterialIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, radius } from "../theme";

type TabName = "Dashboard" | "Crops" | "Weather" | "Alerts" | "Settings";

type Props = {
  navigation: any;
  active?: TabName;
};

const tabs: Array<{ name: TabName; label: string; icon: keyof typeof MaterialIcons.glyphMap }> = [
  { name: "Dashboard", label: "Accueil", icon: "home" },
  { name: "Crops", label: "Cultures", icon: "eco" },
  { name: "Weather", label: "Météo", icon: "cloud-queue" },
  { name: "Alerts", label: "Alertes", icon: "notifications-none" },
  { name: "Settings", label: "Paramètres", icon: "settings" },
];

export function StaticAppBottomBar({ navigation, active = "Crops" }: Props) {
  return (
    <View style={styles.wrap}>
      {tabs.map((tab) => {
        const focused = tab.name === active;
        return (
          <Pressable
            key={tab.name}
            onPress={() => navigation.navigate("MainTabs", { screen: tab.name })}
            style={styles.itemContainer}
          >
            <View style={[styles.item, focused && styles.active]}>
              <MaterialIcons name={tab.icon} size={24} color={focused ? colors.onSurface : colors.onSurfaceVariant} />
              <Text style={[styles.label, focused && styles.activeLabel]}>{tab.label}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 70,
    backgroundColor: colors.surfaceContainerLow,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingHorizontal: 8,
    paddingBottom: 8,
  },
  itemContainer: {
    flex: 1,
    alignItems: "center",
  },
  item: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.full,
    paddingHorizontal: 12,
    paddingVertical: 4,
    minHeight: 50,
  },
  active: { backgroundColor: colors.secondary },
  label: { fontSize: 12, lineHeight: 16, fontFamily: fonts.bodyMedium, color: colors.onSurfaceVariant, marginTop: 4 },
  activeLabel: { color: colors.onSurface },
});
