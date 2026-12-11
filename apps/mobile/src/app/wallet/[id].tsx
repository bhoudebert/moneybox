import { randomUUID } from "expo-crypto";
import { useLocalSearchParams, useRouter } from "expo-router";
import { WalletScreen } from "../../ui/WalletScreen.tsx";

export default function Wallet() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  return <WalletScreen id={id} newKey={randomUUID} onBack={() => router.back()} />;
}
