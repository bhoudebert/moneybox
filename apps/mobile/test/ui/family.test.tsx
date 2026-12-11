import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Family } from "../../src/ui/Family.tsx";
import { ConfirmHost } from "../../src/ui/kit.tsx";
import { SessionProvider } from "../../src/ui/session.tsx";

jest.mock("expo-router", () => ({
  useFocusEffect: (effect: () => void) => require("react").useEffect(effect, [effect]),
}));
jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);

const alex = { id: "a", name: "Alex", role: "parent" as const };
const data: Record<string, unknown> = {
  "/v1/members": [alex, { id: "l", name: "Lea", role: "child" }],
  "/v1/devices": [],
  "/v1/wallets": [{ id: "w", member_id: "l", name: "Lea", balance: 2000 }],
  "/v1/family": { name: "Martin" },
};

test("you are “You”, and removing someone says what is still owed before doing it", async () => {
  const get = jest.fn(async (path: string) => data[path] as never);
  const post = jest.fn();
  await render(
    <SessionProvider
      value={{
        session: { token: "t", member: alex },
        api: { get, post },
        signOut: jest.fn(),
      }}
    >
      <Family onBack={jest.fn()} />
      <ConfirmHost />
    </SessionProvider>,
  );
  await screen.findByText("You");
  expect(screen.queryByRole("button", { name: "Remove Alex from the family" })).toBeNull();

  await fireEvent.press(screen.getByRole("button", { name: "Remove Lea from the family" }));
  await screen.findByText(/You still owe Lea €20\.00/);
  expect(post).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole("button", { name: "Remove" }));

  await waitFor(() => expect(post).toHaveBeenCalledWith("/v1/members/l/remove"));
});
