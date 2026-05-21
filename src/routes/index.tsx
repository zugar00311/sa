import { createFileRoute } from "@tanstack/react-router";
import { GazicityExperience } from "@/components/GazicityExperience";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "GAZICITY 3D — Gaziantep Dijital Kültür Deneyimi" },
      {
        name: "description",
        content:
          "Gaziantep'in tarihini, bakırını, baklavasını, Zeugma mozaiklerini ve geleceğini interaktif 3D evrende keşfet. Sinematik WebGL deneyimi.",
      },
      { property: "og:title", content: "GAZICITY 3D — Gaziantep Dijital Kültür Deneyimi" },
      { property: "og:description", content: "İnteraktif sinematik 3D kültür yolculuğu." },
      { property: "og:type", content: "website" },
    ],
  }),
  component: Index,
});

function Index() {
  return <GazicityExperience />;
}
