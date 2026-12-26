import { useEffect, useState } from "react";
import { Platform } from "react-native";

/** Avoid rendering React Navigation tabs before RN Web StyleSheet is registered. */
export function useWebHydrated() {
  const [hydrated, setHydrated] = useState(Platform.OS !== "web");

  useEffect(() => {
    if (Platform.OS === "web") {
      setHydrated(true);
    }
  }, []);

  return hydrated;
}
