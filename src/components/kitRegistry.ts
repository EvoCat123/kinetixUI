import type { ComponentType } from "react";
import { ApertureIris, apertureIrisColors } from "@/components/kit/ApertureIris";
import { CassetteDeck, cassetteDeckColors } from "@/components/kit/CassetteDeck";
import { ComicBalloons, comicBalloonsColors } from "@/components/kit/ComicBalloons";
import { DarkroomTray, darkroomTrayColors } from "@/components/kit/DarkroomTray";
import { DuneNight, duneNightColors } from "@/components/kit/DuneNight";
import { FridgePoetry, fridgePoetryColors } from "@/components/kit/FridgePoetry";
import { GoldFoilTicket, goldFoilTicketColors } from "@/components/kit/GoldFoilTicket";
import { GooeyMessenger, gooeyMessengerColors } from "@/components/kit/GooeyMessenger";
import { HoloCoupon, holoCouponColors } from "@/components/kit/HoloCoupon";
import { InstantClassic, instantClassicColors } from "@/components/kit/InstantClassic";
import { IronFilings, ironFilingsColors } from "@/components/kit/IronFilings";
import { LiquidCrystal, liquidCrystalColors } from "@/components/kit/LiquidCrystal";
import { LouvreBlinds, louvreBlindsColors } from "@/components/kit/LouvreBlinds";
import { LuggageScan, luggageScanColors } from "@/components/kit/LuggageScan";
import { ReelToReel, reelToReelColors } from "@/components/kit/ReelToReel";
import { ThermalCamera, thermalCameraColors } from "@/components/kit/ThermalCamera";
import { TideClock, tideClockColors } from "@/components/kit/TideClock";
import { WatchMovement, watchMovementColors } from "@/components/kit/WatchMovement";

export interface KitEntry {
  Component: ComponentType<{ colors?: Record<string, string> }>;
  /** Its colours as it comes, in the order its swatches show. */
  colors: Record<string, string>;
}

/** Every interactive component by id, in the gallery's order (a kind's two side by side). */
export const KIT_REGISTRY: Record<string, KitEntry> = {
  "gold-foil-ticket": { Component: GoldFoilTicket, colors: goldFoilTicketColors },
  "holo-coupon": { Component: HoloCoupon, colors: holoCouponColors },
  "luggage-scan": { Component: LuggageScan, colors: luggageScanColors },
  "watch-movement": { Component: WatchMovement, colors: watchMovementColors },
  "instant-classic": { Component: InstantClassic, colors: instantClassicColors },
  "darkroom-tray": { Component: DarkroomTray, colors: darkroomTrayColors },
  "gooey-messenger": { Component: GooeyMessenger, colors: gooeyMessengerColors },
  "comic-balloons": { Component: ComicBalloons, colors: comicBalloonsColors },
  "aperture-iris": { Component: ApertureIris, colors: apertureIrisColors },
  "louvre-blinds": { Component: LouvreBlinds, colors: louvreBlindsColors },
  "cassette-deck": { Component: CassetteDeck, colors: cassetteDeckColors },
  "reel-to-reel": { Component: ReelToReel, colors: reelToReelColors },
  "thermal-camera": { Component: ThermalCamera, colors: thermalCameraColors },
  "liquid-crystal": { Component: LiquidCrystal, colors: liquidCrystalColors },
  "fridge-poetry": { Component: FridgePoetry, colors: fridgePoetryColors },
  "iron-filings": { Component: IronFilings, colors: ironFilingsColors },
  "dune-night": { Component: DuneNight, colors: duneNightColors },
  "tide-clock": { Component: TideClock, colors: tideClockColors },
};
