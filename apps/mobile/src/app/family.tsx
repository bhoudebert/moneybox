import { useRouter } from "expo-router";
import { Family } from "../ui/Family.tsx";

export default function FamilyRoute() {
  const router = useRouter();
  return <Family onBack={() => router.back()} />;
}
