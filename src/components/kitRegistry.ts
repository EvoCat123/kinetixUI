import type { ComponentType } from "react";
import { ApertureIris, apertureIrisColors } from "@/components/kit/ApertureIris";
import { CassetteDeck, cassetteDeckColors } from "@/components/kit/CassetteDeck";
import { DarkroomTray, darkroomTrayColors } from "@/components/kit/DarkroomTray";
import { FridgePoetry, fridgePoetryColors } from "@/components/kit/FridgePoetry";
import { InstantClassic, instantClassicColors } from "@/components/kit/InstantClassic";
import { IronFilings, ironFilingsColors } from "@/components/kit/IronFilings";
import { LiquidCrystal, liquidCrystalColors } from "@/components/kit/LiquidCrystal";
import { LouvreBlinds, louvreBlindsColors } from "@/components/kit/LouvreBlinds";
import { ReelToReel, reelToReelColors } from "@/components/kit/ReelToReel";
import { ThermalCamera, thermalCameraColors } from "@/components/kit/ThermalCamera";

export interface KitEntry {
  Component: ComponentType<{ colors?: Record<string, string> }>;
  /** Its colours as it comes, in the order its swatches show. */
  colors: Record<string, string>;
}

/** Every interactive component by id, in the gallery's order (a kind's two side by side). */
export const KIT_REGISTRY: Record<string, KitEntry> = {
  "instant-classic": { Component: InstantClassic, colors: instantClassicColors },
  "darkroom-tray": { Component: DarkroomTray, colors: darkroomTrayColors },
  "aperture-iris": { Component: ApertureIris, colors: apertureIrisColors },
  "louvre-blinds": { Component: LouvreBlinds, colors: louvreBlindsColors },
  "cassette-deck": { Component: CassetteDeck, colors: cassetteDeckColors },
  "reel-to-reel": { Component: ReelToReel, colors: reelToReelColors },
  "thermal-camera": { Component: ThermalCamera, colors: thermalCameraColors },
  "liquid-crystal": { Component: LiquidCrystal, colors: liquidCrystalColors },
  "fridge-poetry": { Component: FridgePoetry, colors: fridgePoetryColors },
  "iron-filings": { Component: IronFilings, colors: ironFilingsColors },
};
