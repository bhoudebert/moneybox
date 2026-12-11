import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Welcome } from "../../src/ui/Welcome.tsx";

// A camera that immediately sees an invitation, twice, as a real one would.
jest.mock("expo-camera", () => ({
  useCameraPermissions: () => [{ granted: true }, jest.fn()],
  CameraView: ({ onBarcodeScanned }: { onBarcodeScanned: (r: { data: string }) => void }) => {
    require("react").useEffect(() => {
      onBarcodeScanned({ data: "moneybox:KXFBSVDKGK" });
      onBarcodeScanned({ data: "moneybox:KXFBSVDKGK" });
    }, []);
    return null;
  },
}));
jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);

test("scanning a parent's QR code joins the family, once", async () => {
  const session = { token: "t", member: { id: "m", name: "Lea", role: "child" } };
  const send = jest.spyOn(global, "fetch").mockResolvedValue({
    ok: true,
    status: 201,
    text: async () => JSON.stringify(session),
  } as never);
  const joined = jest.fn();
  await render(<Welcome onSession={joined} />);

  await fireEvent.press(screen.getByRole("button", { name: "Join a family" }));
  await fireEvent.press(screen.getByRole("button", { name: "Scan a QR code" }));

  await waitFor(() => expect(joined).toHaveBeenCalledWith(session));
  expect(send).toHaveBeenCalledTimes(1);
  expect(JSON.parse(send.mock.calls[0]![1]!.body as string).code).toBe("KXFBSVDKGK");
});
