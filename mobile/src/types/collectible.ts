export type CollectibleCategory = "story" | "herald" | "nonsense" | "pin";

export type CollectibleRecord = {
  id: string;
  collectibleType: "card" | "pin";
  setName?: string;
  category: CollectibleCategory;
  story?: string | null;
  storyTitle?: string;
  series?: string;
  number?: number | null;
  rarity?: string | null;
  displayName: string;
  detail?: string;
  finishes: string[];
  searchTokens: string;
  image?: number;
  country?: string | null;
  notes?: string | null;
};
