import { randomUUID } from "expo-crypto";
import { useRouter } from "expo-router";
import { Home } from "../ui/Home.tsx";

export default function Index() {
  const router = useRouter();
  return (
    <Home
      newKey={randomUUID}
      openWallet={(id) => router.push({ pathname: "/wallet/[id]", params: { id } })}
      openFamily={() => router.push("/family")}
    />
  );
}
