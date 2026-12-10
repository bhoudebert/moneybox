import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { ApiError, type Role } from "../../src/core/api.ts";
import { SessionProvider } from "../../src/ui/session.tsx";
import { WalletScreen } from "../../src/ui/WalletScreen.tsx";

jest.mock("expo-router", () => ({
  useFocusEffect: (effect: () => void) => require("react").useEffect(effect, [effect]),
}));

const wallet = { id: "w1", name: "Sam", balance: 2000, reserved: 500, available: 1500 };
const get = jest.fn();
const post = jest.fn();

async function show(role: Role) {
  get.mockImplementation(async (path: string) => (path === "/v1/wallets" ? [wallet] : []));
  const session = { url: "https://x", token: "t", member: { id: "m", name: "N", role } };
  let key = 0;
  await render(
    <SessionProvider value={{ session, api: { get, post }, signOut: jest.fn() }}>
      <WalletScreen id="w1" newKey={() => `key-${++key}`} />
    </SessionProvider>,
  );
  await screen.findByText("20,00 €");
}

test("a retried credit reuses its key, so the money moves once", async () => {
  await show("parent");
  post.mockRejectedValueOnce(new ApiError(0, "network")).mockResolvedValue(undefined);

  await fireEvent.changeText(screen.getByLabelText("Montant (€)"), "12,50");
  await fireEvent.press(screen.getByRole("button", { name: "Ajouter" }));
  await screen.findByRole("alert");
  await fireEvent.press(screen.getByRole("button", { name: "Ajouter" }));

  await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  const call = ["/v1/wallets/w1/credits", { amount: 1250, note: "" }, "key-1"];
  expect(post.mock.calls).toEqual([call, call]);
});

test("a child asks for money and cannot add any", async () => {
  await show("child");
  post.mockResolvedValue(undefined);
  expect(screen.queryByRole("button", { name: "Ajouter" })).toBeNull();

  await fireEvent.changeText(screen.getByLabelText("Montant (€)"), "5");
  await fireEvent.press(screen.getByRole("button", { name: "Envoyer la demande" }));

  await waitFor(() =>
    expect(post).toHaveBeenCalledWith(
      "/v1/withdrawals",
      { wallet_id: "w1", amount: 500, note: "" },
      "key-1",
    ),
  );
});
