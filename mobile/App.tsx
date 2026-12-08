import React from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { MainApp } from "./src/screens/MainApp";

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <MainApp />
    </SafeAreaProvider>
  );
}
