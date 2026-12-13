import questPojangmacha from "@/assets/quest-pojangmacha.jpg";
import questRamen from "@/assets/quest-ramen.jpg";
import questDongmyo from "@/assets/quest-dongmyo.jpg";
import questNoraebang from "@/assets/quest-noraebang.jpg";
import questInwangsan from "@/assets/quest-inwangsan.jpg";

export const GROUP_VISUALS: Record<string, { image: string }> = {
  "Seoul Foodies": { image: questPojangmacha },
  "K-Culture Crew": { image: questNoraebang },
  "Budget Explorers": { image: questDongmyo },
  "Night Owls Seoul": { image: questRamen },
  "Hiking & Nature": { image: questInwangsan },
};
