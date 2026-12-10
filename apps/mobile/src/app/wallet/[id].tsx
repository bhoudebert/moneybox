import { randomUUID } from "expo-crypto";
import { useLocalSearchParams } from "expo-router";
import { WalletScreen } from "../../ui/WalletScreen.tsx";

export default function Wallet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <WalletScreen id={id} newKey={randomUUID} />;
}
