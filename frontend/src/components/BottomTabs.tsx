import { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { MaterialIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, radius } from "../theme";

const icons: Record<string, keyof typeof MaterialIcons.glyphMap> = {
  Dashboard: "home",
  Crops: "eco",
  Weather: "cloud-queue", // Updated icon to match mockup
  Alerts: "notifications-none", // Updated to match mockup
  Settings: "settings",
};

export function BottomTabs({ state, descriptors, navigation }: BottomTabBarProps) {
  return (
    <View style={styles.wrap}>
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const options = descriptors[route.key].options;
        const label = options.tabBarLabel?.toString() ?? options.title ?? route.name;
        return (
          <Pressable
            key={route.key}
            onPress={() => navigation.navigate(route.name)}
            style={styles.itemContainer}
          >
            <View style={[styles.item, focused && styles.itemActive]}>
              <MaterialIcons name={icons[route.name]} size={26} color={focused ? colors.onSurface : colors.onSurfaceVariant} />
              <Text style={[styles.label, focused && styles.activeLabel]}>{label}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 80,
    backgroundColor: "#f6f8f3", // Light beige/green from mockup
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingBottom: 16,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "rgba(0,0,0,0.03)",
  },
  itemContainer: { flex: 1, alignItems: "center", justifyContent: "center" },
  item: { 
    alignItems: "center", 
    justifyContent: "center",
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 30, // Large border radius for pill shape
  },
  itemActive: {
    backgroundColor: colors.secondary, // Bright orange from mockup
  },
  label: { fontSize: 12, fontFamily: fonts.bodyMedium, color: colors.onSurfaceVariant, marginTop: 4 },
  activeLabel: { color: colors.onSurface, fontFamily: fonts.heading }, // Dark text on active orange tab
});
